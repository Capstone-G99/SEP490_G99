using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData("COMPLETED", false, "Picking")]
    [InlineData("CANCELLED", false, "Picking")]
    [InlineData("IN_PROGRESS", false, "Picking")]
    [InlineData("COMPLETED", true, "Assigned")]
    public async Task PickingRecoveryIgnoresRemovedRepairsAndKeepsActiveRepairsBlocking(
        string removedStatus, bool activeRepair, string expected)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var removedRepair = await db.RepairOrders.SingleAsync();
        removedRepair.Status = removedStatus;
        var newPiano = new Instrument
        {
            InstrumentId = 2,
            ModelId = 1,
            InstrumentTypeId = 1,
            InventoryNumber = "NEW-PIANO",
            Condition = "New",
            Status = "Reserved",
            LocationId = 1
        };
        db.Add(newPiano);
        if (activeRepair)
            db.Add(new RepairOrder { RepairOrderId = 2, InstrumentId = 2, TechnicianId = 1, Status = "APPROVED" });
        var outbound = new OutboundOrder
        {
            OrderCode = "OUT-74",
            Status = "Assigned",
            CreatedBy = 1,
            Items = [new() { InstrumentId = 1, RepairOrderId = 1, FromLocationId = 1, Notes = "[REMOVED_FROM_HANDOVER]" },
                new() { InstrumentId = 2, FromLocationId = 1, RepairOrderId = activeRepair ? 2 : null }]
        };
        var handover = new OrderHandover
        {
            HandoverCode = "BG-74",
            CustomerName = "Customer",
            SaleStaffId = 1,
            OutboundOrder = outbound,
            Status = "WAITING_PICKING"
        };
        db.Add(handover);
        await Save(db);
        var recovery = new OutboundPickingRecovery(db);

        (await recovery.RunAsync()).Should().Be(expected == "Picking" ? 1 : 0);
        outbound.Status.Should().Be(expected);
        if (expected == "Picking")
            handover.Status.Should().Be("PICKING");
        outbound.Items.Single(item => item.InstrumentId == 2).Status.Should().BeNull();
        (await recovery.RunAsync()).Should().Be(0);
    }
}
