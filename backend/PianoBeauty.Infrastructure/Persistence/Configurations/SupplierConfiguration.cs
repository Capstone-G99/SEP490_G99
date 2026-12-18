using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class SupplierConfiguration : IEntityTypeConfiguration<Supplier>
    {
        public void Configure(EntityTypeBuilder<Supplier> builder)
        {
            builder.HasKey(e => e.SupplierId);
            builder.Property(e => e.SupplierCode).HasMaxLength(50);
            builder.Property(e => e.SupplierName).HasMaxLength(255).IsRequired();
            builder.Property(e => e.Phone).HasMaxLength(30);
            builder.Property(e => e.Email).HasMaxLength(255);
            builder.Property(e => e.Address).HasMaxLength(500);
            builder.Property(e => e.Status).HasMaxLength(30).IsRequired();

            builder.HasIndex(e => e.SupplierCode).IsUnique();
        }
    }
}
