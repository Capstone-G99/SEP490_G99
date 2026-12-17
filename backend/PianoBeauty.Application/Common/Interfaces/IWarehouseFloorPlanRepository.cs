using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.WarehouseFloorPlan;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseFloorPlanRepository
{
    Task<OperationOutcome> GetAsync(CancellationToken ct);
    Task<OperationOutcome> SaveAsync(WarehouseFloorPlanDocument document, CancellationToken ct);
}
