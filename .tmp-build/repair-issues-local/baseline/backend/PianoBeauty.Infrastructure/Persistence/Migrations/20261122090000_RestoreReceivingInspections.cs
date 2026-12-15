using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261122090000_RestoreReceivingInspections")]
public sealed class RestoreReceivingInspections : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ReceivingInspections",
            columns: table => new
            {
                ReceivingInspectionId = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                ReceivingRecordId = table.Column<long>(type: "bigint", nullable: false),
                InspectorId = table.Column<long>(type: "bigint", nullable: false),
                Result = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                    .Annotation("MySql:CharSet", "utf8mb4"),
                InspectionDate = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                DiscrepancySummary = table.Column<string>(type: "varchar(2000)", maxLength: 2000, nullable: true)
                    .Annotation("MySql:CharSet", "utf8mb4"),
                Notes = table.Column<string>(type: "varchar(1000)", maxLength: 1000, nullable: true)
                    .Annotation("MySql:CharSet", "utf8mb4"),
                CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReceivingInspections", x => x.ReceivingInspectionId);
                table.ForeignKey(
                    name: "FK_ReceivingInspections_ReceivingRecords_ReceivingRecordId",
                    column: x => x.ReceivingRecordId,
                    principalTable: "ReceivingRecords",
                    principalColumn: "ReceivingRecordId",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_ReceivingInspections_Users_InspectorId",
                    column: x => x.InspectorId,
                    principalTable: "Users",
                    principalColumn: "UserId",
                    onDelete: ReferentialAction.Restrict);
            })
            .Annotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.CreateIndex(
            name: "IX_ReceivingInspections_InspectionDate",
            table: "ReceivingInspections",
            column: "InspectionDate");

        migrationBuilder.CreateIndex(
            name: "IX_ReceivingInspections_InspectorId",
            table: "ReceivingInspections",
            column: "InspectorId");

        migrationBuilder.CreateIndex(
            name: "IX_ReceivingInspections_ReceivingRecordId",
            table: "ReceivingInspections",
            column: "ReceivingRecordId");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "ReceivingInspections");
    }
}
