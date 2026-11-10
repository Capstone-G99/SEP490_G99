using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261108010000_AddWarehouseFloorPlan")]
public sealed class AddWarehouseFloorPlan : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql(WarehouseFloorPlanSchema.CreateSql);
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("warehouse_floor_plans");
}
