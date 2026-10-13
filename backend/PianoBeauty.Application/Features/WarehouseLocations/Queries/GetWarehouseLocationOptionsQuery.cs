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
public record GetWarehouseLocationOptionsQuery(long WarehouseId, long? ModelId = null, long? SparePartId = null) : IRequest<Result<IReadOnlyList<WarehouseLocationOptionDto>>>;

public class GetWarehouseLocationOptionsQueryHandler : IRequestHandler<GetWarehouseLocationOptionsQuery, Result<IReadOnlyList<WarehouseLocationOptionDto>>>
{
    private readonly IWarehouseLocationRepository _repository;
    private readonly IInstrumentRepository _instruments;
    private readonly ISparePartRepository _spareParts;

    public GetWarehouseLocationOptionsQueryHandler(IWarehouseLocationRepository repository, IInstrumentRepository instruments, ISparePartRepository spareParts)
    {
        _repository = repository;
        _instruments = instruments;
        _spareParts = spareParts;
    }

    public async Task<Result<IReadOnlyList<WarehouseLocationOptionDto>>> Handle(
        GetWarehouseLocationOptionsQuery request,
        CancellationToken cancellationToken = default)
    {
        if (request.WarehouseId <= 0)
            return Result<IReadOnlyList<WarehouseLocationOptionDto>>.Failure("WarehouseId không hợp lệ", 400);

        var rows = await _repository.GetByWarehouseIdWithCountAsync(request.WarehouseId);

        var matchingByLocation = new Dictionary<long, int>();
        if (request.ModelId.HasValue)
        {
            matchingByLocation = (await _instruments.GetAllAsync())
                .Where(item => item.ModelId == request.ModelId.Value
                    && item.WarehouseId == request.WarehouseId
                    && item.LocationId.HasValue
                    && !string.Equals(item.Status, "Sold", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(item.Status, "Lost", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(item.Status, "Scrapped", StringComparison.OrdinalIgnoreCase))
                .GroupBy(item => item.LocationId!.Value)
                .ToDictionary(group => group.Key, group => group.Count());
        }
        else if (request.SparePartId.HasValue)
        {
            var part = await _spareParts.GetByIdAsync(request.SparePartId.Value, cancellationToken);
            if (part?.LocationId is not null && part.StockQuantity > 0)
                matchingByLocation[part.LocationId.Value] = part.StockQuantity;
        }

        var dtos = rows.Select(r => new WarehouseLocationOptionDto
        {
            LocationId = r.Location.LocationId,
            WarehouseId = r.Location.WarehouseId,
            LocationCode = r.Location.LocationCode,
            StorageType = r.Location.StorageType,
            ZoneCode = r.Location.ZoneCode,
            AisleCode = r.Location.AisleCode,
            RackCode = r.Location.RackCode,
            BinCode = r.Location.BinCode,
            LocationName = r.Location.LocationName,
            Description = r.Location.Description,
            InstrumentCount = r.InstrumentCount,
            MatchingProductQuantity = matchingByLocation.GetValueOrDefault(r.Location.LocationId),
            IsRecommended = matchingByLocation.GetValueOrDefault(r.Location.LocationId) > 0
        })
        .OrderByDescending(item => item.IsRecommended)
        .ThenByDescending(item => item.MatchingProductQuantity)
        .ThenBy(item => item.InstrumentCount)
        .ThenBy(item => item.LocationCode)
        .ToList();

        return Result<IReadOnlyList<WarehouseLocationOptionDto>>.Success(dtos);
    }
}
