using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBatchItemIsSparePart : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsSparePart",
                table: "BatchItems",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            // Backfill: các row đã có SparePartId (PO cũ dùng magic placeholder 1,1)
            // → đánh dấu là SparePart
            migrationBuilder.Sql(
                "UPDATE `BatchItems` SET `IsSparePart` = 1 WHERE `SparePartId` IS NOT NULL"
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSparePart",
                table: "BatchItems");
        }
    }
}
