using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveRedundantInstrumentColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Instruments_Batches_BatchId",
                table: "Instruments");

            migrationBuilder.DropIndex(
                name: "IX_Instruments_BatchId",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "BatchId",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "Color",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "Size",
                table: "Instruments");

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "BatchId",
                table: "Instruments",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Color",
                table: "Instruments",
                type: "varchar(100)",
                maxLength: 100,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Size",
                table: "Instruments",
                type: "varchar(50)",
                maxLength: 50,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_Instruments_BatchId",
                table: "Instruments",
                column: "BatchId");

            migrationBuilder.AddForeignKey(
                name: "FK_Instruments_Batches_BatchId",
                table: "Instruments",
                column: "BatchId",
                principalTable: "Batches",
                principalColumn: "BatchId",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
