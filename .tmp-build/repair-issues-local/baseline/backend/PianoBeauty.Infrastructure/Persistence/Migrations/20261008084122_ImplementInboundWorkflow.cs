using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ImplementInboundWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE PurchaseProposals SET Status = 'PendingApproval' WHERE Status = 'Draft';");
            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "PurchaseProposals",
                type: "varchar(1000)",
                maxLength: 1000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ReviewedAt",
                table: "PurchaseProposals",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ReviewedBy",
                table: "PurchaseProposals",
                type: "bigint",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "DiscrepancyReports",
                type: "varchar(30)",
                maxLength: 30,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "longtext")
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "Notes",
                table: "DiscrepancyReports",
                type: "varchar(2000)",
                maxLength: 2000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "longtext")
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "DecisionNotes",
                table: "DiscrepancyReports",
                type: "varchar(2000)",
                maxLength: 2000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ReviewedAt",
                table: "DiscrepancyReports",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ReviewedBy",
                table: "DiscrepancyReports",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "SupplementalBatchId",
                table: "DiscrepancyReports",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ParentBatchId",
                table: "Batches",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "PurchaseProposalId",
                table: "Batches",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PurchaseProposals_ReviewedBy",
                table: "PurchaseProposals",
                column: "ReviewedBy");

            migrationBuilder.CreateIndex(
                name: "IX_DiscrepancyReports_ReviewedBy",
                table: "DiscrepancyReports",
                column: "ReviewedBy");

            migrationBuilder.CreateIndex(
                name: "IX_DiscrepancyReports_SupplementalBatchId",
                table: "DiscrepancyReports",
                column: "SupplementalBatchId");

            migrationBuilder.CreateIndex(
                name: "IX_Batches_ParentBatchId",
                table: "Batches",
                column: "ParentBatchId");

            migrationBuilder.CreateIndex(
                name: "IX_Batches_PurchaseProposalId",
                table: "Batches",
                column: "PurchaseProposalId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Batches_Batches_ParentBatchId",
                table: "Batches",
                column: "ParentBatchId",
                principalTable: "Batches",
                principalColumn: "BatchId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Batches_PurchaseProposals_PurchaseProposalId",
                table: "Batches",
                column: "PurchaseProposalId",
                principalTable: "PurchaseProposals",
                principalColumn: "PurchaseProposalId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_DiscrepancyReports_Batches_SupplementalBatchId",
                table: "DiscrepancyReports",
                column: "SupplementalBatchId",
                principalTable: "Batches",
                principalColumn: "BatchId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_DiscrepancyReports_Users_ReviewedBy",
                table: "DiscrepancyReports",
                column: "ReviewedBy",
                principalTable: "Users",
                principalColumn: "UserId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_PurchaseProposals_Users_ReviewedBy",
                table: "PurchaseProposals",
                column: "ReviewedBy",
                principalTable: "Users",
                principalColumn: "UserId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE PurchaseProposals SET Status = 'Draft' WHERE Status = 'PendingApproval';");
            migrationBuilder.DropForeignKey(
                name: "FK_Batches_Batches_ParentBatchId",
                table: "Batches");

            migrationBuilder.DropForeignKey(
                name: "FK_Batches_PurchaseProposals_PurchaseProposalId",
                table: "Batches");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscrepancyReports_Batches_SupplementalBatchId",
                table: "DiscrepancyReports");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscrepancyReports_Users_ReviewedBy",
                table: "DiscrepancyReports");

            migrationBuilder.DropForeignKey(
                name: "FK_PurchaseProposals_Users_ReviewedBy",
                table: "PurchaseProposals");

            migrationBuilder.DropIndex(
                name: "IX_PurchaseProposals_ReviewedBy",
                table: "PurchaseProposals");

            migrationBuilder.DropIndex(
                name: "IX_DiscrepancyReports_ReviewedBy",
                table: "DiscrepancyReports");

            migrationBuilder.DropIndex(
                name: "IX_DiscrepancyReports_SupplementalBatchId",
                table: "DiscrepancyReports");

            migrationBuilder.DropIndex(
                name: "IX_Batches_ParentBatchId",
                table: "Batches");

            migrationBuilder.DropIndex(
                name: "IX_Batches_PurchaseProposalId",
                table: "Batches");

            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "PurchaseProposals");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "PurchaseProposals");

            migrationBuilder.DropColumn(
                name: "ReviewedBy",
                table: "PurchaseProposals");

            migrationBuilder.DropColumn(
                name: "DecisionNotes",
                table: "DiscrepancyReports");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "DiscrepancyReports");

            migrationBuilder.DropColumn(
                name: "ReviewedBy",
                table: "DiscrepancyReports");

            migrationBuilder.DropColumn(
                name: "SupplementalBatchId",
                table: "DiscrepancyReports");

            migrationBuilder.DropColumn(
                name: "ParentBatchId",
                table: "Batches");

            migrationBuilder.DropColumn(
                name: "PurchaseProposalId",
                table: "Batches");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "DiscrepancyReports",
                type: "longtext",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(30)",
                oldMaxLength: 30)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "Notes",
                table: "DiscrepancyReports",
                type: "longtext",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "varchar(2000)",
                oldMaxLength: 2000)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");
        }
    }
}
