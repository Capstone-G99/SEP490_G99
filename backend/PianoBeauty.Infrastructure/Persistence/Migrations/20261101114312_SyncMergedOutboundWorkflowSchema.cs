using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncMergedOutboundWorkflowSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<long>(
                name: "InstrumentId",
                table: "orderhandoveritems",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            AddColumnIfMissing(migrationBuilder, "orderhandoveritems", "AccessoryId", "bigint NULL");
            AddColumnIfMissing(migrationBuilder, "orderhandoveritems", "Quantity", "int NOT NULL DEFAULT 1");
            AddIndexIfMissing(migrationBuilder, "orderhandoveritems", "IX_orderhandoveritems_AccessoryId", "AccessoryId");
            AddForeignKeyIfMissing(migrationBuilder, "orderhandoveritems",
                "FK_orderhandoveritems_accessories_AccessoryId",
                "AccessoryId", "accessories", "AccessoryId");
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
                $"ALTER TABLE `{table}` ADD CONSTRAINT `{constraint}` FOREIGN KEY (`{column}`) REFERENCES `{principalTable}` (`{principalColumn}`) ON DELETE RESTRICT");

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
                name: "FK_orderhandoveritems_accessories_AccessoryId",
                table: "orderhandoveritems");

            migrationBuilder.DropIndex(
                name: "IX_orderhandoveritems_AccessoryId",
                table: "orderhandoveritems");

            migrationBuilder.DropColumn(
                name: "AccessoryId",
                table: "orderhandoveritems");

            migrationBuilder.DropColumn(
                name: "Quantity",
                table: "orderhandoveritems");

            migrationBuilder.AlterColumn<long>(
                name: "InstrumentId",
                table: "orderhandoveritems",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);
        }
    }
}
