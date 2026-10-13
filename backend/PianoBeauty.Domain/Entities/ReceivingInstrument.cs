using System;

namespace PianoBeauty.Domain.Entities
{
    /// <summary>
    /// A single instrument line inside a <see cref="ReceivingRecord"/> (FE6.1 / UC-58).
    /// Pre-materialisation snapshot: identifies the catalog item (Type/Model/Serial) and
    /// captures the supplier-claimed price + condition. A successful inspection promotes
    /// this line into a real <see cref="Instrument"/> (server-generated <c>InventoryNumber</c>).
    /// </summary>
    public class ReceivingInstrument
    {
        public long ReceivingInstrumentId { get; set; }
        public long ReceivingRecordId { get; set; }

        public long InstrumentTypeId { get; set; }
        public long ModelId { get; set; }

        /// <summary>Serial number as declared by the supplier (nullable for new bulk items).</summary>
        public string? SerialNumber { get; set; }

        public string? Color { get; set; }
        public string? Size { get; set; }
        public int? Year { get; set; }
        public string? Origin { get; set; }
        public long? LocationId { get; set; }
        
        public string Condition { get; set; } = null!;
        public decimal PurchasePrice { get; set; }
        public decimal CurrentCostPrice { get; set; }

        /// <summary>Inspection result for this line: <c>Pending</c> · <c>Passed</c> · <c>Failed</c>.</summary>
        public string InspectionResult { get; set; } = null!;

        /// <summary>Pending, Repairable or Unrepairable for used instruments; null for new instruments.</summary>
        public string? RepairAssessmentStatus { get; set; }
        public string? RepairAssessmentNotes { get; set; }
        public long? RepairAssessedBy { get; set; }
        public DateTime? RepairAssessedAt { get; set; }

        public string? DiscrepancyReason { get; set; }
        public string? Notes { get; set; }

        /// <summary>The <see cref="Instrument"/> that was materialised from this line (after a Passed inspection).</summary>
        public long? MaterialisedInstrumentId { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public ReceivingRecord ReceivingRecord { get; set; } = null!;
        public InstrumentType InstrumentType { get; set; } = null!;
        public InstrumentModel Model { get; set; } = null!;
        public Instrument? MaterialisedInstrument { get; set; }
        public WarehouseLocation? Location { get; set; }
        public User? RepairAssessedByUser { get; set; }
    }
}
