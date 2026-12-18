using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations;
using System.Data;
using System.Text.Json;
using MediatR;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Features.WarehouseLocations.Commands;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class WarehouseLocationMaintenanceRepository(PianoBeautyDbContext _dbContext) : IWarehouseLocationMaintenanceRepository
{
    public async Task<OperationOutcome> UpdateLabelsAsync(long id, UpdateWarehouseLocationLabelsDto dto, CancellationToken ct)
    {
        var rack = dto.Rack?.Trim();
        var name = dto.LocationName?.Trim();
        if (rack is { Length: 0 or > 50 })
        {
            return OperationOutcome.Invalid(new
            {
                message = "Số ô / ký hiệu ô hoặc tên kệ phải có từ 1 đến 50 ký tự."
            });
        }

        if (name is { Length: > 150 })
        {
            return OperationOutcome.Invalid(new
            {
                message = "Tên vị trí hiển thị không được vượt quá 150 ký tự."
            });
        }

        return await _dbContext.Database.CreateExecutionStrategy().ExecuteAsync<OperationOutcome>(async () =>
        {
            // Keep the duplicate check and write in one transaction, including concurrent edits to other cells.
            await using var transaction = _dbContext.Database.IsRelational()
                ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                : null;
            _dbContext.ChangeTracker.Clear();
            var location = await _dbContext.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == id, ct);
            if (location is null)
            {
                return OperationOutcome.Missing(new
                {
                    error = new
                    {
                        code = "LOCATION_NOT_FOUND",
                        message = "Vị trí kho không còn tồn tại. Hãy tải lại danh sách vị trí."
                    }
                });
            }

            var type = location.LocationType.Trim().ToUpperInvariant();
            var savedRack = rack ?? location.Rack?.Trim();
            if (type == "SPARE_PART" && !string.IsNullOrEmpty(name) && SameLabel(savedRack, name))
            {
                return OperationOutcome.Invalid(new
                {
                    message = "Tên vị trí hiển thị phải khác ký hiệu kệ."
                });
            }

            var zone = location.Zone?.Trim().ToUpperInvariant() ?? "";
            var aisle = string.IsNullOrWhiteSpace(location.Aisle) ? "DÃY CHUNG" : location.Aisle.Trim().ToUpperInvariant();
            var others = await _dbContext.WarehouseLocations
                .AsNoTracking()
                .Where(l => l.LocationId != id && l.IsActive && l.Description != "__INSTRUMENT_ROW_PLACEHOLDER__"
                    && l.LocationType.Trim().ToUpper() == type && (l.Zone ?? "").Trim().ToUpper() == zone
                    && ((l.Aisle ?? "").Trim() == "" ? "DÃY CHUNG" : l.Aisle!.Trim().ToUpper()) == aisle)
                .Select(l => new { l.Rack, l.LocationName })
                .ToListAsync(ct);

            if (!string.IsNullOrEmpty(savedRack) && others.Any(l => SameLabel(l.Rack, savedRack)))
            {
                var field = type == "SPARE_PART" ? "Tên kệ" : "Số ô / ký hiệu ô";
                return OperationOutcome.Conflict(new
                {
                    message = $"{field} \"{savedRack}\" đã tồn tại trong dãy này."
                });
            }
            if (!string.IsNullOrEmpty(name) && others.Any(l => SameLabel(l.LocationName, name)))
            {
                return OperationOutcome.Conflict(new
                {
                    message = $"Tên vị trí hiển thị \"{name}\" đã tồn tại trong dãy này."
                });
            }

            if (rack is not null)
            {
                location.Rack = rack;
            }

            location.LocationName = string.IsNullOrEmpty(name) ? null : name;
            await _dbContext.SaveChangesAsync(ct);
            if (transaction is not null)
            {
                await transaction.CommitAsync(ct);
            }

            return OperationOutcome.Empty();
        });
    }

    private static bool SameLabel(string? existing, string value)
    {
        return string.Equals(existing?.Trim().Normalize(), value.Normalize(), StringComparison.OrdinalIgnoreCase);
    }

    public async Task<OperationOutcome> DeactivateAsync(DeactivateLocationsRequest request, CancellationToken ct)
    {
        var ids = request.LocationIds?.Distinct().ToList() ?? [];
        if (ids.Count == 0 || ids.Count > 1000 || ids.Any(id => id <= 0))
        {
            return OperationOutcome.Invalid(new
            {
                message = "Danh sách vị trí không hợp lệ."
            });
        }

        var strategy = _dbContext.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync<OperationOutcome>(async () =>
        {
            _dbContext.ChangeTracker.Clear();
            await using var tx = _dbContext.Database.IsRelational()
                ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
            var locations = await _dbContext.WarehouseLocations
                .Where(l => ids.Contains(l.LocationId))
                .ToListAsync(ct);
            if (locations.Count != ids.Count)
            {
                return OperationOutcome.Conflict(new
                {
                    message = "Một vị trí không còn tồn tại. Hãy tải lại danh sách."
                });
            }

            if (await WarehouseLocationOccupancy.HasStockOrPendingMovementAsync(_dbContext, ids, ct))
            {
                return OperationOutcome.Conflict(new
                {
                    message = "Không thể xóa vì khu vực, dãy hoặc ô vẫn còn hàng hay giao dịch chưa hoàn tất."
                });
            }

            var floorPlan = await _dbContext.WarehouseFloorPlans.SingleOrDefaultAsync(p => p.Id == 1, ct);
            if (floorPlan is not null)
            {
                var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
                var document = JsonSerializer.Deserialize<WarehouseFloorPlanDocument>(floorPlan.DocumentJson, json)!;
                var removedIds = ids.ToHashSet();
                var changed = false;
                foreach (var row in document.Rows.ToList())
                {
                    if (!row.LocationIds.Any(removedIds.Contains))
                    {
                        continue;
                    }

                    var remaining = row.LocationIds.Where(id => !removedIds.Contains(id)).ToList();
                    if (remaining.Count == 0)
                    {
                        document.Rows.Remove(row);
                    }
                    else
                    {
                        row.LocationIds = remaining;
                        row.Count = remaining.Count;
                    }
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
                        {
                            return OperationOutcome.Conflict(new
                            {
                                message = "Khu vực đã thay đổi. Hãy tải lại trước khi xóa."
                            });
                        }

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
            foreach (var location in locations)
            {
                location.IsActive = false;
            }

            await _dbContext.SaveChangesAsync(ct);
            if (tx is not null)
            {
                await tx.CommitAsync(ct);
            }

            return OperationOutcome.Empty();
        });
    }

    /// <summary>
    /// Temporary development helper: empties every warehouse position while
    /// preserving the warehouse map and inbound audit history.
    /// </summary>

    public async Task<OperationOutcome> ClearInventoryTestDataAsync()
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

        return OperationOutcome.Success(counts);
    }
}
