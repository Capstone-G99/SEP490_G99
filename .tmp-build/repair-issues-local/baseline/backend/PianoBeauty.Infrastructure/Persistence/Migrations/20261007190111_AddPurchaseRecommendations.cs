using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPurchaseRecommendations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PurchaseRecommendations",
                columns: table => new
                {
                    PurchaseRecommendationId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    RecommendationCode = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentTypeId = table.Column<long>(type: "bigint", nullable: false),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    CurrentQuantity = table.Column<int>(type: "int", nullable: false),
                    ThresholdQuantity = table.Column<int>(type: "int", nullable: false),
                    RecommendedQuantity = table.Column<int>(type: "int", nullable: false),
                    Note = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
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
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PurchaseRecommendations");
        }
    }
}
