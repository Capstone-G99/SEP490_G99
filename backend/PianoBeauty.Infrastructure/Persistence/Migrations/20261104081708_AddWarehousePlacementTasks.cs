using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddWarehousePlacementTasks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // NOTE (UC-58A): this migration is intentionally scoped to the two
            // warehouse-placement tables only. The model snapshot also picked up
            // `orderhandovers` / `orderhandoveritems` / `commercial_invoices` /
            // `OutboundOrderItems.RepairOrderId` because those schema changes live
            // in sibling branches (20261101111130_SyncMissingOrderHandoverSchema,
            // 20261101114312_SyncMergedOutboundWorkflowSchema) that are already
            // applied in the shared development database. Re-creating them here
            // would fail against that database, so they are intentionally omitted.
            migrationBuilder.CreateTable(
                name: "warehouse_placement_tasks",
                columns: table => new
                {
                    warehouse_placement_task_id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    task_code = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    receiving_record_id = table.Column<long>(type: "bigint", nullable: false),
                    assigned_to_user_id = table.Column<long>(type: "bigint", nullable: false),
                    created_by_user_id = table.Column<long>(type: "bigint", nullable: false),
                    status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    notes = table.Column<string>(type: "varchar(1000)", maxLength: 1000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    started_at = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    completed_at = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    created_at = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    updated_at = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_warehouse_placement_tasks", x => x.warehouse_placement_task_id);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_tasks_ReceivingRecords_receiving_record_~",
                        column: x => x.receiving_record_id,
                        principalTable: "ReceivingRecords",
                        principalColumn: "ReceivingRecordId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_tasks_Users_assigned_to_user_id",
                        column: x => x.assigned_to_user_id,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_tasks_Users_created_by_user_id",
                        column: x => x.created_by_user_id,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "warehouse_placement_task_items",
                columns: table => new
                {
                    warehouse_placement_task_item_id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    warehouse_placement_task_id = table.Column<long>(type: "bigint", nullable: false),
                    receiving_instrument_id = table.Column<long>(type: "bigint", nullable: false),
                    target_location_id = table.Column<long>(type: "bigint", nullable: false),
                    status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    completed_by_user_id = table.Column<long>(type: "bigint", nullable: true),
                    completed_at = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    note = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    created_at = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    updated_at = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_warehouse_placement_task_items", x => x.warehouse_placement_task_item_id);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_task_items_ReceivingInstruments_receivin~",
                        column: x => x.receiving_instrument_id,
                        principalTable: "ReceivingInstruments",
                        principalColumn: "ReceivingInstrumentId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_task_items_Users_completed_by_user_id",
                        column: x => x.completed_by_user_id,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_task_items_WarehouseLocations_target_loc~",
                        column: x => x.target_location_id,
                        principalTable: "WarehouseLocations",
                        principalColumn: "LocationId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_warehouse_placement_task_items_warehouse_placement_tasks_war~",
                        column: x => x.warehouse_placement_task_id,
                        principalTable: "warehouse_placement_tasks",
                        principalColumn: "warehouse_placement_task_id",
                        onDelete: ReferentialAction.Cascade);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_task_items_completed_by_user_id",
                table: "warehouse_placement_task_items",
                column: "completed_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_task_items_receiving_instrument_id",
                table: "warehouse_placement_task_items",
                column: "receiving_instrument_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_task_items_target_location_id",
                table: "warehouse_placement_task_items",
                column: "target_location_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_task_items_warehouse_placement_task_id",
                table: "warehouse_placement_task_items",
                column: "warehouse_placement_task_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_tasks_assigned_to_user_id",
                table: "warehouse_placement_tasks",
                column: "assigned_to_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_tasks_created_by_user_id",
                table: "warehouse_placement_tasks",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_tasks_receiving_record_id",
                table: "warehouse_placement_tasks",
                column: "receiving_record_id");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_tasks_status",
                table: "warehouse_placement_tasks",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "IX_warehouse_placement_tasks_task_code",
                table: "warehouse_placement_tasks",
                column: "task_code",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "warehouse_placement_task_items");

            migrationBuilder.DropTable(
                name: "warehouse_placement_tasks");
        }
    }
}
