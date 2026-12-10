using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UnifyRepairPartIssues : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_RepairMaterialAllocations_RepairParts_RepairPartId",
                table: "RepairMaterialAllocations");

            migrationBuilder.DropForeignKey(
                name: "FK_RepairMaterialAllocations_SparePartLots_SparePartLotId",
                table: "RepairMaterialAllocations");

            migrationBuilder.RenameTable(
                name: "RepairMaterialAllocations",
                newName: "SparePartIssueAllocations");

            migrationBuilder.RenameColumn(
                name: "RepairMaterialAllocationId",
                table: "SparePartIssueAllocations",
                newName: "SparePartIssueAllocationId");

            migrationBuilder.RenameIndex(
                name: "IX_RepairMaterialAllocations_SparePartLotId",
                table: "SparePartIssueAllocations",
                newName: "IX_SparePartIssueAllocations_SparePartLotId");

            migrationBuilder.RenameIndex(
                name: "IX_RepairMaterialAllocations_RepairPartId",
                table: "SparePartIssueAllocations",
                newName: "IX_SparePartIssueAllocations_RepairPartId");

            migrationBuilder.AlterColumn<long>(
                name: "SparePartLotId",
                table: "SparePartIssueAllocations",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AlterColumn<long>(
                name: "RepairPartId",
                table: "SparePartIssueAllocations",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AddColumn<string>(
                name: "AllocationSource",
                table: "SparePartIssueAllocations",
                type: "varchar(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "Workshop")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<long>(
                name: "LocationId",
                table: "SparePartIssueAllocations",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "SparePartIssueItemId",
                table: "SparePartIssueAllocations",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "WarrantyRepairTickets",
                columns: table => new
                {
                    WarrantyRepairTicketId = table.Column<string>(type: "varchar(32)", maxLength: 32, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    TicketCode = table.Column<string>(type: "varchar(40)", maxLength: 40, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    OutboundOrderItemId = table.Column<long>(type: "bigint", nullable: false),
                    RequestedByUserId = table.Column<long>(type: "bigint", nullable: false),
                    TechnicianId = table.Column<long>(type: "bigint", nullable: false),
                    IssueDescription = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Result = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RequestedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ReportedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    Revision = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WarrantyRepairTickets", x => x.WarrantyRepairTicketId);
                    table.ForeignKey(
                        name: "FK_WarrantyRepairTickets_OutboundOrderItems_OutboundOrderItemId",
                        column: x => x.OutboundOrderItemId,
                        principalTable: "OutboundOrderItems",
                        principalColumn: "OutboundOrderItemId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WarrantyRepairTickets_Users_RequestedByUserId",
                        column: x => x.RequestedByUserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WarrantyRepairTickets_Users_TechnicianId",
                        column: x => x.TechnicianId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "SparePartIssues",
                columns: table => new
                {
                    SparePartIssueId = table.Column<string>(type: "varchar(32)", maxLength: 32, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SlipCode = table.Column<string>(type: "varchar(55)", maxLength: 55, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Source = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RepairDetailId = table.Column<long>(type: "bigint", nullable: true),
                    DispatchOrderId = table.Column<long>(type: "bigint", nullable: true),
                    WarrantyRepairTicketId = table.Column<string>(type: "varchar(32)", nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedByUserId = table.Column<long>(type: "bigint", nullable: true),
                    IssuedByUserId = table.Column<long>(type: "bigint", nullable: true),
                    TechnicianId = table.Column<long>(type: "bigint", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    IssuedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    Revision = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SparePartIssues", x => x.SparePartIssueId);
                    table.CheckConstraint("CK_SparePartIssues_Source", "(Source = 'Workshop' AND RepairDetailId IS NOT NULL AND DispatchOrderId IS NULL AND WarrantyRepairTicketId IS NULL) OR (Source = 'OnSite' AND RepairDetailId IS NULL AND DispatchOrderId IS NOT NULL AND WarrantyRepairTicketId IS NULL) OR (Source = 'Warranty' AND RepairDetailId IS NULL AND DispatchOrderId IS NULL AND WarrantyRepairTicketId IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_SparePartIssues_DispatchOrders_DispatchOrderId",
                        column: x => x.DispatchOrderId,
                        principalTable: "DispatchOrders",
                        principalColumn: "DispatchOrderId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssues_RepairDetails_RepairDetailId",
                        column: x => x.RepairDetailId,
                        principalTable: "RepairDetails",
                        principalColumn: "RepairDetailId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssues_Users_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssues_Users_IssuedByUserId",
                        column: x => x.IssuedByUserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssues_Users_TechnicianId",
                        column: x => x.TechnicianId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssues_WarrantyRepairTickets_WarrantyRepairTicketId",
                        column: x => x.WarrantyRepairTicketId,
                        principalTable: "WarrantyRepairTickets",
                        principalColumn: "WarrantyRepairTicketId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "SparePartIssueItems",
                columns: table => new
                {
                    SparePartIssueItemId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    SparePartIssueId = table.Column<string>(type: "varchar(32)", nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SparePartId = table.Column<long>(type: "bigint", nullable: false),
                    RepairPartId = table.Column<long>(type: "bigint", nullable: true),
                    RequestedQuantity = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    IssuedQuantity = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SparePartIssueItems", x => x.SparePartIssueItemId);
                    table.ForeignKey(
                        name: "FK_SparePartIssueItems_RepairParts_RepairPartId",
                        column: x => x.RepairPartId,
                        principalTable: "RepairParts",
                        principalColumn: "RepairPartId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssueItems_SparePartIssues_SparePartIssueId",
                        column: x => x.SparePartIssueId,
                        principalTable: "SparePartIssues",
                        principalColumn: "SparePartIssueId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartIssueItems_SpareParts_SparePartId",
                        column: x => x.SparePartId,
                        principalTable: "SpareParts",
                        principalColumn: "SparePartId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssueAllocations_SparePartIssueItemId",
                table: "SparePartIssueAllocations",
                column: "SparePartIssueItemId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssueItems_RepairPartId",
                table: "SparePartIssueItems",
                column: "RepairPartId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssueItems_SparePartId",
                table: "SparePartIssueItems",
                column: "SparePartId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssueItems_SparePartIssueId",
                table: "SparePartIssueItems",
                column: "SparePartIssueId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_CreatedByUserId",
                table: "SparePartIssues",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_DispatchOrderId",
                table: "SparePartIssues",
                column: "DispatchOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_IssuedByUserId",
                table: "SparePartIssues",
                column: "IssuedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_RepairDetailId",
                table: "SparePartIssues",
                column: "RepairDetailId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_SlipCode",
                table: "SparePartIssues",
                column: "SlipCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_TechnicianId",
                table: "SparePartIssues",
                column: "TechnicianId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartIssues_WarrantyRepairTicketId",
                table: "SparePartIssues",
                column: "WarrantyRepairTicketId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WarrantyRepairTickets_OutboundOrderItemId_Status",
                table: "WarrantyRepairTickets",
                columns: new[] { "OutboundOrderItemId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_WarrantyRepairTickets_RequestedByUserId",
                table: "WarrantyRepairTickets",
                column: "RequestedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_WarrantyRepairTickets_TechnicianId",
                table: "WarrantyRepairTickets",
                column: "TechnicianId");

            migrationBuilder.CreateIndex(
                name: "IX_WarrantyRepairTickets_TicketCode",
                table: "WarrantyRepairTickets",
                column: "TicketCode",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_SparePartIssueAllocations_RepairParts_RepairPartId",
                table: "SparePartIssueAllocations",
                column: "RepairPartId",
                principalTable: "RepairParts",
                principalColumn: "RepairPartId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_SparePartIssueAllocations_SparePartIssueItems_SparePartIssue~",
                table: "SparePartIssueAllocations",
                column: "SparePartIssueItemId",
                principalTable: "SparePartIssueItems",
                principalColumn: "SparePartIssueItemId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_SparePartIssueAllocations_SparePartLots_SparePartLotId",
                table: "SparePartIssueAllocations",
                column: "SparePartLotId",
                principalTable: "SparePartLots",
                principalColumn: "SparePartLotId",
                onDelete: ReferentialAction.Restrict);
            Backfill(migrationBuilder);
        }

        protected override void Down(MigrationBuilder migrationBuilder) =>
            throw new NotSupportedException("Restore a pre-migration backup to roll back the consolidated issue and warranty data.");
    }
}
