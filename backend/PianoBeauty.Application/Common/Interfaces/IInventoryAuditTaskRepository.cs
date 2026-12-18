using System.Text.Json.Nodes;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInventoryAuditTaskRepository
{
    Task<Result<InventoryAuditTaskListDto>> GetAllAsync(InventoryAuditActorDto actor, CancellationToken cancellationToken);
    Task<Result<JsonObject>> CreateAsync(
        JsonObject input,
        InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<InventoryAuditImportResultDto>> ImportAsync(
        InventoryAuditLegacyDataDto input,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<JsonObject>> RequestExtensionAsync(
        string taskId,
        JsonObject input,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<InventoryAuditExtensionRejectionDto>> RejectExtensionAsync(
        string taskId,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<JsonObject>> UpdateAsync(
        string taskId,
        JsonObject updates,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<JsonObject>> SubmitReportAsync(
        string taskId,
        JsonObject input,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result<JsonObject>> GetItemHistoryAsync(
        string taskId,
        string itemKey,
            InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
    Task<Result> DeleteAsync(
        string taskId,
        InventoryAuditActorDto actor,
        CancellationToken cancellationToken);
}
