using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261030110000_AddInventoryAuditStockApplications")]
public sealed class AddInventoryAuditStockApplications : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql(InventoryAuditStockSchema.CreateSql);
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("inventory_audit_stock_applications");
}
