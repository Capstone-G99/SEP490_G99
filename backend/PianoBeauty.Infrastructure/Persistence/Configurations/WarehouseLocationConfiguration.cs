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
            builder
                .Property(e => e.LocationType)
                .HasMaxLength(30)
                .HasDefaultValue("INSTRUMENT")
                .IsRequired();
            builder.Property(e => e.Zone).HasMaxLength(100);
            builder.Property(e => e.Aisle).HasMaxLength(50);
            builder.Property(e => e.Rack).HasMaxLength(50);
            builder.Property(e => e.QuantityBox);
            builder.Property(e => e.IsActive).IsRequired();

            builder.HasIndex(e => e.LocationCode).IsUnique();
        }
    }
}
