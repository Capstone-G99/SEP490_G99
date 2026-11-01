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
            migrationBuilder.AddColumn<long>(
                name: "AssignedTechnicianId",
                table: "ReceivingRecords",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsRepairable",
                table: "ReceivingInstruments",
                type: "tinyint(1)",
                nullable: true);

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

            migrationBuilder.AddColumn<long>(
                name: "ReplacedByItemId",
                table: "OutboundOrderItems",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingRecords_AssignedTechnicianId",
                table: "ReceivingRecords",
                column: "AssignedTechnicianId");

            migrationBuilder.CreateIndex(
                name: "IX_OutboundOrderItems_ReplacedByItemId",
                table: "OutboundOrderItems",
                column: "ReplacedByItemId");

            migrationBuilder.AddForeignKey(
                name: "FK_OutboundOrderItems_OutboundOrderItems_ReplacedByItemId",
                table: "OutboundOrderItems",
                column: "ReplacedByItemId",
                principalTable: "OutboundOrderItems",
                principalColumn: "OutboundOrderItemId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_ReceivingRecords_Users_AssignedTechnicianId",
                table: "ReceivingRecords",
                column: "AssignedTechnicianId",
                principalTable: "Users",
                principalColumn: "UserId",
                onDelete: ReferentialAction.SetNull);
        }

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
