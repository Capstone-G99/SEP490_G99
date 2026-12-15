using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSparePartNoteTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SparePartNotes",
                columns: table => new
                {
                    SparePartNoteId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Title = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Description = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    WarehouseId = table.Column<long>(type: "bigint", nullable: false),
                    PreferredSupplierId = table.Column<long>(type: "bigint", nullable: true),
                    Status = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false, defaultValue: "Draft")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    ConvertedToProposalId = table.Column<long>(type: "bigint", nullable: true),
                    ConvertedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SparePartNotes", x => x.SparePartNoteId);
                    table.ForeignKey(
                        name: "FK_SparePartNotes_PurchaseProposals_ConvertedToProposalId",
                        column: x => x.ConvertedToProposalId,
                        principalTable: "PurchaseProposals",
                        principalColumn: "PurchaseProposalId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartNotes_Suppliers_PreferredSupplierId",
                        column: x => x.PreferredSupplierId,
                        principalTable: "Suppliers",
                        principalColumn: "SupplierId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartNotes_Users_CreatedBy",
                        column: x => x.CreatedBy,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SparePartNotes_Warehouses_WarehouseId",
                        column: x => x.WarehouseId,
                        principalTable: "Warehouses",
                        principalColumn: "WarehouseId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "SparePartNoteItems",
                columns: table => new
                {
                    SparePartNoteItemId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    SparePartNoteId = table.Column<long>(type: "bigint", nullable: false),
                    SparePartId = table.Column<long>(type: "bigint", nullable: false),
                    PartNameSnapshot = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    UnitSnapshot = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RecommendedQuantity = table.Column<int>(type: "int", nullable: false),
                    EstimatedUnitPrice = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Note = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SparePartNoteItems", x => x.SparePartNoteItemId);
                    table.ForeignKey(
                        name: "FK_SparePartNoteItems_SparePartNotes_SparePartNoteId",
                        column: x => x.SparePartNoteId,
                        principalTable: "SparePartNotes",
                        principalColumn: "SparePartNoteId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SparePartNoteItems_SpareParts_SparePartId",
                        column: x => x.SparePartId,
                        principalTable: "SpareParts",
                        principalColumn: "SparePartId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNoteItems_SparePartId",
                table: "SparePartNoteItems",
                column: "SparePartId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNoteItems_SparePartNoteId",
                table: "SparePartNoteItems",
                column: "SparePartNoteId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_ConvertedToProposalId",
                table: "SparePartNotes",
                column: "ConvertedToProposalId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_CreatedBy",
                table: "SparePartNotes",
                column: "CreatedBy");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_PreferredSupplierId",
                table: "SparePartNotes",
                column: "PreferredSupplierId");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_Status",
                table: "SparePartNotes",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_SparePartNotes_WarehouseId",
                table: "SparePartNotes",
                column: "WarehouseId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SparePartNoteItems");

            migrationBuilder.DropTable(
                name: "SparePartNotes");
        }
    }
}
