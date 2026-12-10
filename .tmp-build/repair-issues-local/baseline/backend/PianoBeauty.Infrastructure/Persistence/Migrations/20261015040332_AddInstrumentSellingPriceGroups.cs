using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInstrumentSellingPriceGroups : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "InstrumentSellingPriceGroups",
                columns: table => new
                {
                    InstrumentSellingPriceGroupId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    Condition = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SellingPrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Revision = table.Column<int>(type: "int", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ConfiguredBy = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstrumentSellingPriceGroups", x => x.InstrumentSellingPriceGroupId);
                    table.ForeignKey(
                        name: "FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_InstrumentSellingPriceGroups_Users_ConfiguredBy",
                        column: x => x.ConfiguredBy,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ConfiguredBy",
                table: "InstrumentSellingPriceGroups",
                column: "ConfiguredBy");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId_Condition_Status",
                table: "InstrumentSellingPriceGroups",
                columns: new[] { "ModelId", "Condition", "Status" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "InstrumentSellingPriceGroups");
        }
    }
}
