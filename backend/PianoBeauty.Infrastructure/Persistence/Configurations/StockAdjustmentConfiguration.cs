using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class StockAdjustmentConfiguration : IEntityTypeConfiguration<StockAdjustment>
    {
        public void Configure(EntityTypeBuilder<StockAdjustment> builder)
        {
            builder.HasKey(e => e.StockAdjustmentId);
            builder.Property(e => e.AdjustmentCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.AdjustmentType).HasMaxLength(30).IsRequired();
            builder.Property(e => e.Status).HasMaxLength(30).IsRequired();
            builder.Property(e => e.Reason).HasMaxLength(1000).IsRequired();
            builder.Property(e => e.RejectionReason).HasMaxLength(1000);

            builder.HasIndex(e => e.AdjustmentCode).IsUnique();
            builder.HasIndex(e => e.InstrumentId);
            builder.HasIndex(e => e.Status);
            builder.HasIndex(e => e.CreatedAt);

            builder
                .HasOne(e => e.Instrument)
                .WithMany()
                .HasForeignKey(e => e.InstrumentId)
                .OnDelete(DeleteBehavior.Restrict);

            builder
                .HasOne(e => e.CreatedByUser)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder
                .HasOne(e => e.ReviewedByUser)
                .WithMany()
                .HasForeignKey(e => e.ReviewedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder
                .HasOne(e => e.ReferenceTransaction)
                .WithMany()
                .HasForeignKey(e => e.ReferenceTransactionId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
