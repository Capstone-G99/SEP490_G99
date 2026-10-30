using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261029150000_AddSparePartPurchaseReceipts")]
public sealed class AddSparePartPurchaseReceipts : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql(SparePartPurchaseSchema.CreateSql);
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("spare_part_purchase_receipts");
}
