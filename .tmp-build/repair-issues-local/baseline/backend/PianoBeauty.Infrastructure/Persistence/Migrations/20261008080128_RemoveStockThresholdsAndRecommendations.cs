using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveStockThresholdsAndRecommendations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PurchaseProposalItems_PurchaseRecommendations_PurchaseRecomm~",
                table: "PurchaseProposalItems");

            migrationBuilder.DropTable(
                name: "InstrumentStockThresholds");

            migrationBuilder.DropTable(
                name: "PurchaseRecommendations");

            migrationBuilder.DropIndex(
                name: "IX_PurchaseProposalItems_PurchaseRecommendationId",
                table: "PurchaseProposalItems");

            migrationBuilder.DropColumn(
                name: "PurchaseRecommendationId",
                table: "PurchaseProposalItems");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "PurchaseRecommendationId",
                table: "PurchaseProposalItems",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "InstrumentStockThresholds",
                columns: table => new
                {
                    ThresholdId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    InstrumentTypeId = table.Column<long>(type: "bigint", nullable: false),
                    ModelId = table.Column<long>(type: "bigint", nullable: true),
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    IsActive = table.Column<bool>(type: "tinyint(1)", nullable: false, defaultValue: true),
                    MinimumQuantity = table.Column<int>(type: "int", nullable: false, defaultValue: 0),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstrumentStockThresholds", x => x.ThresholdId);
                    table.CheckConstraint("CK_InstrumentStockThresholds_MinimumQuantity", "`MinimumQuantity` >= 0");
                    table.ForeignKey(
                        name: "FK_InstrumentStockThresholds_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_InstrumentStockThresholds_InstrumentTypes_InstrumentTypeId",
                        column: x => x.InstrumentTypeId,
                        principalTable: "InstrumentTypes",
                        principalColumn: "InstrumentTypeId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_InstrumentStockThresholds_Warehouses_WarehouseId",
                        column: x => x.WarehouseId,
                        principalTable: "Warehouses",
                        principalColumn: "WarehouseId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "PurchaseRecommendations",
                columns: table => new
                {
                    PurchaseRecommendationId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentTypeId = table.Column<long>(type: "bigint", nullable: false),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    CurrentQuantity = table.Column<int>(type: "int", nullable: false),
                    Note = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RecommendationCode = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RecommendedQuantity = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ThresholdQuantity = table.Column<int>(type: "int", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PurchaseRecommendations", x => x.PurchaseRecommendationId);
                    table.CheckConstraint("CK_PurchaseRecommendations_CurrentQuantity", "CurrentQuantity >= 0");
                    table.CheckConstraint("CK_PurchaseRecommendations_RecommendedQuantity", "RecommendedQuantity > 0");
                    table.CheckConstraint("CK_PurchaseRecommendations_ThresholdQuantity", "ThresholdQuantity >= 0");
                    table.ForeignKey(
                        name: "FK_PurchaseRecommendations_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseRecommendations_InstrumentTypes_InstrumentTypeId",
                        column: x => x.InstrumentTypeId,
                        principalTable: "InstrumentTypes",
                        principalColumn: "InstrumentTypeId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseRecommendations_Users_CreatedBy",
                        column: x => x.CreatedBy,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseRecommendations_Warehouses_WarehouseId",
                        column: x => x.WarehouseId,
                        principalTable: "Warehouses",
                        principalColumn: "WarehouseId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalItems_PurchaseRecommendationId",
                table: "PurchaseProposalItems",
                column: "PurchaseRecommendationId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentStockThresholds_InstrumentTypeId",
                table: "InstrumentStockThresholds",
                column: "InstrumentTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentStockThresholds_Lookup",
                table: "InstrumentStockThresholds",
                columns: new[] { "WarehouseId", "InstrumentTypeId", "ModelId", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentStockThresholds_ModelId",
                table: "InstrumentStockThresholds",
                column: "ModelId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_CreatedAt",
                table: "PurchaseRecommendations",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_CreatedBy",
                table: "PurchaseRecommendations",
                column: "CreatedBy");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_InstrumentTypeId",
                table: "PurchaseRecommendations",
                column: "InstrumentTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_ModelId",
                table: "PurchaseRecommendations",
                column: "ModelId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_RecommendationCode",
                table: "PurchaseRecommendations",
                column: "RecommendationCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseRecommendations_WarehouseId_ModelId_Status",
                table: "PurchaseRecommendations",
                columns: new[] { "WarehouseId", "ModelId", "Status" });

            migrationBuilder.AddForeignKey(
                name: "FK_PurchaseProposalItems_PurchaseRecommendations_PurchaseRecomm~",
                table: "PurchaseProposalItems",
                column: "PurchaseRecommendationId",
                principalTable: "PurchaseRecommendations",
                principalColumn: "PurchaseRecommendationId",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
