using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

public record GetWarehouseLocationByIdQuery(long Id) : IRequest<Result<WarehouseLocationDetailDto>>;

public class GetWarehouseLocationByIdQueryHandler : IRequestHandler<GetWarehouseLocationByIdQuery, Result<WarehouseLocationDetailDto>>
{
    private readonly IWarehouseLocationRepository _locationRepository;
    private readonly IWarehouseRepository _warehouseRepository;

    public GetWarehouseLocationByIdQueryHandler(
        IWarehouseLocationRepository locationRepository,
        IWarehouseRepository warehouseRepository)
    {
        _locationRepository = locationRepository;
        _warehouseRepository = warehouseRepository;
    }

    public async Task<Result<WarehouseLocationDetailDto>> Handle(GetWarehouseLocationByIdQuery request, CancellationToken cancellationToken)
    {
        var location = await _locationRepository.GetByIdWithWarehouseAsync(request.Id);
        if (location == null)
        {
            return Result<WarehouseLocationDetailDto>.Failure("Không tìm thấy vị trí", 404);
        }

        var dto = new WarehouseLocationDetailDto
        {
            LocationId = location.LocationId,
            WarehouseId = location.WarehouseId,
            LocationCode = location.LocationCode,
            StorageType = location.StorageType,
            ZoneCode = location.ZoneCode,
            AisleCode = location.AisleCode,
            RackCode = location.RackCode,
            BinCode = location.BinCode,
            LocationName = location.LocationName,
            Description = location.Description,
            IsActive = location.IsActive,
            Warehouse = location.Warehouse != null ? new WarehouseSummaryDto
            {
                WarehouseId = location.Warehouse.WarehouseId,
                WarehouseName = location.Warehouse.WarehouseName
            } : null,
            InstrumentCount = 0
        };

        return Result<WarehouseLocationDetailDto>.Success(dto);
    }
}
