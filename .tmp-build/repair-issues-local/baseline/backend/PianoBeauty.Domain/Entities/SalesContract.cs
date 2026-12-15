using System;

namespace PianoBeauty.Domain.Entities
{
    public class SalesContract
    {
        public long ContractId { get; set; }
        public string ContractNo { get; set; } = null!;
        public DateTime? ContractDate { get; set; }
        public string? SellerName { get; set; }
        public string? SellerAddress { get; set; }
        public string? SellerPhone { get; set; }
        public string? SellerFax { get; set; }
        public string? BuyerName { get; set; }
        public string? BuyerAddress { get; set; }
        public string? BuyerPhone { get; set; }
        public string? BuyerTaxCode { get; set; }
        public string? PortOfLoading { get; set; }
        public string? PortOfDischarge { get; set; }
        public string? TermsOfPayment { get; set; }
        public string? DateOfShipment { get; set; }
        public int TotalUnits { get; set; }
        public decimal TotalAmount { get; set; }
        public string Currency { get; set; } = "JPY";
        public string? ContainerInfo { get; set; }
        public string Status { get; set; } = "Confirmed";
        public string? ShortageNotes { get; set; }
        public string? BankDetails { get; set; }
        public string? ItemsJson { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}

