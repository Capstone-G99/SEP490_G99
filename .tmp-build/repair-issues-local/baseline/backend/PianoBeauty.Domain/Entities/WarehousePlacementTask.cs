using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// Server-backed warehouse-placement work order for one receiving record
    /// (FE6.1 / UC-58A). Created by a Business Owner once every received
    /// instrument line already carries a target <c>INSTRUMENT</c> location, and
    /// assigned to exactly one Warehouse Staff member who physically moves the
    /// instruments and confirms each placement.
    ///
    /// Lifecycle: <c>Assigned</c> → <c>InProgress</c> → <c>Completed</c>.
    /// Completing a task is operational evidence only: it does NOT finalise the
    /// <see cref="ReceivingRecord"/>, does NOT materialise an
    /// <see cref="Instrument"/> and does NOT append an
    /// <see cref="InventoryTransaction"/> (see <c>specs/domains.md</c>
    /// "Proposed receiving warehouse-placement model").
    /// </summary>
    public class WarehousePlacementTask
    {
        public long WarehousePlacementTaskId { get; set; }

        /// <summary>
        /// Human-friendly business code, format <c>WPT-yyyyMMdd-NNNN</c>.
        /// Unique within the system.
        /// </summary>
        public string TaskCode { get; set; } = null!;

        public long ReceivingRecordId { get; set; }

        /// <summary>The Warehouse Staff member allowed to execute this task.</summary>
        public long AssignedToUserId { get; set; }

        /// <summary>The Business Owner who created and assigned the task.</summary>
        public long CreatedByUserId { get; set; }

        /// <summary>Lifecycle status: <c>Assigned</c> · <c>InProgress</c> · <c>Completed</c>.</summary>
        public string Status { get; set; } = null!;

        public string? Notes { get; set; }

        public DateTime? StartedAt { get; set; }
        public DateTime? CompletedAt { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public ReceivingRecord ReceivingRecord { get; set; } = null!;
        public User AssignedToUser { get; set; } = null!;
        public User CreatedBy { get; set; } = null!;
        public ICollection<WarehousePlacementTaskItem> Items { get; set; } = new List<WarehousePlacementTaskItem>();
    }
}
