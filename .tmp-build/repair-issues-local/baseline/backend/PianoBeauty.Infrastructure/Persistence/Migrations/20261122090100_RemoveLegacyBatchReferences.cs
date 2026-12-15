using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemoveLegacyBatchReferences : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ReceivingRecords_BatchId",
                table: "ReceivingRecords");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingQuantityEntries_BatchItemId",
                table: "ReceivingQuantityEntries");

            migrationBuilder.DropIndex(
                name: "IX_ReceivingQuantityEntries_ReceivingRecordId_BatchItemId",
                table: "ReceivingQuantityEntries");

            migrationBuilder.DropColumn(
                name: "BatchId",
                table: "ReceivingRecords");

            migrationBuilder.DropColumn(
                name: "BatchItemId",
                table: "ReceivingQuantityEntries");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "BatchId",
                table: "ReceivingRecords",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "BatchItemId",
                table: "ReceivingQuantityEntries",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingRecords_BatchId",
                table: "ReceivingRecords",
                column: "BatchId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_BatchItemId",
                table: "ReceivingQuantityEntries",
                column: "BatchItemId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_ReceivingRecordId_BatchItemId",
                table: "ReceivingQuantityEntries",
                columns: new[] { "ReceivingRecordId", "BatchItemId" });
        }
    }
}
