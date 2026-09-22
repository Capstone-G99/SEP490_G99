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

            builder.HasIndex(e => new { e.WarehouseId, e.LocationCode }).IsUnique();

            builder.HasOne(e => e.Warehouse)
                .WithMany()
                .HasForeignKey(e => e.WarehouseId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}

