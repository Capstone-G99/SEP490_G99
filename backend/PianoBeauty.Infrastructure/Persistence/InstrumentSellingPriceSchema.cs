using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentSellingPriceSchema
{
    public const string CreateGroupsSql = """
        CREATE TABLE IF NOT EXISTS `InstrumentSellingPriceGroups` (
          `InstrumentSellingPriceGroupId` bigint NOT NULL AUTO_INCREMENT,
          `ModelId` bigint NOT NULL,
          `Condition` varchar(50) NOT NULL,
          `SellingPrice` decimal(18,2) NOT NULL,
          `Revision` int NOT NULL,
          `UpdatedAt` datetime(6) NOT NULL,
          `ConfiguredBy` bigint NOT NULL,
          PRIMARY KEY (`InstrumentSellingPriceGroupId`),
          UNIQUE KEY `IX_InstrumentSellingPriceGroups_ModelId_Condition` (`ModelId`, `Condition`),
          KEY `IX_InstrumentSellingPriceGroups_ConfiguredBy` (`ConfiguredBy`),
          CONSTRAINT `FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `InstrumentModels` (`ModelId`) ON DELETE RESTRICT,
          CONSTRAINT `FK_InstrumentSellingPriceGroups_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
        ) CHARACTER SET utf8mb4;
        """;

    public const string CreateOverridesSql = """
        CREATE TABLE IF NOT EXISTS `InstrumentSellingPriceOverrides` (
          `InstrumentId` bigint NOT NULL,
          `SellingPrice` decimal(18,2) NOT NULL,
          `Revision` int NOT NULL,
          `UpdatedAt` datetime(6) NOT NULL,
          `ConfiguredBy` bigint NOT NULL,
          PRIMARY KEY (`InstrumentId`),
          KEY `IX_InstrumentSellingPriceOverrides_ConfiguredBy` (`ConfiguredBy`),
          CONSTRAINT `FK_InstrumentSellingPriceOverrides_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `Instruments` (`InstrumentId`) ON DELETE CASCADE,
          CONSTRAINT `FK_InstrumentSellingPriceOverrides_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `Users` (`UserId`) ON DELETE RESTRICT
        ) CHARACTER SET utf8mb4;
        """;

    public static void Configure(ModelBuilder model)
    {
        model.Entity<InstrumentSellingPriceGroup>(b =>
        {
            b.ToTable("InstrumentSellingPriceGroups");
            b.HasKey(x => x.InstrumentSellingPriceGroupId);
            b.Property(x => x.Condition).HasMaxLength(50).IsRequired();
            b.Property(x => x.SellingPrice).HasPrecision(18, 2);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.HasIndex(x => new { x.ModelId, x.Condition }).IsUnique();
            b
                .HasOne(x => x.Model)
                .WithMany()
                .HasForeignKey(x => x.ModelId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.ConfiguredBy)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<InstrumentSellingPriceOverride>(b =>
        {
            b.ToTable("InstrumentSellingPriceOverrides");
            b.HasKey(x => x.InstrumentId);
            b.Property(x => x.InstrumentId).ValueGeneratedNever();
            b.Property(x => x.SellingPrice).HasPrecision(18, 2);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b
                .HasOne(x => x.Instrument)
                .WithOne()
                .HasForeignKey<InstrumentSellingPriceOverride>(x => x.InstrumentId)
                .OnDelete(DeleteBehavior.Cascade);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.ConfiguredBy)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }

    public static async Task EnsureAsync(PianoBeautyDbContext db, CancellationToken ct = default)
    {
        if (!db.Database.IsRelational())
        {
            return;
        }

        await db.Database.ExecuteSqlRawAsync(CreateGroupsSql, ct);
        await db.Database.ExecuteSqlRawAsync(CreateOverridesSql, ct);
    }
}
