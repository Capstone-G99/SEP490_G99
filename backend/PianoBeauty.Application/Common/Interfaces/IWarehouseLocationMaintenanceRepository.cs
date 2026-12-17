using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseLocationMaintenanceRepository
{
    Task<OperationOutcome> UpdateLabelsAsync(long id, UpdateWarehouseLocationLabelsDto dto, CancellationToken ct);
    Task<OperationOutcome> DeactivateAsync(DeactivateLocationsRequest request, CancellationToken ct);
    Task<OperationOutcome> ClearInventoryTestDataAsync();
}
