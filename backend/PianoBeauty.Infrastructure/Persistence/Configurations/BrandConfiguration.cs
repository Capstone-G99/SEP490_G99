using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class BrandConfiguration : IEntityTypeConfiguration<Brand>
    {
        public void Configure(EntityTypeBuilder<Brand> builder)
    {
            builder.HasKey(e => e.BrandId);
            builder.Property(e => e.BrandCode).HasMaxLength(50);
            builder.Property(e => e.BrandName).HasMaxLength(150).IsRequired();

            builder.HasIndex(e => e.BrandCode).IsUnique();
            builder.HasIndex(e => e.BrandName).IsUnique();
        }
    }
}

