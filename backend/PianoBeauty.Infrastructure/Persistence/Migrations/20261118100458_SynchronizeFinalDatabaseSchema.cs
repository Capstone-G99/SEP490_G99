using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

public partial class SynchronizeFinalDatabaseSchema : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // The pricing tables may already have been removed manually. Conditional
        // DDL keeps this migration safe for existing and newly created databases.
        migrationBuilder.Sql("""
            SET @drop_price_version_fk = IF(
                EXISTS(
                    SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
                    WHERE CONSTRAINT_SCHEMA = DATABASE()
                      AND TABLE_NAME = 'Instruments'
                      AND CONSTRAINT_NAME = 'FK_Instruments_InstrumentPriceVersions_InstrumentPriceVersionId'
                ),
                'ALTER TABLE `Instruments` DROP FOREIGN KEY `FK_Instruments_InstrumentPriceVersions_InstrumentPriceVersionId`',
                'SELECT 1'
            );
            PREPARE drop_price_version_fk_stmt FROM @drop_price_version_fk;
            EXECUTE drop_price_version_fk_stmt;
            DEALLOCATE PREPARE drop_price_version_fk_stmt;

            SET @drop_price_version_index = IF(
                EXISTS(
                    SELECT 1 FROM information_schema.STATISTICS
                    WHERE TABLE_SCHEMA = DATABASE()
                      AND TABLE_NAME = 'Instruments'
                      AND INDEX_NAME = 'IX_Instruments_InstrumentPriceVersionId'
                ),
                'ALTER TABLE `Instruments` DROP INDEX `IX_Instruments_InstrumentPriceVersionId`',
                'SELECT 1'
            );
            PREPARE drop_price_version_index_stmt FROM @drop_price_version_index;
            EXECUTE drop_price_version_index_stmt;
            DEALLOCATE PREPARE drop_price_version_index_stmt;

            SET FOREIGN_KEY_CHECKS = 0;
            DROP TABLE IF EXISTS `InstrumentPriceVersions`;
            DROP TABLE IF EXISTS `InstrumentSellingPriceGroups`;
            SET FOREIGN_KEY_CHECKS = 1;
            """);

        migrationBuilder.AlterColumn<string>(
            name: "PortOfLoading", table: "ReceivingRecords", type: "longtext", nullable: true,
            oldClrType: typeof(string), oldType: "varchar(200)", oldMaxLength: 200, oldNullable: true)
            .Annotation("MySql:CharSet", "utf8mb4").OldAnnotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.AlterColumn<string>(
            name: "PortOfDischarge", table: "ReceivingRecords", type: "longtext", nullable: true,
            oldClrType: typeof(string), oldType: "varchar(200)", oldMaxLength: 200, oldNullable: true)
            .Annotation("MySql:CharSet", "utf8mb4").OldAnnotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.AlterColumn<string>(
            name: "ContainerName", table: "ReceivingRecords", type: "longtext", nullable: true,
            oldClrType: typeof(string), oldType: "varchar(200)", oldMaxLength: 200, oldNullable: true)
            .Annotation("MySql:CharSet", "utf8mb4").OldAnnotation("MySql:CharSet", "utf8mb4");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        throw new NotSupportedException(
            "Final schema synchronization is destructive and cannot restore removed pricing data.");
    }
}
