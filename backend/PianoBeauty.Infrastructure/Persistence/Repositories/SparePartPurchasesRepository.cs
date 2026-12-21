using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SparePartPurchases;
using System.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class SparePartPurchasesRepository(PianoBeautyDbContext db, ICurrentUserService actor) : ISparePartPurchasesRepository
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static string Key(string? value)
    {
        return Regex.Replace(value?.Trim().ToUpperInvariant() ?? "", @"\s+", " ");
    }
    private static bool IsAccessoryStorage(WarehouseLocation location)
    {
        var text = Key(string.Join(' ', location.Zone, location.LocationName, location.Description, location.LocationCode));
        return Key(location.LocationType) == "ACCESSORY" || text.Contains("PHỤ KIỆN") || text.Contains("ACCESSORY")
            || Regex.IsMatch(Key(location.LocationCode), @"^PK(?:-|\b)");
    }
    private static bool IsSparePartStorage(WarehouseLocation location)
    {
        var text = Key(string.Join(' ', location.Zone, location.LocationName, location.Description));
        var code = Key(location.LocationCode);
        return Key(location.LocationType) == "SPARE_PART" || text.Contains("LINH KIỆN") || text.Contains("SPARE")
            || Regex.IsMatch(code, @"^(?:LK|SP)-");
    }
    private static string BaseCode(SparePart part)
    {
        var match = Regex.Match(part.Description ?? "", @"Mã linh kiện gốc:\s*([^|\n\r]+)", RegexOptions.IgnoreCase);
        return Key(match.Success ? match.Groups[1].Value : Regex.Replace(part.PartCode, @"-\d+$", ""));
    }
    private static string BaseName(SparePart part)
    {
        return Key(Regex.Replace(part.PartName, @"\s*\([^)]*-\d+\)$", ""));
    }
    private static bool SameType(SparePart a, SparePart b)
    {
        return a.SparePartId == b.SparePartId ||
        (BaseCode(a) == BaseCode(b) && BaseName(a) == BaseName(b) && Key(a.Unit) == Key(b.Unit) && Key(a.Category) == Key(b.Category));
    }
    private static object View(SparePartPurchaseReceipt receipt)
    {
        return new
        {
            receipt.Id,
            receipt.ReceiptCode,
            receipt.SourceName,
            receipt.OrderReference,
            receipt.ReceivedAt,
            receipt.CreatedAt,
            receipt.CreatedBy,
            receipt.GoodsTotal,
            receipt.ShippingCost,
            receipt.TotalCost,
            Status = "Completed",
            Details = JsonSerializer.Deserialize<ReceiptDetails>(receipt.DetailsJson, Json)
        };
    }
    private OperationOutcome Error(int status, string message)
    {
        return OperationOutcome.WithBody(status, new
        {
            error = new
            {
                message
            }
        });
    }

    public async Task<OperationOutcome> ListAsync(CancellationToken ct, long? receiptId = null)
    {
        var receipts = await db.SparePartPurchaseReceipts
            .AsNoTracking()
            .Where(r => !receiptId.HasValue || r.Id == receiptId)
            .OrderByDescending(r => r.CreatedAt)
            .Take(200)
            .ToListAsync(ct);
        return OperationOutcome.Success(receipts.Select(View));
    }

    public async Task<OperationOutcome> CountAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(new
        {
            Total = await db.SparePartPurchaseReceipts.CountAsync(ct)
        });
    }

    public async Task<OperationOutcome> LotsAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.SparePartLots
            .AsNoTracking()
            .Where(l => l.RemainingQuantity > 0)
                .OrderBy(l => l.ReceivedAt)
                .Select(l => new
            {
                l.SparePartLotId,
                l.SparePartId,
                BoxCode = l.ContainerName,
                l.ReceivedQuantity,
                l.RemainingQuantity,
                l.LocationId,
                l.UnitCost,
                l.ReceivedAt
            })
                .ToListAsync(ct));
    }

    public async Task<OperationOutcome> ReceiveAsync(PurchaseInput input, CancellationToken ct)
    {
        if (actor.UserId is null)
        {
            return OperationOutcome.Unauthenticated();
        }

        if (!Guid.TryParse(input.RequestId, out _) || string.IsNullOrWhiteSpace(input.SourceName) || input.SourceName.Length > 255
                    || input.OrderReference?.Length > 255 || input.Notes?.Length > 2000 || input.ReceivedAt == default)
        {
            return Error(400, "Cần mã yêu cầu hợp lệ, nguồn mua và ngày nhận hàng.");
        }
        // Receipt dates are entered in Vietnam time, even when the API runs in UTC.
        if (input.ReceivedAt.ToUniversalTime().AddHours(7).Date > DateTime.UtcNow.AddHours(7).Date)
        {
            return Error(400, "Ngày nhập kho không được nằm trong tương lai.");
        }

        if (input.ShippingCost < 0 || input.ShippingCost > 1_000_000_000_000m || decimal.Round(input.ShippingCost, 2) != input.ShippingCost)
        {
            return Error(400, "Phí ship không hợp lệ.");
        }

        if (input.Lines is null || input.Lines.Count is < 1 or > 50 || input.Lines.Any(l => l.Boxes is null || l.Boxes.Count is < 1 or > 200
                    || l.Boxes.Any(b => b.Quantity is < 1 or > 1_000_000 || b.PurchasePrice < 0 || b.PurchasePrice > 1_000_000_000_000m
                        || decimal.Round(b.PurchasePrice, 2) != b.PurchasePrice || b.LocationId <= 0)))
        {
            return Error(400, "Mỗi loại cần ít nhất một thùng, số lượng nguyên dương, kệ và giá nhập thùng hợp lệ.");
        }

        if (input.Lines.Sum(l => l.Boxes.Sum(b => (long)b.Quantity)) > int.MaxValue)
        {
            return Error(400, "Tổng số lượng nhập quá lớn.");
        }

        if (input.Lines.Sum(l => l.Boxes.Sum(b => b.PurchasePrice)) + input.ShippingCost >= 10_000_000_000_000_000m)
        {
            return Error(400, "Tổng giá trị phiếu vượt giới hạn.");
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(input, Json))));
        OperationOutcome? response = null;
        try
        {
            await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                // Serializable prevents a receipt racing another receipt/stock
                // issue from calculating its average using an outdated balance.
                await using var tx = db.Database.IsRelational()
                    ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
                var prior = await db.SparePartPurchaseReceipts.SingleOrDefaultAsync(r => r.RequestId == input.RequestId, ct);
                if (prior is not null)
                {
                    response = prior.RequestHash == hash ? OperationOutcome.Success(View(prior)) : Error(409, "Mã yêu cầu đã dùng cho một phiếu khác.");
                    return;
                }
                var locationIds = input.Lines
                    .SelectMany(l => l.Boxes)
                    .Select(b => b.LocationId)
                    .Distinct()
                    .ToList();
                var locations = await db.WarehouseLocations
                    .Where(l => locationIds.Contains(l.LocationId) && l.IsActive)
                    .ToDictionaryAsync(l => l.LocationId, ct);
                if (locations.Count != locationIds.Count)
                {
                    throw new BusinessRuleException("Vị trí lưu kho không tồn tại hoặc đã ngừng hoạt động.");
                }

                foreach (var line in input.Lines)
                {
                    var accessoryLine = Key(line.ItemType) == "ACCESSORY";
                    if (line.Boxes.Any(box => accessoryLine ? !IsAccessoryStorage(locations[box.LocationId]) : !IsSparePartStorage(locations[box.LocationId])))
                    {
                        throw new BusinessRuleException(accessoryLine ? "Phụ kiện phải được nhập vào vị trí phụ kiện." : "Linh kiện phải được nhập vào kệ linh kiện.");
                    }
                }
                var parts = await db.SpareParts.ToListAsync(ct);
                var resolved = new List<(SparePart Part, List<BoxInput> Boxes)>();
                foreach (var line in input.Lines.Where(line => Key(line.ItemType) != "ACCESSORY"))
                {
                    SparePart? part;
                    if (line.SparePartId.HasValue)
                    {
                        part = parts.FirstOrDefault(p => p.SparePartId == line.SparePartId.Value);
                        if (part is null)
                        {
                            throw new BusinessRuleException("Linh kiện được chọn không còn tồn tại. Vui lòng tải lại danh mục.");
                        }
                    }
                    else
                    {
                        if (string.IsNullOrWhiteSpace(line.PartName) || line.PartName.Length > 200 || string.IsNullOrWhiteSpace(line.Unit)
                            || line.Unit.Length > 30 || line.Category?.Length > 100)
                        {
                            throw new BusinessRuleException("Linh kiện mới cần tên, đơn vị tính và phân loại hợp lệ.");
                        }

                        part = parts.FirstOrDefault(p => BaseName(p) == Key(line.PartName) && Key(p.Unit) == Key(line.Unit) && Key(p.Category) == Key(line.Category));
                        if (part is null)
                        {
                            part = new SparePart
                            {
                                PartCode = "LK" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant(),
                                PartName = line.PartName.Trim(),
                                Unit = line.Unit.Trim(),
                                Category = line.Category?.Trim(),
                                MinStockThreshold = 5,
                                CreatedAt = DateTime.UtcNow,
                                UpdatedAt = DateTime.UtcNow
                            };
                            db.SpareParts.Add(part);
                            await db.SaveChangesAsync(ct);
                            parts.Add(part);
                        }
                    }
                    var group = resolved.FindIndex(g => SameType(g.Part, part));
                    if (group >= 0)
                    {
                        resolved[group].Boxes.AddRange(line.Boxes);
                    }
                    else
                    {
                        resolved.Add((part, [.. line.Boxes]));
                    }
                }
                var accessoryLines = input.Lines.Where(line => Key(line.ItemType) == "ACCESSORY").ToList();
                var accessories = await db.Accessories.ToListAsync(ct);
                var resolvedAccessories = new List<(Accessory Accessory, List<BoxInput> Boxes)>();
                foreach (var line in accessoryLines)
                {
                    Accessory? accessory;
                    if (line.AccessoryId.HasValue)
                    {
                        accessory = accessories.FirstOrDefault(item => item.AccessoryId == line.AccessoryId.Value);
                        if (accessory is null)
                        {
                            throw new BusinessRuleException("Phụ kiện được chọn không còn tồn tại. Vui lòng tải lại danh mục.");
                        }
                    }
                    else
                    {
                        if (string.IsNullOrWhiteSpace(line.PartName) || line.PartName.Length > 200 || string.IsNullOrWhiteSpace(line.Unit)
                            || line.Unit.Length > 30 || line.Category?.Length > 100)
                        {
                            throw new BusinessRuleException("Phụ kiện mới cần tên, đơn vị tính và phân loại hợp lệ.");
                        }

                        accessory = accessories.FirstOrDefault(item => Key(item.AccessoryName) == Key(line.PartName)
                                                    && Key(item.Unit) == Key(line.Unit) && Key(item.Category) == Key(line.Category));
                        if (accessory is null)
                        {
                            accessory = new Accessory
                            {
                                AccessoryCode = AccessoryCodeAllocator.TemporaryPrefix + Guid.NewGuid().ToString("N"),
                                AccessoryName = line.PartName.Trim(),
                                Category = line.Category?.Trim(),
                                Unit = line.Unit.Trim(),
                                StockQuantity = 0,
                                PurchasePrice = 0,
                                UnitPrice = 0,
                                CreatedAt = DateTime.UtcNow,
                                UpdatedAt = DateTime.UtcNow
                            };
                            db.Accessories.Add(accessory);
                            await db.SaveChangesAsync(ct);
                            await AccessoryCodeAllocator.AssignAsync(db, accessory, ct);
                            await db.SaveChangesAsync(ct);
                            accessories.Add(accessory);
                        }
                    }
                    var group = resolvedAccessories.FindIndex(item => item.Accessory.AccessoryId == accessory.AccessoryId);
                    if (group >= 0)
                    {
                        resolvedAccessories[group].Boxes.AddRange(line.Boxes);
                    }
                    else
                    {
                        resolvedAccessories.Add((accessory, [.. line.Boxes]));
                    }
                }
                var shipping = SparePartPurchaseCosting.AllocateShipping(input.ShippingCost, resolved.Count + resolvedAccessories.Count);
                var receipt = new SparePartPurchaseReceipt
                {
                    RequestId = input.RequestId,
                    RequestHash = hash,
                    ReceiptCode = Guid.NewGuid().ToString("N"),
                    SourceName = input.SourceName.Trim(),
                    OrderReference = input.OrderReference?.Trim(),
                    ReceivedAt = input.ReceivedAt,
                    CreatedAt = DateTime.UtcNow,
                    CreatedBy = actor.UserId.Value,
                    ShippingCost = input.ShippingCost
                };
                db.SparePartPurchaseReceipts.Add(receipt);
                await db.SaveChangesAsync(ct);
                var sequence = receipt.Id;
                var prefix = resolved.Count == 0 ? "PN-PK" : "PN-LK";
                var code = $"{prefix}-{sequence:D4}";
                while (await db.SparePartPurchaseReceipts.AnyAsync(existing => existing.Id != receipt.Id && existing.ReceiptCode == code, ct))
                {
                    code = $"{prefix}-{++sequence:D4}";
                }

                receipt.ReceiptCode = code;
                var snapshots = new List<LineSnapshot>();
                for (var index = 0; index < resolved.Count; index++)
                {
                    var (part, boxes) = resolved[index];
                    var sameParts = parts.Where(p => SameType(p, part)).ToList();
                    var ids = sameParts.Select(p => p.SparePartId).ToList();
                    var lots = await db.SparePartLots
                        .Where(l => ids.Contains(l.SparePartId) && l.RemainingQuantity > 0)
                        .ToListAsync(ct);
                    var stock = checked((int)sameParts.Sum(p => (long)p.StockQuantity));
                    decimal stockValue = 0;
                    foreach (var oldPart in sameParts)
                    {
                        var partLots = lots.Where(l => l.SparePartId == oldPart.SparePartId).ToList();
                        var untracked = oldPart.StockQuantity - partLots.Sum(l => l.RemainingQuantity);
                        if (untracked < 0)
                        {
                            throw new BusinessRuleException("Tồn thùng và tồn linh kiện không khớp. Cần kiểm tra lại trước khi nhập.");
                        }

                        stockValue += partLots.Sum(l => l.RemainingQuantity * l.UnitCost) + untracked * oldPart.UnitPrice;
                        if (untracked > 0)
                        {
                            var legacy = new SparePartLot
                            {
                                SparePartId = oldPart.SparePartId,
                                ContainerName = "Tồn trước " + oldPart.PartCode,
                                ReceivedQuantity = untracked,
                                RemainingQuantity = untracked,
                                UnitCost = oldPart.UnitPrice,
                                LocationId = oldPart.LocationId,
                                ReceivedAt = oldPart.CreatedAt
                            };
                            db.SparePartLots.Add(legacy);
                            lots.Add(legacy);
                        }
                    }
                    var quantity = boxes.Sum(b => b.Quantity);
                    var goods = boxes.Sum(b => b.PurchasePrice);
                    var average = SparePartPurchaseCosting.Average(stock, stockValue, quantity, goods, shipping[index]);
                    // Only stock still on hand is revalued. Already issued repair
                    // allocations keep their recorded cost and are never rewritten.
                    foreach (var lot in lots)
                    {
                        lot.UnitCost = average;
                        lot.Revision++;
                    }
                    foreach (var oldPart in sameParts)
                    {
                        oldPart.UnitPrice = average;
                        oldPart.UpdatedAt = DateTime.UtcNow;
                    }
                    part.StockQuantity = checked(part.StockQuantity + quantity);
                    part.LocationId ??= boxes[0].LocationId;
                    var boxSnapshots = new List<BoxSnapshot>();
                    for (var b = 0; b < boxes.Count; b++)
                    {
                        var box = boxes[b];
                        var location = locations[box.LocationId];
                        var boxCode = code + "-" + (index + 1) + "-B" + (b + 1);
                        db.SparePartLots.Add(new SparePartLot
                        {
                            SparePartId = part.SparePartId,
                            ContainerName = boxCode,
                            ReceivedQuantity = box.Quantity,
                            RemainingQuantity = box.Quantity,
                            UnitCost = average,
                            LocationId = box.LocationId,
                            ReceivedAt = input.ReceivedAt
                        });
                        boxSnapshots.Add(new(
                            boxCode,
                            box.Quantity,
                            box.PurchasePrice,
                            box.LocationId,
                            location.Zone + " › " + location.Aisle + " › " + location.Rack + " (" + location.LocationCode + ")"));
                    }
                    snapshots.Add(new(
                        part.SparePartId,
                        part.PartCode,
                        part.PartName,
                        part.Unit,
                        stock,
                        stockValue,
                        quantity,
                        goods,
                        shipping[index],
                            Math.Round((goods + shipping[index]) / quantity, 2, MidpointRounding.AwayFromZero),
                            average,
                            stock + quantity,
                            boxSnapshots));
                }
                for (var index = 0; index < resolvedAccessories.Count; index++)
                {
                    var (accessory, entries) = resolvedAccessories[index];
                    var shippingIndex = resolved.Count + index;
                    var quantity = entries.Sum(entry => entry.Quantity);
                    var goods = entries.Sum(entry => entry.PurchasePrice);
                    var previousQuantity = accessory.StockQuantity;
                    var previousValue = previousQuantity * accessory.PurchasePrice;
                    var average = SparePartPurchaseCosting.Average(previousQuantity, previousValue, quantity, goods, shipping[shippingIndex]);
                    accessory.StockQuantity = checked(previousQuantity + quantity);
                    accessory.PurchasePrice = average;
                    accessory.LocationId = entries[0].LocationId;
                    accessory.UpdatedAt = DateTime.UtcNow;
                    var entrySnapshots = entries
                        .Select((entry, entryIndex) =>
                    {
                        var location = locations[entry.LocationId];
                        return new BoxSnapshot(
                            code + "-PK" + (index + 1) + "-L" + (entryIndex + 1),
                            entry.Quantity,
                            entry.PurchasePrice,
                                entry.LocationId,
                                location.Zone + " › " + location.Aisle + " › " + location.Rack + " (" + location.LocationCode + ")");
                    })
                        .ToList();
                    snapshots.Add(new(
                        0,
                        accessory.AccessoryCode,
                        accessory.AccessoryName,
                        accessory.Unit,
                        previousQuantity,
                        previousValue,
                            quantity,
                            goods,
                            shipping[shippingIndex],
                        Math.Round((goods + shipping[shippingIndex]) / quantity, 2, MidpointRounding.AwayFromZero),
                            average,
                        previousQuantity + quantity,
                            entrySnapshots,
                            "ACCESSORY",
                            accessory.AccessoryId));
                }
                receipt.GoodsTotal = snapshots.Sum(line => line.GoodsAmount);
                receipt.TotalCost = receipt.GoodsTotal + input.ShippingCost;
                receipt.DetailsJson = JsonSerializer.Serialize(new ReceiptDetails(input.Notes, snapshots), Json);
                await db.SaveChangesAsync(ct);
                if (tx is not null)
                {
                    await tx.CommitAsync(ct);
                }

                response = OperationOutcome.Success(View(receipt));
            });
        }
        catch (BusinessRuleException ex) { return Error(409, ex.Message); }
        catch (OverflowException) { return Error(400, "Số lượng hoặc giá trị nhập kho vượt giới hạn."); }
        return response!;
    }
}
