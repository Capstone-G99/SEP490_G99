using System;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// One received instrument that the assigned Warehouse Staff member must
    /// physically place in its snapshotted target cell (FE6.1 / UC-58A).
    /// The item is created server-side from the receiving aggregate and is
    /// immutable with respect to the instrument identity and the target location.
    /// </summary>
    public class WarehousePlacementTaskItem
    {
        public long WarehousePlacementTaskItemId { get; set; }
        public long WarehousePlacementTaskId { get; set; }

        /// <summary>The receiving-instrument line this placement item refers to.</summary>
        public long ReceivingInstrumentId { get; set; }

        /// <summary>Snapshot of the target location chosen when the task was created.</summary>
        public long TargetLocationId { get; set; }

        /// <summary>Item status: <c>Pending</c> · <c>Completed</c>.</summary>
        public string Status { get; set; } = null!;

        public long? CompletedByUserId { get; set; }
        public DateTime? CompletedAt { get; set; }

        public string? Note { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public WarehousePlacementTask Task { get; set; } = null!;
        public ReceivingInstrument ReceivingInstrument { get; set; } = null!;
        public WarehouseLocation TargetLocation { get; set; } = null!;
        public User? CompletedByUser { get; set; }
    }
}
