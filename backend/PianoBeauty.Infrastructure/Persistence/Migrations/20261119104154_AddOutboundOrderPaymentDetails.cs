using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    public partial class AddOutboundOrderPaymentDetails : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
            => migrationBuilder.Sql(OutboundOrderPaymentSchema.CreateSql);

        protected override void Down(MigrationBuilder migrationBuilder)
            => migrationBuilder.DropTable(name: "OutboundOrderPaymentDetails");
    }
}
