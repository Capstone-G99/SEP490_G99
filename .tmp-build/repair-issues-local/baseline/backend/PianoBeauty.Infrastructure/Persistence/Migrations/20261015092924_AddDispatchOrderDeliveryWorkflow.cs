using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDispatchOrderDeliveryWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "IssuedCondition",
                table: "OutboundOrderItems",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "DispatchOrders",
                columns: table => new
                {
                    DispatchOrderId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    OutboundOrderId = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    PaymentStatus = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    DepositAmount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Revision = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    DispatchedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    DeliveredAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ReturnedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ReturnReceivingRecordId = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DispatchOrders", x => x.DispatchOrderId);
                    table.ForeignKey(
                        name: "FK_DispatchOrders_OutboundOrders_OutboundOrderId",
                        column: x => x.OutboundOrderId,
                        principalTable: "OutboundOrders",
                        principalColumn: "OutboundOrderId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DispatchOrders_ReceivingRecords_ReturnReceivingRecordId",
                        column: x => x.ReturnReceivingRecordId,
                        principalTable: "ReceivingRecords",
                        principalColumn: "ReceivingRecordId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_DispatchOrders_OutboundOrderId",
                table: "DispatchOrders",
                column: "OutboundOrderId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DispatchOrders_ReturnReceivingRecordId",
                table: "DispatchOrders",
                column: "ReturnReceivingRecordId",
                unique: true);

            migrationBuilder.Sql("""
                UPDATE `OutboundOrderItems` AS item
                INNER JOIN `Instruments` AS instrument ON instrument.`InstrumentId` = item.`InstrumentId`
                SET item.`IssuedCondition` = instrument.`Condition`
                WHERE item.`WasIssued` = 1;

                INSERT INTO `DispatchOrders`
                    (`OutboundOrderId`, `Status`, `PaymentStatus`, `DepositAmount`, `Revision`, `CreatedAt`, `UpdatedAt`)
                SELECT orders.`OutboundOrderId`, 'PendingDispatch', 'Unpaid', 0, 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)
                FROM `OutboundOrders` AS orders
                WHERE orders.`Status` = 'Completed' AND orders.`DeliveredAt` IS NULL
                    AND EXISTS (SELECT 1 FROM `OutboundOrderItems` AS item
                        INNER JOIN `Instruments` AS instrument ON instrument.`InstrumentId` = item.`InstrumentId`
                        WHERE item.`OutboundOrderId` = orders.`OutboundOrderId`
                            AND item.`WasIssued` = 1 AND instrument.`Status` = 'Dispatching');

                UPDATE `OutboundOrders` AS orders
                INNER JOIN `DispatchOrders` AS dispatch ON dispatch.`OutboundOrderId` = orders.`OutboundOrderId`
                SET orders.`Status` = 'PendingDispatch', orders.`Revision` = orders.`Revision` + 1,
                    orders.`UpdatedAt` = UTC_TIMESTAMP(6)
                WHERE dispatch.`Status` = 'PendingDispatch';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE `OutboundOrders` SET `Status` = 'Completed'
                WHERE `Status` IN ('PendingDispatch', 'Dispatched', 'Failed');
                """);
            migrationBuilder.DropTable(
                name: "DispatchOrders");

            migrationBuilder.DropColumn(
                name: "IssuedCondition",
                table: "OutboundOrderItems");
        }
    }
}
