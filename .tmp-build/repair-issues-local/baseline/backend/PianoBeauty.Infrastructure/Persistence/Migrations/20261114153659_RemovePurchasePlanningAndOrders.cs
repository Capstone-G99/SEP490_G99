using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemovePurchasePlanningAndOrders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Remove references owned by tables that remain in the system first.
            migrationBuilder.Sql("ALTER TABLE `ReceivingRecords` DROP FOREIGN KEY `FK_ReceivingRecords_Batches_BatchId`;");

            migrationBuilder.Sql("ALTER TABLE `ReceivingQuantityEntries` DROP FOREIGN KEY `FK_ReceivingQuantityEntries_BatchItems_BatchItemId`;");

            migrationBuilder.Sql("ALTER TABLE `DiscrepancyReports` DROP FOREIGN KEY `FK_DiscrepancyReports_Batches_BatchId`;");
            migrationBuilder.Sql("ALTER TABLE `DiscrepancyReports` DROP FOREIGN KEY `FK_DiscrepancyReports_Batches_SupplementalBatchId`;");

            migrationBuilder.Sql("ALTER TABLE `SparePartNotes` DROP FOREIGN KEY `FK_SparePartNotes_PurchaseProposals_ConvertedToProposalId`;");

            migrationBuilder.Sql("DROP TABLE `PurchaseProposalSparePartItems`;");
            migrationBuilder.Sql("DROP TABLE `PurchaseProposalItems`;");
            migrationBuilder.Sql("DROP TABLE `BatchItems`;");
            migrationBuilder.Sql("DROP TABLE `Batches`;");
            migrationBuilder.Sql("DROP TABLE `PurchaseProposals`;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            throw new NotSupportedException("The removed purchase-planning and purchase-order data cannot be reconstructed.");
        }
    }
}
