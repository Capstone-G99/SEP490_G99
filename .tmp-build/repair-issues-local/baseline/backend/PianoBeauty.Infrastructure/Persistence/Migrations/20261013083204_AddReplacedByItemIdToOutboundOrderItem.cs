using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddReplacedByItemIdToOutboundOrderItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Some legacy/restored databases already contain part of this schema but
            // do not have this migration in __EFMigrationsHistory. Keep the migration
            // safe to run against both those databases and a clean database.
            AddColumnIfMissing(migrationBuilder, "ReceivingRecords", "AssignedTechnicianId", "bigint NULL");
            AddColumnIfMissing(migrationBuilder, "ReceivingInstruments", "IsRepairable", "tinyint(1) NULL");

            migrationBuilder.AlterColumn<string>(
                name: "Remarks",
                table: "OutboundOrders",
                type: "varchar(4000)",
                maxLength: 4000,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "varchar(1000)",
                oldMaxLength: 1000,
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            AddColumnIfMissing(migrationBuilder, "OutboundOrderItems", "ReplacedByItemId", "bigint NULL");

            AddIndexIfMissing(migrationBuilder, "ReceivingRecords", "IX_ReceivingRecords_AssignedTechnicianId", "AssignedTechnicianId");
            AddIndexIfMissing(migrationBuilder, "OutboundOrderItems", "IX_OutboundOrderItems_ReplacedByItemId", "ReplacedByItemId");

            AddForeignKeyIfMissing(migrationBuilder, "OutboundOrderItems",
                "FK_OutboundOrderItems_OutboundOrderItems_ReplacedByItemId",
                "ReplacedByItemId", "OutboundOrderItems", "OutboundOrderItemId");
            AddForeignKeyIfMissing(migrationBuilder, "ReceivingRecords",
                "FK_ReceivingRecords_Users_AssignedTechnicianId",
                "AssignedTechnicianId", "Users", "UserId");
        }

        private static void AddColumnIfMissing(
            MigrationBuilder migrationBuilder, string table, string column, string definition)
            => ExecuteIfMissing(
                migrationBuilder,
                $"SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND COLUMN_NAME = '{column}'",
                $"ALTER TABLE `{table}` ADD COLUMN `{column}` {definition}");

        private static void AddIndexIfMissing(
            MigrationBuilder migrationBuilder, string table, string index, string column)
            => ExecuteIfMissing(
                migrationBuilder,
                $"SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '{table}' AND INDEX_NAME = '{index}'",
                $"CREATE INDEX `{index}` ON `{table}` (`{column}`)");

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
                name: "FK_OutboundOrderItems_OutboundOrderItems_ReplacedByItemId",
                table: "OutboundOrderItems");

            migrationBuilder.DropForeignKey(
                name: "FK_ReceivingRecords_Users_AssignedTechnicianId",
                table: "ReceivingRecords");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingRecords_AssignedTechnicianId",
                table: "ReceivingRecords");

            migrationBuilder.DropIndex(
                name: "IX_OutboundOrderItems_ReplacedByItemId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "AssignedTechnicianId",
                table: "ReceivingRecords");

            migrationBuilder.DropColumn(
                name: "IsRepairable",
                table: "ReceivingInstruments");

            migrationBuilder.DropColumn(
                name: "ReplacedByItemId",
                table: "OutboundOrderItems");

            migrationBuilder.AlterColumn<string>(
                name: "Remarks",
                table: "OutboundOrders",
                type: "varchar(1000)",
                maxLength: 1000,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "varchar(4000)",
                oldMaxLength: 4000,
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");
        }
    }
}
