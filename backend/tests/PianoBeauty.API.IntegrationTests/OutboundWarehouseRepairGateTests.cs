using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public class OutboundWarehouseRepairGateTests
{
    private sealed class Actor : ICurrentUserService
    {
        public long? UserId => 7;
        public bool IsAuthenticated => true;
    }

    [Theory]
    [InlineData("PENDING")]
    [InlineData("INSPECTING")]
    [InlineData("IN_PROGRESS")]
    [InlineData("PENDING_QA")]
    public async Task WarehouseStaffCannotPickBeforeRepairCompleted(string repairStatus)
    {
        await using var db = new PianoBeautyDbContext(new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var role = new Role { RoleId = 5, RoleCode = "WAREHOUSE_STAFF", RoleName = "Staff" };
        db.Users.Add(new User { UserId = 7, Username = "staff", FullName = "Staff", PasswordHash = "hash", Role = role, IsActive = true });
        var instrument = new Instrument { InstrumentId = 1, InventoryNumber = "I1", Condition = "Used", Status = "Out-for-repair" };
        var repair = new RepairOrder { RepairOrderId = 11, Instrument = instrument, Status = repairStatus };
        var item = new OutboundOrderItem { OutboundOrderItemId = 21, Instrument = instrument, RepairOrderId = 11 };
        var order = new OutboundOrder { OutboundOrderId = 31, OrderCode = "OUT-31", Status = "Picking", CreatedBy = 7, AssignedTo = 7, Items = [item] };
        db.AddRange(repair, order);
        await db.SaveChangesAsync();
        var handler = new UpdateOutboundOrderCommandHandler(new UnitOfWork(db), new Actor(), new UserRepository(db));
        var result = await handler.Handle(new(order.OutboundOrderId, new UpdateOutboundOrderDto
        {
            OrderCode = order.OrderCode,
            Status = "Picking",
            Items = [new UpdateOutboundOrderItemDto { OutboundOrderItemId = item.OutboundOrderItemId, Status = "pass" }]
        }), default);
        Assert.Equal(409, result.StatusCode);
        Assert.Null(item.Status);
        Assert.Equal("Out-for-repair", instrument.Status);
        Assert.Empty(db.InventoryTransactions);
    }
}
