using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Warehouses.DTOs;

namespace PianoBeauty.Application.Features.Warehouses.Queries;

public record GetWarehouseByIdQuery(long Id) : IRequest<Result<WarehouseDetailDto>>;

public class GetWarehouseByIdQueryHandler : IRequestHandler<GetWarehouseByIdQuery, Result<WarehouseDetailDto>>
{
    private readonly IWarehouseRepository _warehouseRepository;
    private readonly IWarehouseLocationRepository _locationRepository;

    public GetWarehouseByIdQueryHandler(
        IWarehouseRepository warehouseRepository,
        IWarehouseLocationRepository locationRepository)
    {
        _warehouseRepository = warehouseRepository;
        _locationRepository = locationRepository;
    }

    public async Task<Result<WarehouseDetailDto>> Handle(GetWarehouseByIdQuery request, CancellationToken cancellationToken)
    {
        var warehouse = await _warehouseRepository.GetByIdAsync(request.Id);
        if (warehouse == null)
        {
            return Result<WarehouseDetailDto>.Failure("Không tìm thấy kho", 404);
        }

        var locations = await _locationRepository.GetByWarehouseIdAsync(request.Id);

        var dto = new WarehouseDetailDto
        {
            WarehouseId = warehouse.WarehouseId,
            WarehouseCode = warehouse.WarehouseCode,
            WarehouseName = warehouse.WarehouseName,
            Address = warehouse.Address,
            Status = warehouse.Status,
            CreatedAt = warehouse.CreatedAt,
            UpdatedAt = warehouse.UpdatedAt,
            LocationCount = locations.Count,
            InstrumentCount = 0,
            Locations = locations
                .Select(l => new WarehouseLocationSummaryDto
            {
                LocationId = l.LocationId,
                LocationCode = l.LocationCode,
                LocationName = l.LocationName,
                IsActive = l.IsActive
            })
                .ToList()
        };

        return Result<WarehouseDetailDto>.Success(dto);
    }
}
