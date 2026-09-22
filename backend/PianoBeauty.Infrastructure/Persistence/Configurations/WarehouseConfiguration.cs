using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class WarehouseConfiguration : IEntityTypeConfiguration<Warehouse>
    {
        public void Configure(EntityTypeBuilder<Warehouse> builder)
    {
            builder.HasKey(e => e.WarehouseId);
            builder.Property(e => e.WarehouseCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.WarehouseName).HasMaxLength(150).IsRequired();
            builder.Property(e => e.Address).HasMaxLength(500);
            builder.Property(e => e.Status).HasMaxLength(30).IsRequired();

            builder.HasIndex(e => e.WarehouseCode).IsUnique();
        }
    }
}

