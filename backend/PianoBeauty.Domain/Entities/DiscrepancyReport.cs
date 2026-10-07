using System;

namespace PianoBeauty.Domain.Entities
{
    public class DiscrepancyReport
    {
        public long DiscrepancyReportId { get; set; }
        public long BatchId { get; set; }
        public long ReceivingRecordId { get; set; }
        public long CreatedBy { get; set; }
        public string Notes { get; set; } = null!;
        public string Status { get; set; } = "Pending";
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Batch? Batch { get; set; }
        public ReceivingRecord? ReceivingRecord { get; set; }
        public User? CreatedByUser { get; set; }
    }
}
