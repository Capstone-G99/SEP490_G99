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
        }
    }
}
