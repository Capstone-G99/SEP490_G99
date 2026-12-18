using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

public record GetWarehouseLocationByIdQuery(long Id) : IRequest<Result<WarehouseLocationDetailDto>>;

public class GetWarehouseLocationByIdQueryHandler : IRequestHandler<GetWarehouseLocationByIdQuery, Result<WarehouseLocationDetailDto>>
{
    private readonly IWarehouseLocationRepository _locationRepository;

    public GetWarehouseLocationByIdQueryHandler(IWarehouseLocationRepository locationRepository)
    {
        _locationRepository = locationRepository;
    }

    public async Task<Result<WarehouseLocationDetailDto>> Handle(
        GetWarehouseLocationByIdQuery request,
        CancellationToken cancellationToken)
    {
        var location = await _locationRepository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result<WarehouseLocationDetailDto>.Failure("Không tìm thấy vị trí", 404);
        }

        var containers = await _locationRepository.GetContainersByLocationIdsAsync(new[] { location.LocationId }, cancellationToken);
        var partStock = await _locationRepository.GetPartStockAsync(new[] { location.LocationId }, cancellationToken);
        var holds = await _locationRepository.GetInstrumentHoldsAsync(cancellationToken);

        var dto = new WarehouseLocationDetailDto
        {
            LocationId = location.LocationId,
            LocationCode = location.LocationCode,
            LocationName = location.LocationName,
            Description = location.Description,
            LocationType = location.LocationType,
            Zone = location.Zone,
            Aisle = location.Aisle,
            Rack = location.Rack,
            QuantityBox = location.QuantityBox,
            IsActive = location.IsActive,
            InstrumentHold = holds?.GetValueOrDefault(location.LocationId),
            InstrumentCount = 0,
            SparePartCount = partStock?.Where(s => s.RemainingQuantity > 0)
                .Select(s => s.SparePartId)
                .Distinct()
                .Count() ?? 0,
            PartStock = partStock ?? Array.Empty<PianoBeauty.Application.Features.WarehouseLocations.DTOs.LocationPartStockDto>(),
            Containers = LocationContainerMapper.MapContainers(containers)
        };

        return Result<WarehouseLocationDetailDto>.Success(dto);
    }
}
