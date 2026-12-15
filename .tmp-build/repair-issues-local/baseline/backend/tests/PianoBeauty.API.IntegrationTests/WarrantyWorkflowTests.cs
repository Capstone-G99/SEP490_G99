using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Fact]
    public async Task WarrantyReportDeductsStockOnceAndKeepsRequestHistory()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivered");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        var instrument = dispatch.OutboundOrder.Items.Single().Instrument;
        instrument.WarrantyExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2));
        db.SpareParts.Add(new SparePart { SparePartId = 22, PartCode = "W-22", PartName = "Dây đàn", Unit = "Cái", StockQuantity = 5 });
        db.SparePartLots.Add(new SparePartLot { SparePartLotId = 22, SparePartId = 22, ContainerName = "Lô", ReceivedQuantity = 5, RemainingQuantity = 5 });
        await Save(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        (await sale.CreateWarranty(id, new(0, instrument.InstrumentId, 1, "Hỏng dây"), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear(); dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var requestId = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY")!["requests"]![0]!["id"]!.ToString();
        var technician = As(DispatchControllerFactory.Create(db, new Actor(1)), "TECHNICIAN");
        (await technician.ReportWarranty(id, requestId, new(1, "Repaired", [new(22, 2)]), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(3);
        (await db.SparePartLots.SingleAsync()).RemainingQuantity.Should().Be(3);
        (await technician.ReportWarranty(id, requestId, new(2, "Repaired", [new(22, 2)]), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(3);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task WarrantyCannotBeRequestedForExpiredOrReturnedInstrument(bool returned)
    {
        await using var db = Database(); var id = await SeedDispatch(db, "Delivered");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        var item = dispatch.OutboundOrder.Items.Single();
        item.Instrument.WarrantyExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(returned ? 1 : -2));
        if (returned) item.Notes = "[CUSTOMER_RETURN_RECEIVED]";
        await Save(db);
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
            .CreateWarranty(id, new(0, item.InstrumentId, 1, "Hỏng"), default)).Should().BeOfType<ConflictObjectResult>();
    }

    [Fact]
    public async Task UnrepairableWarrantyDoesNotRequireOrConsumeParts()
    {
        await using var db = Database(); var id = await SeedDispatch(db, "Delivered");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        var instrument = dispatch.OutboundOrder.Items.Single().Instrument;
        instrument.WarrantyExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)); await Save(db);
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
            .CreateWarranty(id, new(0, instrument.InstrumentId, 1, "Lỗi"), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear(); dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var requestId = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY")!["requests"]![0]!["id"]!.ToString();
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "TECHNICIAN")
            .ReportWarranty(id, requestId, new(1, "Unrepairable", []), default)).Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task OnlyAssignedTechnicianCanReportAndInsufficientStockDoesNotSave()
    {
        await using var db = Database(); var id = await SeedDispatch(db, "Delivered");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).SingleAsync();
        var instrument = dispatch.OutboundOrder.Items.Single().Instrument;
        instrument.WarrantyExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
        db.SpareParts.AddRange(
            new SparePart { SparePartId = 31, PartCode = "W-31", PartName = "Phím", Unit = "Cái", StockQuantity = 3 },
            new SparePart { SparePartId = 32, PartCode = "W-32", PartName = "Dây", Unit = "Cái", StockQuantity = 1 });
        await Save(db);
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
            .CreateWarranty(id, new(0, instrument.InstrumentId, 1, "Lỗi"), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear(); dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var requestId = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY")!["requests"]![0]!["id"]!.ToString();
        (await As(DispatchControllerFactory.Create(db, new Actor(2)), "TECHNICIAN")
            .ReportWarranty(id, requestId, new(1, "Unrepairable", []), default)).Should().BeOfType<ForbidResult>();
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "TECHNICIAN")
            .ReportWarranty(id, requestId, new(1, "Repaired", [new(31, 1), new(32, 2)]), default)).Should().BeOfType<ConflictObjectResult>();
        db.ChangeTracker.Clear();
        (await db.SpareParts.SingleAsync(p => p.SparePartId == 31)).StockQuantity.Should().Be(3);
        (await db.SpareParts.SingleAsync(p => p.SparePartId == 32)).StockQuantity.Should().Be(1);
        dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY")!["requests"]![0]!["status"]!.ToString().Should().Be("Assigned");
    }
}
