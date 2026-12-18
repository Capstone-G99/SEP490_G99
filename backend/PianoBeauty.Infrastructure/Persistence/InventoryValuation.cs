using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InventoryValuation
{
    public static async Task<decimal> SpentRepairCostAsync(PianoBeautyDbContext db, long instrumentId, CancellationToken ct)
    {
        var materialCost = await db.RepairMaterialAllocations
            .Where(a => a.RepairPart.RepairDetail.RepairOrder.InstrumentId == instrumentId)
            .SumAsync(a => (decimal?)((a.UsedQuantity ?? 0) * a.UnitCost), ct) ?? 0;
        var legacy = await db.RepairParts
            .Where(p => p.RepairDetail.RepairOrder.InstrumentId == instrumentId && p.RepairDetail.RepairOrder.Status == "COMPLETED"
            && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                .SumAsync(p => (decimal?)p.TotalCost, ct) ?? 0;
        return materialCost + legacy;
    }

    public static async Task RecalculateCostAsync(PianoBeautyDbContext db, long instrumentId, CancellationToken ct)
    {
        var instrument = await db.Instruments.SingleAsync(i => i.InstrumentId == instrumentId, ct);
        instrument.CurrentCostPrice = instrument.PurchasePrice + instrument.CostBasisAdjustment + await SpentRepairCostAsync(db, instrumentId, ct);
        instrument.UpdatedAt = DateTime.UtcNow;
    }
    public static async Task AssignVersionAsync(PianoBeautyDbContext db, Instrument instrument, CancellationToken ct)
    {
        instrument.Condition = InventoryLifecycle.NormalizeCondition(instrument.Condition);
        if (instrument.IsSurplus)
        {
            instrument.PurchasePrice = 0;
        }

        instrument.InstrumentPriceVersionId = null;
        instrument.PriceVersion = null;
        await Task.CompletedTask;
    }

    public static async Task CreateReceivedLotsAsync(PianoBeautyDbContext db, ReceivingRecord record, CancellationToken ct)
    {
        var receivingEntryIds = record.QuantityEntries
            .Select(e => e.ReceivingQuantityEntryId)
            .ToList();
        var existingLotEntryIds = await db.SparePartLots
            .Where(l => l.ReceivingQuantityEntryId != null && receivingEntryIds.Contains(l.ReceivingQuantityEntryId.Value))
            .Select(l => l.ReceivingQuantityEntryId!.Value)
            .ToListAsync(ct);

        if (existingLotEntryIds.Count > 0 && existingLotEntryIds.Count == record.QuantityEntries.Count)
        {
            return;
        }

        var allSpareParts = await db.SpareParts.ToListAsync(ct);
        var partByName = allSpareParts
            .GroupBy(p => p.PartName.Trim().ToLower())
            .ToDictionary(g => g.Key, g => g.First());
        var partByCode = allSpareParts
            .GroupBy(p => p.PartCode.Trim().ToLower())
            .ToDictionary(g => g.Key, g => g.First());

        // Theo dõi số lượng đã phân bổ vào PO cho từng BatchItem để nhận diện các thùng nhập thừa vượt quá PO
        var cumulativeByBatchItem = new Dictionary<long, int>();
        var orderedByBatchItem = record.Batch?.BatchItems
            .Where(i => i.IsSparePart)
            .ToDictionary(i => i.BatchItemId, i => i.Quantity) ?? new Dictionary<long, int>();

        foreach (var entry in record.QuantityEntries.OrderBy(e => e.ReceivingQuantityEntryId))
        {
            if (existingLotEntryIds.Contains(entry.ReceivingQuantityEntryId))
            {
                continue;
            }

            // 1. Entry có liên kết BatchItem trong PO
            if (entry.BatchItemId.HasValue)
            {
                var item = record.Batch?.BatchItems.FirstOrDefault(i => i.BatchItemId == entry.BatchItemId.Value && i.IsSparePart);
                if (item?.SparePartId != null)
                {
                    var orderedQty = orderedByBatchItem.GetValueOrDefault(item.BatchItemId, item.Quantity);
                    var currentCum = cumulativeByBatchItem.GetValueOrDefault(item.BatchItemId, 0);

                    if (currentCum >= orderedQty)
                    {
                        // Toàn bộ thùng này là hàng thừa ngoài PO -> Giá 0 VNĐ
                        entry.PurchaseUnitPrice = 0;
                        db.SparePartLots.Add(new SparePartLot
                        {
                            SparePartId = item.SparePartId.Value,
                            ReceivingQuantityEntryId = entry.ReceivingQuantityEntryId,
                            ContainerName = entry.ContainerName,
                            UnitCost = 0,
                            ReceivedQuantity = entry.Quantity,
                            RemainingQuantity = entry.Quantity,
                            LocationId = entry.LocationId,
                            ReceivedAt = entry.ReceivedAt
                        });
                    }
                    else if (currentCum + entry.Quantity > orderedQty)
                    {
                        // Thùng này có một phần trong PO và một phần vượt quá PO
                        var inPoQty = orderedQty - currentCum;
                        var surplusQty = entry.Quantity - inPoQty;

                        // Nhánh trong PO (giá PO)
                        db.SparePartLots.Add(new SparePartLot
                        {
                            SparePartId = item.SparePartId.Value,
                            ReceivingQuantityEntryId = entry.ReceivingQuantityEntryId,
                            ContainerName = $"{entry.ContainerName} (Trong PO)",
                            UnitCost = item.ProposedPurchasePrice,
                            ReceivedQuantity = inPoQty,
                            RemainingQuantity = inPoQty,
                            LocationId = entry.LocationId,
                            ReceivedAt = entry.ReceivedAt
                        });

                        // Nhánh ngoài PO (giá 0 VNĐ)
                        db.SparePartLots.Add(new SparePartLot
                        {
                            SparePartId = item.SparePartId.Value,
                            ReceivingQuantityEntryId = entry.ReceivingQuantityEntryId,
                            ContainerName = $"{entry.ContainerName} (Ngoài PO)",
                            UnitCost = 0,
                            ReceivedQuantity = surplusQty,
                            RemainingQuantity = surplusQty,
                            LocationId = entry.LocationId,
                            ReceivedAt = entry.ReceivedAt
                        });

                        entry.PurchaseUnitPrice = item.ProposedPurchasePrice;
                    }
                    else
                    {
                        // Hoàn toàn trong PO -> Giá đề xuất PO
                        entry.PurchaseUnitPrice = item.ProposedPurchasePrice;
                        db.SparePartLots.Add(new SparePartLot
                        {
                            SparePartId = item.SparePartId.Value,
                            ReceivingQuantityEntryId = entry.ReceivingQuantityEntryId,
                            ContainerName = entry.ContainerName,
                            UnitCost = item.ProposedPurchasePrice,
                            ReceivedQuantity = entry.Quantity,
                            RemainingQuantity = entry.Quantity,
                            LocationId = entry.LocationId,
                            ReceivedAt = entry.ReceivedAt
                        });
                    }

                    cumulativeByBatchItem[item.BatchItemId] = currentCum + entry.Quantity;
                }
                // PO entries (whether spare part or instrument) are completely handled above; never fall through to outside-PO matching.
                continue;
            }

            // 2. Entry ngoài PO (BatchItemId == null)
            SparePart? matchingPart = null;
            if (!string.IsNullOrWhiteSpace(entry.InstrumentName))
            {
                var cleanName = entry.InstrumentName.Trim().ToLower();
                if (partByName.TryGetValue(cleanName, out var pName))
                {
                    matchingPart = pName;
                }
                else if (partByCode.TryGetValue(cleanName, out var pCode))
                {
                    matchingPart = pCode;
                }
            }

            if (matchingPart == null && !string.IsNullOrWhiteSpace(entry.Notes))
            {
                bool notesIndicateSparePart =
                    entry.Notes.Contains("linh kiện", StringComparison.OrdinalIgnoreCase) ||
                    entry.Notes.Contains("spare part", StringComparison.OrdinalIgnoreCase);

                if (notesIndicateSparePart)
                {
                    matchingPart = allSpareParts.FirstOrDefault(p =>
                        entry.Notes.Contains(p.PartName, StringComparison.OrdinalIgnoreCase) ||
                        Regex.IsMatch(entry.Notes, $@"\b{Regex.Escape(p.PartCode)}\b", RegexOptions.IgnoreCase));
                }
            }

            if (matchingPart != null)
            {
                // Sản phẩm thừa ngoài PO có giá nhập = 0 VNĐ
                entry.PurchaseUnitPrice = 0;
                db.SparePartLots.Add(new SparePartLot
                {
                    SparePartId = matchingPart.SparePartId,
                    ReceivingQuantityEntryId = entry.ReceivingQuantityEntryId,
                    ContainerName = entry.ContainerName,
                    UnitCost = 0,
                    ReceivedQuantity = entry.Quantity,
                    RemainingQuantity = entry.Quantity,
                    LocationId = entry.LocationId,
                    ReceivedAt = entry.ReceivedAt
                });
            }
        }
    }

    public static string GetContainerName(SparePart part)
    {
        string? boxCode = null;
        if (!string.IsNullOrWhiteSpace(part.Description))
        {
            if (part.Description.Contains("Mã thùng:"))
            {
                var p = part.Description.Split("Mã thùng:");
                if (p.Length > 1)
                {
                    boxCode = p[1].Split(';')[0].Split('\n')[0].Split('|')[0].Trim();
                }
            }
            else if (part.Description.Contains("Thùng #"))
            {
                var match = System.Text.RegularExpressions.Regex.Match(part.Description, @"Thùng\s*#\d+");
                if (match.Success)
                {
                    boxCode = match.Value;
                }
            }
        }
        if (string.IsNullOrWhiteSpace(boxCode) && !string.IsNullOrWhiteSpace(part.PartCode))
        {
            boxCode = $"Thùng {part.PartCode}";
        }

        return !string.IsNullOrWhiteSpace(boxCode)
            ? (!string.IsNullOrWhiteSpace(part.PartCode) && !boxCode.Contains(part.PartCode) ? $"{boxCode} ({part.PartCode})" : boxCode)
            : (!string.IsNullOrWhiteSpace(part.PartCode) ? $"Thùng {part.PartCode}" : "Thùng linh kiện");
    }

    public static async Task ConsumeAsync(
        PianoBeautyDbContext db,
        RepairPart part,
        CancellationToken ct,
        IReadOnlyList<RepairMaterialPick>? picks = null,
            long? actorId = null)
    {
        if (!part.SparePartId.HasValue)
        {
            return;
        }

        if (part.Quantity != decimal.Truncate(part.Quantity) || part.Quantity > int.MaxValue)
        {
            throw new BusinessRuleException("Linh kiện quản lý theo đơn vị nguyên.");
        }

        var remaining = (int)part.Quantity;
        if (remaining <= 0)
        {
            throw new BusinessRuleException("Số lượng linh kiện phải lớn hơn 0.");
        }

        var master = await db.SpareParts.SingleAsync(p => p.SparePartId == part.SparePartId, ct);
        var allSpareParts = await db.SpareParts.ToListAsync(ct);
        var matchingParts = allSpareParts
            .Where(s => MatchesSparePartType(master, s))
            .OrderBy(s => s.SparePartId == master.SparePartId ? 0 : 1)
            .ThenBy(s => s.SparePartId)
            .ToList();

        var totalStock = matchingParts.Sum(s => s.StockQuantity);
        if (totalStock < remaining)
        {
            throw new BusinessRuleException($"Không đủ linh kiện '{master.PartName}' trong tồn kho (cần {remaining}, hiện có {totalStock}).");
        }

        var matchingIds = matchingParts.Select(m => m.SparePartId).ToList();
        var lots = await db.SparePartLots
            .Where(l => matchingIds.Contains(l.SparePartId) && l.RemainingQuantity > 0)
            .OrderBy(l => l.SparePartId == master.SparePartId ? 0 : 1)
            .ThenBy(l => l.UnitCost)
                .ThenBy(l => l.RemainingQuantity)
                .ThenBy(l => l.ReceivedAt)
                .ThenBy(l => l.SparePartLotId)
                .ToListAsync(ct);

        var stockByPart = matchingParts.ToDictionary(item => item.SparePartId);
        var selected = picks?.Where(p => p.RepairPartId == part.RepairPartId).ToList();
        Dictionary<long, int>? selectedLots = null;
        var selectedLegacy = new Dictionary<long, int>();
        if (selected != null)
        {
            if (selected.Any(p => p.Quantity <= 0) || selected.Sum(p => (long)p.Quantity) != remaining)
            {
                throw new BusinessRuleException("Số lượng lấy từ các thùng phải đúng số linh kiện trong báo cáo.");
            }

            if (selected.Any(p => p.SparePartLotId.HasValue
                            ? p.LegacySparePartId.HasValue
                            : p.LegacySparePartId is not > 0 || p.LocationId is not > 0))
            {
                throw new BusinessRuleException("Chưa xác định được thùng hoặc vị trí lấy linh kiện.");
            }

            selectedLots = selected
                .Where(p => p.SparePartLotId.HasValue)
                .GroupBy(p => p.SparePartLotId!.Value)
                    .ToDictionary(g => g.Key, g => g.Sum(p => p.Quantity));
            if (selectedLots.Any(p => !lots.Any(l => l.SparePartLotId == p.Key && l.RemainingQuantity >= p.Value))
                || selected.Any(p => p.SparePartLotId.HasValue && p.LocationId.HasValue
                    && !lots.Any(l => l.SparePartLotId == p.SparePartLotId && l.LocationId == p.LocationId)))
            {
                throw new BusinessRuleException("Thùng linh kiện đã thay đổi, không đúng loại hoặc không còn đủ số lượng.");
            }

            foreach (var group in selected
                .Where(p => !p.SparePartLotId.HasValue)
                .GroupBy(p => p.LegacySparePartId!.Value))
            {
                var quantity = group.Sum(p => p.Quantity);
                var reconciled = lots
                    .Where(l => l.SparePartId == group.Key)
                    .Sum(l => (long)l.RemainingQuantity);
                if (!stockByPart.TryGetValue(group.Key, out var source) || group.Any(p => p.LocationId != source.LocationId)
                    || source.StockQuantity - reconciled < quantity)
                {
                    throw new BusinessRuleException("Tồn kho tại kệ đã thay đổi hoặc không đủ số lượng đã chọn.");
                }

                selectedLegacy.Add(group.Key, quantity);
            }
        }

        foreach (var spItem in matchingParts)
        {
            var legacyPicked = selectedLegacy.GetValueOrDefault(spItem.SparePartId);
            if (selectedLots != null && legacyPicked == 0)
            {
                continue;
            }

            var itemLotSum = (int)lots
                .Where(l => l.SparePartId == spItem.SparePartId)
                .Sum(l => (long)l.RemainingQuantity);
            var itemLegacyNeeded = Math.Max(0, spItem.StockQuantity - itemLotSum);
            if (itemLegacyNeeded > 0)
            {
                var containerName = GetContainerName(spItem);
                var legacyLot = selectedLots != null ? null : await db.SparePartLots
                    .FirstOrDefaultAsync(l => l.SparePartId == spItem.SparePartId && l.ReceivingQuantityEntryId == null, ct);

                if (legacyLot == null)
                {
                    int receivedQty = itemLegacyNeeded;
                    if (!string.IsNullOrWhiteSpace(spItem.Description))
                    {
                        var matchQty = Regex.Match(spItem.Description, @"Thùng\s*#\d+\s*\((?<qty>\d+)\s*[^)]*\)");
                        if (matchQty.Success && int.TryParse(matchQty.Groups["qty"].Value, out var q))
                        {
                            receivedQty = q;
                        }
                    }
                    legacyLot = new SparePartLot
                    {
                        SparePartId = spItem.SparePartId,
                        ContainerName = containerName,
                        UnitCost = spItem.UnitPrice,
                        ReceivedQuantity = Math.Max(receivedQty, itemLegacyNeeded),
                        RemainingQuantity = itemLegacyNeeded,
                        LocationId = spItem.LocationId,
                        ReceivedAt = spItem.CreatedAt
                    };
                    db.SparePartLots.Add(legacyLot);
                    await db.SaveChangesAsync(ct);
                    lots.Add(legacyLot);
                    selectedLots?.Add(legacyLot.SparePartLotId, legacyPicked);
                }
                else
                {
                    legacyLot.ContainerName = containerName;
                    if (spItem.LocationId.HasValue)
                    {
                        legacyLot.LocationId = spItem.LocationId;
                    }

                    legacyLot.RemainingQuantity += itemLegacyNeeded;
                    if (!lots.Any(l => l.SparePartLotId == legacyLot.SparePartLotId))
                    {
                        lots.Add(legacyLot);
                    }
                }
            }
        }

        var line = await WorkshopSparePartIssues.GetLineAsync(db, part, actorId, ct);
        decimal total = 0;
        foreach (var lot in lots)
        {
            var take = selectedLots == null ? Math.Min(remaining, lot.RemainingQuantity) : selectedLots.GetValueOrDefault(lot.SparePartLotId);
            if (take <= 0)
            {
                continue;
            }

            var source = stockByPart[lot.SparePartId];
            if (source.StockQuantity < take)
            {
                throw new BusinessRuleException("Tồn kho của thùng không đủ số lượng đã chọn.");
            }

            lot.RemainingQuantity -= take;
            lot.Revision++;
            source.StockQuantity -= take;
            source.UpdatedAt = DateTime.UtcNow;
            db.RepairMaterialAllocations.Add(new RepairMaterialAllocation
            {
                RepairPart = part,
                Lot = lot,
                Quantity = take,
                UnitCost = lot.UnitCost,
                IssueItem = line,
                LocationId = lot.LocationId
            });
            total += take * lot.UnitCost;
            remaining -= take;
            if (remaining == 0)
            {
                break;
            }
        }

        if (remaining != 0)
        {
            throw new BusinessRuleException("Chưa chọn đủ số lượng linh kiện.");
        }

        line.IssuedQuantity = line.Allocations.Sum(a => a.Quantity);
        line.Issue.Status = SparePartIssue.Issued;
        line.Issue.IssuedByUserId ??= actorId;
        line.Issue.IssuedAt ??= DateTime.UtcNow;
        line.Issue.Revision++;
        part.TotalCost = total;
        part.UnitCost = Math.Round(total / part.Quantity, 2);
    }

    public static async Task RestoreAsync(PianoBeautyDbContext db, RepairPart part, CancellationToken ct)
    {
        var allocations = await db.RepairMaterialAllocations
            .Include(a => a.Lot)
            .ThenInclude(l => l.SparePart)
            .Where(a => a.RepairPartId == part.RepairPartId)
                .ToListAsync(ct);
        foreach (var allocation in allocations.Where(a => a.UsedQuantity == null))
        {
            allocation.ReturnedQuantity = allocation.Quantity;
            allocation.UsedQuantity = 0;
            allocation.Lot.RemainingQuantity += allocation.Quantity;
            allocation.Lot.Revision++;
            allocation.Revision++;
            allocation.Lot.SparePart.StockQuantity += allocation.Quantity;
            allocation.Lot.SparePart.UpdatedAt = DateTime.UtcNow;
        }
        part.TotalCost = allocations.Sum(a => (a.UsedQuantity ?? 0) * a.UnitCost);
        part.UnitCost = part.Quantity == 0 ? 0 : Math.Round(part.TotalCost / part.Quantity, 2);
        var line = await db.SparePartIssueItems
            .Include(i => i.Issue)
            .SingleOrDefaultAsync(i => i.RepairPartId == part.RepairPartId, ct);
        if (line != null && line.Issue.Status is SparePartIssue.Pending or SparePartIssue.Issued)
        {
            line.Issue.Status = SparePartIssue.Cancelled;
            line.Issue.Revision++;
        }
    }

    public static bool MatchesSparePartType(SparePart requested, SparePart candidate)
    {
        if (requested.SparePartId == candidate.SparePartId)
        {
            return true;
        }

        var baseCode = GetBaseCode(requested.PartCode, requested.Description);
        var cleanName = GetCleanName(requested.PartName);
        return (!string.IsNullOrEmpty(baseCode) && GetBaseCode(candidate.PartCode, candidate.Description) == baseCode)
            || (!string.IsNullOrEmpty(cleanName) && GetCleanName(candidate.PartName) == cleanName);
    }

    private static string GetBaseCode(string? partCode, string? description)
    {
        if (!string.IsNullOrWhiteSpace(description))
        {
            var match = Regex.Match(
                description,
                @"Mã linh kiện gốc:\s*([^|\r\n]+)",
                RegexOptions.IgnoreCase);
            if (match.Success)
            {
                return match.Groups[1].Value.Trim().ToLowerInvariant();
            }
        }

        if (!string.IsNullOrWhiteSpace(partCode))
        {
            var code = partCode.Trim();
            var dashIdx = code.LastIndexOf('-');
            if (dashIdx > 0)
            {
                return code.Substring(0, dashIdx).Trim().ToLowerInvariant();
            }

            return code.ToLowerInvariant();
        }

        return string.Empty;
    }

    private static string GetCleanName(string? partName)
    {
        if (string.IsNullOrWhiteSpace(partName))
        {
            return string.Empty;
        }

        return Regex.Replace(
                    partName,
                    @"\s*\([^)]*\)\s*$",
                    string.Empty).Trim().ToLowerInvariant();
    }
}
