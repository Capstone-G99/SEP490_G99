using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static async Task<long> SeedDispatch(
        PianoBeautyDbContext db,
        string status = "PendingDispatch",
        params string[] conditions)
    {
        await Seed(db);
        var order = new OutboundOrder { OrderCode = "DISPATCH-FLOW", Status = status == "PendingDispatch" ? "PendingDispatch" : "Dispatched", CreatedBy = 1 };
        foreach (var condition in conditions.Length == 0 ? new[] { "New" } : conditions)
        {
            var number = order.Items.Count + 1;
            order.Items.Add(new OutboundOrderItem
            {
                FromLocationId = 1,
                WasIssued = true,
                IssuedCondition = condition,
                Status = "pass",
                SalePrice = 500,
                CostPrice = 100,
                Instrument = new Instrument
                {
                    ModelId = 1,
                    InstrumentTypeId = 1,
                    InventoryNumber = $"FLOW-{number}",
                    SerialNumber = $"SER-{number}",
                    Condition = condition,
                    Status = "Dispatching",
                    PurchasePrice = 100,
                    CurrentCostPrice = 100
                }
            });
        }
        var dispatch = new DispatchOrder { OutboundOrder = order, Status = status };
        db.DispatchOrders.Add(dispatch);
        await Save(db);
        return dispatch.DispatchOrderId;
    }

    private static async Task<IActionResult> UpdateDispatch(
        PianoBeautyDbContext db,
        long id,
        string? status = null,
        string? payment = null,
            decimal? deposit = null,
            long? location = null,
            string role = "BUSINESS_OWNER")
    {
        var current = await db.DispatchOrders.AsNoTracking().SingleAsync(d => d.DispatchOrderId == id);
        return await As(DispatchControllerFactory.Create(db, new Actor(1)), role)
            .Update(id, new(current.Revision, status, payment, deposit, location), default);
    }

    [Fact]
    public async Task ApprovalCreatesExactlyOneDispatchOrderAndCannotBeApprovedOrCancelledAgain()
    {
        await using var db = Database();
        await Seed(db);
        var order = new OutboundOrder { OrderCode = "APPROVAL-DISPATCH", Status = "Inspected", CreatedBy = 1 };
        foreach (var status in new[] { "pass", "damaged", "missing" })
            order.Items.Add(new OutboundOrderItem
            {
                FromLocationId = 1,
                Status = status,
                Instrument = new Instrument { ModelId = 1, InstrumentTypeId = 1, InventoryNumber = $"APPROVAL-{status}", Condition = "New", Status = "Reserved", LocationId = 1 }
            });
        db.OutboundOrders.Add(order);
        await Save(db);
        var handler = new UpdateOutboundOrderCommandHandler(new UnitOfWork(db), new Actor(1));
        var input = new UpdateOutboundOrderDto { OrderCode = order.OrderCode, OutboundDate = DateTime.UtcNow, Status = "Completed" };

        (await handler.Handle(new(order.OutboundOrderId, input), default)).IsSuccess.Should().BeTrue();
        order.Status.Should().Be("PendingDispatch");
        var dispatch = await db.DispatchOrders.SingleAsync();
        dispatch.OutboundOrderId.Should().Be(order.OutboundOrderId);
        dispatch.Status.Should().Be("PendingDispatch");
        dispatch.PaymentStatus.Should().Be("Unpaid");
        dispatch.DepositAmount.Should().Be(0);
        order.Items.Single(i => i.Status == "pass").Instrument.Status.Should().Be("Dispatching");
        order.Items.Single(i => i.Status == "damaged").Instrument.Status.Should().Be("Out-for-repair");
        order.Items.Single(i => i.Status == "missing").Instrument.Status.Should().Be("Lost");
        (await handler.Handle(new(order.OutboundOrderId, input), default)).StatusCode.Should().Be(409);
        input.Status = "Cancelled";
        (await handler.Handle(new(order.OutboundOrderId, input), default)).StatusCode.Should().Be(409);
        (await db.DispatchOrders.CountAsync()).Should().Be(1);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task OutboundCompletesOnlyAfterBothDeliveryAndFullPayment(bool paidBeforeDelivery)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "PendingDispatch", "New", "Unrepairable");
        if (paidBeforeDelivery)
            (await UpdateDispatch(db, id, payment: "Paid")).Should().BeOfType<OkObjectResult>();
        (await db.OutboundOrders.AsNoTracking().SingleAsync()).Status.Should().Be("PendingDispatch");
        (await UpdateDispatch(db, id, status: "Delivering")).Should().BeOfType<OkObjectResult>();
        (await db.OutboundOrders.AsNoTracking().SingleAsync()).Status.Should().Be("Dispatched");
        (await db.Instruments.AsNoTracking().ToListAsync()).Should().OnlyContain(i => i.Status == "Dispatching");
        (await UpdateDispatch(db, id, status: "Delivered")).Should().BeOfType<OkObjectResult>();
        (await db.OutboundOrders.AsNoTracking().SingleAsync()).Status.Should().Be(paidBeforeDelivery ? "Completed" : "Dispatched");
        (await db.Instruments.AsNoTracking().SingleAsync(i => i.Condition == "New")).Status.Should().Be("Sold");
        (await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.Condition == "Unrepairable")).Status.Should().Be("Scrapped");
        if (!paidBeforeDelivery)
            (await UpdateDispatch(db, id, payment: "Paid")).Should().BeOfType<OkObjectResult>();
        var completed = await db.OutboundOrders.AsNoTracking().SingleAsync();
        completed.Status.Should().Be("Completed");
        completed.DeliveredAt.Should().NotBeNull();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(0.001)]
    public async Task DepositRequiresAPositiveAmountWithAtMostTwoDecimalPlaces(decimal deposit)
    {
        await using var db = Database();
        var id = await SeedDispatch(db);
        (await UpdateDispatch(db, id, payment: "Deposit", deposit: deposit)).Should().BeOfType<BadRequestObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).PaymentStatus.Should().Be("Unpaid");
    }

    [Theory]
    [InlineData("PendingDispatch", "Delivered")]
    [InlineData("PendingDispatch", "Returned")]
    [InlineData("Delivering", "PendingDispatch")]
    [InlineData("Delivered", "Returned")]
    [InlineData("Returned", "Delivering")]
    public async Task DispatchRejectsSkippingOrReversingDeliverySteps(string original, string next)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, original);
        (await UpdateDispatch(db, id, status: next)).Should().BeOfType<ConflictObjectResult>();
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).Status.Should().Be(original);
    }

    [Fact]
    public async Task ReturnedDeliveryCreatesOneReceiptForOriginalEligibleSerialsAndKeepsLiquidationOutOfStock()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", "New", "Used", "Unrepairable");
        (await UpdateDispatch(db, id, payment: "Deposit", deposit: 150)).Should().BeOfType<OkObjectResult>();
        (await UpdateDispatch(db, id, status: "Returned", payment: "Refunded")).Should().BeOfType<OkObjectResult>();
        var dispatch = await db.DispatchOrders.AsNoTracking().SingleAsync();
        dispatch.Status.Should().Be("Returned");
        dispatch.PaymentStatus.Should().Be("Refunded");
        dispatch.DepositAmount.Should().Be(150);
        (await db.OutboundOrders.AsNoTracking().SingleAsync()).Status.Should().Be("Failed");
        var receipt = await db.ReceivingRecords
            .AsNoTracking()
            .Include(r => r.Instruments)
            .SingleAsync();
        receipt.ReceivingRecordId.Should().Be(dispatch.ReturnReceivingRecordId);
        receipt.Status.Should().Be("Completed");
        receipt.Instruments
            .Select(i => i.SerialNumber)
            .Should()
            .BeEquivalentTo("SER-1", "SER-2");
        receipt.Instruments.Should().OnlyContain(i => i.MaterialisedInstrumentId.HasValue && i.Condition == "Used");
        (await db.Instruments.CountAsync()).Should().Be(3);
        (await db.Instruments
            .AsNoTracking()
            .Where(i => i.SerialNumber != "SER-3")
            .ToListAsync())
            .Should().OnlyContain(i => i.Condition == "Used" && i.Status == "Out-for-repair" && i.LocationId == 1);
        var liquidation = await db.Instruments.AsNoTracking().SingleAsync(i => i.SerialNumber == "SER-3");
        liquidation.Condition.Should().Be("Unrepairable");
        liquidation.Status.Should().Be("Scrapped");
        liquidation.LocationId.Should().BeNull();
        (await db.CustomerReturns.CountAsync()).Should().Be(2);
        (await db.InventoryTransactions.CountAsync()).Should().Be(2);
        var controller = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await controller.Update(id, new(1, "Returned", "Refunded"), default)).Should().BeOfType<ConflictObjectResult>();
        (await controller.Update(id, new(dispatch.Revision, "Returned", "Refunded"), default)).Should().BeOfType<OkObjectResult>();
        (await db.ReceivingRecords.CountAsync()).Should().Be(1);
        (await db.CustomerReturns.CountAsync()).Should().Be(2);
    }

    [Fact]
    public async Task LiquidationOnlyDeliveryCannotBeReturned()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", "Unrepairable");
        (await UpdateDispatch(db, id, status: "Returned")).Should().BeOfType<ConflictObjectResult>();
        (await db.ReceivingRecords.CountAsync()).Should().Be(0);
        (await db.Instruments.AsNoTracking().SingleAsync()).Status.Should().Be("Dispatching");
    }

    [Fact]
    public async Task ReturnWithInvalidLocationDoesNotChangeInventoryOrCreateReceipt()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        (await UpdateDispatch(db, id, status: "Returned", location: 999)).Should().BeOfType<BadRequestObjectResult>();
        (await db.ReceivingRecords.CountAsync()).Should().Be(0);
        (await db.CustomerReturns.CountAsync()).Should().Be(0);
        (await db.Instruments.AsNoTracking().SingleAsync()).Status.Should().Be("Dispatching");
        (await db.OutboundOrders.AsNoTracking().SingleAsync()).Status.Should().Be("Dispatched");
    }

    [Fact]
    public async Task WarehouseStaffCanUpdateDeliveryButCannotChangePayment()
    {
        await using var db = Database();
        var id = await SeedDispatch(db);
        (await UpdateDispatch(db, id, payment: "Paid", role: "WAREHOUSE_STAFF")).Should().BeOfType<ForbidResult>();
        (await UpdateDispatch(db, id, status: "Delivering", role: "WAREHOUSE_STAFF")).Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task RefundRequiresReturnedOrderAndPreviouslyCollectedPayment()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        (await UpdateDispatch(db, id, payment: "Refunded")).Should().BeOfType<BadRequestObjectResult>();
        (await UpdateDispatch(db, id, status: "Returned", payment: "Refunded")).Should().BeOfType<BadRequestObjectResult>();
        (await db.ReceivingRecords.CountAsync()).Should().Be(0);
        (await UpdateDispatch(db, id, status: "Returned")).Should().BeOfType<OkObjectResult>();
        (await UpdateDispatch(db, id, payment: "Refunded")).Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task LegacyAccountingDeliveryCannotBypassDispatchWorkflow()
    {
        await using var db = Database();
        var id = await SeedDispatch(db);
        var dispatch = await db.DispatchOrders.AsNoTracking().SingleAsync(d => d.DispatchOrderId == id);
        (await As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER").Delivery(dispatch.OutboundOrderId, default)).Should().BeOfType<ConflictObjectResult>();
    }
}
