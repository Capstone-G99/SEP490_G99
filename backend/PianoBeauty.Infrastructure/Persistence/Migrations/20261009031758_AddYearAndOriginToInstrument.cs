using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddYearAndOriginToInstrument : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Origin",
                table: "Instruments",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<int>(
                name: "Year",
                table: "Instruments",
                type: "int",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Origin",
                table: "Instruments");

            migrationBuilder.DropColumn(
                name: "Year",
                table: "Instruments");
        }
    }
}
