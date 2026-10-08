using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class DiscrepancyReportConfiguration : IEntityTypeConfiguration<DiscrepancyReport>
    {
        public void Configure(EntityTypeBuilder<DiscrepancyReport> builder)
        {
            builder.HasKey(e => e.DiscrepancyReportId);
            builder.Property(e => e.Notes).HasMaxLength(2000).IsRequired();
            builder.Property(e => e.DecisionNotes).HasMaxLength(2000);
            builder.Property(e => e.Status).HasMaxLength(30).IsRequired();

            builder.HasOne(e => e.Batch)
                .WithMany()
                .HasForeignKey(e => e.BatchId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.ReceivingRecord)
                .WithMany()
                .HasForeignKey(e => e.ReceivingRecordId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.CreatedByUser)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.ReviewedByUser)
                .WithMany()
                .HasForeignKey(e => e.ReviewedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.SupplementalBatch)
                .WithMany()
                .HasForeignKey(e => e.SupplementalBatchId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
