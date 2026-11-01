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

            migrationBuilder.AddColumn<long>(
                name: "AccessoryId",
                table: "orderhandoveritems",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Quantity",
                table: "orderhandoveritems",
                type: "int",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.CreateIndex(
                name: "IX_orderhandoveritems_AccessoryId",
                table: "orderhandoveritems",
                column: "AccessoryId");

            migrationBuilder.AddForeignKey(
                name: "FK_orderhandoveritems_accessories_AccessoryId",
                table: "orderhandoveritems",
                column: "AccessoryId",
                principalTable: "accessories",
                principalColumn: "AccessoryId",
                onDelete: ReferentialAction.Restrict);
        }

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
