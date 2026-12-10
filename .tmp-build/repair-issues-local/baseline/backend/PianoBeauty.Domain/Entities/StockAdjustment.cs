using System;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// Header of a one-off stock adjustment recorded outside a stocktake
    /// (FE6.4 / UC-62, UC-63, UC-64). Approving one appends a single
    /// <see cref="InventoryTransaction"/> of type <c>Adjustment</c> — see
    /// <c>AGENT.md</c> §4 (append-only) — and may move the instrument to the
    /// terminal <c>Scrapped</c> status when the type is <c>Lost</c>.
    /// </summary>
    public class StockAdjustment
    {
        public long StockAdjustmentId { get; set; }

        /// <summary>
        /// Human-friendly business code, format <c>ADJ-yyyyMMdd-NNNN</c>.
        /// Unique within the system.
        /// </summary>
        public string AdjustmentCode { get; set; } = null!;

        /// <summary>The single instrument this adjustment applies to.</summary>
        public long InstrumentId { get; set; }

        /// <summary>
        /// <c>Damaged</c> (UC-62) or <c>Lost</c> (UC-63). Damaged keeps the
        /// instrument's current <c>Status</c>; Lost moves it to <c>Scrapped</c>.
        /// </summary>
        public string AdjustmentType { get; set; } = null!;

        /// <summary>
        /// Always 1 in v1 — <see cref="InventoryTransaction"/> has no quantity
        /// column, so one adjustment line means one instrument movement.
        /// </summary>
        public int Quantity { get; set; } = 1;

        /// <summary>Mandatory business justification for the adjustment.</summary>
        public string Reason { get; set; } = null!;

        /// <summary>
        /// Workflow status: <c>Pending</c> (awaiting manager review) →
        /// <c>Approved</c> · <c>Rejected</c> (both terminal).
        /// </summary>
        public string Status { get; set; } = null!;

        public long CreatedBy { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        /// <summary>Manager who approved or rejected; <c>null</c> while pending.</summary>
        public long? ReviewedBy { get; set; }

        public DateTime? ReviewedAt { get; set; }

        /// <summary>Mandatory when <c>Status</c> is <c>Rejected</c>.</summary>
        public string? RejectionReason { get; set; }

        /// <summary>
        /// The <see cref="InventoryTransaction"/> appended on approval.
        /// <c>null</c> while pending or when rejected.
        /// </summary>
        public long? ReferenceTransactionId { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public User CreatedByUser { get; set; } = null!;
        public User? ReviewedByUser { get; set; }
        public InventoryTransaction? ReferenceTransaction { get; set; }
    }
}