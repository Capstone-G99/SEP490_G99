using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Globalization;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class WarehouseLocationRepository : IWarehouseLocationRepository
{
    private readonly PianoBeautyDbContext _context;

    public Task<bool> HasStockOrPendingMovementAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default)
    {
        return WarehouseLocationOccupancy.HasStockOrPendingMovementAsync(_context, locationIds, cancellationToken);
    }

    public WarehouseLocationRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<WarehouseLocation> GetOrCreatePickingWorkspaceAsync(CancellationToken cancellationToken = default)
    {
        const string code = "WORK_PICKING";
        const string name = "Khu vực soạn hàng";
        var location = await _context.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationCode == code, cancellationToken);
        if (location == null && _context.Database.IsRelational())
        {
            await _context.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO `WarehouseLocations` (`LocationCode`, `LocationName`, `Zone`, `LocationType`, `IsActive`)
                VALUES ({code}, {name}, {name}, {WarehouseLocation.PickingWorkspaceType}, TRUE)
                ON DUPLICATE KEY UPDATE `LocationCode` = `LocationCode`
                """, cancellationToken);
            location = await _context.WarehouseLocations.SingleAsync(l => l.LocationCode == code, cancellationToken);
        }
        if (location == null)
        {
            location = new WarehouseLocation
            {
                LocationCode = code,
                LocationName = name,
                Zone = name,
                LocationType = WarehouseLocation.PickingWorkspaceType,
                IsActive = true
            };
            _context.WarehouseLocations.Add(location);
            await _context.SaveChangesAsync(cancellationToken);
        }
        if (!location.IsActive || location.LocationType != WarehouseLocation.PickingWorkspaceType)
        {
            throw new PianoBeauty.Domain.BusinessRuleException("Không thể sử dụng khu vực soạn hàng.");
        }

        return location;
    }

    public async Task<IReadOnlyList<LocationPartStockDto>> GetPartStockAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default)
    {
        var ids = locationIds.Distinct().ToList();
        var lots = await _context.SparePartLots
            .AsNoTracking()
            .Include(l => l.SparePart)
            .Where(l => l.LocationId.HasValue && ids.Contains(l.LocationId.Value))
                .ToListAsync(cancellationToken);

        var poLots = lots.Where(l => l.ReceivingQuantityEntryId.HasValue).ToList();
        var entryIds = poLots.Select(l => l.ReceivingQuantityEntryId!.Value).ToList();
        var entries = await _context.ReceivingQuantityEntries
            .AsNoTracking()
            .Include(e => e.ReceivingRecord)
            .Where(e => entryIds.Contains(e.ReceivingQuantityEntryId))
                .ToDictionaryAsync(e => e.ReceivingQuantityEntryId, cancellationToken);

        // Direct purchases use receipt-line-box codes instead of receiving quantity entries.
        var purchaseCodes = lots.Where(l => !l.ReceivingQuantityEntryId.HasValue)
            .Select(l => System.Text.RegularExpressions.Regex.Match(
                l.ContainerName ?? "", @"^(PN-LK-[0-9]+)-[0-9]+-B[0-9]+$"))
            .Where(match => match.Success)
            .DistinctBy(match => match.Value)
            .ToDictionary(match => match.Value, match => match.Groups[1].Value);
        var codes = purchaseCodes.Values.Distinct().ToList();
        var purchases = codes.Count == 0 ? new Dictionary<string, long>() :
            await _context.SparePartPurchaseReceipts.AsNoTracking()
            .Where(r => codes.Contains(r.ReceiptCode))
            .ToDictionaryAsync(r => r.ReceiptCode, r => r.Id, cancellationToken);

        var allLotIds = lots.Select(l => l.SparePartLotId).ToList();
        var applications = await _context.InventoryAuditStockApplications
            .AsNoTracking()
            .OrderBy(a => a.AppliedAt)
                .ToListAsync(cancellationToken);
        var reviewerIds = applications.Select(a => a.AppliedBy).Distinct().ToList();
        var reviewers = await _context.Users
            .AsNoTracking()
            .Where(u => reviewerIds.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, u => u.FullName, cancellationToken);
        var adjustments = applications
            .SelectMany(application =>
            (JsonSerializer.Deserialize<List<PartStockAdjustmentDto>>(application.ChangesJson, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [])
                .Where(change => change.SparePartId.HasValue && (change.SparePartLotId.HasValue
                    ? allLotIds.Contains(change.SparePartLotId.Value) : change.LocationId.HasValue && ids.Contains(change.LocationId.Value)))
                .Select(change =>
                {
                    change.ReportId = application.ReportId;
                    change.TaskId = application.TaskId;
                    change.AppliedAt = DateTime.SpecifyKind(application.AppliedAt, DateTimeKind.Utc);
                    change.ApprovedBy = reviewers.GetValueOrDefault(application.AppliedBy) ?? $"Người dùng #{application.AppliedBy}";
                    return change;
                }))
                    .ToList();
        var withdrawals = await _context.RepairMaterialAllocations
            .AsNoTracking()
            .Where(a => a.SparePartLotId.HasValue && allLotIds.Contains(a.SparePartLotId.Value))
            .Select(a => new
            {
                a.SparePartLotId,
                Value = new PartWithdrawalDto
                {
                    RepairMaterialAllocationId = a.RepairMaterialAllocationId,
                    RepairPartId = a.RepairPartId,
                    RepairDetailId = a.RepairPart.RepairDetailId,
                    PartCode = a.Lot.SparePart.PartCode,
                    PartName = a.RepairPart.PartName,
                    RepairOrderId = a.RepairPart.RepairDetail.RepairOrderId,
                    TechnicianName = a.RepairPart.RepairDetail.RepairOrder.Technician.FullName,
                    Status = a.RepairPart.RepairDetail.RepairOrder.Status,
                    Quantity = a.Quantity,
                    UnitCost = a.UnitCost,
                    UsedQuantity = a.UsedQuantity,
                    ReturnedQuantity = a.ReturnedQuantity,
                    IssuedAt = a.RepairPart.RepairDetail.RepairOrder.MaterialsIssuedAt ?? a.RepairPart.RepairDetail.RepairOrder.CreatedAt,
                    ReturnedAt = a.UsedQuantity != null ? (DateTime?)a.RepairPart.UpdatedAt : null
                }
            })
                .ToListAsync(cancellationToken);
        var repairOrderIds = withdrawals.Select(w => w.Value.RepairOrderId).Distinct().ToList();
        var roundRows = await _context.RepairDetails
            .AsNoTracking()
            .Where(d => repairOrderIds.Contains(d.RepairOrderId))
            .Select(d => new { d.RepairDetailId, d.RepairOrderId, d.Status, d.CreatedAt })
            .ToListAsync(cancellationToken);
        var roundMetadata = roundRows
            .GroupBy(d => d.RepairOrderId)
            .SelectMany(group =>
        {
            var ordered = group.OrderBy(d => d.CreatedAt).ThenBy(d => d.RepairDetailId).ToList();
            var currentId = group.Max(d => d.RepairDetailId);
            return ordered.Select((detail, index) => new
            {
                detail.RepairDetailId,
                Number = index + 1,
                Total = ordered.Count,
                IsCurrent = detail.RepairDetailId == currentId,
                detail.Status,
                detail.CreatedAt
            });
        })
            .ToDictionary(d => d.RepairDetailId);
        // On-site and warranty issues have lot allocations but no workshop repair detail.
        var fieldIssues = await _context.SparePartIssueAllocations.AsNoTracking()
            .Where(a => a.SparePartLotId.HasValue && allLotIds.Contains(a.SparePartLotId.Value)
                && a.IssueItem != null && (a.IssueItem.Issue.Source == SparePartIssue.OnSite
                    || a.IssueItem.Issue.Source == SparePartIssue.Warranty)
                && (a.IssueItem.Issue.Status == SparePartIssue.Issued ||
                    a.IssueItem.Issue.Status == SparePartIssue.Closed))
            .Select(a => new
            {
                a.SparePartLotId,
                a.IssueItem!.Issue.DispatchOrderId,
                a.IssueItem.Issue.SparePartIssueId,
                Value = new PartWithdrawalDto
                {
                    RepairMaterialAllocationId = a.RepairMaterialAllocationId,
                    OnSiteSlipCode = a.IssueItem!.Issue.Source == SparePartIssue.OnSite ? a.IssueItem.Issue.SlipCode : null,
                    WarrantySlipCode = a.IssueItem.Issue.Source == SparePartIssue.Warranty ? a.IssueItem.Issue.SlipCode : null,
                    PartCode = a.Lot.SparePart.PartCode,
                    PartName = a.Lot.SparePart.PartName,
                    TechnicianName = _context.Users.Where(u => u.UserId == a.IssueItem.Issue.TechnicianId)
                        .Select(u => u.FullName).FirstOrDefault() ?? "",
                    Status = a.IssueItem.Issue.Status,
                    Quantity = a.Quantity,
                    UnitCost = a.UnitCost,
                    UsedQuantity = a.UsedQuantity,
                    ReturnedQuantity = a.ReturnedQuantity,
                    IssuedAt = a.IssueItem.Issue.IssuedAt ?? a.IssueItem.Issue.CreatedAt
                }
            }).ToListAsync(cancellationToken);
        var onSite = fieldIssues.Where(a => a.Value.OnSiteSlipCode != null);
        var dispatchIds = onSite.Where(a => a.DispatchOrderId.HasValue &&
                (a.Value.UsedQuantity.HasValue || a.Value.ReturnedQuantity > 0))
            .Select(a => a.DispatchOrderId!.Value).ToHashSet();
        if (dispatchIds.Count > 0)
        {
            var workflows = await _context.DispatchOrders.AsNoTracking()
                .Where(d => dispatchIds.Contains(d.DispatchOrderId))
                .Select(d => d.OutboundOrder.WorkflowData).ToListAsync(cancellationToken);
            var repairs = new Dictionary<string, JsonObject>();
            foreach (var workflow in workflows)
            {
                var history = DispatchOrderCompletionPolicy.ReadSection(workflow, "ON_SITE_REPAIR_HISTORY");
                if (history?["requests"] is JsonArray requests)
                    foreach (var request in requests.OfType<JsonObject>())
                        if (request["sparePartIssueId"]?.ToString() is string id)
                            repairs[id] = request;
                var current = DispatchOrderCompletionPolicy.ReadSection(workflow, "ON_SITE_REPAIR");
                if (current?["sparePartIssueId"]?.ToString() is string currentId)
                    repairs[currentId] = current;
            }

            foreach (var row in onSite)
            {
                if (!repairs.TryGetValue(row.SparePartIssueId, out var repair)) continue;
                var timestamp = row.Value.ReturnedQuantity > 0
                    ? repair["partsReturnedAt"]
                    : repair["reportedAt"] ?? repair["approvedAt"];
                if (DateTimeOffset.TryParse(timestamp?.ToString(), CultureInfo.InvariantCulture,
                    DateTimeStyles.AssumeUniversal, out var time))
                    row.Value.ReturnedAt = time.UtcDateTime;
            }
        }
        withdrawals.AddRange(fieldIssues.Select(a => new { a.SparePartLotId, a.Value }));
        foreach (var withdrawal in withdrawals)
        {
            if (roundMetadata.TryGetValue(withdrawal.Value.RepairDetailId, out var round))
            {
                withdrawal.Value.RepairRound = round.Number;
                withdrawal.Value.TotalRepairRounds = round.Total;
                withdrawal.Value.IsCurrentRepairRound = round.IsCurrent;
                withdrawal.Value.RepairRoundStatus = round.Status;
                // Older allocations did not persist their own issue timestamp. Do not
                // relabel them with the latest round's MaterialsIssuedAt.
                if (!round.IsCurrent)
                {
                    withdrawal.Value.IssuedAt = round.CreatedAt;
                    withdrawal.Value.IsIssuedAtEstimated = true;
                }
            }
            withdrawal.Value.IssuedAt = DateTime.SpecifyKind(withdrawal.Value.IssuedAt, DateTimeKind.Utc);
            if (withdrawal.Value.ReturnedAt is DateTime returnedAt)
            {
                withdrawal.Value.ReturnedAt = DateTime.SpecifyKind(returnedAt, DateTimeKind.Utc);
            }
        }

        var result = lots
            .Select(l =>
        {
            var entry = l.ReceivingQuantityEntryId.HasValue ? entries.GetValueOrDefault(l.ReceivingQuantityEntryId.Value) : null;
            string? boxCode = null;
            if (!string.IsNullOrWhiteSpace(entry?.Notes) && entry.Notes.Contains("Mã thùng:"))
            {
                var parts = entry.Notes.Split("Mã thùng:");
                if (parts.Length > 1)
                {
                    boxCode = parts[1].Split(';')[0].Split('\n')[0].Trim();
                }
            }
            if (string.IsNullOrWhiteSpace(boxCode) && !string.IsNullOrWhiteSpace(l.ContainerName))
            {
                boxCode = l.ContainerName;
            }
            var code = l.ReceivingQuantityEntryId == null ? purchaseCodes.GetValueOrDefault(l.ContainerName ?? "") : null;
            long? purchaseId = code != null && purchases.TryGetValue(code, out var id) ? id : null;
            return new LocationPartStockDto
            {
                LocationId = l.LocationId!.Value,
                SparePartLotId = l.SparePartLotId,
                SparePartId = l.SparePartId,
                PartName = l.SparePart.PartName,
                PartCode = l.SparePart.PartCode,
                ContainerName = l.ContainerName,
                Unit = l.SparePart.Unit,
                StockAdjustments = adjustments.Where(a => a.SparePartLotId == l.SparePartLotId).ToList(),
                BoxCode = boxCode,
                Notes = entry?.Notes,
                ReceivingQuantityEntryId = l.ReceivingQuantityEntryId,
                ReceivingRecordId = entry?.ReceivingRecordId,
                ReceivingCode = entry?.ReceivingRecord?.ReceivingCode ?? (purchaseId.HasValue ? code : null),
                PurchaseReceiptId = purchaseId,
                ReceivedQuantity = l.ReceivedQuantity,
                RemainingQuantity = l.RemainingQuantity,
                UnitCost = l.UnitCost,
                ReceivedAt = DateTime.SpecifyKind(l.ReceivedAt, DateTimeKind.Utc),
                Withdrawals = withdrawals
                    .Where(w => w.SparePartLotId == l.SparePartLotId)
                    .Select(w => w.Value)
                    .ToList()
            };
        })
            .ToList();

        var legacyParts = await _context.SpareParts
            .AsNoTracking()
            .Where(p => p.LocationId.HasValue && ids.Contains(p.LocationId.Value))
            .ToListAsync(cancellationToken);
        var partIds = legacyParts.Select(p => p.SparePartId).ToList();
        var lotTotals = await _context.SparePartLots
            .Where(l => partIds.Contains(l.SparePartId))
            .GroupBy(l => l.SparePartId)
            .Select(g => new { Id = g.Key, Quantity = g.Sum(l => l.RemainingQuantity) })
                .ToDictionaryAsync(g => g.Id, g => g.Quantity, cancellationToken);

        foreach (var part in legacyParts)
        {
            var quantity = part.StockQuantity - lotTotals.GetValueOrDefault(part.SparePartId);
            if (quantity <= 0)
            {
                continue;
            }

            string? boxCode = null;
            int receivedQty = quantity;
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

                var matchQty = System.Text.RegularExpressions.Regex.Match(part.Description, @"Thùng\s*#\d+\s*\((?<qty>\d+)\s*[^)]*\)");
                if (matchQty.Success && int.TryParse(matchQty.Groups["qty"].Value, out var q))
                {
                    receivedQty = q;
                }
            }
            if (string.IsNullOrWhiteSpace(boxCode) && !string.IsNullOrWhiteSpace(part.PartCode))
            {
                boxCode = $"Thùng {part.PartCode}";
            }

            var containerName = !string.IsNullOrWhiteSpace(boxCode)
                ? (!string.IsNullOrWhiteSpace(part.PartCode) && !boxCode.Contains(part.PartCode) ? $"{boxCode} ({part.PartCode})" : boxCode)
                : (!string.IsNullOrWhiteSpace(part.PartCode) ? $"Thùng {part.PartCode}" : "Thùng linh kiện");

            result.Add(new LocationPartStockDto
            {
                LocationId = part.LocationId!.Value,
                SparePartId = part.SparePartId,
                PartName = part.PartName,
                PartCode = part.PartCode ?? "",
                Unit = part.Unit,
                StockAdjustments = adjustments
                    .Where(a => a.SparePartLotId == null && a.SparePartId == part.SparePartId && a.LocationId == part.LocationId)
                    .ToList(),
                ContainerName = containerName,
                BoxCode = boxCode ?? containerName,
                ReceivedQuantity = receivedQty,
                RemainingQuantity = quantity,
                UnitCost = part.UnitPrice,
                ReceivedAt = DateTime.SpecifyKind(part.CreatedAt, DateTimeKind.Utc)
            });
        }
        return result;
    }

    public async Task<WarehouseLocation?> GetByIdAsync(long id)
    {
        return await _context.WarehouseLocations.FindAsync(id);
    }

    public Task<WarehouseLocation?> GetByIdForUpdateAsync(
        long id,
        CancellationToken cancellationToken = default)
    {
        if (!_context.Database.IsRelational())
        {
            return GetByIdAsync(id);
        }

        return _context.WarehouseLocations
                    .FromSqlInterpolated($"""
                SELECT *
                FROM `WarehouseLocations`
                WHERE `LocationId` = {id}
                FOR UPDATE
                """)
                    .AsNoTracking()
                    .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetActiveInstrumentLocationsForUpdateAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.WarehouseLocations
            .FromSqlRaw("""
                SELECT *
                FROM `WarehouseLocations`
                WHERE `IsActive` = 1
                  AND UPPER(`LocationType`) = 'INSTRUMENT'
                ORDER BY `LocationId`
                FOR UPDATE
                """)
            .ToListAsync(cancellationToken);
    }

    public async Task<WarehouseLocation?> GetByCodeAsync(string code)
    {
        var normalizedCode = code.Trim().ToUpper();
        return await _context.WarehouseLocations
            .FirstOrDefaultAsync(l => l.LocationCode.ToUpper() == normalizedCode);
    }

    public async Task<WarehouseLocation?> GetByIdWithWarehouseAsync(long id)
    {
        return await _context.WarehouseLocations
            .FirstOrDefaultAsync(l => l.LocationId == id);
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetAllAsync()
    {
        return await _context.WarehouseLocations
            .Where(l => l.IsActive)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByStatusAsync(bool isActive)
    {
        return await _context.WarehouseLocations
            .Where(l => l.IsActive == isActive)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAsync(long warehouseId)
    {
        return await GetAllAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAndStatusAsync(long warehouseId, bool isActive)
    {
        return await GetByStatusAsync(isActive);
    }

    public async Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetWithCountAsync()
    {
        var result = await _context.WarehouseLocations
            .Where(l => l.IsActive)
            .Select(l => new
            {
                Location = l,
                InstrumentCount = _context.Instruments.Count(i => i.LocationId == l.LocationId)
                    + _context.ReceivingInstruments.Count(ri => ri.LocationId == l.LocationId
                        && !ri.MaterialisedInstrumentId.HasValue
                        && ri.ReceivingRecord.Status != "Cancelled"),
                BoxCount = _context.ReceivingQuantityEntries.Count(e => e.LocationId == l.LocationId
                    && e.ReceivingRecord.Status != "Cancelled")
            })
            .OrderBy(x => x.InstrumentCount)
            .ThenBy(x => x.Location.LocationCode)
            .ToListAsync();

        return result.Select(x => (x.Location, x.InstrumentCount, x.BoxCount)).ToList();
    }

    public async Task<IReadOnlyDictionary<long, InstrumentLocationHoldDto>> GetInstrumentHoldsAsync(
        CancellationToken cancellationToken = default)
    {
        var repairs = await InstrumentLocationHolds
            .RepairEntries(_context)
            .Select(move => new
        {
            LocationId = move.FromLocationId!.Value,
            move.InstrumentId,
            move.Instrument.SerialNumber,
            Name = move.Instrument.Model.Brand.BrandName + " " + move.Instrument.Model.ModelName,
            Reason = "REPAIR"
        })
            .ToListAsync(cancellationToken);
        var picking = await InstrumentLocationHolds
            .OutboundItems(_context)
            .Select(item => new
        {
            LocationId = item.FromLocationId,
            item.InstrumentId,
            item.Instrument.SerialNumber,
            Name = item.Instrument.Model.Brand.BrandName + " " + item.Instrument.Model.ModelName,
            Reason = item.Status == "restock_pending" || item.OutboundOrder.Status == "Cancelled" ? "RESTOCK" : "PICKING"
        })
            .ToListAsync(cancellationToken);
        var repairsAtStorage = await InstrumentLocationHolds
            .ActiveRepairs(_context)
            .Where(order => order.Instrument.LocationId.HasValue && order.Instrument.Location!.LocationType == "INSTRUMENT")
            .Select(order => new
            {
                LocationId = order.Instrument.LocationId!.Value,
                order.InstrumentId,
                order.Instrument.SerialNumber,
                Name = order.Instrument.Model.Brand.BrandName + " " + order.Instrument.Model.ModelName,
                Reason = "REPAIR"
            })
                .ToListAsync(cancellationToken);
        return repairs
            .Concat(picking)
            .Concat(repairsAtStorage)
            .GroupBy(hold => hold.LocationId)
            .ToDictionary(group => group.Key, group =>
            {
                var hold = group.OrderBy(hold => hold.InstrumentId).First();
                return new InstrumentLocationHoldDto(
                    hold.InstrumentId, hold.Name, hold.SerialNumber, hold.Reason);
            });
    }

    public async Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetByWarehouseIdWithCountAsync(long warehouseId)
    {
        return await GetWithCountAsync();
    }

    public async Task<WarehouseLocation> AddAsync(WarehouseLocation location)
    {
        if (location.LocationCode.StartsWith("AUTO-", StringComparison.Ordinal))
        {
            await SequentialDocumentCode.SaveAsync(_context,
                        () => { _context.WarehouseLocations.Add(location); return Task.CompletedTask; },
                        () => WarehouseLocationCodeAllocator.AssignAsync(_context, [location]), CancellationToken.None);
        }
        else
        {
            _context.WarehouseLocations.Add(location);
            await _context.SaveChangesAsync();
        }
        return location;
    }

    public async Task UpdateAsync(WarehouseLocation location)
    {
        _context.WarehouseLocations.Update(location);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.WarehouseLocations.AnyAsync(l => l.LocationId == id);
    }

    public async Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        var normalizedCode = code.Trim().ToUpper();
        var query = _context.WarehouseLocations
            .Where(l => l.LocationCode.ToUpper() == normalizedCode);
        if (excludeId.HasValue)
        {
            query = query.Where(l => l.LocationId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<bool> ExistsByWarehouseAndCodeAsync(long warehouseId, string code, long? excludeId = null)
    {
        return await ExistsByCodeAsync(code, excludeId);
    }

    public async Task<int> CountAsync()
    {
        return await _context.WarehouseLocations.CountAsync();
    }

    public async Task<IReadOnlyList<(long LocationId, long ReceivingQuantityEntryId, string ContainerName, string? Notes, long ReceivingRecordId, string? ReceivingCode, int Quantity, string? ItemName, DateTime ReceivedAt)>> GetContainersByLocationIdsAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default)
    {
        var ids = locationIds.ToList();
        if (ids.Count == 0)
        {
            return Array.Empty<(long, long, string, string?, long, string?, int, string?, DateTime)>();
        }

        var entries = await _context.ReceivingQuantityEntries
            .Where(e => e.LocationId != null && ids.Contains(e.LocationId.Value))
            .Include(e => e.ReceivingRecord)
            .OrderBy(e => e.ReceivingQuantityEntryId)
            .Select(e => new
            {
                LocationId = e.LocationId!.Value,
                ReceivingQuantityEntryId = e.ReceivingQuantityEntryId,
                ContainerName = e.ContainerName,
                Notes = e.Notes,
                ReceivingRecordId = e.ReceivingRecordId,
                ReceivingCode = e.ReceivingRecord != null ? e.ReceivingRecord.ReceivingCode : null,
                Quantity = e.Quantity,
                ItemName = e.InstrumentName,
                ReceivedAt = e.ReceivedAt
            })
            .ToListAsync(cancellationToken);

        return entries
            .Select(e => (
            e.LocationId,
            e.ReceivingQuantityEntryId,
            e.ContainerName,
            e.Notes,
            e.ReceivingRecordId,
            e.ReceivingCode,
            e.Quantity,
            (string?)e.ItemName,
            e.ReceivedAt))
                .ToList();
    }
}
