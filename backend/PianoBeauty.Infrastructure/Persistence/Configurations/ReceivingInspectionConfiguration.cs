using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class ReceivingInspectionConfiguration : IEntityTypeConfiguration<ReceivingInspection>
    {
        public void Configure(EntityTypeBuilder<ReceivingInspection> builder)
        {
            builder.HasKey(e => e.ReceivingInspectionId);
            builder.Property(e => e.Result).HasMaxLength(20).IsRequired();
            builder.Property(e => e.DiscrepancySummary).HasMaxLength(2000);
            builder.Property(e => e.Notes).HasMaxLength(1000);

            builder.HasIndex(e => e.ReceivingRecordId);
            builder.HasIndex(e => e.InspectorId);
            builder.HasIndex(e => e.InspectionDate);

            builder
                .HasOne(e => e.ReceivingRecord)
                .WithMany(r => r.Inspections)
                .HasForeignKey(e => e.ReceivingRecordId)
                .OnDelete(DeleteBehavior.Cascade);

            builder
                .HasOne(e => e.Inspector)
                .WithMany()
                .HasForeignKey(e => e.InspectorId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
