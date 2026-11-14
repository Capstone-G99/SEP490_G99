using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

internal static class RepairTestData
{
    internal static RepairOrder Order(long id = 1) => new()
    {
        RepairOrderId = id,
        InstrumentId = 10,
        TechnicianId = 20,
        Status = "PENDING",
        Instrument = new Instrument { InstrumentId = 10, InventoryNumber = "INV-10", Condition = "Used" },
        Technician = new User { UserId = 20, Username = "tech", FullName = "Technician" }
    };

    internal static RepairDetail Detail(long id, RepairOrder? order = null, string description = "Repair")
    {
        order ??= Order();
        return new RepairDetail
        {
            RepairDetailId = id,
            RepairOrderId = order.RepairOrderId,
            RepairOrder = order,
            Description = description,
            Status = "PENDING"
        };
    }

    internal static RepairPart Part(long id, RepairDetail? detail = null)
    {
        detail ??= Detail(1);
        return new RepairPart
        {
            RepairPartId = id,
            RepairDetailId = detail.RepairDetailId,
            RepairDetail = detail,
            PartName = "Felt",
            Quantity = 2,
            UnitCost = 100,
            TotalCost = 200
        };
    }
}
