using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData(true, false, "CANCELLED")]
    [InlineData(true, true, "APPROVED")]
    [InlineData(false, false, "APPROVED")]
    public async Task DetachedRepairIsRecoveredUsingItsRecordedHandover(bool needsParts, bool received, string expected)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var repair = await db.RepairOrders.SingleAsync();
        repair.Instrument.LocationId = 1;
        repair.IsMaterialsIssued = received;
        repair.Notes = "Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao BG-20261104-7687.";
        if (!needsParts)
            db.RepairParts.RemoveRange(db.RepairParts);
        var outbound = new OutboundOrder { OutboundOrderId = 1, OrderCode = "OUT-1", Status = "Assigned", CreatedBy = 1 };
        db.Add(new OrderHandover
        {
            HandoverCode = "BG-20261104-7687",
            CustomerName = "Customer",
            SaleStaffId = 1,
            Status = "WAITING_PICKING",
            OutboundOrder = outbound
        });
        await Save(db);
        var recovery = new DetachedRepairRecovery(db, new RepairPartRepository(db));

        (await recovery.RunAsync()).Should().Be(1);
        repair.Status.Should().Be(expected);
        repair.Notes.Should().Contain("[REPAIR_SOURCE_CANCELLED]");
        var row = await db.OutboundOrderItems.SingleAsync();
        row.RepairOrderId.Should().Be(repair.RepairOrderId);
        row.OutboundOrderId.Should().Be(outbound.OutboundOrderId);
        row.Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
        row.WasIssued.Should().BeFalse();
        (await recovery.RunAsync()).Should().Be(0);
        (await db.OutboundOrderItems.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task RecoveryDoesNotCancelAnInstrumentSaleAddedBack()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var repair = await db.RepairOrders.SingleAsync();
        repair.Notes = "Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao BG-1.";
        db.Add(new OrderHandover
        {
            HandoverCode = "BG-1",
            CustomerName = "Customer",
            SaleStaffId = 1,
            Status = "WAITING_PICKING",
            OutboundOrder = new OutboundOrder { OrderCode = "OUT-1", CreatedBy = 1 },
            Items = [new() { InstrumentId = repair.InstrumentId, Quantity = 1 }]
        });
        await Save(db);

        (await new DetachedRepairRecovery(db, new RepairPartRepository(db)).RunAsync()).Should().Be(0);
        repair.Status.Should().Be("APPROVED");
    }
}
