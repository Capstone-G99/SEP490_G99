using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations;

public sealed record DeactivateLocationsRequest(List<long> LocationIds, string? AreaName = null);
