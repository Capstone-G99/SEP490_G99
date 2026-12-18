using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InspectionConfiguration : IEntityTypeConfiguration<Inspection>
    {
        public void Configure(EntityTypeBuilder<Inspection> builder)
        {
            builder.HasKey(e => e.InspectionId);
            builder.Property(e => e.InspectionType).HasMaxLength(50).IsRequired();
            builder.Property(e => e.Result).HasMaxLength(30).IsRequired();

            builder.HasIndex(e => e.InstrumentId);
            builder.HasIndex(e => e.InspectionDate);

            builder
                .HasOne(e => e.Instrument)
                .WithMany()
                .HasForeignKey(e => e.InstrumentId)
                .OnDelete(DeleteBehavior.Restrict);
            builder
                .HasOne(e => e.Inspector)
                .WithMany()
                .HasForeignKey(e => e.InspectorId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
