using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations.Schema;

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
        [NotMapped]
        public long? BatchId { get; set; }

        /// <summary>
        /// Mã Commercial Invoice mà phiếu nhập này phát sinh từ (UC-57A).
        /// Phiếu nhập từ hóa đơn thương mại không gắn với PO (Batch) nên cần
        /// tham chiếu ngược để tra cứu hợp đồng/hóa đơn gốc.
        /// </summary>
        public string? InvoiceNo { get; set; }

        /// <summary>Số hợp đồng mua bán liên quan tới phiếu nhập (luồng hóa đơn thương mại).</summary>
        public string? ContractNo { get; set; }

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
        [NotMapped]
        public Batch? Batch { get; set; }
        public User CreatedByUser { get; set; } = null!;
        public User? AssignedTechnician { get; set; }

        public ICollection<ReceivingInstrument> Instruments { get; set; } = new List<ReceivingInstrument>();
        public ICollection<ReceivingQuantityEntry> QuantityEntries { get; set; } = new List<ReceivingQuantityEntry>();
        public ICollection<ReceivingInspection> Inspections { get; set; } = new List<ReceivingInspection>();
    }
}
