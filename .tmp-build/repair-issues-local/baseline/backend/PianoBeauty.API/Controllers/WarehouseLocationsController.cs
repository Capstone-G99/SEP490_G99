using System.Data;
using System.Text.Json;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.Commands;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.API.Services;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-locations")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class WarehouseLocationsController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeautyDbContext _dbContext;

    public WarehouseLocationsController(IMediator mediator, PianoBeautyDbContext dbContext)
    {
        _mediator = mediator;
        _dbContext = dbContext;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? locationType = null,
        [FromQuery] bool? isActive = true)
    {
        var result = await _mediator.Send(new GetAllWarehouseLocationsQuery(locationType, isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(WarehouseLocationDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetWarehouseLocationByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Lấy danh sách vị trí trong kho, kèm số lượng Instrument đang cất.
    /// Sort tăng dần theo số lượng (ít nhất trước). Dùng cho dropdown nhập hàng.
    /// </summary>
    [HttpGet("options")]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationOptionDto>), 200)]
    public async Task<IActionResult> GetOptions([FromQuery] string? locationType = null, [FromQuery] long? warehouseId = null,
        [FromQuery] bool emptyOnly = false)
    {
        var result = await _mediator.Send(new GetWarehouseLocationOptionsQuery(locationType, warehouseId, emptyOnly));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new CreateWarehouseLocationCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new UpdateWarehouseLocationCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPut("{id:long}/labels")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> UpdateLabels(long id, UpdateWarehouseLocationLabelsDto dto, CancellationToken ct)
    {
        var rack = dto.Rack?.Trim();
        var name = dto.LocationName?.Trim();
        if (rack is { Length: 0 or > 50 })
            return BadRequest(new { message = "Số ô / ký hiệu ô hoặc tên kệ phải có từ 1 đến 50 ký tự." });
        if (name is { Length: > 150 })
            return BadRequest(new { message = "Tên vị trí hiển thị không được vượt quá 150 ký tự." });

        return await _dbContext.Database.CreateExecutionStrategy().ExecuteAsync<IActionResult>(async () =>
        {
            // Keep the duplicate check and write in one transaction, including concurrent edits to other cells.
            await using var transaction = _dbContext.Database.IsRelational()
                ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                : null;
            _dbContext.ChangeTracker.Clear();
            var location = await _dbContext.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == id, ct);
            if (location is null)
                return NotFound(new { error = new { code = "LOCATION_NOT_FOUND", message = "Vị trí kho không còn tồn tại. Hãy tải lại danh sách vị trí." } });

            var type = location.LocationType.Trim().ToUpperInvariant();
            var savedRack = rack ?? location.Rack?.Trim();
            if (type == "SPARE_PART" && !string.IsNullOrEmpty(name) && SameLabel(savedRack, name))
                return BadRequest(new { message = "Tên vị trí hiển thị phải khác ký hiệu kệ." });

            var zone = location.Zone?.Trim().ToUpperInvariant() ?? "";
            var aisle = string.IsNullOrWhiteSpace(location.Aisle) ? "DÃY CHUNG" : location.Aisle.Trim().ToUpperInvariant();
            var others = await _dbContext.WarehouseLocations.AsNoTracking()
                .Where(l => l.LocationId != id && l.IsActive && l.Description != "__INSTRUMENT_ROW_PLACEHOLDER__"
                    && l.LocationType.Trim().ToUpper() == type && (l.Zone ?? "").Trim().ToUpper() == zone
                    && ((l.Aisle ?? "").Trim() == "" ? "DÃY CHUNG" : l.Aisle!.Trim().ToUpper()) == aisle)
                .Select(l => new { l.Rack, l.LocationName })
                .ToListAsync(ct);

            if (!string.IsNullOrEmpty(savedRack) && others.Any(l => SameLabel(l.Rack, savedRack)))
            {
                var field = type == "SPARE_PART" ? "Tên kệ" : "Số ô / ký hiệu ô";
                return Conflict(new { message = $"{field} \"{savedRack}\" đã tồn tại trong dãy này." });
            }
            if (!string.IsNullOrEmpty(name) && others.Any(l => SameLabel(l.LocationName, name)))
                return Conflict(new { message = $"Tên vị trí hiển thị \"{name}\" đã tồn tại trong dãy này." });

            if (rack is not null)
                location.Rack = rack;
            location.LocationName = string.IsNullOrEmpty(name) ? null : name;
            await _dbContext.SaveChangesAsync(ct);
            if (transaction is not null)
                await transaction.CommitAsync(ct);
            return NoContent();
        });
    }

    private static bool SameLabel(string? existing, string value) =>
        string.Equals(existing?.Trim().Normalize(), value.Normalize(), StringComparison.OrdinalIgnoreCase);

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteWarehouseLocationCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    public sealed record DeactivateLocationsRequest(List<long> LocationIds, string? AreaName = null);

    [HttpPost("deactivate")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> Deactivate([FromBody] DeactivateLocationsRequest request, CancellationToken ct)
    {
        var ids = request.LocationIds?.Distinct().ToList() ?? [];
        if (ids.Count == 0 || ids.Count > 1000 || ids.Any(id => id <= 0))
            return BadRequest(new { message = "Danh sách vị trí không hợp lệ." });

        var strategy = _dbContext.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync<IActionResult>(async () =>
        {
            _dbContext.ChangeTracker.Clear();
            await using var tx = _dbContext.Database.IsRelational()
                ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
            var locations = await _dbContext.WarehouseLocations.Where(l => ids.Contains(l.LocationId)).ToListAsync(ct);
            if (locations.Count != ids.Count)
                return Conflict(new { message = "Một vị trí không còn tồn tại. Hãy tải lại danh sách." });
            if (await WarehouseLocationOccupancy.HasStockOrPendingMovementAsync(_dbContext, ids, ct))
                return Conflict(new { message = "Không thể xóa vì khu vực, dãy hoặc ô vẫn còn hàng hay giao dịch chưa hoàn tất." });
            var floorPlan = await _dbContext.WarehouseFloorPlans.SingleOrDefaultAsync(p => p.Id == 1, ct);
            if (floorPlan is not null)
            {
                var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
                var document = JsonSerializer.Deserialize<WarehouseFloorPlanDocument>(floorPlan.DocumentJson, json)!;
                var removedIds = ids.ToHashSet();
                var changed = false;
                foreach (var row in document.Rows.ToList())
                {
                    if (!row.LocationIds.Any(removedIds.Contains)) continue;
                    var remaining = row.LocationIds.Where(id => !removedIds.Contains(id)).ToList();
                    if (remaining.Count == 0) document.Rows.Remove(row);
                    else { row.LocationIds = remaining; row.Count = remaining.Count; }
                    changed = true;
                }
                if (!string.IsNullOrWhiteSpace(request.AreaName))
                {
                    var name = request.AreaName.Trim();
                    var area = document.Areas.FirstOrDefault(a => string.Equals(a.Name.Trim(), name, StringComparison.OrdinalIgnoreCase));
                    if (area is not null)
                    {
                        var others = await _dbContext.WarehouseLocations.AnyAsync(l => l.IsActive && !ids.Contains(l.LocationId)
                            && l.Zone != null && l.Zone.Trim().ToUpper() == name.ToUpper(), ct);
                        if (others || document.Rows.Any(r => r.AreaId == area.Id && r.LocationIds.Count > 0))
                            return Conflict(new { message = "Khu vực đã thay đổi. Hãy tải lại trước khi xóa." });
                        document.Rows.RemoveAll(r => r.AreaId == area.Id);
                        document.Areas.Remove(area);
                        changed = true;
                    }
                }
                if (changed)
                {
                    document.Revision = Guid.NewGuid().ToString("N");
                    floorPlan.Revision = document.Revision;
                    floorPlan.DocumentJson = JsonSerializer.Serialize(document, json);
                    floorPlan.UpdatedAt = DateTime.UtcNow;
                }
            }
            foreach (var location in locations) location.IsActive = false;
            await _dbContext.SaveChangesAsync(ct);
            if (tx is not null) await tx.CommitAsync(ct);
            return NoContent();
        });
    }

    /// <summary>
    /// Temporary development helper: empties every warehouse position while
    /// preserving the warehouse map and inbound audit history.
    /// </summary>
    [HttpDelete("test-data/inventory")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> ClearInventoryTestData()
    {
        var strategy = _dbContext.Database.CreateExecutionStrategy();
        var counts = await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _dbContext.Database.BeginTransactionAsync();

            var detachedReceivingInstruments = await _dbContext.ReceivingInstruments
                .Where(item => item.LocationId != null || item.MaterialisedInstrumentId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.MaterialisedInstrumentId, (long?)null));

            var detachedQuantityEntries = await _dbContext.ReceivingQuantityEntries
                .Where(item => item.LocationId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null));

            var clearedInstruments = await _dbContext.Instruments
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.Status, "Scrapped")
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            var clearedAccessories = await _dbContext.Accessories
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.StockQuantity, 0)
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            var clearedSpareParts = await _dbContext.SpareParts
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.StockQuantity, 0)
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            await transaction.CommitAsync();
            return new
            {
                clearedInstruments,
                clearedAccessories,
                clearedSpareParts,
                detachedReceivingInstruments,
                detachedQuantityEntries,
            };
        });

        return Ok(counts);
    }
}
