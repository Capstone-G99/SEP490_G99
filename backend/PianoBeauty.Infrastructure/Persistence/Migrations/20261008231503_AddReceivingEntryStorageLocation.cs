using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddReceivingEntryStorageLocation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "LocationId",
                table: "ReceivingQuantityEntries",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_LocationId",
                table: "ReceivingQuantityEntries",
                column: "LocationId");

            migrationBuilder.AddForeignKey(
                name: "FK_ReceivingQuantityEntries_WarehouseLocations_LocationId",
                table: "ReceivingQuantityEntries",
                column: "LocationId",
                principalTable: "WarehouseLocations",
                principalColumn: "LocationId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ReceivingQuantityEntries_WarehouseLocations_LocationId",
                table: "ReceivingQuantityEntries");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingQuantityEntries_LocationId",
                table: "ReceivingQuantityEntries");

            migrationBuilder.DropColumn(
                name: "LocationId",
                table: "ReceivingQuantityEntries");
        }
    }
}
