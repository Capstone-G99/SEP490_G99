using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InstrumentTypeConfiguration : IEntityTypeConfiguration<InstrumentType>
    {
        public void Configure(EntityTypeBuilder<InstrumentType> builder)
    {
            builder.HasKey(e => e.InstrumentTypeId);
            builder.Property(e => e.TypeCode).HasMaxLength(50);
            builder.Property(e => e.TypeName).HasMaxLength(150).IsRequired();

            builder.HasIndex(e => e.TypeCode).IsUnique();
            builder.HasIndex(e => e.TypeName).IsUnique();
        }
    }
}

