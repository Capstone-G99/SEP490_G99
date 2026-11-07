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
    private const string ReserveZone = "Khu vực Dự Phòng";
    private const string ReserveAisle = "Dãy Ô Trống";
    private const string ReserveBrandKey = "__RESERVE__";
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
                NormalizeKey(brand),
                $"Dãy {brand}"));
        }

        var eligibleByLocation = eligible.ToDictionary(item => item.Instrument.LocationId!.Value);
        var groupDefinitions = eligible
            .GroupBy(item => new ArrangementGroupKey(item.Zone, item.BrandKey))
            .Select(group =>
            {
                var displayBrand = group
                    .GroupBy(item => item.Brand, StringComparer.OrdinalIgnoreCase)
                    .OrderByDescending(variant => variant.Count())
                    .ThenBy(variant => variant.Key, StringComparer.OrdinalIgnoreCase)
                    .Select(variant => variant.Key)
                    .First();
                var arrangementGroup = new ArrangementGroup(
                    group.Key.Zone,
                    group.Key.BrandKey,
                    displayBrand,
                    $"Dãy {displayBrand}");
                return new
                {
                    Group = arrangementGroup,
                    Items = group.OrderBy(item => item.Instrument.InstrumentId).ToList()
                };
            })
            .OrderBy(definition => definition.Group.Zone == NewZone ? 0 : 1)
            .ThenBy(definition => definition.Group.Brand, StringComparer.OrdinalIgnoreCase)
            .ToList();
        var orderedGroups = groupDefinitions.Select(definition => definition.Group).ToList();
        var groupByKey = orderedGroups.ToDictionary(
            group => new ArrangementGroupKey(group.Zone, group.BrandKey));
        var instrumentGroups = eligible.ToDictionary(
            item => item.Instrument.InstrumentId,
            item => groupByKey[new ArrangementGroupKey(item.Zone, item.BrandKey)]);

        // Cells occupied by ineligible/terminal/duplicate instruments are fixed
        // obstacles. Every Brand receives exactly as many cells as instruments,
        // so a Brand aisle cannot contain empty tail cells. Remaining empty cells
        // are preserved together in one reserve aisle.
        var reservedCells = occupants
            .Where(pair => !eligibleByLocation.ContainsKey(pair.Key))
            .Select(pair => pair.Key)
            .ToHashSet();
        var assignableCells = cells
            .Where(cell => !reservedCells.Contains(cell.LocationId))
            .ToList();
        var assignments = new Dictionary<long, ArrangementGroup>();
        var reserveGroup = new ArrangementGroup(
            ReserveZone,
            ReserveBrandKey,
            "Ô Trống",
            ReserveAisle);

        if (orderedGroups.Count > 0)
        {
            var nextCellIndex = 0;

            foreach (var group in orderedGroups)
            {
                var capacity = groupDefinitions
                    .First(definition => definition.Group == group)
                    .Items.Count;
                foreach (var cell in assignableCells.Skip(nextCellIndex).Take(capacity))
                {
                    assignments[cell.LocationId] = group;
                }
                nextCellIndex += capacity;
            }

            foreach (var cell in assignableCells.Skip(nextCellIndex))
            {
                assignments[cell.LocationId] = reserveGroup;
            }
        }

        var simulatedOccupants = eligibleByLocation.ToDictionary(pair => pair.Key, pair => pair.Value);
        var moves = new List<SmartArrangementMoveDto>();

        SmartArrangementMoveDto BuildMove(
            EligibleInstrument item,
            WarehouseLocation source,
            WarehouseLocation target,
            string reason) => new()
        {
            InstrumentId = item.Instrument.InstrumentId,
            InventoryNumber = item.Instrument.InventoryNumber,
            InstrumentName = $"{item.Brand} {CleanLabel(item.Instrument.Model?.ModelName, string.Empty)}".Trim(),
            ConditionGroup = item.Zone,
            BrandName = item.Brand,
            FromLocationId = source.LocationId,
            FromLocationCode = source.LocationCode,
            ToLocationId = target.LocationId,
            ToLocationCode = target.LocationCode,
            Aisle = instrumentGroups[item.Instrument.InstrumentId].Aisle,
            Reason = reason
        };

        void SimulateMove(
            EligibleInstrument item,
            WarehouseLocation source,
            WarehouseLocation target,
            string reason)
        {
            moves.Add(BuildMove(item, source, target, reason));
            simulatedOccupants.Remove(source.LocationId);
            simulatedOccupants[target.LocationId] = item;
        }

        // Move instruments into their exact-size Brand blocks. Productive moves
        // fill an empty Brand cell first. If the remaining mismatches form a
        // cycle, one instrument is temporarily moved into the reserve aisle to
        // free the next destination. Every emitted destination is empty at that
        // step; direct instrument-to-instrument swaps are never emitted.
        while (true)
        {
            WarehouseLocation? targetCell = null;
            WarehouseLocation? sourceCell = null;

            foreach (var candidateTarget in assignableCells.Where(cell =>
                         !simulatedOccupants.ContainsKey(cell.LocationId) &&
                         assignments.TryGetValue(cell.LocationId, out var candidateGroup) &&
                         candidateGroup != reserveGroup))
            {
                var targetGroup = assignments[candidateTarget.LocationId];
                var candidateSource = assignableCells
                    .Where(cell => simulatedOccupants.TryGetValue(cell.LocationId, out var item) &&
                                   instrumentGroups[item.Instrument.InstrumentId] == targetGroup &&
                                   assignments.TryGetValue(cell.LocationId, out var sourceGroup) &&
                                   sourceGroup != targetGroup)
                    .OrderByDescending(GetCellSequence)
                    .ThenByDescending(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                    .ThenByDescending(cell => cell.LocationId)
                    .FirstOrDefault();

                if (candidateSource is null)
                {
                    continue;
                }

                targetCell = candidateTarget;
                sourceCell = candidateSource;
                break;
            }

            if (targetCell is not null && sourceCell is not null)
            {
                var item = simulatedOccupants[sourceCell.LocationId];
                var targetGroupForMove = assignments[targetCell.LocationId];
                SimulateMove(
                    item,
                    sourceCell,
                    targetCell,
                    $"Đưa đàn {item.Brand} vào {targetGroupForMove.Aisle}: {sourceCell.LocationCode} → {targetCell.LocationCode}.");
                continue;
            }

            var misplacedSource = assignableCells
                .Where(cell => simulatedOccupants.TryGetValue(cell.LocationId, out var item) &&
                               assignments.TryGetValue(cell.LocationId, out var cellGroup) &&
                               cellGroup != instrumentGroups[item.Instrument.InstrumentId])
                .OrderByDescending(GetCellSequence)
                .ThenByDescending(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                .ThenByDescending(cell => cell.LocationId)
                .FirstOrDefault();
            if (misplacedSource is null)
            {
                break;
            }

            var reserveBuffer = assignableCells
                .Where(cell => assignments.TryGetValue(cell.LocationId, out var cellGroup) &&
                               cellGroup == reserveGroup &&
                               !simulatedOccupants.ContainsKey(cell.LocationId))
                .OrderBy(GetCellSequence)
                .ThenBy(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                .ThenBy(cell => cell.LocationId)
                .FirstOrDefault();
            if (reserveBuffer is null)
            {
                break;
            }

            var bufferedItem = simulatedOccupants[misplacedSource.LocationId];
            SimulateMove(
                bufferedItem,
                misplacedSource,
                reserveBuffer,
                $"Tạm chuyển đàn {bufferedItem.Brand} qua {ReserveAisle}: {misplacedSource.LocationCode} → {reserveBuffer.LocationCode}.");
        }

        var unresolvedBrandPlacements = simulatedOccupants
            .Where(pair => assignments.TryGetValue(pair.Key, out var assignedGroup) &&
                           instrumentGroups[pair.Value.Instrument.InstrumentId] != assignedGroup)
            .ToList();
        if (unresolvedBrandPlacements.Count > 0)
        {
            warnings.Add(
                $"Không thể tạo đề xuất an toàn cho {unresolvedBrandPlacements.Count} đàn vì không có đủ ô trống trung gian; hãy tạo ít nhất một ô trống rồi xem trước lại.");

            // Never expose a partially Brand-sorted plan: applying metadata for
            // contiguous blocks while mismatched instruments remain would make
            // the UI claim a Brand aisle that its occupants do not satisfy.
            assignments.Clear();
            moves.Clear();
            simulatedOccupants.Clear();
            foreach (var item in eligible)
            {
                simulatedOccupants[item.Instrument.LocationId!.Value] = item;
            }
        }

        // Exact-size Brand blocks should already be full here. Keep the explicit
        // compaction rule as a safety net and to preserve the 10 -> 5 behavior.
        foreach (var group in orderedGroups)
        {
            var groupCells = assignableCells
                .Where(cell => assignments.GetValueOrDefault(cell.LocationId) == group)
                .OrderBy(GetCellSequence)
                .ThenBy(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                .ThenBy(cell => cell.LocationId)
                .ToList();

            while (true)
            {
                var occupied = groupCells
                    .Select((cell, index) => new { Cell = cell, Index = index })
                    .Where(item => simulatedOccupants.TryGetValue(item.Cell.LocationId, out var instrument) &&
                                   instrumentGroups[instrument.Instrument.InstrumentId] == group)
                    .ToList();
                if (occupied.Count == 0)
                {
                    break;
                }

                var lastOccupiedIndex = occupied.Max(item => item.Index);
                var target = groupCells
                    .Select((cell, index) => new { Cell = cell, Index = index })
                    .FirstOrDefault(item => item.Index < lastOccupiedIndex &&
                                            !simulatedOccupants.ContainsKey(item.Cell.LocationId));
                if (target is null)
                {
                    break;
                }

                var source = occupied
                    .Where(item => item.Index > target.Index)
                    .OrderByDescending(item => item.Index)
                    .First();
                var instrument = simulatedOccupants[source.Cell.LocationId];
                SimulateMove(
                    instrument,
                    source.Cell,
                    target.Cell,
                    $"Lấp ô trống {target.Cell.LocationCode} bằng đàn ở vị trí cao nhất {source.Cell.LocationCode}.");
            }
        }

        var targetDescriptions = new Dictionary<long, string>();
        foreach (var group in orderedGroups.Append(reserveGroup).Distinct())
        {
            var groupCells = assignableCells
                .Where(cell => assignments.GetValueOrDefault(cell.LocationId) == group)
                .OrderBy(GetCellSequence)
                .ThenBy(cell => cell.LocationCode, StringComparer.OrdinalIgnoreCase)
                .ThenBy(cell => cell.LocationId)
                .ToList();
            for (var index = 0; index < groupCells.Count; index++)
            {
                targetDescriptions[groupCells[index].LocationId] = BuildLocationDescription(
                    groupCells[index].Description,
                    group,
                    index);
            }
        }

        var locationUpdates = cells
            .Where(cell => assignments.TryGetValue(cell.LocationId, out var group) &&
                           (!Same(cell.Zone, group.Zone) ||
                            !Same(cell.Aisle, group.Aisle) ||
                            !Same(cell.Description, targetDescriptions[cell.LocationId])))
            .Select(cell =>
            {
                var group = assignments[cell.LocationId];
                return new SmartArrangementLocationUpdateDto
                {
                    LocationId = cell.LocationId,
                    LocationCode = cell.LocationCode,
                    FromZone = cell.Zone,
                    FromAisle = cell.Aisle,
                    FromDescription = cell.Description,
                    ToZone = group.Zone,
                    ToAisle = group.Aisle,
                    ToDescription = targetDescriptions[cell.LocationId],
                    Reason = $"Phân ô vào {group.Zone}, {group.Aisle}."
                };
            })
            .OrderBy(update => update.ToZone, StringComparer.OrdinalIgnoreCase)
            .ThenBy(update => update.ToAisle, StringComparer.OrdinalIgnoreCase)
            .ThenBy(update => update.LocationCode, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var zones = eligible
            .GroupBy(item => item.Zone)
            .OrderBy(group => group.Key == NewZone ? 0 : 1)
            .Select(group => new SmartArrangementZoneDto
            {
                Zone = group.Key,
                InstrumentCount = group.Count(),
                AisleCount = group.Select(item => item.BrandKey).Distinct(StringComparer.Ordinal).Count()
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

    private static bool IsActiveInstrumentCell(WarehouseLocation location) =>
        location.IsActive && string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase);

    private static string? NormalizeConditionZone(string? condition)
    {
        var normalized = CleanLabel(condition, string.Empty).ToUpperInvariant();
        if (normalized is "NEW" or "MỚI" or "MOI") return NewZone;
        if (normalized is "USED" or "CŨ" or "CU" or "SECONDHAND" or "REFURBISHED") return UsedZone;
        return null;
    }

    private static string CleanLabel(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();

    private static string NormalizeKey(string value) => value.Trim().ToUpperInvariant();

    private static bool Same(string? left, string? right) =>
        string.Equals(left?.Trim(), right?.Trim(), StringComparison.OrdinalIgnoreCase);

    private static string BuildLocationDescription(
        string? description,
        ArrangementGroup group,
        int index)
    {
        var clean = ArrangementMetadataPattern().Replace(description ?? string.Empty, string.Empty).Trim();
        var category = group.Zone == NewZone
            ? "NEW"
            : group.Zone == UsedZone
                ? "USED"
                : "RESERVE";
        var metadata = $"[cat:{category}] [grid:{index / 2},{index % 2}]";
        return string.IsNullOrWhiteSpace(clean) ? metadata : $"{clean} {metadata}";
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
                .Append(cell.Rack).Append('|').Append(cell.Description).Append('|')
                .Append(cell.IsActive).AppendLine();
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

    private sealed record ArrangementGroupKey(string Zone, string BrandKey);
    private sealed record ArrangementGroup(string Zone, string BrandKey, string Brand, string Aisle);
    private sealed record EligibleInstrument(
        Instrument Instrument,
        string Zone,
        string Brand,
        string BrandKey,
        string Aisle);

    [GeneratedRegex(@"\d+")]
    private static partial Regex NumberPattern();

    [GeneratedRegex(@"\s*\[(?:cat:[A-Z_]+|grid:\d+,[01])\]", RegexOptions.IgnoreCase)]
    private static partial Regex ArrangementMetadataPattern();
}
