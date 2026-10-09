using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

/// <summary>
/// Trả về danh sách vị trí trong kho kèm số lượng Instrument đang cất tại đó.
/// Sort tăng dần theo số lượng → gợi ý vị trí trống nhiều nhất lên đầu.
/// Dùng cho dropdown chọn vị trí nhập hàng / chọn vị trí đặt đàn.
/// </summary>
public record GetWarehouseLocationOptionsQuery(long WarehouseId) : IRequest<Result<IReadOnlyList<WarehouseLocationOptionDto>>>;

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
        if (request.WarehouseId <= 0)
            return Result<IReadOnlyList<WarehouseLocationOptionDto>>.Failure("WarehouseId không hợp lệ", 400);

        var rows = await _repository.GetByWarehouseIdWithCountAsync(request.WarehouseId);

        var dtos = rows.Select(r => new WarehouseLocationOptionDto
        {
            LocationId = r.Location.LocationId,
            WarehouseId = r.Location.WarehouseId,
            LocationCode = r.Location.LocationCode,
            LocationName = r.Location.LocationName,
            InstrumentCount = r.InstrumentCount
        }).ToList();

        return Result<IReadOnlyList<WarehouseLocationOptionDto>>.Success(dtos);
    }
}
