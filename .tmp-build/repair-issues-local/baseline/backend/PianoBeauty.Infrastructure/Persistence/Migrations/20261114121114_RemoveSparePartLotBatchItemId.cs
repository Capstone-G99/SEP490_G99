using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveSparePartLotBatchItemId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SparePartLots_BatchItems_BatchItemId",
                table: "SparePartLots");

            migrationBuilder.DropIndex(
                name: "IX_SparePartLots_BatchItemId",
                table: "SparePartLots");

            migrationBuilder.DropColumn(
                name: "BatchItemId",
                table: "SparePartLots");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "BatchItemId",
                table: "SparePartLots",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartLots_BatchItemId",
                table: "SparePartLots",
                column: "BatchItemId");

            migrationBuilder.AddForeignKey(
                name: "FK_SparePartLots_BatchItems_BatchItemId",
                table: "SparePartLots",
                column: "BatchItemId",
                principalTable: "BatchItems",
                principalColumn: "BatchItemId",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
