using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

public record GetAllWarehouseLocationsQuery(long? WarehouseId = null, bool? IsActive = null) : IRequest<Result<IReadOnlyList<WarehouseLocationDto>>>;

public class GetAllWarehouseLocationsQueryHandler : IRequestHandler<GetAllWarehouseLocationsQuery, Result<IReadOnlyList<WarehouseLocationDto>>>
{
    private readonly IWarehouseLocationRepository _repository;

    public GetAllWarehouseLocationsQueryHandler(IWarehouseLocationRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<WarehouseLocationDto>>> Handle(GetAllWarehouseLocationsQuery request, CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Domain.Entities.WarehouseLocation> locations;

        if (request.WarehouseId.HasValue)
        {
            locations = request.IsActive.HasValue
                ? await _repository.GetByWarehouseIdAndStatusAsync(request.WarehouseId.Value, request.IsActive.Value)
                : await _repository.GetByWarehouseIdAsync(request.WarehouseId.Value);
        }
        else
        {
            locations = await _repository.GetAllAsync();

            if (request.IsActive.HasValue)
            {
                locations = locations.Where(l => l.IsActive == request.IsActive.Value).ToList();
            }
        }

        var dtos = locations.Select(l => new WarehouseLocationDto
        {
            LocationId = l.LocationId,
            WarehouseId = l.WarehouseId,
            LocationCode = l.LocationCode,
            StorageType = l.StorageType,
            ZoneCode = l.ZoneCode,
            AisleCode = l.AisleCode,
            RackCode = l.RackCode,
            BinCode = l.BinCode,
            LocationName = l.LocationName,
            Description = l.Description,
            IsActive = l.IsActive
        }).ToList();

        return Result<IReadOnlyList<WarehouseLocationDto>>.Success(dtos);
    }
}
