using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class SalesContractOriginalPdfSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS sales_contract_original_pdfs (
          contract_id bigint NOT NULL,
          file_name varchar(255) NOT NULL,
          content_type varchar(100) NOT NULL,
          content longblob NOT NULL,
          updated_at datetime(6) NOT NULL,
          PRIMARY KEY (contract_id),
          CONSTRAINT fk_sales_contract_original_pdf_contract
            FOREIGN KEY (contract_id) REFERENCES sales_contracts (contract_id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4;
        """;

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
                .Property(item => item.Content)
                .HasColumnName("content")
                .HasColumnType("longblob");
            entity.Property(item => item.UpdatedAt).HasColumnName("updated_at");
            entity
                .HasOne(item => item.Contract)
                .WithOne()
                .HasForeignKey<SalesContractOriginalPdf>(item => item.ContractId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
