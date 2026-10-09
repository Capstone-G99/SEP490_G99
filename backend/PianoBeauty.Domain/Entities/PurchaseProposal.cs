namespace PianoBeauty.Domain.Entities;

public class PurchaseProposal
{
    public long PurchaseProposalId { get; set; }
    public string ProposalCode { get; set; } = null!;
    public long WarehouseId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string Status { get; set; } = "Draft";
    public long CreatedBy { get; set; }
    public long? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Warehouse Warehouse { get; set; } = null!;
    public User CreatedByUser { get; set; } = null!;
    public User? ReviewedByUser { get; set; }
    public ICollection<PurchaseProposalItem> Items { get; set; } = new List<PurchaseProposalItem>();
    public ICollection<PurchaseProposalSparePartItem> SparePartItems { get; set; } = new List<PurchaseProposalSparePartItem>();
    public ICollection<Batch> PurchaseOrders { get; set; } = new List<Batch>();
}
