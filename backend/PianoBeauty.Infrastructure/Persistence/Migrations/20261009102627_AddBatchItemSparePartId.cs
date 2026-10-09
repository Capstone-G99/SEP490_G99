using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBatchItemSparePartId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "SparePartId",
                table: "BatchItems",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_BatchItems_SparePartId",
                table: "BatchItems",
                column: "SparePartId");

            migrationBuilder.AddForeignKey(
                name: "FK_BatchItems_SpareParts_SparePartId",
                table: "BatchItems",
                column: "SparePartId",
                principalTable: "SpareParts",
                principalColumn: "SparePartId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BatchItems_SpareParts_SparePartId",
                table: "BatchItems");

            migrationBuilder.DropIndex(
                name: "IX_BatchItems_SparePartId",
                table: "BatchItems");

            migrationBuilder.DropColumn(
                name: "SparePartId",
                table: "BatchItems");
        }
    }
}
