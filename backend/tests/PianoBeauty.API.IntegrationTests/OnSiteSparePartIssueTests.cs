using PianoBeauty.Infrastructure.Persistence;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Fact]
    public async Task NewOnSiteAssignment_DoesNotReusePreviousIssueAndRequiresPartsChoice()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders
            .Include(item => item.OutboundOrder)
            .ThenInclude(order => order.Items)
            .SingleAsync();
        var instrumentId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddHours(-1):O}\"}}:DELIVERY_INFO]\n"
            + $"[ON_SITE_REPAIR:{{\"status\":\"Assigned\",\"staffId\":1,\"instrumentIds\":[{instrumentId}],\"stockIssued\":true,\"noPartsNeeded\":true,\"pickingSlipCode\":\"OLD\",\"issuedParts\":[]}}:ON_SITE_REPAIR]";
        await Save(db);
        var technician = As(DispatchControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");

        var response = (OkObjectResult)await technician.GetAll(default);
        var orders = JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(response.Value))!.AsArray();
        var repair = JsonNode.Parse(orders.Single()!["OnSiteRepair"]!.GetValue<string>())!;
        repair["stockIssued"].Should().BeNull();
        repair["pickingSlipCode"].Should().BeNull();
        (await technician.Update(id, new(0, OnSiteRepair: "{\"status\":\"Approved\",\"repairResult\":\"Repaired\"}"), default))
            .Should().BeOfType<ConflictObjectResult>();
        (await technician.Update(
            id,
            new(
            0,
            OnSiteRepair: "{\"status\":\"MaterialsIssued\",\"noPartsNeeded\":true,\"issuedParts\":[]}",
            IssueOnSiteParts: true),
            default))
            .Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task OnSiteIssueStoresAllocationsAndReturnsUnusedPartsWithoutProcurementNote()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .SingleAsync();
        var instrumentId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddHours(-1):O}\"}}:DELIVERY_INFO]\n"
            + $"[ON_SITE_REPAIR:{{\"status\":\"Assigned\",\"staffId\":1,\"instrumentIds\":[{instrumentId}]}}:ON_SITE_REPAIR]";
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 2,
            LocationCode = "LK-T",
            LocationName = "Kệ thử nghiệm",
            LocationType = "SPARE_PART",
            IsActive = true
        });
        db.SpareParts.Add(new SparePart { SparePartId = 21, PartCode = "OS-21", PartName = "Part", Unit = "Cái", StockQuantity = 5 });
        db.SparePartLots.Add(new SparePartLot
        {
            SparePartLotId = 21,
            SparePartId = 21,
            LocationId = 2,
            ContainerName = "Box",
            UnitCost = 10,
            ReceivedQuantity = 5,
            RemainingQuantity = 5
        });
        await Save(db);
        var api = As(DispatchControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        const string issueInput = """
            {"status":"MaterialsIssued","issuedParts":[{"sparePartId":21,"quantity":3}]}
            """;
        (await api.Update(id, new(0, OnSiteRepair: issueInput, IssueOnSiteParts: true), default)).Should().BeOfType<OkObjectResult>();
        (await api.Update(id, new(1, OnSiteRepair: issueInput, IssueOnSiteParts: true), default)).Should().BeOfType<ConflictObjectResult>();
        db.ChangeTracker.Clear();
        var repair = DispatchOrderCompletionPolicy.ReadSection((await db.OutboundOrders.SingleAsync()).WorkflowData, "ON_SITE_REPAIR")!;
        repair["issuedParts"].Should().BeNull();
        var issueId = repair["sparePartIssueId"]!.ToString();
        (await db.SparePartNotes.CountAsync()).Should().Be(0);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(2);
        var warehouse = new PianoBeauty.Infrastructure.Persistence.Repositories.WarehouseLocationRepository(db);
        var box = (await warehouse.GetPartStockAsync([2])).Single(b => b.SparePartLotId == 21);
        var pending = box.Withdrawals.Single();
        pending.OnSiteSlipCode.Should().NotBeNullOrEmpty();
        pending.Quantity.Should().Be(3);
        pending.UsedQuantity.Should().BeNull();
        pending.ReturnedQuantity.Should().Be(0);
        var report = new JsonObject
        {
            ["status"] = "Approved",
            ["repairResult"] = "Repaired",
            ["parts"] = new JsonArray(new JsonObject { ["sparePartId"] = 21, ["usedQuantity"] = 1 })
        };
        (await api.Update(id, new(1, OnSiteRepair: report.ToJsonString()), default)).Should().BeOfType<OkObjectResult>();
        var reported = (await warehouse.GetPartStockAsync([2])).Single(b => b.SparePartLotId == 21).Withdrawals.Single();
        reported.ReturnedAt.Should().NotBeNull();
        var beforeReturn = DateTime.UtcNow;
        report["sparePartsReturned"] = true;
        // A client cannot redirect surplus away from the original lot.
        report["returnLocationId"] = 999;
        (await api.Update(id, new(2, OnSiteRepair: report.ToJsonString()), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        var issue = await db.SparePartIssues
            .Include(i => i.Items)
            .ThenInclude(i => i.Allocations)
            .SingleAsync();
        issue.SparePartIssueId.Should().Be(issueId);
        issue.DispatchOrderId.Should().Be(id);
        issue.Status.Should().Be(SparePartIssue.Closed);
        var allocation = issue.Items.Single().Allocations.Single();
        allocation.UsedQuantity.Should().Be(1);
        allocation.ReturnedQuantity.Should().Be(2);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(4);
        (await db.SparePartLots.SingleAsync()).RemainingQuantity.Should().Be(4);
        var closed = (await warehouse.GetPartStockAsync([2])).Single(b => b.SparePartLotId == 21).Withdrawals.Single();
        closed.UsedQuantity.Should().Be(1);
        closed.ReturnedQuantity.Should().Be(2);
        closed.ReturnedAt.Should().BeOnOrAfter(beforeReturn);
    }
}
