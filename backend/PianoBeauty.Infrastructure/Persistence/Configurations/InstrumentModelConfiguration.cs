using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InstrumentModelConfiguration : IEntityTypeConfiguration<InstrumentModel>
    {
        public void Configure(EntityTypeBuilder<InstrumentModel> builder)
        {
            builder.HasKey(e => e.ModelId);
            builder.Property(e => e.ModelName).HasMaxLength(150).IsRequired();

            builder.HasIndex(e => new { e.BrandId, e.ModelName }).IsUnique();
            builder.HasIndex(e => e.BrandId);
            builder.HasIndex(e => e.InstrumentTypeId);

            builder
                .HasOne(e => e.Brand)
                .WithMany()
                .HasForeignKey(e => e.BrandId)
                .OnDelete(DeleteBehavior.Restrict);

            builder
                .HasOne(e => e.InstrumentType)
                .WithMany()
                .HasForeignKey(e => e.InstrumentTypeId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
