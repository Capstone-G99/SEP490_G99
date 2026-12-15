using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBusinessInventoryAndAccounting : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {


            migrationBuilder.AddColumn<DateTime>(
                name: "DeliveredAt",
                table: "OutboundOrders",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsBusinessCompleted",
                table: "OutboundOrders",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsLiquidation",
                table: "OutboundOrders",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "Revision",
                table: "OutboundOrders",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "SalesChannel",
                table: "OutboundOrders",
                type: "varchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<decimal>(
                name: "CostPrice",
                table: "OutboundOrderItems",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "SalePrice",
                table: "OutboundOrderItems",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "WasIssued",
                table: "OutboundOrderItems",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<long>(
                name: "InstrumentPriceVersionId",
                table: "Instruments",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsSurplus",
                table: "Instruments",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsUnrepairableReported",
                table: "Instruments",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReceivedAt",
                table: "Instruments",
                type: "datetime(6)",
                nullable: true);


            migrationBuilder.CreateTable(
                name: "CustomerReturns",
                columns: table => new
                {
                    CustomerReturnId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    OutboundOrderItemId = table.Column<long>(type: "bigint", nullable: false),
                    RequestKey = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Reason = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    LocationId = table.Column<long>(type: "bigint", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ReceivedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    ReceivedBy = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CustomerReturns", x => x.CustomerReturnId);
                    table.ForeignKey(
                        name: "FK_CustomerReturns_OutboundOrderItems_OutboundOrderItemId",
                        column: x => x.OutboundOrderItemId,
                        principalTable: "OutboundOrderItems",
                        principalColumn: "OutboundOrderItemId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CustomerReturns_WarehouseLocations_LocationId",
                        column: x => x.LocationId,
                        principalTable: "WarehouseLocations",
                        principalColumn: "LocationId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "InstrumentAssessments",
                columns: table => new
                {
                    InstrumentAssessmentId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    InstrumentId = table.Column<long>(type: "bigint", nullable: false),
                    RepairOrderId = table.Column<long>(type: "bigint", nullable: true),
                    IsUnrepairable = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    EstimatedCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Reason = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ReportedBy = table.Column<long>(type: "bigint", nullable: false),
                    ReviewedBy = table.Column<long>(type: "bigint", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ReviewedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstrumentAssessments", x => x.InstrumentAssessmentId);
                    table.ForeignKey(
                        name: "FK_InstrumentAssessments_Instruments_InstrumentId",
                        column: x => x.InstrumentId,
                        principalTable: "Instruments",
                        principalColumn: "InstrumentId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_InstrumentAssessments_RepairOrders_RepairOrderId",
                        column: x => x.RepairOrderId,
                        principalTable: "RepairOrders",
                        principalColumn: "RepairOrderId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "InstrumentPriceVersions",
                columns: table => new
                {
                    InstrumentPriceVersionId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    Condition = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Version = table.Column<int>(type: "int", nullable: false),
                    PurchasePrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    SellingPrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: true),
                    IsSurplus = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstrumentPriceVersions", x => x.InstrumentPriceVersionId);
                    table.ForeignKey(
                        name: "FK_InstrumentPriceVersions_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "MoneySources",
                columns: table => new
                {
                    MoneySourceId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Name = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Type = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    IsActive = table.Column<bool>(type: "tinyint(1)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MoneySources", x => x.MoneySourceId);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "PayrollEntries",
                columns: table => new
                {
                    PayrollEntryId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    Year = table.Column<int>(type: "int", nullable: false),
                    Month = table.Column<int>(type: "int", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    PaidAmount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    SalesChannel = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Revision = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PayrollEntries", x => x.PayrollEntryId);
                    table.ForeignKey(
                        name: "FK_PayrollEntries_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "SalarySettings",
                columns: table => new
                {
                    SalarySettingId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    MonthlySalary = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    EffectiveFrom = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ConfiguredBy = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SalarySettings", x => x.SalarySettingId);
                    table.ForeignKey(
                        name: "FK_SalarySettings_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "SparePartLots",
                columns: table => new
                {
                    SparePartLotId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    SparePartId = table.Column<long>(type: "bigint", nullable: false),
                    BatchItemId = table.Column<long>(type: "bigint", nullable: true),
                    ReceivingQuantityEntryId = table.Column<long>(type: "bigint", nullable: true),
                    ContainerName = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    UnitCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    ReceivedQuantity = table.Column<int>(type: "int", nullable: false),
                    RemainingQuantity = table.Column<int>(type: "int", nullable: false),
                    LocationId = table.Column<long>(type: "bigint", nullable: true),
                    ReceivedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    Revision = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SparePartLots", x => x.SparePartLotId);
                    table.ForeignKey(
                        name: "FK_SparePartLots_BatchItems_BatchItemId",
                        column: x => x.BatchItemId,
                        principalTable: "BatchItems",
                        principalColumn: "BatchItemId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartLots_ReceivingQuantityEntries_ReceivingQuantityEntr~",
                        column: x => x.ReceivingQuantityEntryId,
                        principalTable: "ReceivingQuantityEntries",
                        principalColumn: "ReceivingQuantityEntryId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartLots_SpareParts_SparePartId",
                        column: x => x.SparePartId,
                        principalTable: "SpareParts",
                        principalColumn: "SparePartId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartLots_WarehouseLocations_LocationId",
                        column: x => x.LocationId,
                        principalTable: "WarehouseLocations",
                        principalColumn: "LocationId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "StocktakeSessions",
                columns: table => new
                {
                    StocktakeSessionId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Title = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    AssignedTo = table.Column<long>(type: "bigint", nullable: false),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ReviewedBy = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StocktakeSessions", x => x.StocktakeSessionId);
                    table.ForeignKey(
                        name: "FK_StocktakeSessions_Users_AssignedTo",
                        column: x => x.AssignedTo,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "CashEntries",
                columns: table => new
                {
                    CashEntryId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    RequestKey = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    MoneySourceId = table.Column<long>(type: "bigint", nullable: false),
                    Direction = table.Column<string>(type: "varchar(10)", maxLength: 10, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Category = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SalesChannel = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    OutboundOrderId = table.Column<long>(type: "bigint", nullable: true),
                    PayrollEntryId = table.Column<long>(type: "bigint", nullable: true),
                    Notes = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CashEntries", x => x.CashEntryId);
                    table.ForeignKey(
                        name: "FK_CashEntries_MoneySources_MoneySourceId",
                        column: x => x.MoneySourceId,
                        principalTable: "MoneySources",
                        principalColumn: "MoneySourceId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CashEntries_OutboundOrders_OutboundOrderId",
                        column: x => x.OutboundOrderId,
                        principalTable: "OutboundOrders",
                        principalColumn: "OutboundOrderId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CashEntries_PayrollEntries_PayrollEntryId",
                        column: x => x.PayrollEntryId,
                        principalTable: "PayrollEntries",
                        principalColumn: "PayrollEntryId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "RepairMaterialAllocations",
                columns: table => new
                {
                    RepairMaterialAllocationId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    RepairPartId = table.Column<long>(type: "bigint", nullable: false),
                    SparePartLotId = table.Column<long>(type: "bigint", nullable: false),
                    Quantity = table.Column<int>(type: "int", nullable: false),
                    UnitCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RepairMaterialAllocations", x => x.RepairMaterialAllocationId);
                    table.ForeignKey(
                        name: "FK_RepairMaterialAllocations_RepairParts_RepairPartId",
                        column: x => x.RepairPartId,
                        principalTable: "RepairParts",
                        principalColumn: "RepairPartId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RepairMaterialAllocations_SparePartLots_SparePartLotId",
                        column: x => x.SparePartLotId,
                        principalTable: "SparePartLots",
                        principalColumn: "SparePartLotId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "StocktakeLines",
                columns: table => new
                {
                    StocktakeLineId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    StocktakeSessionId = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentId = table.Column<long>(type: "bigint", nullable: true),
                    SparePartLotId = table.Column<long>(type: "bigint", nullable: true),
                    LocationId = table.Column<long>(type: "bigint", nullable: true),
                    ExpectedQuantity = table.Column<int>(type: "int", nullable: false),
                    CountedQuantity = table.Column<int>(type: "int", nullable: true),
                    SnapshotStatus = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SnapshotCondition = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    LotRevision = table.Column<int>(type: "int", nullable: false),
                    SnapshotUpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    IsDamaged = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    Notes = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StocktakeLines", x => x.StocktakeLineId);
                    table.ForeignKey(
                        name: "FK_StocktakeLines_Instruments_InstrumentId",
                        column: x => x.InstrumentId,
                        principalTable: "Instruments",
                        principalColumn: "InstrumentId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StocktakeLines_SparePartLots_SparePartLotId",
                        column: x => x.SparePartLotId,
                        principalTable: "SparePartLots",
                        principalColumn: "SparePartLotId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_StocktakeLines_StocktakeSessions_StocktakeSessionId",
                        column: x => x.StocktakeSessionId,
                        principalTable: "StocktakeSessions",
                        principalColumn: "StocktakeSessionId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_Instruments_InstrumentPriceVersionId",
                table: "Instruments",
                column: "InstrumentPriceVersionId");

            migrationBuilder.CreateIndex(
                name: "IX_CashEntries_MoneySourceId",
                table: "CashEntries",
                column: "MoneySourceId");

            migrationBuilder.CreateIndex(
                name: "IX_CashEntries_OutboundOrderId",
                table: "CashEntries",
                column: "OutboundOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_CashEntries_PayrollEntryId",
                table: "CashEntries",
                column: "PayrollEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_CashEntries_RequestKey",
                table: "CashEntries",
                column: "RequestKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CustomerReturns_LocationId",
                table: "CustomerReturns",
                column: "LocationId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerReturns_OutboundOrderItemId",
                table: "CustomerReturns",
                column: "OutboundOrderItemId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CustomerReturns_RequestKey",
                table: "CustomerReturns",
                column: "RequestKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentAssessments_InstrumentId",
                table: "InstrumentAssessments",
                column: "InstrumentId");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentAssessments_RepairOrderId",
                table: "InstrumentAssessments",
                column: "RepairOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentPriceVersions_ModelId_Condition_Version",
                table: "InstrumentPriceVersions",
                columns: new[] { "ModelId", "Condition", "Version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MoneySources_Name",
                table: "MoneySources",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PayrollEntries_UserId_Year_Month",
                table: "PayrollEntries",
                columns: new[] { "UserId", "Year", "Month" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RepairMaterialAllocations_RepairPartId",
                table: "RepairMaterialAllocations",
                column: "RepairPartId");

            migrationBuilder.CreateIndex(
                name: "IX_RepairMaterialAllocations_SparePartLotId",
                table: "RepairMaterialAllocations",
                column: "SparePartLotId");

            migrationBuilder.CreateIndex(
                name: "IX_SalarySettings_UserId_EffectiveFrom",
                table: "SalarySettings",
                columns: new[] { "UserId", "EffectiveFrom" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SparePartLots_BatchItemId",
                table: "SparePartLots",
                column: "BatchItemId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartLots_LocationId",
                table: "SparePartLots",
                column: "LocationId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartLots_ReceivingQuantityEntryId",
                table: "SparePartLots",
                column: "ReceivingQuantityEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartLots_SparePartId_UnitCost",
                table: "SparePartLots",
                columns: new[] { "SparePartId", "UnitCost" });

            migrationBuilder.CreateIndex(
                name: "IX_StocktakeLines_InstrumentId",
                table: "StocktakeLines",
                column: "InstrumentId");

            migrationBuilder.CreateIndex(
                name: "IX_StocktakeLines_SparePartLotId",
                table: "StocktakeLines",
                column: "SparePartLotId");

            migrationBuilder.CreateIndex(
                name: "IX_StocktakeLines_StocktakeSessionId",
                table: "StocktakeLines",
                column: "StocktakeSessionId");

            migrationBuilder.CreateIndex(
                name: "IX_StocktakeSessions_AssignedTo",
                table: "StocktakeSessions",
                column: "AssignedTo");

            migrationBuilder.AddForeignKey(
                name: "FK_Instruments_InstrumentPriceVersions_InstrumentPriceVersionId",
                table: "Instruments",
                column: "InstrumentPriceVersionId",
                principalTable: "InstrumentPriceVersions",
                principalColumn: "InstrumentPriceVersionId",
                onDelete: ReferentialAction.Restrict);

            // Preserve historical prices; do not infer selling prices or old spare-part lots.
            migrationBuilder.Sql("""
                UPDATE Instruments SET `Condition` = 'Repaired', `Status` = 'Available'
                    WHERE `Status` = 'Repaired';
                UPDATE Instruments SET `Condition` = CASE
                    WHEN LOWER(`Condition`) IN ('new', 'mới', 'tốt', 'good') THEN 'New'
                    WHEN LOWER(`Condition`) IN ('used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ') THEN 'Used'
                    WHEN LOWER(`Condition`) IN ('repaired', 'đã sửa chữa') THEN 'Repaired'
                    WHEN LOWER(`Condition`) IN ('unrepairable', 'không thể sửa chữa') THEN 'Unrepairable'
                    ELSE `Condition` END;
                INSERT INTO InstrumentPriceVersions (ModelId, `Condition`, Version, PurchasePrice, IsSurplus, CreatedAt)
                    SELECT ModelId, `Condition`, ROW_NUMBER() OVER (PARTITION BY ModelId, `Condition` ORDER BY FirstReceived, PurchasePrice),
                        PurchasePrice, 0, FirstReceived
                    FROM (SELECT ModelId, `Condition`, PurchasePrice, MIN(CreatedAt) AS FirstReceived FROM Instruments
                        GROUP BY ModelId, `Condition`, PurchasePrice) AS historical;
                UPDATE Instruments i JOIN InstrumentPriceVersions v
                    ON i.ModelId = v.ModelId AND i.`Condition` = v.`Condition` AND i.PurchasePrice = v.PurchasePrice
                    SET i.InstrumentPriceVersionId = v.InstrumentPriceVersionId;
                UPDATE Instruments i LEFT JOIN ReceivingInstruments ri ON ri.MaterialisedInstrumentId = i.InstrumentId
                    LEFT JOIN ReceivingRecords rr ON rr.ReceivingRecordId = ri.ReceivingRecordId
                    SET i.ReceivedAt = COALESCE(rr.ReceivedDate, i.CreatedAt);
                UPDATE OutboundOrders SET SalesChannel = 'Unclassified';
                UPDATE OutboundOrderItems oi JOIN InventoryTransactions t ON oi.InventoryTransactionId = t.InventoryTransactionId
                    SET oi.WasIssued = 1 WHERE t.TransactionType = 'Outbound' AND oi.ReplacedByItemId IS NULL;
                INSERT INTO Roles (RoleCode, RoleName, Description)
                    SELECT 'BUSINESS_OWNER', 'Owner', 'Owner and warehouse management'
                    WHERE NOT EXISTS (SELECT 1 FROM Roles WHERE RoleCode = 'BUSINESS_OWNER');
                INSERT INTO Roles (RoleCode, RoleName, Description)
                    SELECT 'ACCOUNTANT', 'Accountant', 'Cash, payroll and financial reports'
                    WHERE NOT EXISTS (SELECT 1 FROM Roles WHERE RoleCode = 'ACCOUNTANT');
                INSERT IGNORE INTO RolePermissions (RoleId, PermissionId)
                    SELECT owner.RoleId, rp.PermissionId FROM Roles owner CROSS JOIN Roles manager
                    JOIN RolePermissions rp ON rp.RoleId = manager.RoleId
                    WHERE owner.RoleCode = 'BUSINESS_OWNER' AND manager.RoleCode IN ('WAREHOUSE_MANAGER', 'MANAGER');
                INSERT IGNORE INTO RolePermissions (RoleId, PermissionId)
                    SELECT r.RoleId, p.PermissionId FROM Roles r CROSS JOIN Permissions p
                    WHERE r.RoleCode = 'BUSINESS_OWNER';
                INSERT IGNORE INTO RolePermissions (RoleId, PermissionId)
                    SELECT r.RoleId, p.PermissionId FROM Roles r CROSS JOIN Permissions p
                    WHERE r.RoleCode = 'ACCOUNTANT' AND p.PermissionCode IN ('inventory.read','master-data.read');
                UPDATE Users u JOIN Roles previous ON u.RoleId = previous.RoleId
                    JOIN Roles owner ON owner.RoleCode = 'BUSINESS_OWNER'
                    SET u.RoleId = owner.RoleId WHERE previous.RoleCode IN ('WAREHOUSE_MANAGER','MANAGER');
                DELETE FROM Roles WHERE RoleCode IN ('WAREHOUSE_MANAGER','MANAGER');
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Instruments_InstrumentPriceVersions_InstrumentPriceVersionId",
                table: "Instruments");

            migrationBuilder.DropTable(
                name: "CashEntries");

            migrationBuilder.DropTable(
                name: "CustomerReturns");

            migrationBuilder.DropTable(
                name: "InstrumentAssessments");

            migrationBuilder.DropTable(
                name: "InstrumentPriceVersions");

            migrationBuilder.DropTable(
                name: "RepairMaterialAllocations");

            migrationBuilder.DropTable(
                name: "SalarySettings");

            migrationBuilder.DropTable(
                name: "StocktakeLines");

            migrationBuilder.DropTable(
                name: "MoneySources");

            migrationBuilder.DropTable(
                name: "PayrollEntries");

            migrationBuilder.DropTable(
                name: "SparePartLots");

            migrationBuilder.DropTable(
                name: "StocktakeSessions");

            migrationBuilder.DropIndex(
                name: "IX_Instruments_InstrumentPriceVersionId",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "DeliveredAt",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "IsBusinessCompleted",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "IsLiquidation",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "Revision",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "SalesChannel",
                table: "OutboundOrders");

            migrationBuilder.DropColumn(
                name: "CostPrice",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "SalePrice",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "WasIssued",
                table: "OutboundOrderItems");

            migrationBuilder.DropColumn(
                name: "InstrumentPriceVersionId",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "IsSurplus",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "IsUnrepairableReported",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "ReceivedAt",
                table: "Instruments");



        }
    }
}
