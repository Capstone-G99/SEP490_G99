using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncMissingOrderHandoverSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            AddColumnIfMissing(migrationBuilder, "OutboundOrderItems", "RepairOrderId", "bigint NULL");

            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "compensation_note", "longtext CHARACTER SET utf8mb4 NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "compensation_status", "varchar(50) CHARACTER SET utf8mb4 NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "exchange_rate", "decimal(18,4) NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "final_total_amount", "decimal(18,2) NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "receiving_code", "varchar(100) CHARACTER SET utf8mb4 NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "receiving_record_id", "bigint NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "receiving_record_json", "longtext CHARACTER SET utf8mb4 NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "shortage_deducted_amount", "decimal(18,2) NULL");
            AddColumnIfMissing(migrationBuilder, "commercial_invoices", "shortage_resolution", "varchar(50) CHARACTER SET utf8mb4 NULL");

            migrationBuilder.Sql("""
                CREATE TABLE IF NOT EXISTS `orderhandovers` (
                    `OrderHandoverId` bigint NOT NULL AUTO_INCREMENT,
                    `HandoverCode` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
                    `SaleStaffId` bigint NOT NULL,
                    `CustomerName` varchar(255) CHARACTER SET utf8mb4 NOT NULL,
                    `CustomerPhone` varchar(50) CHARACTER SET utf8mb4 NULL,
                    `DeliveryAddress` varchar(500) CHARACTER SET utf8mb4 NULL,
                    `SalesChannel` varchar(100) CHARACTER SET utf8mb4 NOT NULL,
                    `ExpectedDeliveryDate` datetime(6) NULL,
                    `Status` varchar(50) CHARACTER SET utf8mb4 NOT NULL,
                    `Notes` longtext CHARACTER SET utf8mb4 NULL,
                    `OutboundOrderId` bigint NULL,
                    `CreatedAt` datetime(6) NOT NULL,
                    `UpdatedAt` datetime(6) NOT NULL,
                    CONSTRAINT `PK_orderhandovers` PRIMARY KEY (`OrderHandoverId`),
                    CONSTRAINT `FK_orderhandovers_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `OutboundOrders` (`OutboundOrderId`) ON DELETE SET NULL,
                    CONSTRAINT `FK_orderhandovers_Users_SaleStaffId` FOREIGN KEY (`SaleStaffId`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
                ) CHARACTER SET=utf8mb4;
                """);

            migrationBuilder.Sql("""
                CREATE TABLE IF NOT EXISTS `orderhandoveritems` (
                    `OrderHandoverItemId` bigint NOT NULL AUTO_INCREMENT,
                    `OrderHandoverId` bigint NOT NULL,
                    `InstrumentId` bigint NOT NULL,
                    `SalePrice` decimal(18,2) NULL,
                    `Notes` varchar(500) CHARACTER SET utf8mb4 NULL,
                    CONSTRAINT `PK_orderhandoveritems` PRIMARY KEY (`OrderHandoverItemId`),
                    CONSTRAINT `FK_orderhandoveritems_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `Instruments` (`InstrumentId`) ON DELETE RESTRICT,
                    CONSTRAINT `FK_orderhandoveritems_orderhandovers_OrderHandoverId` FOREIGN KEY (`OrderHandoverId`) REFERENCES `orderhandovers` (`OrderHandoverId`) ON DELETE CASCADE
                ) CHARACTER SET=utf8mb4;
                """);

            AddIndexIfMissing(migrationBuilder, "OutboundOrderItems",
                "IX_OutboundOrderItems_RepairOrderId", "RepairOrderId");

            AddIndexIfMissing(migrationBuilder, "orderhandoveritems", "IX_orderhandoveritems_InstrumentId", "InstrumentId");
            AddIndexIfMissing(migrationBuilder, "orderhandoveritems", "IX_orderhandoveritems_OrderHandoverId", "OrderHandoverId");
            AddIndexIfMissing(migrationBuilder, "orderhandovers", "IX_orderhandovers_HandoverCode", "HandoverCode", unique: true);
            AddIndexIfMissing(migrationBuilder, "orderhandovers", "IX_orderhandovers_OutboundOrderId", "OutboundOrderId");
            AddIndexIfMissing(migrationBuilder, "orderhandovers", "IX_orderhandovers_SaleStaffId", "SaleStaffId");
            AddIndexIfMissing(migrationBuilder, "orderhandovers", "IX_orderhandovers_Status", "Status");

            AddForeignKeyIfMissing(migrationBuilder, "OutboundOrderItems",
                "FK_OutboundOrderItems_RepairOrders_RepairOrderId",
                "RepairOrderId", "RepairOrders", "RepairOrderId");
        }

        private static void AddColumnIfMissing(
            MigrationBuilder migrationBuilder, string table, string column, string definition)
            => ExecuteIfMissing(
                migrationBuilder,
                $"SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND COLUMN_NAME = '{column}'",
                $"ALTER TABLE `{table}` ADD COLUMN `{column}` {definition}");

        private static void AddIndexIfMissing(
            MigrationBuilder migrationBuilder, string table, string index, string column, bool unique = false)
            => ExecuteIfMissing(
                migrationBuilder,
                $"SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND INDEX_NAME = '{index}'",
                $"CREATE {(unique ? "UNIQUE " : string.Empty)}INDEX `{index}` ON `{table}` (`{column}`)");

        private static void AddForeignKeyIfMissing(
            MigrationBuilder migrationBuilder, string table, string constraint, string column,
            string principalTable, string principalColumn)
            => ExecuteIfMissing(
                migrationBuilder,
                $"SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND CONSTRAINT_NAME = '{constraint}' AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
                $"ALTER TABLE `{table}` ADD CONSTRAINT `{constraint}` FOREIGN KEY (`{column}`) REFERENCES `{principalTable}` (`{principalColumn}`) ON DELETE SET NULL");

        private static void ExecuteIfMissing(MigrationBuilder migrationBuilder, string existenceQuery, string command)
            => migrationBuilder.Sql($"""
                SET @migration_sql = IF(EXISTS({existenceQuery}), 'SELECT 1', '{command}');
                PREPARE migration_stmt FROM @migration_sql;
                EXECUTE migration_stmt;
                DEALLOCATE PREPARE migration_stmt;
                """);

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OutboundOrderItems_RepairOrders_RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropTable(
                name: "orderhandoveritems");

            migrationBuilder.DropTable(
                name: "orderhandovers");

            migrationBuilder.DropIndex(
                name: "IX_OutboundOrderItems_RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "compensation_note",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "compensation_status",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "exchange_rate",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "final_total_amount",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_code",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_record_id",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_record_json",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "shortage_deducted_amount",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "shortage_resolution",
                table: "commercial_invoices");
        }
    }
}
