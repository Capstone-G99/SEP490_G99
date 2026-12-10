using System.Text.Json.Nodes;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed record InventoryAuditLegacyDataDto(
    List<JsonObject> Tasks,
    List<JsonObject> Reports);

public sealed record InventoryAuditTaskListDto(
    List<JsonObject> Tasks,
    List<JsonObject> Reports);

public sealed record InventoryAuditImportResultDto(int Imported);

public sealed record InventoryAuditExtensionRejectionDto(
    JsonObject Task,
    JsonObject Report);

public sealed record InventoryAuditActorDto(
    bool IsOwner,
    bool IsStaff,
    string DisplayName);
