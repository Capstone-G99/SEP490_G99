using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddReceivingQuantityEntries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ReceivingQuantityEntries",
                columns: table => new
                {
                    ReceivingQuantityEntryId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    ReceivingRecordId = table.Column<long>(type: "bigint", nullable: false),
                    BatchItemId = table.Column<long>(type: "bigint", nullable: false),
                    InstrumentTypeId = table.Column<long>(type: "bigint", nullable: false),
                    ModelId = table.Column<long>(type: "bigint", nullable: false),
                    ContainerName = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Quantity = table.Column<int>(type: "int", nullable: false),
                    Notes = table.Column<string>(type: "varchar(1000)", maxLength: 1000, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    ReceivedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    CreatedBy = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReceivingQuantityEntries", x => x.ReceivingQuantityEntryId);
                    table.CheckConstraint("CK_ReceivingQuantityEntries_Quantity", "Quantity > 0");
                    table.ForeignKey(
                        name: "FK_ReceivingQuantityEntries_BatchItems_BatchItemId",
                        column: x => x.BatchItemId,
                        principalTable: "BatchItems",
                        principalColumn: "BatchItemId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReceivingQuantityEntries_InstrumentModels_ModelId",
                        column: x => x.ModelId,
                        principalTable: "InstrumentModels",
                        principalColumn: "ModelId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReceivingQuantityEntries_InstrumentTypes_InstrumentTypeId",
                        column: x => x.InstrumentTypeId,
                        principalTable: "InstrumentTypes",
                        principalColumn: "InstrumentTypeId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ReceivingQuantityEntries_ReceivingRecords_ReceivingRecordId",
                        column: x => x.ReceivingRecordId,
                        principalTable: "ReceivingRecords",
                        principalColumn: "ReceivingRecordId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ReceivingQuantityEntries_Users_CreatedBy",
                        column: x => x.CreatedBy,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_BatchItemId",
                table: "ReceivingQuantityEntries",
                column: "BatchItemId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_CreatedBy",
                table: "ReceivingQuantityEntries",
                column: "CreatedBy");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_InstrumentTypeId",
                table: "ReceivingQuantityEntries",
                column: "InstrumentTypeId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_ModelId",
                table: "ReceivingQuantityEntries",
                column: "ModelId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_ReceivingRecordId",
                table: "ReceivingQuantityEntries",
                column: "ReceivingRecordId");

            migrationBuilder.CreateIndex(
                name: "IX_ReceivingQuantityEntries_ReceivingRecordId_BatchItemId",
                table: "ReceivingQuantityEntries",
                columns: new[] { "ReceivingRecordId", "BatchItemId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ReceivingQuantityEntries");
        }
    }
}
