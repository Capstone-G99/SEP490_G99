using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AllowUnexpectedReceivingItems : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<long>(
                name: "BatchItemId",
                table: "ReceivingQuantityEntries",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AddColumn<string>(
                name: "InstrumentName",
                table: "ReceivingQuantityEntries",
                type: "varchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql("""
                UPDATE ReceivingQuantityEntries AS entry
                LEFT JOIN BatchItems AS item ON item.BatchItemId = entry.BatchItemId
                LEFT JOIN InstrumentModels AS model ON model.ModelId = entry.ModelId
                SET entry.InstrumentName = COALESCE(NULLIF(item.InstrumentName, ''), model.ModelName, 'Sản phẩm')
                WHERE entry.InstrumentName = '';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "InstrumentName",
                table: "ReceivingQuantityEntries");

            migrationBuilder.AlterColumn<long>(
                name: "BatchItemId",
                table: "ReceivingQuantityEntries",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);
        }
    }
}
