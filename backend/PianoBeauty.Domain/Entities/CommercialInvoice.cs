using System;

namespace PianoBeauty.Domain.Entities
{
    public class CommercialInvoice
    {
        public long InvoiceId { get; set; }
        public string InvoiceNo { get; set; } = null!;
        public string? ContractNo { get; set; }
        public long? ContractId { get; set; }
        public DateTime? InvoiceDate { get; set; }
        public string? SellerName { get; set; }
        public string? SellerAddress { get; set; }
        public string? BuyerName { get; set; }
        public string? BuyerAddress { get; set; }
        public string? PortOfLoading { get; set; }
        public string? PortOfDischarge { get; set; }
        public int TotalUnits { get; set; }
        public decimal TotalAmount { get; set; }
        public string Currency { get; set; } = "JPY";
        public string ReconciliationStatus { get; set; } = "PENDING";
        public string? ReconciliationSummary { get; set; }
        public string Status { get; set; } = "Confirmed";
        public string? ItemsJson { get; set; }
        public string? PaymentNoteJson { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}

