using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPurchaseProposalSparePartItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PurchaseProposalSparePartItems",
                columns: table => new
                {
                    PurchaseProposalSparePartItemId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    PurchaseProposalId = table.Column<long>(type: "bigint", nullable: false),
                    SparePartId = table.Column<long>(type: "bigint", nullable: false),
                    PartName = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Category = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Unit = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RecommendedQuantity = table.Column<int>(type: "int", nullable: false),
                    PurchasePrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    NoteSnapshot = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PurchaseProposalSparePartItems", x => x.PurchaseProposalSparePartItemId);
                    table.CheckConstraint("CK_PurchaseProposalSparePartItems_RecommendedQuantity", "RecommendedQuantity > 0");
                    table.ForeignKey(
                        name: "FK_PurchaseProposalSparePartItems_PurchaseProposals_PurchasePro~",
                        column: x => x.PurchaseProposalId,
                        principalTable: "PurchaseProposals",
                        principalColumn: "PurchaseProposalId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PurchaseProposalSparePartItems_SpareParts_SparePartId",
                        column: x => x.SparePartId,
                        principalTable: "SpareParts",
                        principalColumn: "SparePartId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalSparePartItems_PurchaseProposalId_PartName",
                table: "PurchaseProposalSparePartItems",
                columns: new[] { "PurchaseProposalId", "PartName" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposalSparePartItems_SparePartId",
                table: "PurchaseProposalSparePartItems",
                column: "SparePartId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PurchaseProposalSparePartItems");
        }
    }
}
