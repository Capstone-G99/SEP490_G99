using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RepairWarehouseLocationSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            RenameColumnIfNeeded(
                migrationBuilder,
                "StorageType",
                "LocationType",
                "varchar(30) NOT NULL DEFAULT 'INSTRUMENT'");

            RenameColumnIfNeeded(migrationBuilder, "ZoneCode", "Zone", "varchar(100) NULL");
            RenameColumnIfNeeded(migrationBuilder, "AisleCode", "Aisle", "varchar(50) NULL");
            RenameColumnIfNeeded(migrationBuilder, "RackCode", "Rack", "varchar(50) NULL");

            AddColumnIfMissing(migrationBuilder, "LocationType", "varchar(30) NOT NULL DEFAULT 'INSTRUMENT'");
            AddColumnIfMissing(migrationBuilder, "Zone", "varchar(100) NULL");
            AddColumnIfMissing(migrationBuilder, "Aisle", "varchar(50) NULL");
            AddColumnIfMissing(migrationBuilder, "Rack", "varchar(50) NULL");
            AddColumnIfMissing(migrationBuilder, "QuantityBox", "int NULL");

            // Convert legacy values to the values understood by the current entity.
            // BinCode is intentionally retained because values such as B01 are identifiers,
            // whereas QuantityBox is a numeric capacity and cannot safely replace it.
            migrationBuilder.Sql("""
                UPDATE `WarehouseLocations`
                SET `LocationType` = CASE UPPER(REPLACE(`LocationType`, '_', ''))
                    WHEN 'SPAREPART' THEN 'SPARE_PART'
                    ELSE 'INSTRUMENT'
                END;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            throw new NotSupportedException(
                "This migration reconciles legacy warehouse schemas and cannot be reversed safely.");
        }

        private static void RenameColumnIfNeeded(
            MigrationBuilder migrationBuilder,
            string oldName,
            string newName,
            string definition)
        {
            migrationBuilder.Sql($$"""
                SET @schema_sql = IF(
                    EXISTS(
                        SELECT 1 FROM information_schema.COLUMNS
                        WHERE TABLE_SCHEMA = DATABASE()
                          AND TABLE_NAME = 'WarehouseLocations'
                          AND COLUMN_NAME = '{{oldName}}'
                    ) AND NOT EXISTS(
                        SELECT 1 FROM information_schema.COLUMNS
                        WHERE TABLE_SCHEMA = DATABASE()
                          AND TABLE_NAME = 'WarehouseLocations'
                          AND COLUMN_NAME = '{{newName}}'
                    ),
                    'ALTER TABLE `WarehouseLocations` CHANGE COLUMN `{{oldName}}` `{{newName}}` {{definition.Replace("'", "''")}}',
                    'SELECT 1'
                );
                PREPARE schema_stmt FROM @schema_sql;
                EXECUTE schema_stmt;
                DEALLOCATE PREPARE schema_stmt;
                """);
        }

        private static void AddColumnIfMissing(
            MigrationBuilder migrationBuilder,
            string columnName,
            string definition)
        {
            migrationBuilder.Sql($$"""
                SET @schema_sql = IF(
                    EXISTS(
                        SELECT 1 FROM information_schema.COLUMNS
                        WHERE TABLE_SCHEMA = DATABASE()
                          AND TABLE_NAME = 'WarehouseLocations'
                          AND COLUMN_NAME = '{{columnName}}'
                    ),
                    'SELECT 1',
                    'ALTER TABLE `WarehouseLocations` ADD COLUMN `{{columnName}}` {{definition.Replace("'", "''")}}'
                );
                PREPARE schema_stmt FROM @schema_sql;
                EXECUTE schema_stmt;
                DEALLOCATE PREPARE schema_stmt;
                """);
        }
    }
}
