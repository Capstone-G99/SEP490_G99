using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    [DbContext(typeof(PianoBeautyDbContext))]
    [Migration("20261009090000_NormalizePurchaseOrderStatuses")]
    public partial class NormalizePurchaseOrderStatuses : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE Batches AS batch
                LEFT JOIN (
                    SELECT BatchId, SUM(Quantity) AS OrderedQuantity
                    FROM BatchItems
                    GROUP BY BatchId
                ) AS ordered ON ordered.BatchId = batch.BatchId
                LEFT JOIN (
                    SELECT record.BatchId,
                           SUM(CASE WHEN entry.BatchItemId IS NOT NULL THEN entry.Quantity ELSE 0 END) AS ReceivedQuantity,
                           MAX(CASE WHEN record.Status = 'Completed' THEN 1 ELSE 0 END) AS IsCompleted
                    FROM ReceivingRecords AS record
                    LEFT JOIN ReceivingQuantityEntries AS entry
                        ON entry.ReceivingRecordId = record.ReceivingRecordId
                    WHERE record.BatchId IS NOT NULL
                    GROUP BY record.BatchId
                ) AS receiving ON receiving.BatchId = batch.BatchId
                SET batch.Status = CASE
                    WHEN COALESCE(receiving.IsCompleted, 0) = 1 THEN 'Completed'
                    WHEN COALESCE(receiving.ReceivedQuantity, 0) >= COALESCE(ordered.OrderedQuantity, 0)
                         AND COALESCE(receiving.ReceivedQuantity, 0) > 0 THEN 'Inspecting'
                    WHEN COALESCE(receiving.ReceivedQuantity, 0) > 0 THEN 'PartiallyReceived'
                    ELSE 'AwaitingDelivery'
                END
                WHERE batch.Status IN ('Draft', 'Pending', 'Received', 'Inspecting', 'Completed');
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE Batches
                SET Status = CASE
                    WHEN Status = 'AwaitingDelivery' THEN 'Pending'
                    WHEN Status IN ('PartiallyReceived', 'Inspecting') THEN 'Received'
                    ELSE Status
                END
                WHERE Status IN ('AwaitingDelivery', 'PartiallyReceived', 'Inspecting');
                """);
        }
    }
}
