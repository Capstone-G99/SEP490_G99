using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations.Queries;

public record GetAllWarehouseLocationsQuery(string? LocationType = null, bool? IsActive = true) : IRequest<Result<IReadOnlyList<WarehouseLocationDto>>>;

public class GetAllWarehouseLocationsQueryHandler : IRequestHandler<GetAllWarehouseLocationsQuery, Result<IReadOnlyList<WarehouseLocationDto>>>
{
    private readonly IWarehouseLocationRepository _repository;

    public GetAllWarehouseLocationsQueryHandler(IWarehouseLocationRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<WarehouseLocationDto>>> Handle(
        GetAllWarehouseLocationsQuery request,
        CancellationToken cancellationToken = default)
    {
        var locations = request.IsActive.HasValue
            ? await _repository.GetByStatusAsync(request.IsActive.Value)
            : await _repository.GetAllAsync();

        var filteredLocations = locations
            .Where(l => string.IsNullOrWhiteSpace(request.LocationType) ||
                        string.Equals(l.LocationType, request.LocationType, StringComparison.OrdinalIgnoreCase))
            .ToList();

        var containerTuples = await _repository.GetContainersByLocationIdsAsync(
            filteredLocations.Select(l => l.LocationId),
            cancellationToken);
        var partStock = await _repository.GetPartStockAsync(filteredLocations.Select(l => l.LocationId), cancellationToken)
            ?? Array.Empty<PianoBeauty.Application.Features.WarehouseLocations.DTOs.LocationPartStockDto>();
        var holds = await _repository.GetInstrumentHoldsAsync(cancellationToken);

        var containersByLocation = containerTuples
            .GroupBy(c => c.LocationId)
            .ToDictionary(
                g => g.Key,
                g => LocationContainerMapper.MapContainers(g));

        var dtos = filteredLocations
            .Select(l => new WarehouseLocationDto
        {
            LocationId = l.LocationId,
            LocationCode = l.LocationCode,
            LocationName = l.LocationName,
            Description = l.Description,
            LocationType = l.LocationType,
            Zone = l.Zone,
            Aisle = l.Aisle,
            Rack = l.Rack,
            QuantityBox = l.QuantityBox,
            IsActive = l.IsActive,
            InstrumentHold = holds?.GetValueOrDefault(l.LocationId),
            PartStock = partStock.Where(s => s.LocationId == l.LocationId).ToList(),
            Containers = containersByLocation.TryGetValue(l.LocationId, out var cList) ? cList : Array.Empty<LocationContainerDto>()
        })
            .ToList();

        return Result<IReadOnlyList<WarehouseLocationDto>>.Success(dtos);
    }
}
