using System;

namespace PianoBeauty.Domain.Entities
{
    public class BatchItem
    {
        public long BatchItemId { get; set; }
        public long BatchId { get; set; }
        public string Condition { get; set; } = null!;
        /// <summary>
        /// InstrumentTypeId = 0 có nghĩa là đây là SparePart item (không phải đàn piano).
        /// </summary>
        public long InstrumentTypeId { get; set; }
        /// <summary>
        /// ModelId = 0 có nghĩa là đây là SparePart item.
        /// </summary>
        public long ModelId { get; set; }
        public string? InstrumentName { get; set; }
        public string? SerialNumber { get; set; }
        public int Quantity { get; set; }
        public int? Year { get; set; }
        public string? Origin { get; set; }
        public decimal ProposedPurchasePrice { get; set; }

        /// <summary>
        /// Cờ rõ ràng phân biệt: true = linh kiện (SparePart), false = đàn piano (Instrument).
        /// Thay thế cho "magic" InstrumentTypeId=1, ModelId=1 trước đây.
        /// </summary>
        public bool IsSparePart { get; set; }

        /// <summary>
        /// Nếu BatchItem là SparePart, đây là ID của SparePart thực tế trong kho. Null = Instrument.
        /// </summary>
        public long? SparePartId { get; set; }

        /// <summary>
        /// Số thùng mua (cho linh kiện).
        /// </summary>
        public int? PackageQuantity { get; set; }

        /// <summary>
        /// Số lượng linh kiện trong mỗi thùng.
        /// </summary>
        public int? QuantityPerPackage { get; set; }

        public Batch? Batch { get; set; }
        public InstrumentType? InstrumentType { get; set; }
        public InstrumentModel? InstrumentModel { get; set; }
        public SparePart? SparePart { get; set; }
    }
}
