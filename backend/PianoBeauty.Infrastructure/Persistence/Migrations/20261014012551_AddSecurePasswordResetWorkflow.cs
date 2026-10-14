using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSecurePasswordResetWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordApprovedAt",
                table: "Users",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ResetPasswordApprovedByUserId",
                table: "Users",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordRejectedAt",
                table: "Users",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordRequestedAt",
                table: "Users",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordTokenExpiresAt",
                table: "Users",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ResetPasswordTokenHash",
                table: "Users",
                type: "varchar(64)",
                maxLength: 64,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordTokenUsedAt",
                table: "Users",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_ResetPasswordTokenHash",
                table: "Users",
                column: "ResetPasswordTokenHash");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_ResetPasswordTokenHash",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordApprovedAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordApprovedByUserId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordRejectedAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordRequestedAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordTokenExpiresAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordTokenHash",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordTokenUsedAt",
                table: "Users");
        }
    }
}
