using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PreserveHistoricalInstrumentCostBasis : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "CostBasisAdjustment",
                table: "Instruments",
                type: "decimal(28,2)",
                precision: 28,
                scale: 2,
                nullable: false,
                defaultValue: 0m);
            migrationBuilder.Sql("""
                UPDATE Instruments i LEFT JOIN (
                    SELECT InstrumentId, SUM(Spent) AS Spent FROM (
                        SELECT ro.InstrumentId, SUM(COALESCE(a.UsedQuantity, 0) * a.UnitCost) AS Spent
                        FROM RepairMaterialAllocations a JOIN RepairParts p ON p.RepairPartId = a.RepairPartId
                        JOIN RepairDetails d ON d.RepairDetailId = p.RepairDetailId
                        JOIN RepairOrders ro ON ro.RepairOrderId = d.RepairOrderId GROUP BY ro.InstrumentId
                        UNION ALL
                        SELECT ro.InstrumentId, SUM(p.TotalCost) AS Spent FROM RepairParts p
                        JOIN RepairDetails d ON d.RepairDetailId = p.RepairDetailId
                        JOIN RepairOrders ro ON ro.RepairOrderId = d.RepairOrderId
                        WHERE ro.Status = 'COMPLETED' AND NOT EXISTS (
                            SELECT 1 FROM RepairMaterialAllocations a WHERE a.RepairPartId = p.RepairPartId)
                        GROUP BY ro.InstrumentId
                    ) AS costs GROUP BY InstrumentId
                ) AS repair ON repair.InstrumentId = i.InstrumentId
                SET i.CostBasisAdjustment = i.CurrentCostPrice - i.PurchasePrice - COALESCE(repair.Spent, 0);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CostBasisAdjustment",
                table: "Instruments");
        }
    }
}
