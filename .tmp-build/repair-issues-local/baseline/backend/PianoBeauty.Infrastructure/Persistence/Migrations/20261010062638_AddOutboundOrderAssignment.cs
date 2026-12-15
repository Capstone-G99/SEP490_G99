using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddOutboundOrderAssignment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "AssignedTo",
                table: "OutboundOrders",
                type: "bigint",
                nullable: true);

            migrationBuilder.AlterColumn<long>(
                name: "InventoryTransactionId",
                table: "OutboundOrderItems",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.CreateIndex(
                name: "IX_OutboundOrders_AssignedTo",
                table: "OutboundOrders",
                column: "AssignedTo");

            migrationBuilder.AddForeignKey(
                name: "FK_OutboundOrders_Users_AssignedTo",
                table: "OutboundOrders",
                column: "AssignedTo",
                principalTable: "Users",
                principalColumn: "UserId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OutboundOrders_Users_AssignedTo",
                table: "OutboundOrders");

            migrationBuilder.DropIndex(
                name: "IX_OutboundOrders_AssignedTo",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "AssignedTo",
                table: "OutboundOrders");

            migrationBuilder.AlterColumn<long>(
                name: "InventoryTransactionId",
                table: "OutboundOrderItems",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);
        }
    }
}
