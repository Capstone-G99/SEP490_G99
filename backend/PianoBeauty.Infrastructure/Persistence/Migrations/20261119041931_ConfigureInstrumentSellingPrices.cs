using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    public partial class ConfigureInstrumentSellingPrices : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The startup schema guard may have already created these tables.
            migrationBuilder.Sql(InstrumentSellingPriceSchema.CreateGroupsSql);
            migrationBuilder.Sql(InstrumentSellingPriceSchema.CreateOverridesSql);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "InstrumentSellingPriceOverrides");
            migrationBuilder.DropTable(name: "InstrumentSellingPriceGroups");
        }
    }
}
