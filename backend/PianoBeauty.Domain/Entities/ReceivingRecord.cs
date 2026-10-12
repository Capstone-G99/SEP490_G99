using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// Header of an instrument receiving transaction (FE6.1 / UC-56, UC-57).
    /// One <see cref="ReceivingRecord"/> groups many <see cref="ReceivingInstrument"/> lines
    /// and a final <see cref="ReceivingInspection"/> result, then optionally materialises
    /// <see cref="Instrument"/> + <see cref="InventoryTransaction"/> when inspection passes.
    /// </summary>
    public class ReceivingRecord
    {
        public long ReceivingRecordId { get; set; }

        /// <summary>
        /// Human-friendly business code, format <c>RCV-yyyyMMdd-NNNN</c>.
        /// Unique within the system.
        /// </summary>
        public string ReceivingCode { get; set; } = null!;

        public long? SupplierId { get; set; }
        public long? BatchId { get; set; }
        public long WarehouseId { get; set; }

        /// <summary>
        /// Free-form business note. For used instruments, the lifecycle hint
        /// (e.g. "Used - lifecycle: Received") is captured here in v1
        /// (see <c>AGENT.md</c> §6.1 BE1 plan, Risk #1).
        /// </summary>
        public string? Notes { get; set; }

        /// <summary>
        /// Workflow status: <c>Draft</c> (lines being added) → <c>Inspected</c>
        /// (final inspection recorded) → <c>Completed</c> (instruments materialised) ·
        /// <c>Cancelled</c> (terminal).
        /// </summary>
        public string Status { get; set; } = null!;

        public long CreatedBy { get; set; }
        public DateTime ReceivedDate { get; set; }
        
        public string? PortOfLoading { get; set; }
        public string? PortOfDischarge { get; set; }
        public string? ContainerName { get; set; }
        public decimal? CifTotal { get; set; }
        public long? AssignedTechnicianId { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Supplier? Supplier { get; set; }
        public Batch? Batch { get; set; }
        public Warehouse Warehouse { get; set; } = null!;
        public User CreatedByUser { get; set; } = null!;
        public User? AssignedTechnician { get; set; }

        public ICollection<ReceivingInstrument> Instruments { get; set; } = new List<ReceivingInstrument>();
        public ICollection<ReceivingQuantityEntry> QuantityEntries { get; set; } = new List<ReceivingQuantityEntry>();
        public ICollection<ReceivingInspection> Inspections { get; set; } = new List<ReceivingInspection>();
    }
}
