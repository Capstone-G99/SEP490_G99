using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncCurrentBackendSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Older installations removed these columns manually; fresh installs still
            // have them. Remove existing constraints before dropping the legacy table.
            foreach (var table in new[] { "Batches", "Instruments", "InventoryTransactions", "PurchaseProposals",
                "ReceivingRecords", "SparePartNotes", "WarehouseLocations", "OutboundOrderItems" })
            foreach (var column in new[] { "WarehouseId", "FromWarehouseId", "ToWarehouseId" })
            {
                migrationBuilder.Sql($"""
                    SET @legacy_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
                        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND COLUMN_NAME = '{column}'
                        AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
                    SET @schema_sql = IF(@legacy_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `{table}` DROP FOREIGN KEY `', @legacy_fk, '`'));
                    PREPARE schema_stmt FROM @schema_sql; EXECUTE schema_stmt; DEALLOCATE PREPARE schema_stmt;
                    SET @schema_sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                        AND TABLE_NAME = '{table}' AND COLUMN_NAME = '{column}'), 'ALTER TABLE `{table}` DROP COLUMN `{column}`', 'SELECT 1');
                    PREPARE schema_stmt FROM @schema_sql; EXECUTE schema_stmt; DEALLOCATE PREPARE schema_stmt;
                    """);
            }
            migrationBuilder.Sql("DROP TABLE IF EXISTS `Warehouses`;");
            AddIfMissing(migrationBuilder, "WarehouseLocations", "LocationType", "varchar(30) NOT NULL DEFAULT 'INSTRUMENT'");
            AddIfMissing(migrationBuilder, "WarehouseLocations", "Zone", "varchar(100) NULL");
            AddIfMissing(migrationBuilder, "WarehouseLocations", "Aisle", "varchar(50) NULL");
            AddIfMissing(migrationBuilder, "WarehouseLocations", "Rack", "varchar(50) NULL");
            AddIfMissing(migrationBuilder, "WarehouseLocations", "QuantityBox", "int NULL");
            AddIfMissing(migrationBuilder, "ReceivingRecords", "AssignedTechnicianId", "bigint NULL");
            AddIfMissing(migrationBuilder, "ReceivingInstruments", "IsRepairable", "tinyint(1) NULL");
            AddIfMissing(migrationBuilder, "PurchaseProposalSparePartItems", "PackageQuantity", "int NULL");
            AddIfMissing(migrationBuilder, "PurchaseProposalSparePartItems", "QuantityPerPackage", "int NULL");
            AddIfMissing(migrationBuilder, "BatchItems", "PackageQuantity", "int NULL");
            AddIfMissing(migrationBuilder, "BatchItems", "QuantityPerPackage", "int NULL");
            AddIfMissing(migrationBuilder, "OutboundOrderItems", "ReplacedByItemId", "bigint NULL");
            migrationBuilder.Sql("ALTER TABLE `OutboundOrders` MODIFY COLUMN `Remarks` varchar(4000) NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            throw new System.NotSupportedException("Restore a database backup to reverse the legacy warehouse schema simplification.");
        }

        private static void AddIfMissing(MigrationBuilder migrationBuilder, string table, string column, string definition)
            => migrationBuilder.Sql($"""
                SET @schema_sql = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
                    AND TABLE_NAME = '{table}' AND COLUMN_NAME = '{column}'), 'SELECT 1',
                    'ALTER TABLE `{table}` ADD COLUMN `{column}` {definition.Replace("'", "''")}');
                PREPARE schema_stmt FROM @schema_sql; EXECUTE schema_stmt; DEALLOCATE PREPARE schema_stmt;
                """);
    }
}
