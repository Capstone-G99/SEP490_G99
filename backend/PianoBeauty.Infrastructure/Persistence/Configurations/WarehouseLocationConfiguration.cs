using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class WarehouseLocationConfiguration : IEntityTypeConfiguration<WarehouseLocation>
    {
        public void Configure(EntityTypeBuilder<WarehouseLocation> builder)
    {
            builder.HasKey(e => e.LocationId);
            builder.Property(e => e.LocationCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.StorageType).HasMaxLength(20).IsRequired();
            builder.Property(e => e.ZoneCode).HasMaxLength(10).IsRequired();
            builder.Property(e => e.AisleCode).HasMaxLength(10).IsRequired();
            builder.Property(e => e.RackCode).HasMaxLength(10);
            builder.Property(e => e.BinCode).HasMaxLength(10);
            builder.Property(e => e.LocationName).HasMaxLength(150);
            builder.Property(e => e.Description).HasMaxLength(500);

            builder.HasIndex(e => new { e.WarehouseId, e.LocationCode }).IsUnique();
            builder.HasIndex(e => new { e.WarehouseId, e.StorageType, e.ZoneCode, e.AisleCode, e.RackCode, e.BinCode }).IsUnique();

            builder.HasOne(e => e.Warehouse)
                .WithMany()
                .HasForeignKey(e => e.WarehouseId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}

