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
            builder.Property(e => e.LocationName).HasMaxLength(150);
            builder.Property(e => e.Description).HasMaxLength(500);
            // The domain keeps the legacy property names used by the UI, while
            // the current database schema uses the hierarchical location names.
            builder.Property(e => e.LocationType)
                .HasColumnName("StorageType")
                .HasMaxLength(20)
                .HasDefaultValue("Instrument")
                .IsRequired();
            builder.Property(e => e.Zone)
                .HasColumnName("ZoneCode")
                .HasMaxLength(10);
            builder.Property(e => e.Aisle)
                .HasColumnName("AisleCode")
                .HasMaxLength(10);
            builder.Property(e => e.Rack)
                .HasColumnName("RackCode")
                .HasMaxLength(10);

            // QuantityBox is a view-model helper and has no column in the
            // current WarehouseLocations table.
            builder.Ignore(e => e.QuantityBox);

            builder.HasIndex(e => e.LocationCode).IsUnique();
        }
    }
}
