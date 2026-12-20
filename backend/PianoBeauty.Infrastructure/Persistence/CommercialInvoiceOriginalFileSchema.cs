using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class CommercialInvoiceOriginalFileSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS commercial_invoice_original_files (
          invoice_id bigint NOT NULL,
          storage_path varchar(255) NOT NULL,
          file_name varchar(255) NOT NULL,
          updated_at datetime(6) NOT NULL,
          PRIMARY KEY (invoice_id),
          CONSTRAINT fk_commercial_invoice_original_file_invoice
            FOREIGN KEY (invoice_id) REFERENCES commercial_invoices (invoice_id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<CommercialInvoiceOriginalFile>(entity =>
        {
            entity.ToTable("commercial_invoice_original_files");
            entity.HasKey(file => file.InvoiceId);
            entity.Property(file => file.InvoiceId).HasColumnName("invoice_id");
            entity.Property(file => file.StoragePath).HasColumnName("storage_path").HasMaxLength(255);
            entity.Property(file => file.FileName).HasColumnName("file_name").HasMaxLength(255);
            entity.Property(file => file.UpdatedAt).HasColumnName("updated_at");
            entity.HasOne(file => file.Invoice).WithOne()
                .HasForeignKey<CommercialInvoiceOriginalFile>(file => file.InvoiceId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
