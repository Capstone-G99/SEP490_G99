using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using PianoBeauty.Infrastructure.Persistence;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261115000200_RestoreInstrumentSellingPriceGroups")]
public sealed class RestoreInstrumentSellingPriceGroups : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "InstrumentSellingPriceGroups",
            columns: table => new
            {
                InstrumentSellingPriceGroupId = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                ModelId = table.Column<long>(type: "bigint", nullable: false),
                SellingPrice = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                Revision = table.Column<int>(type: "int", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                ConfiguredBy = table.Column<long>(type: "bigint", nullable: false),
                Condition = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_InstrumentSellingPriceGroups", x => x.InstrumentSellingPriceGroupId);
                table.ForeignKey(
                    name: "FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId",
                    column: x => x.ModelId,
                    principalTable: "InstrumentModels",
                    principalColumn: "ModelId",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_InstrumentSellingPriceGroups_Users_ConfiguredBy",
                    column: x => x.ConfiguredBy,
                    principalTable: "Users",
                    principalColumn: "UserId",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_InstrumentSellingPriceGroups_ConfiguredBy",
            table: "InstrumentSellingPriceGroups",
            column: "ConfiguredBy");

        migrationBuilder.CreateIndex(
            name: "IX_InstrumentSellingPriceGroups_ModelId_Condition",
            table: "InstrumentSellingPriceGroups",
            columns: new[] { "ModelId", "Condition" },
            unique: true);

        // Latest non-empty database backup: PianoBeautyDb_backup_before_clear_20261028_2130.sql.
        migrationBuilder.Sql("""
            INSERT INTO `InstrumentSellingPriceGroups`
                (`InstrumentSellingPriceGroupId`, `ModelId`, `SellingPrice`, `Revision`, `UpdatedAt`, `ConfiguredBy`, `Condition`)
            VALUES
                (1, 11, 100000.00, 1, '2026-10-28 02:33:12.234019', 3, 'New'),
                (2, 1, 200000.00, 1, '2026-10-28 02:33:17.792315', 3, 'Used'),
                (3, 2, 300000.00, 1, '2026-10-28 02:33:21.611977', 3, 'Used'),
                (4, 3, 400000.00, 1, '2026-10-28 02:33:25.150737', 3, 'Used'),
                (5, 4, 500000.00, 1, '2026-10-28 02:33:28.961183', 3, 'Used'),
                (6, 5, 600000.00, 1, '2026-10-28 02:33:32.669694', 3, 'Used'),
                (7, 6, 700000.00, 1, '2026-10-28 02:33:36.914076', 3, 'Used'),
                (8, 7, 800000.00, 1, '2026-10-28 02:33:41.439739', 3, 'Used'),
                (9, 8, 900000.00, 1, '2026-10-28 02:33:44.987798', 3, 'Used'),
                (10, 9, 1000000.00, 1, '2026-10-28 02:33:49.072228', 3, 'Used'),
                (11, 10, 2000000.00, 1, '2026-10-28 02:33:53.775521', 3, 'Used'),
                (12, 12, 1000.00, 1, '2026-10-28 02:33:58.024572', 3, 'Unrepairable');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "InstrumentSellingPriceGroups");
    }
}
