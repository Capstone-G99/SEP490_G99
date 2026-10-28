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
        public string Status { get; set; } = "PendingConfirmation";
        public string? ItemsJson { get; set; }
        public string? PaymentNoteJson { get; set; }
        public decimal? FinalTotalAmount { get; set; }
        public string? ShortageResolution { get; set; }
        public decimal? ShortageDeductedAmount { get; set; }
        public decimal? ExchangeRate { get; set; }
        public long? ReceivingRecordId { get; set; }
        public string? ReceivingCode { get; set; }
        public string? CompensationStatus { get; set; }
        public string? CompensationNote { get; set; }
        public string? ReceivingRecordJson { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}

