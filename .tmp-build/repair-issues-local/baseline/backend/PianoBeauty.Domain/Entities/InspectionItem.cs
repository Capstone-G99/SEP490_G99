namespace PianoBeauty.Domain.Entities
{
    public class InspectionItem
    {
        public long InspectionItemId { get; set; }
        public long InspectionId { get; set; }
        public string Criterion { get; set; } = null!;
        public string Result { get; set; } = null!;
        public string? Notes { get; set; }

        public Inspection Inspection { get; set; } = null!;
    }
}

