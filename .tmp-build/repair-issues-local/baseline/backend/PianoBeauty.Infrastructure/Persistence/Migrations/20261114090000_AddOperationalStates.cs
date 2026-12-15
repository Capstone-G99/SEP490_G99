using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261114090000_AddOperationalStates")]
public sealed class AddOperationalStates : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) =>
        migrationBuilder.Sql(OperationalStateSchema.CreateSql);

    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropTable("operational_states");
}
