using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class AccessoryConfiguration : IEntityTypeConfiguration<Accessory>
    {
        public void Configure(EntityTypeBuilder<Accessory> builder)
        {
            builder.ToTable("accessories");
            builder.HasKey(e => e.AccessoryId);
            builder.Property(e => e.AccessoryCode).HasMaxLength(100).IsRequired();
            builder.Property(e => e.AccessoryName).HasMaxLength(255).IsRequired();
            builder.Property(e => e.Category).HasMaxLength(100);
            builder.Property(e => e.Brand).HasMaxLength(100);
            builder.Property(e => e.Unit).HasMaxLength(50).IsRequired();
            builder.Property(e => e.PurchasePrice).HasPrecision(18, 2);
            builder.Property(e => e.UnitPrice).HasPrecision(18, 2);
            // Prevent two simultaneous outbound orders from reserving the same
            // accessory balance based on an identical stale stock value.
            builder.Property(e => e.StockQuantity).IsConcurrencyToken();

            builder.HasIndex(e => e.AccessoryCode).IsUnique();
            builder.HasIndex(e => e.LocationId);

            builder
                .HasOne(e => e.Location)
                .WithMany()
                .HasForeignKey(e => e.LocationId)
                .OnDelete(DeleteBehavior.SetNull);
        }
    }
}
