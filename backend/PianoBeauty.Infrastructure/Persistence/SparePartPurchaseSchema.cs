using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class SparePartPurchaseSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS spare_part_purchase_receipts (
          id bigint NOT NULL AUTO_INCREMENT, request_id varchar(80) NOT NULL,
          request_hash varchar(64) NOT NULL, receipt_code varchar(80) NOT NULL,
          source_name varchar(255) NOT NULL, order_reference varchar(255) NULL,
          received_at datetime(6) NOT NULL, created_at datetime(6) NOT NULL,
          created_by bigint NOT NULL, shipping_cost decimal(18,2) NOT NULL,
          goods_total decimal(18,2) NOT NULL, total_cost decimal(18,2) NOT NULL,
          details_json longtext NOT NULL,
          PRIMARY KEY(id), UNIQUE KEY ux_part_purchase_request(request_id),
          UNIQUE KEY ux_part_purchase_code(receipt_code)
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<SparePartPurchaseReceipt>(b =>
        {
            b.ToTable("spare_part_purchase_receipts");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).HasColumnName("id");
            b.Property(x => x.RequestId).HasColumnName("request_id").HasMaxLength(80);
            b
                .Property(x => x.RequestHash)
                .HasColumnName("request_hash")
                .HasMaxLength(64);
            b
                .Property(x => x.ReceiptCode)
                .HasColumnName("receipt_code")
                .HasMaxLength(80);
            b
                .Property(x => x.SourceName)
                .HasColumnName("source_name")
                .HasMaxLength(255);
            b
                .Property(x => x.OrderReference)
                .HasColumnName("order_reference")
                .HasMaxLength(255);
            b.Property(x => x.ReceivedAt).HasColumnName("received_at");
            b.Property(x => x.CreatedAt).HasColumnName("created_at");
            b.Property(x => x.CreatedBy).HasColumnName("created_by");
            b
                .Property(x => x.ShippingCost)
                .HasColumnName("shipping_cost")
                .HasPrecision(18, 2);
            b
                .Property(x => x.GoodsTotal)
                .HasColumnName("goods_total")
                .HasPrecision(18, 2);
            b
                .Property(x => x.TotalCost)
                .HasColumnName("total_cost")
                .HasPrecision(18, 2);
            b
                .Property(x => x.DetailsJson)
                .HasColumnName("details_json")
                .HasColumnType("longtext");
            b.HasIndex(x => x.RequestId).IsUnique().HasDatabaseName("ux_part_purchase_request");
            b.HasIndex(x => x.ReceiptCode).IsUnique().HasDatabaseName("ux_part_purchase_code");
        });
    }
}
