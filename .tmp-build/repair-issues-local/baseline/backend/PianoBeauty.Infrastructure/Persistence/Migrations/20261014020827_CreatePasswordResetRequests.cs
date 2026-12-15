using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CreatePasswordResetRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PasswordResetRequests",
                columns: table => new
                {
                    PasswordResetRequestId = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    RequestedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    ProcessedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    ProcessedByUserId = table.Column<long>(type: "bigint", nullable: true),
                    RejectionReason = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    TokenHash = table.Column<string>(type: "varchar(64)", maxLength: 64, nullable: true)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    TokenExpiresAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    TokenUsedAt = table.Column<DateTime>(type: "datetime(6)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PasswordResetRequests", x => x.PasswordResetRequestId);
                    table.ForeignKey(
                        name: "FK_PasswordResetRequests_Users_ProcessedByUserId",
                        column: x => x.ProcessedByUserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PasswordResetRequests_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetRequests_ProcessedByUserId",
                table: "PasswordResetRequests",
                column: "ProcessedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetRequests_Status_RequestedAt",
                table: "PasswordResetRequests",
                columns: new[] { "Status", "RequestedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetRequests_TokenHash",
                table: "PasswordResetRequests",
                column: "TokenHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetRequests_UserId",
                table: "PasswordResetRequests",
                column: "UserId");

            // Preserve any reset request created by the previous Users-column implementation.
            migrationBuilder.Sql(@"
                INSERT INTO PasswordResetRequests
                    (UserId, Status, RequestedAt, ProcessedAt, ProcessedByUserId,
                     RejectionReason, TokenHash, TokenExpiresAt, TokenUsedAt, CreatedAt, UpdatedAt)
                SELECT UserId,
                    CASE
                        WHEN ResetPasswordRequested = 1 THEN 'PENDING'
                        WHEN ResetPasswordTokenUsedAt IS NOT NULL THEN 'COMPLETED'
                        WHEN ResetPasswordRejectedAt IS NOT NULL THEN 'REJECTED'
                        WHEN ResetPasswordApprovedAt IS NOT NULL OR ResetPasswordTokenHash IS NOT NULL THEN 'APPROVED'
                        ELSE 'EXPIRED'
                    END,
                    COALESCE(ResetPasswordRequestedAt, ResetPasswordApprovedAt, ResetPasswordRejectedAt, UpdatedAt),
                    COALESCE(ResetPasswordApprovedAt, ResetPasswordRejectedAt),
                    ResetPasswordApprovedByUserId, NULL, ResetPasswordTokenHash,
                    ResetPasswordTokenExpiresAt, ResetPasswordTokenUsedAt,
                    COALESCE(ResetPasswordRequestedAt, ResetPasswordApprovedAt, ResetPasswordRejectedAt, UpdatedAt),
                    UpdatedAt
                FROM Users
                WHERE ResetPasswordRequested = 1
                   OR ResetPasswordRequestedAt IS NOT NULL
                   OR ResetPasswordTokenHash IS NOT NULL
                   OR ResetPasswordApprovedAt IS NOT NULL
                   OR ResetPasswordRejectedAt IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PasswordResetRequests");

        }
    }
}
