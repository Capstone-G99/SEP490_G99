using System.Data;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-floor-plan")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public sealed class WarehouseFloorPlanController(PianoBeautyDbContext db) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var saved = await db.WarehouseFloorPlans.AsNoTracking().SingleOrDefaultAsync(p => p.Id == 1, ct);
        return Ok(saved is null ? new WarehouseFloorPlanDocument() : JsonSerializer.Deserialize<WarehouseFloorPlanDocument>(saved.DocumentJson, Json));
    }

    [HttpPut]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [RequestSizeLimit(2_000_000)]
    public async Task<IActionResult> Save(WarehouseFloorPlanDocument document, CancellationToken ct)
    {
        var invalid = document.Validate();
        if (invalid is not null) return BadRequest(new { message = invalid });

        // Each retry starts from the original request, before new location IDs or a revision are assigned.
        var request = JsonSerializer.Serialize(document, Json);
        var strategy = db.Database.CreateExecutionStrategy();
        try
        {
            return await strategy.ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var tx = db.Database.IsRelational()
                    ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                    : null;
                var result = await SaveLayout(JsonSerializer.Deserialize<WarehouseFloorPlanDocument>(request, Json)!, ct);
                if (result is OkObjectResult && tx is not null) await tx.CommitAsync(ct);
                return result;
            });
        }
        catch (DbUpdateException)
        {
            return Conflict(new { message = "Dữ liệu kho đã thay đổi trong lúc lưu. Hãy tải lại sơ đồ; thay đổi chưa được áp dụng." });
        }
    }

    private async Task<IActionResult> SaveLayout(WarehouseFloorPlanDocument document, CancellationToken ct)
    {
        var saved = await db.WarehouseFloorPlans.SingleOrDefaultAsync(p => p.Id == 1, ct);
        if ((saved?.Revision ?? "") != document.Revision)
            return Conflict(new { message = "Sơ đồ đã được thay đổi ở phiên khác. Hãy đóng cấu hình và tải lại trước khi chỉnh sửa." });

        var active = await db.WarehouseLocations.Where(l => l.IsActive).ToListAsync(ct);
        var byId = active.ToDictionary(l => l.LocationId);
        var reboundIds=document.Rows.Where(r=>r.AreaId is not null).SelectMany(r=>r.LocationIds).ToHashSet();
        foreach(var row in document.Rows.Where(r=>r.AreaId is not null))
            if(active.Any(l=>!reboundIds.Contains(l.LocationId) && string.Equals(l.Aisle?.Trim().Normalize(),row.Name.Trim().Normalize(),StringComparison.OrdinalIgnoreCase)))
                return Conflict(new { message=$"Tên dãy \"{row.Name.Trim()}\" đã có trong kho. Vui lòng chọn tên khác hoặc dùng dãy hiện có." });
        // Validate every binding before mutating tracked entities or adding locations.
        foreach (var row in document.Rows.Where(r => r.AreaId is not null && r.LocationIds.Count > 0))
        {
            var area = document.Areas.Single(a => a.Id == row.AreaId);
            if (row.LocationIds.Any(id => !byId.ContainsKey(id)))
                return Conflict(new { message = $"Một vị trí của dãy {row.Name} không còn hoạt động. Hãy tải lại dữ liệu kho." });
            var first = byId[row.LocationIds[0]];
            var group = active.Where(l => l.LocationType == first.LocationType && l.Zone == first.Zone && l.Aisle == first.Aisle).ToList();
            if (!group.Select(l => l.LocationId).ToHashSet().SetEquals(row.LocationIds))
                return Conflict(new { message = $"Dữ liệu dãy {row.Name} đã thay đổi hoặc chưa chọn đủ vị trí. Hãy tải lại." });
            if (group.Any(l => (l.LocationType == "SPARE_PART") != (area.Category == "SPARE_PART")) ||
                group.Any(l => l.Description != "__INSTRUMENT_ROW_PLACEHOLDER__" &&
                    (area.Category is "ACCESSORY" or "LIQUIDATION") == !string.IsNullOrWhiteSpace(l.Rack) && l.LocationType != "SPARE_PART"))
                return BadRequest(new { message = $"Cấu trúc dãy {row.Name} không phù hợp với khu vực. Đàn cơ/điện dùng ô; phụ kiện/thanh lý dùng dãy; linh kiện dùng kệ." });
            if (active.Any(l => l.Zone == area.Name.Trim() && l.Aisle == row.Name.Trim() && !row.LocationIds.Contains(l.LocationId)))
                return Conflict(new { message = $"Dãy {row.Name} đã tồn tại trong {area.Name}." });
        }

        foreach (var row in document.Rows.Where(r => r.AreaId is not null))
        {
            var area = document.Areas.Single(a => a.Id == row.AreaId);
            var type = area.Category == "SPARE_PART" ? "SPARE_PART" : "INSTRUMENT";
            if (row.LocationIds.Count == 0 && active.Any(l => l.LocationType == type && l.Zone == area.Name.Trim() && l.Aisle == row.Name.Trim()))
                return Conflict(new { message = $"Dãy {row.Name} đã có trong kho; hãy dùng dãy hiện có từ danh sách." });
        }

        var rackRows = document.Rows.Where(r => r.LocationIds.Count > 0 &&
            document.Areas.Any(a => a.Id == r.AreaId && a.Category == "SPARE_PART")).ToList();
        if (rackRows.Any(r => r.Count > Math.Max(200, r.LocationIds.Count)))
            return BadRequest(new { message = "Số kệ phải từ 1 đến 200. Dãy kệ có sẵn vượt 200 chỉ được giảm số lượng." });

        var removedRacks = rackRows.SelectMany(r => r.LocationIds.OrderBy(id => id).Skip(r.Count)).ToList();
        if (removedRacks.Count > 0 && await HasRackStockOrPendingMovement(removedRacks, ct))
            return Conflict(new { message = "Không thể giảm số kệ vì có kệ cần bỏ vẫn đang chứa hàng hoặc có giao dịch nhập, hoàn kho chưa hoàn tất." });

        foreach (var id in removedRacks) byId[id].IsActive = false;

        var pending = new Dictionary<FloorRow, List<WarehouseLocation>>();
        foreach (var row in document.Rows.Where(r => r.AreaId is not null))
        {
            var area = document.Areas.Single(a => a.Id == row.AreaId);
            var noCells = area.Category is "ACCESSORY" or "LIQUIDATION";
            var isRack = area.Category == "SPARE_PART";
            if (noCells) row.Count = 1;
            if (row.LocationIds.Count > 0)
            {
                if (isRack && row.Count < row.LocationIds.Count)
                    row.LocationIds = row.LocationIds.OrderBy(id => id).Take(row.Count).ToList();
                foreach (var id in row.LocationIds)
                {
                    var loc = byId[id];
                    loc.Zone = area.Name.Trim(); loc.Aisle = row.Name.Trim();
                    loc.Description = Regex.Replace(loc.Description ?? "", @"\s*\[cat:[A-Z_]+\]", "", RegexOptions.IgnoreCase).Trim();
                    if (loc.Description != "__INSTRUMENT_ROW_PLACEHOLDER__")
                        loc.Description = $"{loc.Description} [cat:{area.Category}]".Trim();
                }
                if (!isRack) row.Count = noCells ? 1 : row.LocationIds.Count;
            }
            if (row.Count > row.LocationIds.Count)
            {
                var prefix = $"WL-{Guid.NewGuid():N}"[..15].ToUpperInvariant();
                var created = new List<WarehouseLocation>();
                var existing = row.LocationIds.Select(id => byId[id]).ToList();
                var rackLabels = existing.Select(l => l.Rack?.Trim().Normalize()).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var names = existing.Select(l => l.LocationName?.Trim().Normalize()).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var number = row.LocationIds.Count + 1;
                for (var i = row.LocationIds.Count; i < row.Count; i++)
                {
                    if (isRack)
                        while (rackLabels.Contains(number.ToString()) || names.Contains($"Kệ {number} - {row.Name.Trim().Normalize()}")) number++;
                    var label = isRack ? number++ : i + 1;
                    var loc = new WarehouseLocation
                    {
                        LocationCode = $"{prefix}-{i + 1:000}",
                        LocationName = noCells ? row.Name.Trim() : $"{(isRack ? "Kệ" : "Ô")} {label} - {row.Name.Trim()}",
                        LocationType = isRack ? "SPARE_PART" : "INSTRUMENT",
                        Zone = area.Name.Trim(), Aisle = row.Name.Trim(), Rack = noCells ? null : label.ToString(),
                        Description = $"[cat:{area.Category}]" + (area.Category is "ACOUSTIC" or "ELECTRIC" ? $" [grid:{i / 2},{i % 2}]" : ""),
                        QuantityBox = isRack ? row.Capacity : null, IsActive = true
                    };
                    db.WarehouseLocations.Add(loc); created.Add(loc);
                }
                pending[row] = created;
            }
            row.SourceType = area.Category == "SPARE_PART" ? "SPARE_PART" : "INSTRUMENT";
        }

        // Save new locations first so their assigned IDs can be included in the layout.
        await db.SaveChangesAsync(ct);
        foreach (var (row, locations) in pending) row.LocationIds.AddRange(locations.Select(l => l.LocationId));
        document.Revision = Guid.NewGuid().ToString("N");
        if (saved is null) { saved = new WarehouseFloorPlan(); db.WarehouseFloorPlans.Add(saved); }
        saved.Revision = document.Revision; saved.DocumentJson = JsonSerializer.Serialize(document, Json); saved.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(document);
    }

    private async Task<bool> HasRackStockOrPendingMovement(List<long> rackIds, CancellationToken ct) =>
        await db.SparePartLots.AnyAsync(l => l.LocationId.HasValue && rackIds.Contains(l.LocationId.Value) && l.RemainingQuantity > 0, ct)
        || await db.SpareParts.AnyAsync(p => p.LocationId.HasValue && rackIds.Contains(p.LocationId.Value)
            && p.StockQuantity > (db.SparePartLots.Where(l => l.SparePartId == p.SparePartId).Sum(l => (int?)l.RemainingQuantity) ?? 0), ct)
        || await db.ReceivingQuantityEntries.AnyAsync(e => e.LocationId.HasValue && rackIds.Contains(e.LocationId.Value)
            && e.ReceivingRecord.Status != ReceivingRecordStatus.Completed && e.ReceivingRecord.Status != ReceivingRecordStatus.Cancelled
            && !db.SparePartLots.Any(l => l.ReceivingQuantityEntryId == e.ReceivingQuantityEntryId), ct)
        || await db.RepairMaterialAllocations.AnyAsync(a => a.Lot.LocationId.HasValue && rackIds.Contains(a.Lot.LocationId.Value)
            && a.UsedQuantity == null, ct);
}
