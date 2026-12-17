namespace PianoBeauty.Application.Features.Inventory.DTOs;

public sealed record InstrumentGroupDto(
    long ModelId,
    string Condition,
    long? PriceVersionId,
    long BrandId,
    string BrandName,
    string ModelName,
    string PriceGroupCondition,
    int? Version,
    decimal PurchasePrice,
    decimal? SellingPrice,
    bool IsSurplus,
    int Quantity,
    bool Legacy,
    IReadOnlyList<InstrumentGroupItemDto> Instruments);

public sealed record InstrumentGroupItemDto(
    long InstrumentId,
    string InventoryNumber,
    string? SerialNumber,
    string Status,
    long? LocationId,
    DateTime ReceivedAt,
    decimal CurrentCostPrice,
    decimal? SellingPrice,
    decimal? GroupSellingPrice,
    decimal? SellingPriceOverride);
