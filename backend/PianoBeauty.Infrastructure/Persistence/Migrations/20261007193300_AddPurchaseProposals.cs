using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPurchaseProposals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PurchaseProposals",
                columns: table => new
                {
                    PurchaseProposalId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    ProposalCode = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false),
                    Title = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Description = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PurchaseProposals", x => x.PurchaseProposalId);
                    table.ForeignKey(
                        name: "FK_PurchaseProposals_Users_CreatedBy",
                        column: x => x.CreatedBy,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseProposals_Warehouses_WarehouseId",
                        column: x => x.WarehouseId,
                        principalTable: "Warehouses",
                        principalColumn: "WarehouseId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "PurchaseProposalItems",
                columns: table => new
                {
                    PurchaseProposalItemId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    PurchaseProposalId = table.Column<long>(type: "bigint", nullable: false),
                    PurchaseRecommendationId = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentTypeId = table.Column<long>(type: "bigint", nullable: false),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    RecommendedQuantity = table.Column<int>(type: "int", nullable: false),
                    NoteSnapshot = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PurchaseProposalItems", x => x.PurchaseProposalItemId);
                    table.CheckConstraint("CK_PurchaseProposalItems_RecommendedQuantity", "RecommendedQuantity > 0");
                    table.ForeignKey(
                        name: "FK_PurchaseProposalItems_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseProposalItems_InstrumentTypes_InstrumentTypeId",
                        column: x => x.InstrumentTypeId,
                        principalTable: "InstrumentTypes",
                        principalColumn: "InstrumentTypeId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PurchaseProposalItems_PurchaseProposals_PurchaseProposalId",
                        column: x => x.PurchaseProposalId,
                        principalTable: "PurchaseProposals",
                        principalColumn: "PurchaseProposalId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PurchaseProposalItems_PurchaseRecommendations_PurchaseRecomm~",
                        column: x => x.PurchaseRecommendationId,
                        principalTable: "PurchaseRecommendations",
                        principalColumn: "PurchaseRecommendationId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalItems_InstrumentTypeId",
                table: "PurchaseProposalItems",
                column: "InstrumentTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalItems_ModelId",
                table: "PurchaseProposalItems",
                column: "ModelId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalItems_PurchaseProposalId",
                table: "PurchaseProposalItems",
                column: "PurchaseProposalId");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalItems_PurchaseRecommendationId",
                table: "PurchaseProposalItems",
                column: "PurchaseRecommendationId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_CreatedAt",
                table: "PurchaseProposals",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_CreatedBy",
                table: "PurchaseProposals",
                column: "CreatedBy");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_ProposalCode",
                table: "PurchaseProposals",
                column: "ProposalCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_Status",
                table: "PurchaseProposals",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_WarehouseId",
                table: "PurchaseProposals",
                column: "WarehouseId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PurchaseProposalItems");

            migrationBuilder.DropTable(
                name: "PurchaseProposals");
        }
    }
}
