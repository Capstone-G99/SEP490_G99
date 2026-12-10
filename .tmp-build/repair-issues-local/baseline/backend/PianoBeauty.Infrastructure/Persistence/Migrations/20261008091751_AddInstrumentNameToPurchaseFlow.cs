using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInstrumentNameToPurchaseFlow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "InstrumentName",
                table: "PurchaseProposalItems",
                type: "varchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "InstrumentName",
                table: "BatchItems",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql("UPDATE PurchaseProposalItems p JOIN InstrumentModels m ON p.ModelId = m.ModelId SET p.InstrumentName = m.ModelName WHERE p.InstrumentName = '';");
            migrationBuilder.Sql("UPDATE BatchItems b JOIN InstrumentModels m ON b.ModelId = m.ModelId SET b.InstrumentName = m.ModelName WHERE b.InstrumentName IS NULL OR b.InstrumentName = '';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "InstrumentName",
                table: "PurchaseProposalItems");

            migrationBuilder.DropColumn(
                name: "InstrumentName",
                table: "BatchItems");
        }
    }
}
