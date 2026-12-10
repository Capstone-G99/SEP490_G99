using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed record BusinessInventoryActorDto(IReadOnlyList<string> Roles, string DisplayName);

public sealed record BusinessInventoryResponseDto(object? Value = null, bool IsEmpty = false);

public enum BusinessInventoryOperation
{
    LotSources, ReconcileLot, MaterialRequests, IssueMaterials, RepairReview, ApproveIncidents,
    RepairMaterials, OnSiteRepairMaterials, SparePartIssues, MaterialUsage, OrderPrices,
    InstrumentGroups, SellingPrice, PartGroups, Recommendations, Assessments, Assessment,
    ReviewAssessment, ReviewUnrepairableOrder, Returns, RequestReturn, ReceiveReturn,
    InspectReturn, Stocktakes, CreateStocktake, SubmitCount, ReviewCount
}

public sealed record UpdateSellingPriceDto(decimal Price);

public sealed record CreateInstrumentAssessmentDto(
    long InstrumentId,
    long? RepairOrderId,
    bool IsUnrepairable,
    decimal EstimatedCost,
    string Reason);

public sealed record ReviewBusinessInventoryDto(bool Approve, string? Notes = null);

public sealed record CreateCustomerReturnDto(string RequestKey, long OutboundOrderItemId, string Reason);

public sealed record ReceiveCustomerReturnDto(long LocationId);

public sealed record InspectCustomerReturnDto(string Result);

public sealed record CreateStocktakeDto(string Title, long AssignedTo, List<long> LocationIds);

public sealed record StocktakeCountDto(
    long StocktakeLineId,
    int CountedQuantity,
    bool IsDamaged,
    string Notes);

public sealed record OutboundOrderPriceLineDto(long OutboundOrderItemId, decimal Price);

public sealed record UpdateOutboundOrderPricesDto(
    string SalesChannel,
    List<OutboundOrderPriceLineDto> Items);

public sealed record UpdateMaterialUsageDto(int UsedQuantity);

public sealed record IssueRepairMaterialsDto(
    List<RepairMaterialPick>? Picks = null,
    string? OverrideReason = null);

public sealed record ReconcilePartLotDto(
    long SparePartId,
    long BatchItemId,
    string ContainerName,
    int Quantity,
    long LocationId,
    DateTime ReceivedAt);
