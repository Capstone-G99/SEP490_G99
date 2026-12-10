using System;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// Inspection result for a <see cref="ReceivingRecord"/> (FE6.2 / UC-59, UC-60).
    /// Captures who inspected, when, the overall pass/fail verdict, and any discrepancy
    /// notes. Different from <see cref="Inspection"/> which is the canonical inspection
    /// entity (KAN-28) — <c>ReceivingInspection</c> is scoped to the receiving workflow only.
    /// </summary>
    public class ReceivingInspection
    {
        public long ReceivingInspectionId { get; set; }
        public long ReceivingRecordId { get; set; }

        /// <summary>Inspector who signed off the receiving batch.</summary>
        public long InspectorId { get; set; }

        /// <summary>Overall verdict: <c>Passed</c> · <c>Failed</c>.</summary>
        public string Result { get; set; } = null!;

        public DateTime InspectionDate { get; set; }
        public string? DiscrepancySummary { get; set; }
        public string? Notes { get; set; }

        public DateTime CreatedAt { get; set; }

        public ReceivingRecord ReceivingRecord { get; set; } = null!;
        public User Inspector { get; set; } = null!;
    }
}
