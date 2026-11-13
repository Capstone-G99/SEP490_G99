using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261112100000_AddRepairAssignments")]
public sealed class AddRepairAssignments : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(RepairAssignmentSchema.AssignmentsSql);
        migrationBuilder.Sql(RepairAssignmentSchema.ItemsSql);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable("RepairAssignmentItems");
        migrationBuilder.DropTable("RepairAssignments");
    }
}
