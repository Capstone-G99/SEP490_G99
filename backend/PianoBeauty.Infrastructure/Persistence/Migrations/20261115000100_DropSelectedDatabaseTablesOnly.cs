using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PianoBeauty.Infrastructure.Persistence;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261115000100_DropSelectedDatabaseTablesOnly")]
public sealed class DropSelectedDatabaseTablesOnly : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Source entities and application features intentionally remain. Only the
        // physical database tables requested by the owner are removed.
        migrationBuilder.Sql("SET FOREIGN_KEY_CHECKS = 0;");

        migrationBuilder.Sql("ALTER TABLE `ReceivingRecords` DROP FOREIGN KEY `FK_ReceivingRecords_Batches_BatchId`;");
        migrationBuilder.Sql("ALTER TABLE `ReceivingQuantityEntries` DROP FOREIGN KEY `FK_ReceivingQuantityEntries_BatchItems_BatchItemId`;");
        migrationBuilder.Sql("ALTER TABLE `SparePartNotes` DROP FOREIGN KEY `FK_SparePartNotes_PurchaseProposals_ConvertedToProposalId`;");

        migrationBuilder.Sql("DROP TABLE IF EXISTS `StockAdjustments`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `StocktakeLines`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `StocktakeSessions`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `PayrollEntries`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `SalarySettings`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `CashEntries`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `MoneySources`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `InstrumentSellingPriceGroups`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `ReceivingInspections`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `DiscrepancyReports`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `BatchItems`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `Batches`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `PurchaseProposalItems`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `PurchaseProposalSparePartItems`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `PurchaseProposals`;");

        migrationBuilder.Sql("SET FOREIGN_KEY_CHECKS = 1;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        throw new NotSupportedException(
            "Database-only table deletion cannot restore the removed data.");
    }
}
