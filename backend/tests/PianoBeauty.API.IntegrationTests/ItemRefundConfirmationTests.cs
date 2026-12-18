using PianoBeauty.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData("New", "Paid")]
    [InlineData("New", "Deposit")]
    [InlineData("Used", "Paid")]
    [InlineData("Used", "Deposit")]
    [InlineData("Repaired", "Paid")]
    [InlineData("Repaired", "Deposit")]
    public async Task ItemRefundSupportsAllReturnablePianoTypesAndCollectedPayments(string condition, string payment)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", condition);
        var order = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .ThenInclude(i => i.Instrument)
            .SingleAsync();
        order.PaymentStatus = payment;
        var item = order.OutboundOrder.Items.Single();
        item.Notes = "[CUSTOMER_RETURN_RECEIVED]";
        item.Instrument.Status = "PendingDisposal";
        item.Instrument.Condition = "Unrepairable";
        db.Add(new CustomerReturn
        {
            OutboundOrderItemId = item.OutboundOrderItemId,
            RequestKey = "received",
            Status = "Inspected",
            ReceivedAt = DateTime.UtcNow,
            CreatedBy = 1
        });
        await Save(db);
        var result = await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
            .ConfirmRefundItems(id, new(order.Revision, [item.InstrumentId]), default);
        result.Should().BeOfType<OkObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Refunded");
    }

    [Fact]
    public async Task ThreePianosCanBeReturnedAndRefundedIndividuallyAcrossSeparateReturnRounds()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", "Used", "Repaired", "New");
        var order = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .ThenInclude(i => i.Instrument)
            .SingleAsync();
        order.PaymentStatus = "Paid";
        var items = order.OutboundOrder.Items.OrderBy(i => i.InstrumentId).ToList();
        var ids = items.Select(item => item.InstrumentId).ToArray();
        items[0].Notes = "[CUSTOMER_RETURN_RECEIVED]";
        items[0].Instrument.Status = "Out-for-repair";
        db.Add(new CustomerReturn
        {
            OutboundOrderItemId = items[0].OutboundOrderItemId,
            RequestKey = "return-1",
            Status = "Inspected",
            ReceivedAt = DateTime.UtcNow,
            CreatedBy = 1
        });
        await Save(db);
        async Task<IActionResult> Confirm(long instrumentId, string role = "SALE_STAFF")
        {
            var revision = await db.DispatchOrders.AsNoTracking().Select(d => d.Revision).SingleAsync();
            return await As(DispatchControllerFactory.Create(db, new Actor(1)), role)
                .ConfirmRefundItems(id, new(revision, [instrumentId]), default);
        }

        (await Confirm(ids[0])).Should().BeOfType<OkObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
        var first = DispatchOrderCompletionPolicy.ReadSection((await db.OutboundOrders.AsNoTracking().SingleAsync()).WorkflowData, "REFUND_CONFIRMATION")!;
        first["status"]!.ToString().Should().Be("PartiallyRefunded");
        (await UpdateDispatch(db, id, payment: "Refunded", role: "SALE_STAFF")).Should().BeOfType<ConflictObjectResult>();
        var timestamp = first["items"]![0]!["refundConfirmedAt"]!.ToString();
        (await Confirm(ids[0])).Should().BeOfType<ConflictObjectResult>();
        (await Confirm(ids[1])).Should().BeOfType<ConflictObjectResult>();
        (await Confirm(9999)).Should().BeOfType<BadRequestObjectResult>();
        (await Confirm(ids[1], "REPAIR_TECHNICIAN")).Should().BeOfType<ForbidResult>();

        var second = await db.OutboundOrderItems
            .Include(i => i.Instrument)
            .SingleAsync(i => i.InstrumentId == ids[1]);
        second.Notes = "[CUSTOMER_RETURN_RECEIVED]";
        second.Instrument.Status = "PendingDisposal";
        db.Add(new CustomerReturn
        {
            OutboundOrderItemId = second.OutboundOrderItemId,
            RequestKey = "return-2",
            Status = "Inspected",
            ReceivedAt = DateTime.UtcNow,
            CreatedBy = 1
        });
        var parent = await db.OutboundOrders.SingleAsync();
        // A later round waiting for inspection must not block an earlier inspected piano.
        parent.WorkflowData += "\n[DIRECT_RETURN:{\"status\":\"InspectionAssigned\"}:DIRECT_RETURN]";
        await Save(db);
        (await Confirm(ids[1])).Should().BeOfType<OkObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Paid");
        var partial = DispatchOrderCompletionPolicy.ReadSection((await db.OutboundOrders.AsNoTracking().SingleAsync()).WorkflowData, "REFUND_CONFIRMATION")!;
        partial["items"]!.AsArray().Count.Should().Be(2);

        var third = await db.OutboundOrderItems
            .Include(i => i.Instrument)
            .SingleAsync(i => i.InstrumentId == ids[2]);
        third.Notes = "[CUSTOMER_RETURN_RECEIVED]";
        third.Instrument.Status = "PendingInspection";
        db.Add(new CustomerReturn
        {
            OutboundOrderItemId = third.OutboundOrderItemId,
            RequestKey = "return-3",
            Status = "Received",
            ReceivedAt = DateTime.UtcNow,
            CreatedBy = 1
        });
        await Save(db);
        (await Confirm(ids[2])).Should().BeOfType<ConflictObjectResult>();
        var thirdReturn = await db.CustomerReturns.SingleAsync(r => r.OutboundOrderItemId == third.OutboundOrderItemId);
        thirdReturn.Status = "Inspected";
        (await db.Instruments.SingleAsync(i => i.InstrumentId == ids[2])).Status = "Available";
        await Save(db);
        (await Confirm(ids[2])).Should().BeOfType<OkObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Refunded");
        var full = DispatchOrderCompletionPolicy.ReadSection((await db.OutboundOrders.AsNoTracking().SingleAsync()).WorkflowData, "REFUND_CONFIRMATION")!;
        full["items"]!.AsArray().Count.Should().Be(3);
        full["items"]![0]!["refundConfirmedAt"]!.ToString().Should().Be(timestamp);
        (await db.InventoryTransactions.CountAsync()).Should().Be(0);
    }
}
