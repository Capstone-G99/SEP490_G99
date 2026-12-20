using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class SalesContractOriginalPdfSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS sales_contract_original_pdfs (
          contract_id bigint NOT NULL,
          file_name varchar(255) NOT NULL,
          content_type varchar(100) NOT NULL,
          content longblob NULL,
          storage_path varchar(255) NULL,
          updated_at datetime(6) NOT NULL,
          PRIMARY KEY (contract_id),
          CONSTRAINT fk_sales_contract_original_pdf_contract
            FOREIGN KEY (contract_id) REFERENCES sales_contracts (contract_id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4;
        """;

    public static async Task EnsureAsync(
        PianoBeautyDbContext db,
        IContractPdfStorage files,
        bool migrateLegacyContent,
        CancellationToken ct = default)
    {
        if (!db.Database.IsRelational()) return;

        await db.Database.ExecuteSqlRawAsync(CreateSql, ct);
        var columns = await db.Database.SqlQueryRaw<string>("""
            SELECT CONCAT(COLUMN_NAME, ':', IS_NULLABLE) AS Value
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sales_contract_original_pdfs'
                AND COLUMN_NAME IN ('content', 'storage_path')
            """).ToListAsync(ct);

        if (!columns.Any(column => column.StartsWith("storage_path:", StringComparison.Ordinal)))
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE sales_contract_original_pdfs ADD COLUMN storage_path varchar(255) NULL", ct);
        if (columns.Contains("content:NO"))
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE sales_contract_original_pdfs MODIFY COLUMN content longblob NULL", ct);

        if (!migrateLegacyContent) return;

        var contractIds = await db.SalesContractOriginalPdfs.AsNoTracking()
            .Where(pdf => pdf.StoragePath == null && pdf.LegacyContent != null)
            .OrderBy(pdf => pdf.ContractId)
            .Select(pdf => pdf.ContractId)
            .ToListAsync(ct);
        foreach (var id in contractIds)
        {
            var legacy = await db.SalesContractOriginalPdfs.AsNoTracking()
                .SingleOrDefaultAsync(pdf => pdf.ContractId == id && pdf.StoragePath == null, ct);
            if (legacy?.LegacyContent is not { Length: > 0 } bytes) continue;

            using var stream = new MemoryStream(bytes, writable: false);
            var path = await files.SaveAsync(id, stream, ct);
            // Keep the database copy until the file is written. Skip rows replaced in another instance.
            await db.SalesContractOriginalPdfs
                .Where(pdf => pdf.ContractId == id && pdf.StoragePath == null && pdf.UpdatedAt == legacy.UpdatedAt)
                .ExecuteUpdateAsync(update => update
                    .SetProperty(pdf => pdf.StoragePath, path)
                    .SetProperty(pdf => pdf.LegacyContent, (byte[]?)null), ct);
        }
    }

    public static void Configure(ModelBuilder model)
    {
        model.Entity<SalesContractOriginalPdf>(entity =>
        {
            entity.ToTable("sales_contract_original_pdfs");
            entity.HasKey(item => item.ContractId);
            entity.Property(item => item.ContractId).HasColumnName("contract_id");
            entity
                .Property(item => item.FileName)
                .HasColumnName("file_name")
                .HasMaxLength(255);
            entity
                .Property(item => item.ContentType)
                .HasColumnName("content_type")
                .HasMaxLength(100);
            entity
                .Property(item => item.LegacyContent)
                .HasColumnName("content")
                .HasColumnType("longblob");
            entity.Property(item => item.StoragePath).HasColumnName("storage_path").HasMaxLength(255);
            entity.Property(item => item.UpdatedAt).HasColumnName("updated_at");
            entity
                .HasOne(item => item.Contract)
                .WithOne()
                .HasForeignKey<SalesContractOriginalPdf>(item => item.ContractId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
