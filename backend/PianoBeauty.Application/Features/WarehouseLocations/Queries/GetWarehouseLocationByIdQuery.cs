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

    public async Task<Result<WarehouseLocationDetailDto>> Handle(GetWarehouseLocationByIdQuery request, CancellationToken cancellationToken)
    {
        var location = await _locationRepository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result<WarehouseLocationDetailDto>.Failure("Không tìm thấy vị trí", 404);
        }

        var containers = await _locationRepository.GetContainersByLocationIdsAsync(new[] { location.LocationId }, cancellationToken);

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
            InstrumentCount = 0,
            Containers = containers.Select(c => new LocationContainerDto
            {
                ContainerName = c.ContainerName,
                ReceivingRecordId = c.ReceivingRecordId,
                ReceivingCode = c.ReceivingCode,
                Quantity = c.Quantity,
                ItemName = c.ItemName,
                ReceivedAt = c.ReceivedAt
            }).ToList()
        };

        return Result<WarehouseLocationDetailDto>.Success(dto);
    }
}
