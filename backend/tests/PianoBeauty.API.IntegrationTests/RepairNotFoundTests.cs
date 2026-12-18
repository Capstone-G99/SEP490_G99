using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static UpdateRepairOrderCommandHandler NotFoundHandler(PianoBeautyDbContext db) => new(
        new RepairOrderRepository(db),
            new UserRepository(db),
            new RepairPartRepository(db),
        new RepairDetailRepository(db),
            new SparePartRepository(db),
            new InstrumentRepository(db));

    private static async Task SeedNotFoundTask(PianoBeautyDbContext db, string outboundStatus)
    {
        await Seed(db);
        var instrument = new Instrument
        {
            InstrumentId = 1,
            InventoryNumber = "MISSING-PIANO",
            InstrumentTypeId = 1,
            ModelId = 1,
            Condition = "Used",
            Status = "Reserved",
            LocationId = 1,
            PurchasePrice = 100,
            CurrentCostPrice = 100
        };
        var repair = new RepairOrder
        {
            RepairOrderId = 1,
            Instrument = instrument,
            TechnicianId = 1,
            Status = "PENDING",
            Notes = "Original request"
        };
        db.OutboundOrderItems.Add(new OutboundOrderItem
        {
            OutboundOrderItemId = 1,
            Instrument = instrument,
            RepairOrder = repair,
            FromLocationId = 1,
            OutboundOrder = new OutboundOrder
            {
                OutboundOrderId = 1,
                OrderCode = "NOT-FOUND-OUTBOUND",
                Status = outboundStatus,
                CreatedBy = 1
            }
        });
        await Save(db);
    }

    [Theory]
    [InlineData("Assigned")]
    [InlineData("Picking")]
    public async Task NotFoundTaskReportsMissingOutboundWithoutConfirmingInventoryLoss(string outboundStatus)
    {
        await using var db = Database();
        await SeedNotFoundTask(db, outboundStatus);

        var result = await NotFoundHandler(db).Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "NOT_FOUND",
            Notes = "Original request"
        }), default);

        result.IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        var task = await db.RepairOrders.SingleAsync();
        task.Status.Should().Be("NOT_FOUND");
        task.Notes.Should().Contain("Original request").And.Contain("[KHÔNG TÌM THẤY ĐÀN]");
        (await db.OutboundOrderItems.SingleAsync()).Status.Should().Be("missing");
        var outbound = await db.OutboundOrders.SingleAsync();
        outbound.Status.Should().Be(outboundStatus);
        outbound.Revision.Should().Be(1);
        var instrument = await db.Instruments.SingleAsync();
        instrument.Status.Should().Be("Reserved");
        instrument.LocationId.Should().Be(1);
        instrument.CurrentCostPrice.Should().Be(100);
        (await db.InventoryTransactions.CountAsync()).Should().Be(0);
        var audit = await db.BusinessAuditEntries.SingleAsync(a => a.EntityType == "RepairOrder");
        audit.Action.Should().Be("NOT_FOUND");
        audit.PerformedBy.Should().Be(1);
    }

    [Fact]
    public async Task NotFoundTaskCannotChangeAnAlreadySubmittedOutboundReport()
    {
        await using var db = Database();
        await SeedNotFoundTask(db, "Inspected");

        var action = async () => await NotFoundHandler(db).Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "NOT_FOUND",
            Notes = "Original request"
        }), default);
        await action.Should().ThrowAsync<BusinessRuleException>();

        db.ChangeTracker.Clear();
        (await db.RepairOrders.SingleAsync()).Status.Should().Be("PENDING");
        (await db.OutboundOrderItems.SingleAsync()).Status.Should().BeNull();
        (await db.OutboundOrders.SingleAsync()).Revision.Should().Be(0);
    }

    [Fact]
    public async Task RepairHistoryKeepsOnlyMilestonesForTheSelectedRepairOrder()
    {
        await using var db = Database();
        await SeedNotFoundTask(db, "Picking");
        var location = await db.WarehouseLocations.SingleAsync();
        location.Zone = "Khu Mới";
        location.Aisle = "Dãy 04";
        location.Rack = "Ô 51";
        db.InventoryTransactions.Add(new InventoryTransaction
        {
            InstrumentId = 1,
            TransactionType = "Inbound",
            ToLocationId = 1,
            PerformedBy = 1,
            TransactionDate = DateTime.UtcNow.AddDays(-3),
            ReferenceType = "ReceivingRecord",
            ReferenceId = 12,
            Notes = "Nhập kho nguồn"
        });
        await Save(db);
        (await NotFoundHandler(db).Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "NOT_FOUND"
        }), default)).IsSuccess.Should().BeTrue();

        db.RepairOrders.Add(new RepairOrder { RepairOrderId = 2, InstrumentId = 1, TechnicianId = 1, Status = "COMPLETED" });
        db.RepairDetails.AddRange(
            new RepairDetail { RepairDetailId = 1, RepairOrderId = 1, Description = "Current report", Status = "COMPLETED" },
            new RepairDetail { RepairDetailId = 2, RepairOrderId = 2, Description = "Other report", Status = "COMPLETED" });
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "RepairOrder",
            EntityId = 2,
            Action = "RepairMaterialSupplement",
            PerformedBy = 1,
            AfterValue = "{}"
        });
        db.OutboundOrderItems.Add(new OutboundOrderItem
        {
            OutboundOrderItemId = 2,
            InstrumentId = 1,
            RepairOrderId = 2,
            FromLocationId = 1,
            OutboundOrder = new OutboundOrder { OutboundOrderId = 2, OrderCode = "OTHER-OUTBOUND", Status = "Assigned", CreatedBy = 1 }
        });
        await Save(db);

        var result = await new RepairHistoryReader(db).Read(1, default);

        result.Should().NotBeNull();
        result!.Instrument.Location.Should().Be("Khu Mới - Dãy 04 - Ô 51");
        result.Events.Should().OnlyContain(e => e.Reference!.StartsWith("Phiếu sửa chữa #1"));
        result.Events.Should().ContainSingle(e => e.Id == "repair-report-1");
        var missing = result.Events.Single(e => e.Id.StartsWith("repair-not-found-audit-"));
        missing.Actor.Should().Be("Tech");
        missing.FromLocation.Should().Be(result.Instrument.Location);
        missing.At.Should().Be((await db.BusinessAuditEntries.SingleAsync(a => a.Action == "NOT_FOUND")).OccurredAt);
        result.RelatedOrders.Should().ContainSingle().Which.OrderCode.Should().Be("NOT-FOUND-OUTBOUND");
        (await db.Instruments.SingleAsync()).Status.Should().Be("Reserved");
        (await db.InventoryTransactions.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task RepairHistoryRetainsMissingReportAfterCancellationAndDoesNotTreatDeadlineAsCompletion()
    {
        await using var db = Database();
        await SeedNotFoundTask(db, "Assigned");
        var order = await db.RepairOrders.SingleAsync();
        order.CompletionDate = DateTime.UtcNow.AddDays(5);
        await Save(db);
        (await NotFoundHandler(db).Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "NOT_FOUND"
        }), default)).IsSuccess.Should().BeTrue();
        order.Status = "CANCELLED";
        await Save(db);

        var history = await new RepairHistoryReader(db).Read(1, default);

        history!.Events.Should().ContainSingle(e => e.Id.StartsWith("repair-not-found-audit-"));
        history.Events.Should().NotContain(e => e.Action == "Hoàn thành sửa chữa");
    }

    [Fact]
    public async Task RepairHistoryDoesNotReturnDataForAnUnknownRepairOrder()
    {
        await using var db = Database();
        (await new RepairHistoryReader(db).Read(999, default)).Should().BeNull();
    }
}
