using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    public class Batch
    {
        public long BatchId { get; set; }
        public string BatchCode { get; set; } = null!;
        public string? Source { get; set; }
        public long? SupplierId { get; set; }
        public DateTime? ReceivedDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public DateTime? OrderDate { get; set; }
        public long? WarehouseId { get; set; }
        public string? PaymentMethod { get; set; }
        public DateTime? ExpectedShipDate { get; set; }
        public int TotalQuantity { get; set; }
        public string Status { get; set; } = "AwaitingDelivery";
        public long? PurchaseProposalId { get; set; }
        public long? ParentBatchId { get; set; }

        public Supplier? Supplier { get; set; }
        public Warehouse? Warehouse { get; set; }
        public PurchaseProposal? PurchaseProposal { get; set; }
        public Batch? ParentBatch { get; set; }
        public ICollection<Batch> SupplementalBatches { get; set; } = new List<Batch>();
        public ICollection<Instrument> Instruments { get; set; } = new List<Instrument>();
        public ICollection<BatchItem> BatchItems { get; set; } = new List<BatchItem>();
    }
}

