using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PianoBeauty.Infrastructure.Persistence;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261115000300_DropOrderHandoverTablesOnly")]
public sealed class DropOrderHandoverTablesOnly : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Keep the source entities and application features; remove only the
        // requested physical database tables. The child table must be removed first.
        migrationBuilder.Sql("DROP TABLE IF EXISTS `orderhandoveritems`;");
        migrationBuilder.Sql("DROP TABLE IF EXISTS `orderhandovers`;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        throw new NotSupportedException(
            "Database-only table deletion cannot restore the removed handover data.");
    }
}
