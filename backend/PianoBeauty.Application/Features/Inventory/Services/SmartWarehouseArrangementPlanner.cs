using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Services;

/// <summary>
/// Builds a deterministic UC-16B proposal from the current warehouse state.
/// It groups placed instruments into New/Used areas, gives every brand its own
/// aisle, then fills the earliest empty cell in that aisle from the highest
/// occupied cell. The planner is pure: it never mutates entities or the database.
/// </summary>
public static partial class SmartWarehouseArrangementPlanner
{
    private const string NewZone = "Khu vực Đàn Mới";
    private const string UsedZone = "Khu vực Đàn Cũ";
    private static readonly string[] BlockedStatuses = ["Sold", "Scrapped", "Dispatching"];

    /// <summary>
    /// Produces a state-bound preview. Unknown conditions, unassigned instruments,
    /// terminal instruments, and duplicate occupancy are excluded with warnings.
    /// No swap is proposed; every destination is empty in the preview snapshot.
    /// </summary>
    public static SmartArrangementPreviewDto Build(
        IReadOnlyList<WarehouseLocation> locations,
        IReadOnlyList<Instrument> instruments,
        DateTime? generatedAt = null)
    {
        if (locations.Any(IsMechanismCell))
        {
            return BuildConfiguredRows(locations, instruments, generatedAt);
        }

        var cells = locations
                    .Where(IsActiveInstrumentCell)
                    .OrderBy(GetCellSequence)
                    .ThenBy(location => location.LocationCode, StringComparer.OrdinalIgnoreCase)
                    .ThenBy(location => location.LocationId)
                    .ToList();
        var cellIds = cells.Select(location => location.LocationId).ToHashSet();
        var warnings = new List<string>();

        var occupants = instruments
            .Where(instrument => instrument.LocationId.HasValue && cellIds.Contains(instrument.LocationId.Value))
            .GroupBy(instrument => instrument.LocationId!.Value)
            .ToDictionary(group => group.Key, group => group.OrderBy(instrument => instrument.InstrumentId).ToList());

        foreach (var duplicate in occupants.Where(pair => pair.Value.Count > 1))
        {
            warnings.Add($"Ô {cells.First(cell => cell.LocationId == duplicate.Key).LocationCode} đang chứa nhiều hơn một đàn nên không được đề xuất tự động.");
        }

        var eligible = new List<EligibleInstrument>();
        foreach (var instrument in instruments.OrderBy(item => item.InstrumentId))
        {
            if (!instrument.LocationId.HasValue)
            {
                if (!BlockedStatuses.Contains(instrument.Status, StringComparer.OrdinalIgnoreCase))
                {
                    warnings.Add($"{instrument.InventoryNumber} chưa có vị trí kho nên chưa thể sắp xếp.");
                }
                continue;
            }

            if (!cellIds.Contains(instrument.LocationId.Value))
            {
                continue;
            }

            if (occupants[instrument.LocationId.Value].Count > 1)
            {
                continue;
            }

            if (BlockedStatuses.Contains(instrument.Status, StringComparer.OrdinalIgnoreCase))
            {
                warnings.Add($"{instrument.InventoryNumber} đang ở trạng thái {instrument.Status} nên được giữ nguyên.");
                continue;
            }

            var zone = NormalizeConditionZone(instrument.Condition);
            if (zone is null)
            {
                warnings.Add($"{instrument.InventoryNumber} có tình trạng '{instrument.Condition}' chưa xác định là Mới hay Cũ.");
                continue;
            }

            var brand = CleanLabel(instrument.Model?.Brand?.BrandName, "Chưa xác định");
            eligible.Add(new EligibleInstrument(
                instrument,
                zone,
                brand,
                $"Dãy {brand}"));
        }

        var groups = eligible
            .GroupBy(item => new ArrangementGroup(item.Zone, item.Brand, item.Aisle))
            .OrderBy(group => group.Key.Zone == NewZone ? 0 : 1)
            .ThenBy(group => group.Key.Brand, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(group => group.Key, group => group.ToList());

        var assignments = new Dictionary<long, ArrangementGroup>();
        foreach (var item in eligible)
        {
            assignments[item.Instrument.LocationId!.Value] = new ArrangementGroup(item.Zone, item.Brand, item.Aisle);
        }

        var reservedCells = occupants
            .Where(pair => !assignments.ContainsKey(pair.Key))
            .Select(pair => pair.Key)
            .ToHashSet();

        foreach (var cell in cells.Where(cell => !occupants.ContainsKey(cell.LocationId)))
        {
            var existingGroup = groups.Keys.FirstOrDefault(group =>
                Same(cell.Zone, group.Zone) && Same(cell.Aisle, group.Aisle));
            if (existingGroup is not null)
            {
                assignments[cell.LocationId] = existingGroup;
            }
        }

        var orderedGroups = groups.Keys
            .OrderBy(group => group.Zone == NewZone ? 0 : 1)
            .ThenBy(group => group.Brand, StringComparer.OrdinalIgnoreCase)
            .ToList();
        foreach (var cell in cells.Where(cell =>
                     !occupants.ContainsKey(cell.LocationId) &&
                     !assignments.ContainsKey(cell.LocationId)))
        {
            if (orderedGroups.Count == 0)
            {
                break;
            }

            var selected = orderedGroups
                .OrderBy(group => assignments.Values.Count(value => value == group) - groups[group].Count)
                .ThenBy(group => group.Zone == NewZone ? 0 : 1)
                .ThenBy(group => group.Brand, StringComparer.OrdinalIgnoreCase)
                .First();
            assignments[cell.LocationId] = selected;
        }

        var locationUpdates = cells
            .Where(cell => assignments.TryGetValue(cell.LocationId, out var group) &&
                           (!Same(cell.Zone, group.Zone) || !Same(cell.Aisle, group.Aisle)))
            .Select(cell =>
            {
                var group = assignments[cell.LocationId];
                return new SmartArrangementLocationUpdateDto
                {
                    LocationId = cell.LocationId,
                    LocationCode = cell.LocationCode,
                    FromZone = cell.Zone,
                    FromAisle = cell.Aisle,
                    ToZone = group.Zone,
                    ToAisle = group.Aisle,
                    Reason = $"Phân ô vào {group.Zone}, {group.Aisle}."
                };
            })
            .OrderBy(update => update.ToZone, StringComparer.OrdinalIgnoreCase)
            .ThenBy(update => update.ToAisle, StringComparer.OrdinalIgnoreCase)
            .ThenBy(update => update.LocationCode, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var eligibleByLocation = eligible.ToDictionary(item => item.Instrument.LocationId!.Value);
        var moves = new List<SmartArrangementMoveDto>();
        foreach (var group in orderedGroups)
        {
            var groupCells = cells
                .Where(cell => assignments.GetValueOrDefault(cell.LocationId) == group && !reservedCells.Contains(cell.LocationId))
                .OrderBy(GetCellSequence)
                .ThenBy(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                .ThenBy(cell => cell.LocationId)
                .ToList();
            var occupiedIndices = groupCells
                .Select((cell, index) => new { cell, index })
                .Where(item => eligibleByLocation.TryGetValue(item.cell.LocationId, out var value) &&
                               value.Zone == group.Zone && value.Brand == group.Brand)
                .ToList();
            if (occupiedIndices.Count == 0)
            {
                continue;
            }

            var lastOccupiedIndex = occupiedIndices.Max(item => item.index);
            var emptyTargets = groupCells
                .Select((cell, index) => new { cell, index })
                .Where(item => item.index < lastOccupiedIndex && !occupants.ContainsKey(item.cell.LocationId))
                .OrderBy(item => item.index)
                .ToList();
            var sources = occupiedIndices
                .OrderByDescending(item => item.index)
                .ToList();

            foreach (var target in emptyTargets)
            {
                var source = sources.FirstOrDefault(item => item.index > target.index);
                if (source is null)
                {
                    break;
                }

                sources.Remove(source);
                var item = eligibleByLocation[source.cell.LocationId];
                moves.Add(new SmartArrangementMoveDto
                {
                    InstrumentId = item.Instrument.InstrumentId,
                    InventoryNumber = item.Instrument.InventoryNumber,
                    InstrumentName = $"{item.Brand} {CleanLabel(item.Instrument.Model?.ModelName, string.Empty)}".Trim(),
                    ConditionGroup = item.Zone,
                    BrandName = item.Brand,
                    FromLocationId = source.cell.LocationId,
                    FromLocationCode = source.cell.LocationCode,
                    ToLocationId = target.cell.LocationId,
                    ToLocationCode = target.cell.LocationCode,
                    Aisle = item.Aisle,
                    Reason = $"Lấp ô trống {target.cell.LocationCode} bằng đàn ở vị trí cao nhất {source.cell.LocationCode}."
                });
            }
        }

        var zones = eligible
            .GroupBy(item => item.Zone)
            .OrderBy(group => group.Key == NewZone ? 0 : 1)
            .Select(group => new SmartArrangementZoneDto
            {
                Zone = group.Key,
                InstrumentCount = group.Count(),
                AisleCount = group
                    .Select(item => item.Aisle)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Count()
            })
            .ToList();

        return new SmartArrangementPreviewDto
        {
            PlanId = BuildPlanId(cells, instruments),
            GeneratedAt = generatedAt ?? DateTime.UtcNow,
            HasChanges = locationUpdates.Count > 0 || moves.Count > 0,
            EligibleInstrumentCount = eligible.Count,
            MoveCount = moves.Count,
            LocationUpdateCount = locationUpdates.Count,
            Zones = zones,
            LocationUpdates = locationUpdates,
            Moves = moves,
            Warnings = warnings.Distinct(StringComparer.OrdinalIgnoreCase).ToList()
        };
    }

    private static bool IsActiveInstrumentCell(WarehouseLocation location)
    {
        return location.IsActive && string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsMechanismCell(WarehouseLocation location)
    {
        return IsActiveInstrumentCell(location) &&
        (Regex.IsMatch(location.Description ?? "", @"\[cat:(ACOUSTIC|ELECTRIC)\]", RegexOptions.IgnoreCase) ||
         Regex.IsMatch(location.Zone ?? "", "Đàn cơ|Đàn điện|ACOUSTIC|ELECTRIC", RegexOptions.IgnoreCase));
    }

    // Physical zones and rows configured on the floor plan are never relabelled
    // from New/Used condition or allocated across an unrelated area.
    private static SmartArrangementPreviewDto BuildConfiguredRows(
        IReadOnlyList<WarehouseLocation> locations,
            IReadOnlyList<Instrument> instruments,
            DateTime? generatedAt)
    {
        var cells = locations
            .Where(l => IsMechanismCell(l) && !string.IsNullOrWhiteSpace(l.Rack))
            .ToList();
        var occupants = instruments
            .Where(i => i.LocationId.HasValue)
            .GroupBy(i => i.LocationId!.Value)
            .ToDictionary(g => g.Key, g => g.ToList());
        var moves = new List<SmartArrangementMoveDto>();
        var warnings = new List<string>();
        var eligibleCount = 0;
        foreach (var group in cells.GroupBy(l => new { l.Zone, l.Aisle }))
        {
            var ordered = group.OrderBy(GetCellSequence).ThenBy(l => l.LocationId).ToList();
            var sources = ordered
                .Select((cell, index) => new { cell, index })
                .Where(x => occupants.TryGetValue(x.cell.LocationId, out var items) && items.Count == 1 &&
                    !BlockedStatuses.Contains(items[0].Status, StringComparer.OrdinalIgnoreCase))
                        .OrderByDescending(x => x.index)
                        .ToList();
            eligibleCount += sources.Count;
            foreach (var duplicate in ordered.Where(l => occupants.GetValueOrDefault(l.LocationId)?.Count > 1))
            {
                warnings.Add($"Ô {duplicate.LocationCode} đang chứa nhiều hơn một đàn nên được giữ nguyên.");
            }

            foreach (var target in ordered
                .Select((cell, index) => new { cell, index })
                .Where(x => !occupants.ContainsKey(x.cell.LocationId)))
            {
                var source = sources.FirstOrDefault(x => x.index > target.index);
                if (source is null)
                {
                    break;
                }

                sources.Remove(source);
                var instrument = occupants[source.cell.LocationId][0];
                var brand = CleanLabel(instrument.Model?.Brand?.BrandName, "Chưa xác định");
                moves.Add(new SmartArrangementMoveDto
                {
                    InstrumentId = instrument.InstrumentId,
                    InventoryNumber = instrument.InventoryNumber,
                    InstrumentName = $"{brand} {instrument.Model?.ModelName}".Trim(),
                    BrandName = brand,
                    ConditionGroup = group.Key.Zone ?? "",
                    Aisle = group.Key.Aisle ?? "",
                    FromLocationId = source.cell.LocationId,
                    FromLocationCode = source.cell.LocationCode,
                    ToLocationId = target.cell.LocationId,
                    ToLocationCode = target.cell.LocationCode,
                    Reason = "Lấp ô trống trong cùng khu vực và dãy đã cấu hình trên mặt bằng."
                });
            }
        }
        return new SmartArrangementPreviewDto
        {
            PlanId = BuildPlanId(locations.Where(IsActiveInstrumentCell).OrderBy(GetCellSequence).ToList(), instruments),
            GeneratedAt = generatedAt ?? DateTime.UtcNow,
            HasChanges = moves.Count > 0,
            EligibleInstrumentCount = eligibleCount,
            MoveCount = moves.Count,
            LocationUpdateCount = 0,
            Moves = moves,
            LocationUpdates = [],
            Warnings = warnings,
            Zones = cells
                .GroupBy(l => l.Zone)
                .Select(g => new SmartArrangementZoneDto
            {
                Zone = g.Key ?? "",
                AisleCount = g.Select(l => l.Aisle).Distinct().Count(),
                InstrumentCount = g.Sum(l => occupants.GetValueOrDefault(l.LocationId)?.Count ?? 0)
            })
                .ToList()
        };
    }

    private static string? NormalizeConditionZone(string? condition)
    {
        var normalized = CleanLabel(condition, string.Empty).ToUpperInvariant();
        if (normalized is "NEW" or "MỚI" or "MOI")
        {
            return NewZone;
        }

        if (normalized is "USED" or "CŨ" or "CU" or "SECONDHAND" or "REFURBISHED")
        {
            return UsedZone;
        }

        return null;
    }

    private static string CleanLabel(string? value, string fallback)
    {
        return string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();
    }

    private static bool Same(string? left, string? right)
    {
        return string.Equals(left?.Trim(), right?.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    private static int GetCellSequence(WarehouseLocation location)
    {
        var source = !string.IsNullOrWhiteSpace(location.Rack) ? location.Rack : location.LocationCode;
        var matches = NumberPattern().Matches(source ?? string.Empty);
        return matches.Count == 0 || !int.TryParse(matches[^1].Value, out var value)
            ? int.MaxValue
            : value;
    }

    private static string BuildPlanId(
        IReadOnlyList<WarehouseLocation> cells,
        IReadOnlyList<Instrument> instruments)
    {
        var state = new StringBuilder();
        foreach (var cell in cells.OrderBy(item => item.LocationId))
        {
            state.Append("L|").Append(cell.LocationId).Append('|').Append(cell.LocationCode)
                .Append('|').Append(cell.Zone).Append('|').Append(cell.Aisle).Append('|')
                .Append(cell.Rack).Append('|').Append(cell.IsActive).Append('|').Append(cell.Description).AppendLine();
        }

        foreach (var instrument in instruments
                     .Where(item => item.LocationId.HasValue)
                     .OrderBy(item => item.InstrumentId))
        {
            state.Append("I|").Append(instrument.InstrumentId).Append('|')
                .Append(instrument.LocationId).Append('|').Append(instrument.Condition)
                .Append('|').Append(instrument.Status).Append('|')
                .Append(instrument.Model?.Brand?.BrandName).Append('|')
                .Append(instrument.Model?.ModelName).AppendLine();
        }

        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(state.ToString())));
    }

    private sealed record ArrangementGroup(string Zone, string Brand, string Aisle);
    private sealed record EligibleInstrument(
        Instrument Instrument,
        string Zone,
        string Brand,
        string Aisle);

    [GeneratedRegex(@"\d+")]
    private static partial Regex NumberPattern();
}
