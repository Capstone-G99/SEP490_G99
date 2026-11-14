using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261112110000_AddRepairAssignmentUnassignedAt")]
public sealed class AddRepairAssignmentUnassignedAt : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql($"""
        SET @repair_assignment_sql = IF(({RepairAssignmentSchema.UnassignedColumnQuery}) = 0,
            '{RepairAssignmentSchema.AddUnassignedColumnSql}', 'SELECT 1');
        PREPARE repair_assignment_stmt FROM @repair_assignment_sql;
        EXECUTE repair_assignment_stmt;
        DEALLOCATE PREPARE repair_assignment_stmt;
        """);

    protected override void Down(MigrationBuilder migrationBuilder)
        => migrationBuilder.DropColumn("UnassignedAt", "RepairAssignments");
}
