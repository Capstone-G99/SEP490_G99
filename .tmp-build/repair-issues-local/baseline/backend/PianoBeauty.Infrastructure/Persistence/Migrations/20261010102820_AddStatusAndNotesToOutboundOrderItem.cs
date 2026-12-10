using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddStatusAndNotesToOutboundOrderItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "OutboundOrderItems",
                type: "varchar(500)",
                maxLength: 500,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "OutboundOrderItems",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingInstruments_LocationId",
                table: "ReceivingInstruments",
                column: "LocationId");

            migrationBuilder.AddForeignKey(
                name: "FK_ReceivingInstruments_WarehouseLocations_LocationId",
                table: "ReceivingInstruments",
                column: "LocationId",
                principalTable: "WarehouseLocations",
                principalColumn: "LocationId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ReceivingInstruments_WarehouseLocations_LocationId",
                table: "ReceivingInstruments");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingInstruments_LocationId",
                table: "ReceivingInstruments");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "OutboundOrderItems");
        }
    }
}
