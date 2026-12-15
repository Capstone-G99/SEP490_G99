using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.API.Controllers;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static void AddRefundReceipt(DispatchOrder dispatch)
    {
        dispatch.ReturnReceivingRecord = new ReceivingRecord { ReceivingCode = "REFUND-TEST", Status = "Completed", CreatedBy = 1 };
    }
    [Theory]
    [InlineData("InspectionAssigned")]
    [InlineData("ArrivedAtWarehouse")]
    [InlineData("ReturnRequested")]
    [InlineData("Rejected")]
    public async Task SaleCannotConfirmRefundBeforeReturnInspectionIsComplete(string returnStatus)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.WorkflowData = $"[DIRECT_RETURN:{{\"status\":\"{returnStatus}\"}}:DIRECT_RETURN]";
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<ConflictObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
    }

    [Fact]
    public async Task SaleConfirmsRefundAfterInspectionWithServerRecordedActorAndTime()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.WorkflowData = "[DIRECT_RETURN:{\"status\":\"Completed\",\"notes\":\"Stored in warehouse\"}:DIRECT_RETURN]";
        AddRefundReceipt(dispatch);
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<OkObjectResult>();
        var saved = await db.DispatchOrders.AsNoTracking().Include(d => d.OutboundOrder).SingleAsync();
        saved.PaymentStatus.Should().Be("Refunded");
        var result = DispatchOrderCompletionPolicy.ReadSection(saved.OutboundOrder.WorkflowData, "DIRECT_RETURN")!;
        result["status"]!.ToString().Should().Be("Completed");
        result["notes"]!.ToString().Should().Be("Stored in warehouse");
        result["refund"]!.GetValue<bool>().Should().BeTrue();
        result["refundConfirmedByUserId"]!.GetValue<long>().Should().Be(1);
        result["refundConfirmedBy"]!.ToString().Should().Be("Tech");
        var timestamp = result["refundConfirmedAt"]!.ToString();
        timestamp.Should().NotBeNullOrWhiteSpace();
        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<OkObjectResult>();
        var repeated = await db.OutboundOrders.AsNoTracking().SingleAsync();
        DispatchOrderCompletionPolicy.ReadSection(repeated.WorkflowData, "DIRECT_RETURN")!["refundConfirmedAt"]!.ToString().Should().Be(timestamp);
    }

    [Fact]
    public async Task TechnicianCannotConfirmRefundForCustomer()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.WorkflowData = "[DIRECT_RETURN:{\"status\":\"Completed\"}:DIRECT_RETURN]";
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "REPAIR_TECHNICIAN")).Should().BeOfType<ForbidResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
    }

    [Fact]
    public async Task PartialReturnCannotBeMarkedAsFullyRefunded()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", "New", "New");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.Items.First().Notes = "[CUSTOMER_RETURN_RECEIVED]";
        dispatch.OutboundOrder.WorkflowData = "[DIRECT_RETURN:{\"status\":\"Completed\",\"isPartial\":true}:DIRECT_RETURN]";
        AddRefundReceipt(dispatch);
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<ConflictObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
    }

    [Theory]
    [InlineData("New", "Paid", false)]
    [InlineData("Repaired", "Paid", false)]
    [InlineData("Used", "Deposit", false)]
    [InlineData("Used", "Paid", true)]
    [InlineData("Repaired", "Deposit", true)]
    public async Task SaleRefundSupportsAllEligibleOriginalConditionsAndOnsiteReturns(string condition, string payment, bool onsite)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", condition);
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        dispatch.PaymentStatus = payment;
        AddRefundReceipt(dispatch);
        dispatch.OutboundOrder.Items.Single().Notes = "[CUSTOMER_RETURN_RECEIVED]";
        // All these pianos can end up in liquidation after being sold as New/Used/Repaired.
        dispatch.OutboundOrder.Items.Single().Instrument.Condition = "Unrepairable";
        dispatch.OutboundOrder.WorkflowData = onsite
            ? "[DIRECT_RETURN:{\"status\":\"Cancelled\"}:DIRECT_RETURN]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"repairResult\":\"Unrepairable\"}:ON_SITE_REPAIR]"
            : "[DIRECT_RETURN:{\"status\":\"Completed\"}:DIRECT_RETURN]";
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<OkObjectResult>();
        var saved = await db.OutboundOrders.AsNoTracking().SingleAsync();
        var confirmation = DispatchOrderCompletionPolicy.ReadSection(saved.WorkflowData, "REFUND_CONFIRMATION");
        confirmation.Should().NotBeNull();
        confirmation!["refundConfirmedByUserId"]!.GetValue<long>().Should().Be(1);
    }

    [Theory]
    [InlineData("New", false)]
    [InlineData("Unrepairable", true)]
    public async Task SaleRefundRejectsMissingReceiptAndOriginallyLiquidatedPianos(string condition, bool receipt)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", condition);
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.WorkflowData = "[DIRECT_RETURN:{\"status\":\"Completed\"}:DIRECT_RETURN]";
        if (receipt) AddRefundReceipt(dispatch);
        await Save(db);

        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<ConflictObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
    }

    [Theory]
    [InlineData("New", "Resale")]
    [InlineData("New", "Liquidation")]
    [InlineData("Used", "Liquidation")]
    [InlineData("Repaired", "Liquidation")]
    public async Task CustomerReturnFromReceiptThroughInspectionToSaleRefund(string condition, string decision)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returning", condition);
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        var instrumentId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        dispatch.OutboundOrder.WorkflowData = $"[DIRECT_RETURN:{{\"status\":\"ReturnRequested\",\"instrumentIds\":[{instrumentId}]}}:DIRECT_RETURN]";
        (await db.WarehouseLocations.SingleAsync()).LocationType = "INSTRUMENT";
        db.Add(new WarehouseLocation { LocationId = 2, LocationCode = "LIQ-2", Zone = "Thanh Lý", LocationName = "Thanh Lý", LocationType = "INSTRUMENT", IsActive = true });
        await Save(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        (await sale.Update(id, new(dispatch.Revision, ReturnLocationId: 2, ReceiveIntoLiquidation: true,
            InspectionLocationId: 1, ReturnInspectionTechnicianId: 1), default)).Should().BeOfType<OkObjectResult>();
        if (condition == "New")
        {
            (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<ConflictObjectResult>();
            var received = await db.DispatchOrders.AsNoTracking().SingleAsync();
            var technician = As(DispatchControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
            (await technician.Update(id, new(received.Revision,
                ReturnInspectionResults: [new(instrumentId, decision, decision == "Resale" ? 1 : 2, "Checked and stored")]), default))
                .Should().BeOfType<OkObjectResult>();
        }
        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<OkObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Refunded");
        (await db.CustomerReturns.SingleAsync()).ReceivedAt.Should().NotBeNull();
    }

    [Theory]
    [InlineData("New", false)]
    [InlineData("Used", false)]
    [InlineData("Repaired", false)]
    [InlineData("New", true)]
    [InlineData("Used", true)]
    [InlineData("Repaired", true)]
    public async Task FailedOnsiteRepairThroughOwnerReturnAndSaleRefund(string condition, bool ownerAlreadyRefunded)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", condition);
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Paid";
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddHours(-1):O}\"}}:DELIVERY_INFO]\n"
            + "[ON_SITE_REPAIR:{\"status\":\"Reported\",\"repairResult\":\"Unrepairable\",\"parts\":[]}:ON_SITE_REPAIR]";
        await Save(db);
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.Update(id, new(dispatch.Revision, Status: "Returned", PaymentStatus: ownerAlreadyRefunded ? "Refunded" : null, ReturnLocationId: 1,
            ReturnCondition: "Unrepairable", OnSiteRepair: "{\"status\":\"Approved\",\"repairResult\":\"Unrepairable\",\"parts\":[]}"), default))
            .Should().BeOfType<OkObjectResult>();
        if (!ownerAlreadyRefunded)
            (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<OkObjectResult>();
        var saved = await db.DispatchOrders.AsNoTracking().Include(d => d.OutboundOrder).SingleAsync();
        saved.PaymentStatus.Should().Be("Refunded");
        DispatchOrderCompletionPolicy.ReadSection(saved.OutboundOrder.WorkflowData, "REFUND_CONFIRMATION").Should().NotBeNull();
        (await db.ReceivingRecords.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task AssignedTechnicianStoresUnrepairableOnsitePianoWithoutOwnerAssignment()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", "New");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).SingleAsync();
        var instrumentId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 2, LocationCode = "TL-02", Zone = "Thanh lý", LocationName = "Khu thanh lý", LocationType = "INSTRUMENT", IsActive = true });
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddHours(-1):O}\"}}:DELIVERY_INFO]\n"
            + $"[ON_SITE_REPAIR:{{\"status\":\"Assigned\",\"staffId\":1,\"instrumentIds\":[{instrumentId}],\"issuedParts\":[]}}:ON_SITE_REPAIR]";
        await Save(db);

        var report = $"{{\"status\":\"Approved\",\"staffId\":1,\"instrumentIds\":[{instrumentId}],"
            + $"\"repairResult\":\"Unrepairable\",\"reportNotes\":\"Cannot repair\",\"parts\":[],"
            + $"\"instrumentReports\":[{{\"instrumentId\":{instrumentId},\"repairResult\":\"Unrepairable\",\"reportNotes\":\"Cannot repair\",\"parts\":[]}}]}}";
        var technician = As(DispatchControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");

        (await technician.Update(id, new(dispatch.Revision, ReturnLocationId: 2, OnSiteRepair: report), default)).Should().BeOfType<OkObjectResult>();

        var saved = await db.DispatchOrders.AsNoTracking().Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        saved.Status.Should().Be("Returned");
        saved.OutboundOrder.Items.Single().Instrument.Condition.Should().Be("Unrepairable");
        saved.OutboundOrder.Items.Single().Instrument.Status.Should().Be("PendingDisposal");
        saved.OutboundOrder.Items.Single().Instrument.LocationId.Should().Be(2);
        saved.ReturnReceivingRecordId.Should().NotBeNull();
        (await db.CustomerReturns.CountAsync()).Should().Be(1);
        (await db.InventoryTransactions.SingleAsync()).PerformedBy.Should().Be(1);
    }

    [Fact]
    public async Task TechnicianReportsUnrepairableBeforeChoosingLiquidationLocation()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", "New");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).SingleAsync();
        var instrumentId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 2, LocationCode = "TL-02", Zone = "Thanh lý", LocationName = "Khu thanh lý", LocationType = "INSTRUMENT", IsActive = true });
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddHours(-1):O}\"}}:DELIVERY_INFO]\n"
            + $"[ON_SITE_REPAIR:{{\"status\":\"Assigned\",\"staffId\":1,\"instrumentIds\":[{instrumentId}],\"issuedParts\":[]}}:ON_SITE_REPAIR]";
        await Save(db);
        var report = $"{{\"status\":\"Approved\",\"staffId\":1,\"instrumentIds\":[{instrumentId}],\"repairResult\":\"Unrepairable\",\"reportNotes\":\"Cannot repair\",\"parts\":[]}}";
        var technician = As(DispatchControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");

        (await technician.Update(id, new(dispatch.Revision, OnSiteRepair: report), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        var afterReport = await db.DispatchOrders.AsNoTracking().Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        afterReport.Status.Should().Be("Delivering");
        afterReport.OutboundOrder.Items.Single().Instrument.Status.Should().Be("Dispatching");
        (await db.CustomerReturns.CountAsync()).Should().Be(0);

        (await technician.StoreOnSiteFailure(id, new(afterReport.Revision, 2), default)).Should().BeOfType<OkResult>();
        db.ChangeTracker.Clear();
        var instrument = await db.Instruments.SingleAsync(i => i.InstrumentId == instrumentId);
        instrument.LocationId.Should().Be(2);
        instrument.Status.Should().Be("PendingDisposal");
        (await db.CustomerReturns.CountAsync()).Should().Be(1);
    }
}
