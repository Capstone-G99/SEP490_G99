using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IBusinessInventoryWorkflow
{
    Task<Result<BusinessInventoryResponseDto>> ExecuteAsync(
        BusinessInventoryOperation operation, object? payload, BusinessInventoryActorDto actor, CancellationToken ct);
}
