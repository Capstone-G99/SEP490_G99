using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

/// <summary>
/// Trả về danh sách vị trí trong kho kèm số lượng Instrument đang cất tại đó.
/// Sort tăng dần theo số lượng → gợi ý vị trí trống nhiều nhất lên đầu.
/// Dùng cho dropdown chọn vị trí nhập hàng / chọn vị trí đặt đàn.
/// </summary>
public record GetWarehouseLocationOptionsQuery(
    string? LocationType = null,
    long? WarehouseId = null,
    bool EmptyOnly = false) : IRequest<Result<IReadOnlyList<WarehouseLocationOptionDto>>>;

public class GetWarehouseLocationOptionsQueryHandler : IRequestHandler<GetWarehouseLocationOptionsQuery, Result<IReadOnlyList<WarehouseLocationOptionDto>>>
{
    private readonly IWarehouseLocationRepository _repository;

    public GetWarehouseLocationOptionsQueryHandler(IWarehouseLocationRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<WarehouseLocationOptionDto>>> Handle(
        GetWarehouseLocationOptionsQuery request,
        CancellationToken cancellationToken = default)
    {
        var rows = await _repository.GetWithCountAsync();
        var holds = await _repository.GetInstrumentHoldsAsync(cancellationToken);

        var query = rows.Where(r => r.Location.IsActive && r.Location.LocationType != WarehouseLocation.RepairWorkspaceType
            && r.Location.LocationType != WarehouseLocation.PickingWorkspaceType);
        if (request.EmptyOnly)
        {
            query = query.Where(r => string.Equals(r.Location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase)
                        && r.InstrumentCount == 0 && holds?.ContainsKey(r.Location.LocationId) != true);
        }

        if (!string.IsNullOrWhiteSpace(request.LocationType))
        {
            query = query.Where(r => string.Equals(r.Location.LocationType, request.LocationType, StringComparison.OrdinalIgnoreCase));
        }

        var dtos = query
            .Select(r => new WarehouseLocationOptionDto
        {
            LocationId = r.Location.LocationId,
            LocationCode = r.Location.LocationCode,
            LocationName = r.Location.LocationName,
            LocationType = r.Location.LocationType,
            Zone = r.Location.Zone,
            Aisle = r.Location.Aisle,
            Rack = r.Location.Rack,
            Description = r.Location.Description,
            QuantityBox = r.Location.QuantityBox,
            IsActive = r.Location.IsActive,
            InstrumentCount = Math.Max(r.InstrumentCount, holds?.ContainsKey(r.Location.LocationId) == true ? 1 : 0),
            InstrumentHold = holds?.GetValueOrDefault(r.Location.LocationId),
            BoxCount = r.BoxCount
        })
            .ToList();

        return Result<IReadOnlyList<WarehouseLocationOptionDto>>.Success(dtos);
    }
}
