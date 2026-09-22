using System;

namespace PianoBeauty.Domain.Entities
{
    public class InventoryTransaction
    {
        public long InventoryTransactionId { get; set; }
        public long InstrumentId { get; set; }
        public string TransactionType { get; set; } = null!;
        public long? FromWarehouseId { get; set; }
        public long? FromLocationId { get; set; }
        public long? ToWarehouseId { get; set; }
        public long? ToLocationId { get; set; }
        public string? ReferenceType { get; set; }
        public long? ReferenceId { get; set; }
        public long PerformedBy { get; set; }
        public DateTime TransactionDate { get; set; }
        public string? Notes { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public Warehouse? FromWarehouse { get; set; }
        public WarehouseLocation? FromLocation { get; set; }
        public Warehouse? ToWarehouse { get; set; }
        public WarehouseLocation? ToLocation { get; set; }
        public User PerformedByUser { get; set; } = null!;
    }
}

