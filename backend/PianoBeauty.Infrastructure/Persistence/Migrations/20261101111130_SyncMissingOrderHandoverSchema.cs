using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncMissingOrderHandoverSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "RepairOrderId",
                table: "OutboundOrderItems",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "compensation_note",
                table: "commercial_invoices",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "compensation_status",
                table: "commercial_invoices",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<decimal>(
                name: "exchange_rate",
                table: "commercial_invoices",
                type: "decimal(18,4)",
                precision: 18,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "final_total_amount",
                table: "commercial_invoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "receiving_code",
                table: "commercial_invoices",
                type: "varchar(100)",
                maxLength: 100,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<long>(
                name: "receiving_record_id",
                table: "commercial_invoices",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "receiving_record_json",
                table: "commercial_invoices",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<decimal>(
                name: "shortage_deducted_amount",
                table: "commercial_invoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "shortage_resolution",
                table: "commercial_invoices",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "orderhandovers",
                columns: table => new
                {
                    OrderHandoverId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    HandoverCode = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SaleStaffId = table.Column<long>(type: "bigint", nullable: false),
                    CustomerName = table.Column<string>(type: "varchar(255)", maxLength: 255, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CustomerPhone = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    DeliveryAddress = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SalesChannel = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ExpectedDeliveryDate = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    Status = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Notes = table.Column<string>(type: "longtext", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    OutboundOrderId = table.Column<long>(type: "bigint", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_orderhandovers", x => x.OrderHandoverId);
                    table.ForeignKey(
                        name: "FK_orderhandovers_OutboundOrders_OutboundOrderId",
                        column: x => x.OutboundOrderId,
                        principalTable: "OutboundOrders",
                        principalColumn: "OutboundOrderId",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_orderhandovers_Users_SaleStaffId",
                        column: x => x.SaleStaffId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "orderhandoveritems",
                columns: table => new
                {
                    OrderHandoverItemId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    OrderHandoverId = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentId = table.Column<long>(type: "bigint", nullable: false),
                    SalePrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: true),
                    Notes = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_orderhandoveritems", x => x.OrderHandoverItemId);
                    table.ForeignKey(
                        name: "FK_orderhandoveritems_Instruments_InstrumentId",
                        column: x => x.InstrumentId,
                        principalTable: "Instruments",
                        principalColumn: "InstrumentId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_orderhandoveritems_orderhandovers_OrderHandoverId",
                        column: x => x.OrderHandoverId,
                        principalTable: "orderhandovers",
                        principalColumn: "OrderHandoverId",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_OutboundOrderItems_RepairOrderId",
                table: "OutboundOrderItems",
                column: "RepairOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_orderhandoveritems_InstrumentId",
                table: "orderhandoveritems",
                column: "InstrumentId");

            migrationBuilder.CreateIndex(
                name: "IX_orderhandoveritems_OrderHandoverId",
                table: "orderhandoveritems",
                column: "OrderHandoverId");

            migrationBuilder.CreateIndex(
                name: "IX_orderhandovers_HandoverCode",
                table: "orderhandovers",
                column: "HandoverCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_orderhandovers_OutboundOrderId",
                table: "orderhandovers",
                column: "OutboundOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_orderhandovers_SaleStaffId",
                table: "orderhandovers",
                column: "SaleStaffId");

            migrationBuilder.CreateIndex(
                name: "IX_orderhandovers_Status",
                table: "orderhandovers",
                column: "Status");

            migrationBuilder.AddForeignKey(
                name: "FK_OutboundOrderItems_RepairOrders_RepairOrderId",
                table: "OutboundOrderItems",
                column: "RepairOrderId",
                principalTable: "RepairOrders",
                principalColumn: "RepairOrderId",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OutboundOrderItems_RepairOrders_RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropTable(
                name: "orderhandoveritems");

            migrationBuilder.DropTable(
                name: "orderhandovers");

            migrationBuilder.DropIndex(
                name: "IX_OutboundOrderItems_RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "RepairOrderId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "compensation_note",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "compensation_status",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "exchange_rate",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "final_total_amount",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_code",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_record_id",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "receiving_record_json",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "shortage_deducted_amount",
                table: "commercial_invoices");

            migrationBuilder.DropColumn(
                name: "shortage_resolution",
                table: "commercial_invoices");
        }
    }
}
