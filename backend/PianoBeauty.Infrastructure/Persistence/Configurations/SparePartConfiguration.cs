using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class SparePartConfiguration : IEntityTypeConfiguration<SparePart>
    {
        public void Configure(EntityTypeBuilder<SparePart> builder)
        {
            builder.HasKey(e => e.SparePartId);
            builder.Property(e => e.PartCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.PartName).HasMaxLength(200).IsRequired();
            builder.Property(e => e.Unit).HasMaxLength(50).IsRequired();
            builder.Property(e => e.Category).HasMaxLength(100);
            builder.Property(e => e.StockQuantity).IsConcurrencyToken();

            builder.HasIndex(e => e.LocationId);

            builder
                .HasOne(e => e.Location)
                .WithMany()
                .HasForeignKey(e => e.LocationId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
