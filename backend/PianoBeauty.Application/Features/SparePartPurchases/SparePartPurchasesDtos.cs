
namespace PianoBeauty.Application.Features.SparePartPurchases;

public sealed record BoxInput(int Quantity, decimal PurchasePrice, long LocationId);

public sealed record LineInput(
    long? SparePartId,
    string? PartName,
    string? Category,
    string? Unit,
    List<BoxInput> Boxes)
{
    public string ItemType { get; init; } = "SPARE_PART";
    public long? AccessoryId { get; init; }
}

public sealed record PurchaseInput(
    string RequestId,
    string SourceName,
    string? OrderReference,
    DateTime ReceivedAt,
        decimal ShippingCost,
        string? Notes,
        List<LineInput> Lines);

public sealed record BoxSnapshot(
    string BoxCode,
    int Quantity,
    decimal PurchasePrice,
    long LocationId,
    string LocationLabel);

public sealed record LineSnapshot(
    long SparePartId,
    string PartCode,
    string PartName,
    string Unit,
    int PreviousQuantity,
        decimal PreviousValue,
        int ReceivedQuantity,
        decimal GoodsAmount,
        decimal ShippingAllocation,
    decimal ReceivedUnitCost,
        decimal AverageUnitCost,
        int StockAfter,
        List<BoxSnapshot> Boxes,
    string ItemType = "SPARE_PART",
        long? AccessoryId = null);

public sealed record ReceiptDetails(string? Notes, List<LineSnapshot> Lines);
