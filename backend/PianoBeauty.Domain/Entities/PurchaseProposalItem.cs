namespace PianoBeauty.Domain.Entities;

public class PurchaseProposalItem
{
    public long PurchaseProposalItemId { get; set; }
    public long PurchaseProposalId { get; set; }
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public string InstrumentName { get; set; } = null!;
    public string Condition { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public decimal PurchasePrice { get; set; }
    public string NoteSnapshot { get; set; } = null!;

    public PurchaseProposal PurchaseProposal { get; set; } = null!;
    public InstrumentType InstrumentType { get; set; } = null!;
    public InstrumentModel Model { get; set; } = null!;
}
