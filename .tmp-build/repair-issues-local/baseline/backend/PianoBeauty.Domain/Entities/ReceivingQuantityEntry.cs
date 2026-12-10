using System.ComponentModel.DataAnnotations.Schema;

namespace PianoBeauty.Domain.Entities;

/// <summary>
/// One physical arrival of a purchase-order item. A product may arrive in
/// multiple containers; the sum of these entries is its actual received quantity.
/// </summary>
public class ReceivingQuantityEntry
{
    public long ReceivingQuantityEntryId { get; set; }
    public long ReceivingRecordId { get; set; }
    [NotMapped]
    public long? BatchItemId { get; set; }
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public long? LocationId { get; set; }
    public string InstrumentName { get; set; } = null!;
    public string ContainerName { get; set; } = null!;
    public int Quantity { get; set; }
    public decimal? PurchaseUnitPrice { get; set; }
    public string? Notes { get; set; }
    public DateTime ReceivedAt { get; set; }
    public long CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }

    public ReceivingRecord ReceivingRecord { get; set; } = null!;
    [NotMapped]
    public BatchItem? BatchItem { get; set; }
    public InstrumentType InstrumentType { get; set; } = null!;
    public InstrumentModel Model { get; set; } = null!;
    public WarehouseLocation? Location { get; set; }
    public User CreatedByUser { get; set; } = null!;
}
