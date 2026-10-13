using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class ReceivingInstrumentConfiguration : IEntityTypeConfiguration<ReceivingInstrument>
    {
        public void Configure(EntityTypeBuilder<ReceivingInstrument> builder)
        {
            builder.HasKey(e => e.ReceivingInstrumentId);
            builder.Property(e => e.SerialNumber).HasMaxLength(100);
            builder.Property(e => e.Color).HasMaxLength(100);
            builder.Property(e => e.Size).HasMaxLength(50);
            builder.Property(e => e.Condition).HasMaxLength(50).IsRequired();
            builder.Property(e => e.InspectionResult).HasMaxLength(20).IsRequired();
            builder.Property(e => e.DiscrepancyReason).HasMaxLength(500);
            builder.Property(e => e.Notes).HasMaxLength(1000);
            builder.Property(e => e.RepairAssessmentStatus).HasMaxLength(30);
            builder.Property(e => e.RepairAssessmentNotes).HasMaxLength(1000);

            builder.Property(e => e.PurchasePrice).HasColumnType("DECIMAL(18,2)");
            builder.Property(e => e.CurrentCostPrice).HasColumnType("DECIMAL(18,2)");

            builder.HasIndex(e => e.ReceivingRecordId);
            builder.HasIndex(e => new { e.ReceivingRecordId, e.SerialNumber });
            builder.HasIndex(e => e.MaterialisedInstrumentId);
            builder.HasIndex(e => e.RepairAssessedBy);

            builder.HasOne(e => e.ReceivingRecord)
                .WithMany(r => r.Instruments)
                .HasForeignKey(e => e.ReceivingRecordId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(e => e.InstrumentType)
                .WithMany()
                .HasForeignKey(e => e.InstrumentTypeId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.Model)
                .WithMany()
                .HasForeignKey(e => e.ModelId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.MaterialisedInstrument)
                .WithMany()
                .HasForeignKey(e => e.MaterialisedInstrumentId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.Location)
                .WithMany()
                .HasForeignKey(e => e.LocationId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.RepairAssessedByUser)
                .WithMany()
                .HasForeignKey(e => e.RepairAssessedBy)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
