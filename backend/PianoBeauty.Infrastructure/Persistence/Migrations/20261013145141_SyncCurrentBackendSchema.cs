using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncCurrentBackendSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Batches_Warehouses_WarehouseId",
                table: "Batches");

            migrationBuilder.DropForeignKey(
                name: "FK_Instruments_Warehouses_WarehouseId",
                table: "Instruments");

            migrationBuilder.DropForeignKey(
                name: "FK_InventoryTransactions_Warehouses_FromWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropForeignKey(
                name: "FK_InventoryTransactions_Warehouses_ToWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropForeignKey(
                name: "FK_PurchaseProposals_Warehouses_WarehouseId",
                table: "PurchaseProposals");

            migrationBuilder.DropForeignKey(
                name: "FK_ReceivingRecords_Warehouses_WarehouseId",
                table: "ReceivingRecords");

            migrationBuilder.DropForeignKey(
                name: "FK_SparePartNotes_Warehouses_WarehouseId",
                table: "SparePartNotes");

            migrationBuilder.DropForeignKey(
                name: "FK_WarehouseLocations_Warehouses_WarehouseId",
                table: "WarehouseLocations");

            migrationBuilder.DropTable(
                name: "Warehouses");

            migrationBuilder.DropIndex(
                name: "IX_WarehouseLocations_WarehouseId_LocationCode",
                table: "WarehouseLocations");

            migrationBuilder.DropIndex(
                name: "IX_SparePartNotes_WarehouseId",
                table: "SparePartNotes");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingRecords_WarehouseId",
                table: "ReceivingRecords");

            migrationBuilder.DropIndex(
                name: "IX_PurchaseProposals_WarehouseId",
                table: "PurchaseProposals");

            migrationBuilder.DropIndex(
                name: "IX_InventoryTransactions_FromWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropIndex(
                name: "IX_InventoryTransactions_ToWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropIndex(
                name: "IX_Instruments_WarehouseId",
                table: "Instruments");

            migrationBuilder.DropIndex(
                name: "IX_Batches_WarehouseId",
                table: "Batches");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "WarehouseLocations");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "SparePartNotes");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "ReceivingRecords");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "PurchaseProposals");

            migrationBuilder.DropColumn(
                name: "FromWarehouseId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "FromWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropColumn(
                name: "ToWarehouseId",
                table: "InventoryTransactions");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "WarehouseId",
                table: "Batches");

            migrationBuilder.AddColumn<string>(
                name: "AisleCode",
                table: "WarehouseLocations",
                type: "varchar(10)",
                maxLength: 10,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "RackCode",
                table: "WarehouseLocations",
                type: "varchar(10)",
                maxLength: 10,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "StorageType",
                table: "WarehouseLocations",
                type: "varchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Instrument")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "ZoneCode",
                table: "WarehouseLocations",
                type: "varchar(10)",
                maxLength: 10,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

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

            migrationBuilder.AddColumn<int>(
                name: "PackageQuantity",
                table: "PurchaseProposalSparePartItems",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "QuantityPerPackage",
                table: "PurchaseProposalSparePartItems",
                type: "int",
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

            migrationBuilder.AddColumn<int>(
                name: "PackageQuantity",
                table: "BatchItems",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "QuantityPerPackage",
                table: "BatchItems",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_WarehouseLocations_LocationCode",
                table: "WarehouseLocations",
                column: "LocationCode",
                unique: true);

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
                name: "IX_WarehouseLocations_LocationCode",
                table: "WarehouseLocations");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingRecords_AssignedTechnicianId",
                table: "ReceivingRecords");

            migrationBuilder.DropIndex(
                name: "IX_OutboundOrderItems_ReplacedByItemId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "AisleCode",
                table: "WarehouseLocations");

            migrationBuilder.DropColumn(
                name: "RackCode",
                table: "WarehouseLocations");

            migrationBuilder.DropColumn(
                name: "StorageType",
                table: "WarehouseLocations");

            migrationBuilder.DropColumn(
                name: "ZoneCode",
                table: "WarehouseLocations");

            migrationBuilder.DropColumn(
                name: "AssignedTechnicianId",
                table: "ReceivingRecords");

            migrationBuilder.DropColumn(
                name: "IsRepairable",
                table: "ReceivingInstruments");

            migrationBuilder.DropColumn(
                name: "PackageQuantity",
                table: "PurchaseProposalSparePartItems");

            migrationBuilder.DropColumn(
                name: "QuantityPerPackage",
                table: "PurchaseProposalSparePartItems");

            migrationBuilder.DropColumn(
                name: "ReplacedByItemId",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "PackageQuantity",
                table: "BatchItems");

            migrationBuilder.DropColumn(
                name: "QuantityPerPackage",
                table: "BatchItems");

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "WarehouseLocations",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "SparePartNotes",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "ReceivingRecords",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "PurchaseProposals",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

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

            migrationBuilder.AddColumn<long>(
                name: "FromWarehouseId",
                table: "OutboundOrderItems",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "FromWarehouseId",
                table: "InventoryTransactions",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ToWarehouseId",
                table: "InventoryTransactions",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "Instruments",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "WarehouseId",
                table: "Batches",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Warehouses",
                columns: table => new
                {
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Address = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    WarehouseCode = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    WarehouseName = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Warehouses", x => x.WarehouseId);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_WarehouseLocations_WarehouseId_LocationCode",
                table: "WarehouseLocations",
                columns: new[] { "WarehouseId", "LocationCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_WarehouseId",
                table: "SparePartNotes",
                column: "WarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingRecords_WarehouseId",
                table: "ReceivingRecords",
                column: "WarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_WarehouseId",
                table: "PurchaseProposals",
                column: "WarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_InventoryTransactions_FromWarehouseId",
                table: "InventoryTransactions",
                column: "FromWarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_InventoryTransactions_ToWarehouseId",
                table: "InventoryTransactions",
                column: "ToWarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_Instruments_WarehouseId",
                table: "Instruments",
                column: "WarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_Batches_WarehouseId",
                table: "Batches",
                column: "WarehouseId");

            migrationBuilder.CreateIndex(
                name: "IX_Warehouses_WarehouseCode",
                table: "Warehouses",
                column: "WarehouseCode",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Batches_Warehouses_WarehouseId",
                table: "Batches",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Instruments_Warehouses_WarehouseId",
                table: "Instruments",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_InventoryTransactions_Warehouses_FromWarehouseId",
                table: "InventoryTransactions",
                column: "FromWarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_InventoryTransactions_Warehouses_ToWarehouseId",
                table: "InventoryTransactions",
                column: "ToWarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_PurchaseProposals_Warehouses_WarehouseId",
                table: "PurchaseProposals",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ReceivingRecords_Warehouses_WarehouseId",
                table: "ReceivingRecords",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_SparePartNotes_Warehouses_WarehouseId",
                table: "SparePartNotes",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_WarehouseLocations_Warehouses_WarehouseId",
                table: "WarehouseLocations",
                column: "WarehouseId",
                principalTable: "Warehouses",
                principalColumn: "WarehouseId",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
