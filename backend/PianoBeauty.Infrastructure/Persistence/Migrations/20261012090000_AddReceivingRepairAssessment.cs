using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using PianoBeauty.Infrastructure.Persistence;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

[DbContext(typeof(PianoBeautyDbContext))]
[Migration("20261012090000_AddReceivingRepairAssessment")]
public partial class AddReceivingRepairAssessment : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<long>(name: "RepairTechnicianId", table: "ReceivingRecords", type: "bigint", nullable: true);
        migrationBuilder.AddColumn<string>(name: "RepairAssessmentStatus", table: "ReceivingInstruments", type: "varchar(30)", maxLength: 30, nullable: true)
            .Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<string>(name: "RepairAssessmentNotes", table: "ReceivingInstruments", type: "varchar(1000)", maxLength: 1000, nullable: true)
            .Annotation("MySql:CharSet", "utf8mb4");
        migrationBuilder.AddColumn<long>(name: "RepairAssessedBy", table: "ReceivingInstruments", type: "bigint", nullable: true);
        migrationBuilder.AddColumn<DateTime>(name: "RepairAssessedAt", table: "ReceivingInstruments", type: "datetime(6)", nullable: true);

        migrationBuilder.CreateIndex(name: "IX_ReceivingRecords_RepairTechnicianId", table: "ReceivingRecords", column: "RepairTechnicianId");
        migrationBuilder.CreateIndex(name: "IX_ReceivingInstruments_RepairAssessedBy", table: "ReceivingInstruments", column: "RepairAssessedBy");
        migrationBuilder.AddForeignKey(name: "FK_ReceivingRecords_Users_RepairTechnicianId", table: "ReceivingRecords", column: "RepairTechnicianId", principalTable: "Users", principalColumn: "UserId", onDelete: ReferentialAction.Restrict);
        migrationBuilder.AddForeignKey(name: "FK_ReceivingInstruments_Users_RepairAssessedBy", table: "ReceivingInstruments", column: "RepairAssessedBy", principalTable: "Users", principalColumn: "UserId", onDelete: ReferentialAction.Restrict);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(name: "FK_ReceivingRecords_Users_RepairTechnicianId", table: "ReceivingRecords");
        migrationBuilder.DropForeignKey(name: "FK_ReceivingInstruments_Users_RepairAssessedBy", table: "ReceivingInstruments");
        migrationBuilder.DropIndex(name: "IX_ReceivingRecords_RepairTechnicianId", table: "ReceivingRecords");
        migrationBuilder.DropIndex(name: "IX_ReceivingInstruments_RepairAssessedBy", table: "ReceivingInstruments");
        migrationBuilder.DropColumn(name: "RepairTechnicianId", table: "ReceivingRecords");
        migrationBuilder.DropColumn(name: "RepairAssessmentStatus", table: "ReceivingInstruments");
        migrationBuilder.DropColumn(name: "RepairAssessmentNotes", table: "ReceivingInstruments");
        migrationBuilder.DropColumn(name: "RepairAssessedBy", table: "ReceivingInstruments");
        migrationBuilder.DropColumn(name: "RepairAssessedAt", table: "ReceivingInstruments");
    }
}
