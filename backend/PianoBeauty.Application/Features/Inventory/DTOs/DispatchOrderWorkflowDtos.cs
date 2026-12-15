namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed record DispatchOrderActorDto(IReadOnlyList<string> Roles, string DisplayName);

public sealed record DispatchOrderResponseDto(
    object? Value = null,
    byte[]? FileContents = null,
    string? ContentType = null,
    string? FileDownloadName = null,
    bool IsEmpty = false);

public sealed record DispatchAccessoryReturnDto(long OrderHandoverItemId, long LocationId);

public sealed record DispatchReturnInspectionDto(
    long InstrumentId,
    string Decision,
    long LocationId,
    string? Notes = null);

public sealed record UpdateDispatchOrderDto(
    int Revision,
    string? Status = null,
    string? PaymentStatus = null,
    decimal? DepositAmount = null,
    long? ReturnLocationId = null,
    string? ReturnCondition = null,
    string? ReturnStatus = null,
    string? DeliveryInfo = null,
    string? OnSiteRepair = null,
    string? DirectReturn = null,
    bool ReceiveIntoLiquidation = false,
    bool CancelReturn = false,
    IReadOnlyList<DispatchAccessoryReturnDto>? AccessoryReturns = null,
    bool ReceiveReturnAccessoriesOnly = false,
    long? InspectionLocationId = null,
    long? ReturnInspectionTechnicianId = null,
    IReadOnlyList<DispatchReturnInspectionDto>? ReturnInspectionResults = null,
    bool IssueOnSiteParts = false);

public sealed record ConfirmDispatchRefundDto(int Revision, IReadOnlyList<long> InstrumentIds);

public sealed record ConfirmDispatchReturnArrivalDto(int Revision);

public sealed record AssignDispatchReturnDto(
    int Revision,
    long TechnicianId,
    long LocationId,
    IReadOnlyList<DispatchReturnInspectionDto>? Items = null,
    long WarehouseStaffId = 0);

public sealed record StoreDispatchReturnDto(
    int Revision,
    IReadOnlyList<DispatchReturnInspectionDto> Items,
    IReadOnlyList<DispatchAccessoryReturnDto>? Accessories = null);

public sealed record StoreOnSiteFailureDto(
    int Revision,
    long LocationId,
    IReadOnlyList<DispatchAccessoryReturnDto>? Accessories = null);

public sealed record CreateDispatchWarrantyDto(
    int Revision,
    long InstrumentId,
    long TechnicianId,
    string IssueDescription,
    IReadOnlyList<long>? InstrumentIds = null);

public sealed record DispatchWarrantyPartDto(long SparePartId, int Quantity);

public sealed record ReportDispatchWarrantyDto(
    int Revision,
    string Result,
    IReadOnlyList<DispatchWarrantyPartDto>? Parts);
