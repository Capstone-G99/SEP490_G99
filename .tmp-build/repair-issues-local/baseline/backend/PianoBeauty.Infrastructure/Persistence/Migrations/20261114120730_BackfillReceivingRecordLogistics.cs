using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PianoBeauty.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BackfillReceivingRecordLogistics : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "PortOfLoading",
                table: "ReceivingRecords",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "longtext",
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "PortOfDischarge",
                table: "ReceivingRecords",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "longtext",
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "ContainerName",
                table: "ReceivingRecords",
                type: "varchar(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "longtext",
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql(@"
                UPDATE ReceivingRecords rr
                INNER JOIN commercial_invoices ci ON ci.invoice_no = rr.InvoiceNo
                LEFT JOIN sales_contracts sc ON sc.contract_id = ci.contract_id
                    OR (ci.contract_id IS NULL AND sc.contract_no = ci.contract_no)
                LEFT JOIN Suppliers s ON LOWER(s.SupplierName) = LOWER(ci.seller_name)
                SET rr.PortOfLoading = COALESCE(NULLIF(rr.PortOfLoading, ''), ci.port_of_loading, sc.port_of_loading),
                    rr.PortOfDischarge = COALESCE(NULLIF(rr.PortOfDischarge, ''), ci.port_of_discharge, sc.port_of_discharge),
                    rr.ContainerName = COALESCE(NULLIF(rr.ContainerName, ''), sc.container_info),
                    rr.SupplierId = COALESCE(rr.SupplierId, s.SupplierId)
                WHERE rr.InvoiceNo IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "PortOfLoading",
                table: "ReceivingRecords",
                type: "longtext",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "varchar(200)",
                oldMaxLength: 200,
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "PortOfDischarge",
                table: "ReceivingRecords",
                type: "longtext",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "varchar(200)",
                oldMaxLength: 200,
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<string>(
                name: "ContainerName",
                table: "ReceivingRecords",
                type: "longtext",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "varchar(200)",
                oldMaxLength: 200,
                oldNullable: true)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("MySql:CharSet", "utf8mb4");
        }
    }
}
