using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PriceInstrumentsByBrandModelCondition : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Condition",
                table: "InstrumentSellingPriceGroups",
                type: "varchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "New")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId_Condition",
                table: "InstrumentSellingPriceGroups",
                columns: new[] { "ModelId", "Condition" },
                unique: true);

            // Retain an index for the model FK throughout the change.
            migrationBuilder.DropIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId",
                table: "InstrumentSellingPriceGroups");

            // Preserve the former model-wide price as the initial price for each condition.
            // Subsequent edits are independent for each condition within the model's brand.
            migrationBuilder.Sql("""
                INSERT INTO `InstrumentSellingPriceGroups`
                    (`ModelId`, `Condition`, `SellingPrice`, `Revision`, `UpdatedAt`, `ConfiguredBy`)
                SELECT currentPrice.`ModelId`, conditions.`Condition`, currentPrice.`SellingPrice`,
                    currentPrice.`Revision`, currentPrice.`UpdatedAt`, currentPrice.`ConfiguredBy`
                FROM `InstrumentSellingPriceGroups` AS currentPrice
                CROSS JOIN (SELECT 'Used' AS `Condition` UNION ALL SELECT 'Unrepairable') AS conditions
                WHERE currentPrice.`Condition` = 'New';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Restore one model-wide price by retaining its most recently configured value.
            migrationBuilder.Sql("""
                DELETE older
                FROM `InstrumentSellingPriceGroups` AS older
                INNER JOIN `InstrumentSellingPriceGroups` AS newer
                    ON older.`ModelId` = newer.`ModelId`
                    AND (older.`UpdatedAt` < newer.`UpdatedAt`
                        OR (older.`UpdatedAt` = newer.`UpdatedAt`
                            AND older.`InstrumentSellingPriceGroupId` < newer.`InstrumentSellingPriceGroupId`));
                """);

            migrationBuilder.CreateIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId",
                table: "InstrumentSellingPriceGroups",
                column: "ModelId",
                unique: true);

            migrationBuilder.DropIndex(
                name: "IX_InstrumentSellingPriceGroups_ModelId_Condition",
                table: "InstrumentSellingPriceGroups");

            migrationBuilder.DropColumn(
                name: "Condition",
                table: "InstrumentSellingPriceGroups");

        }
    }
}
