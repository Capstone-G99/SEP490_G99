using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UseModelLevelInstrumentSellingPrices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Keep the latest configured price for each model; ID breaks timestamp ties.
            migrationBuilder.Sql("""
                DELETE older
                FROM `InstrumentSellingPriceGroups` AS older
                INNER JOIN `InstrumentSellingPriceGroups` AS newer
                    ON older.`ModelId` = newer.`ModelId`
                    AND (older.`UpdatedAt` < newer.`UpdatedAt`
                        OR (older.`UpdatedAt` = newer.`UpdatedAt`
                            AND older.`InstrumentSellingPriceGroupId` < newer.`InstrumentSellingPriceGroupId`));
                """);

            // Install the replacement index before removing the index used by the model FK.
            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId",
                table: "InstrumentSellingPriceGroups",
                column: "ModelId",
                unique: true);

            migrationBuilder.DropIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId_Condition_Status",
                table: "InstrumentSellingPriceGroups");

            migrationBuilder.DropColumn(
                name: "Condition",
                table: "InstrumentSellingPriceGroups");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "InstrumentSellingPriceGroups");

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Condition",
                table: "InstrumentSellingPriceGroups",
                type: "varchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "InstrumentSellingPriceGroups",
                type: "varchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId_Condition_Status",
                table: "InstrumentSellingPriceGroups",
                columns: new[] { "ModelId", "Condition", "Status" },
                unique: true);

            migrationBuilder.DropIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId",
                table: "InstrumentSellingPriceGroups");
        }
    }
}
