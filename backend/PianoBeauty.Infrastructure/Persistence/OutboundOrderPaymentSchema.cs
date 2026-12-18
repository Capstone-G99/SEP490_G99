using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OutboundOrderPaymentSchema
{
    public const string CreateSql = """
        CREATE TABLE IF NOT EXISTS `OutboundOrderPaymentDetails` (
          `OutboundOrderId` bigint NOT NULL,
          `CustomerBankAccountNumber` varchar(100) NULL,
          `CustomerBankName` varchar(255) NULL,
          `PaymentMethod` varchar(20) NOT NULL,
          `TaxRate` decimal(5,2) NOT NULL,
          `DiscountRate` decimal(5,2) NULL,
          PRIMARY KEY (`OutboundOrderId`),
          CONSTRAINT `FK_OutboundOrderPaymentDetails_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `OutboundOrders` (`OutboundOrderId`) ON DELETE CASCADE,
          CONSTRAINT `CK_OutboundPayment_TaxRate` CHECK (`TaxRate` >= 0 AND `TaxRate` <= 100),
          CONSTRAINT `CK_OutboundPayment_DiscountRate` CHECK (`DiscountRate` IS NULL OR (`DiscountRate` >= 0 AND `DiscountRate` <= 100)),
          CONSTRAINT `CK_OutboundPayment_Method` CHECK (`PaymentMethod` IN ('Cash', 'BankTransfer'))
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<OutboundOrderPaymentDetails>(b =>
        {
            b.ToTable("OutboundOrderPaymentDetails", table =>
            {
                table.HasCheckConstraint("CK_OutboundPayment_TaxRate", "`TaxRate` >= 0 AND `TaxRate` <= 100");
                table.HasCheckConstraint("CK_OutboundPayment_DiscountRate", "`DiscountRate` IS NULL OR (`DiscountRate` >= 0 AND `DiscountRate` <= 100)");
                table.HasCheckConstraint("CK_OutboundPayment_Method", "`PaymentMethod` IN ('Cash', 'BankTransfer')");
            });
            b.HasKey(x => x.OutboundOrderId);
            b.Property(x => x.OutboundOrderId).ValueGeneratedNever();
            b.Property(x => x.CustomerBankAccountNumber).HasMaxLength(100);
            b.Property(x => x.CustomerBankName).HasMaxLength(255);
            b.Property(x => x.PaymentMethod).HasMaxLength(20).IsRequired();
            b.Property(x => x.TaxRate).HasPrecision(5, 2);
            b.Property(x => x.DiscountRate).HasPrecision(5, 2);
            b
                .HasOne(x => x.OutboundOrder)
                .WithOne(x => x.PaymentDetails)
                .HasForeignKey<OutboundOrderPaymentDetails>(x => x.OutboundOrderId)
                    .OnDelete(DeleteBehavior.Cascade);
        });
        model.Entity<OutboundOrder>().Navigation(x => x.PaymentDetails).AutoInclude();
    }

    public static Task EnsureAsync(PianoBeautyDbContext db, CancellationToken ct = default)
    {
        return db.Database.IsRelational() ? db.Database.ExecuteSqlRawAsync(CreateSql, ct) : Task.CompletedTask;
    }
}
