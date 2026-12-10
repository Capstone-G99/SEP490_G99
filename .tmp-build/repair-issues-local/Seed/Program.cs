using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Identity;
using PianoBeauty.Infrastructure.Persistence;

var services = new ServiceCollection();
var database = args.FirstOrDefault() ?? "pmims_repair_web";
if (database is not ("pmims_repair_web" or "pmims_repair_migration")) throw new ArgumentException(nameof(database));
var connection = $"Server=127.0.0.1;Port=33309;Database={database};User Id=root;SslMode=None;AllowPublicKeyRetrieval=true";
services.AddDbContext<PianoBeautyDbContext>(options => options.UseMySql(connection, new MySqlServerVersion(new Version(8,0,46))));
services.AddScoped<IPasswordHasher, BCryptPasswordHasher>();
await using var provider = services.BuildServiceProvider();
using var scope = provider.CreateScope();
var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
if (database == "pmims_repair_web") await db.Database.EnsureCreatedAsync();
await DevelopmentDataSeeder.SeedAsync(provider);
var tech = await db.Users.SingleAsync(u => u.Username == "technician");
var sale = await db.Users.SingleAsync(u => u.Username == "sale");
var model = await db.InstrumentModels.FirstAsync();
var location = await db.WarehouseLocations.FirstAsync(l => l.LocationType == "INSTRUMENT");
var partLocation = await db.WarehouseLocations.FirstAsync(l => l.LocationType == "SPARE_PART");
var now = DateTime.UtcNow;
var part = new SparePart { PartCode = "LK-E2E", PartName = "Linh kiện kiểm thử phiếu xuất", Unit = "Cái",
    UnitPrice = 20000, StockQuantity = 20, LocationId = partLocation.LocationId, CreatedAt = now, UpdatedAt = now };
var lot = new SparePartLot { SparePart = part, ContainerName = "E2E-BOX", LocationId = partLocation.LocationId,
    UnitCost = 20000, ReceivedAt = now, ReceivedQuantity = 20, RemainingQuantity = 20 };
db.SparePartLots.Add(lot);
Instrument Instrument(string key, string status, bool warranty = false) => new()
{
    InventoryNumber = $"E2E-{key}", SerialNumber = $"E2E-{key}", InstrumentTypeId = model.InstrumentTypeId,
    ModelId = model.ModelId, Condition = "Used", Status = status, LocationId = location.LocationId,
    WarrantyExpirationDate = warranty ? DateOnly.FromDateTime(now.AddYears(1)) : null, CreatedAt = now, UpdatedAt = now
};
var repairs = new List<RepairDetail>();
foreach (var key in new[] { "OWNER", "OUTBOUND" })
{
    var instrument = Instrument(key,"Under-repair");
    var order = new RepairOrder { Instrument = instrument, TechnicianId = tech.UserId, Status = "APPROVED", CreatedAt = now, UpdatedAt = now };
    var detail = new RepairDetail { RepairOrder = order, RepairType = "REPAIRABLE", Description = $"Kiểm thử {key}",
        Status = "APPROVED", CreatedAt = now, UpdatedAt = now };
    db.RepairParts.Add(new RepairPart { RepairDetail = detail, SparePart = part, PartName = part.PartName,
        Quantity = 2, UnitCost = part.UnitPrice, TotalCost = 2 * part.UnitPrice, CreatedAt = now, UpdatedAt = now });
    repairs.Add(detail);
    if (key == "OUTBOUND") db.OutboundOrders.Add(new OutboundOrder { OrderCode = "E2E-REPAIR-OUT", Status = "Assigned",
        CreatedBy = sale.UserId, OutboundDate = now, CreatedAt = now, UpdatedAt = now,
        Items = [new() { Instrument = instrument, RepairOrder = order, FromLocationId = location.LocationId }] });
}
var dispatches = new List<DispatchOrder>();
foreach (var warranty in new [] {false,true})
{
    var key = warranty ? "WARRANTY" : "ONSITE";
    var instrument = Instrument(key, warranty ? "Sold" : "Dispatching", warranty);
    var outbound = new OutboundOrder { OrderCode = $"E2E-{key}", Status = warranty ? "Completed" : "Dispatched",
        CreatedBy = sale.UserId, OutboundDate = now, CreatedAt = now, UpdatedAt = now,
        WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{now.AddHours(-1):O}\"}}:DELIVERY_INFO]",
        Items = [new() { Instrument = instrument, FromLocationId = location.LocationId, WasIssued = true, Status = "pass", IssuedCondition = "Used" }] };
    var dispatch = new DispatchOrder { OutboundOrder = outbound, Status = warranty ? "Delivered" : "Delivering",
        PaymentStatus = "Paid", CreatedAt = now, UpdatedAt = now };
    db.DispatchOrders.Add(dispatch);
    dispatches.Add(dispatch);
}
await db.SaveChangesAsync();
if (database == "pmims_repair_web")
{
    foreach(var detail in repairs)
        await WorkshopSparePartIssues.GetLineAsync(db, await db.RepairParts.SingleAsync(p => p.RepairDetailId == detail.RepairDetailId), sale.UserId, default);
    await db.SaveChangesAsync();
}
Console.WriteLine(JsonSerializer.Serialize(new { part.SparePartId, lot.SparePartLotId, TechnicianId = tech.UserId,
    Repairs = repairs.Select(r => new { r.RepairDetailId, r.RepairOrderId, r.RepairOrder.InstrumentId }),
    Dispatches = dispatches.Select(d => new { d.DispatchOrderId, d.OutboundOrderId, d.Status, InstrumentId = d.OutboundOrder.Items.Single().InstrumentId }) }));
