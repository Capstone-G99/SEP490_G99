using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class BatchItemConfiguration : IEntityTypeConfiguration<BatchItem>
    {
        public void Configure(EntityTypeBuilder<BatchItem> builder)
        {
            builder.HasKey(e => e.BatchItemId);
            builder.Property(e => e.InstrumentName).HasMaxLength(200);

            builder.HasOne(e => e.Batch)
                .WithMany(b => b.BatchItems)
                .HasForeignKey(e => e.BatchId)
                .OnDelete(DeleteBehavior.Cascade);

            // SparePart items have InstrumentTypeId=0 and ModelId=0.
        // These reference "Unknown" seed records (Id=0) to satisfy FK constraints.
        builder.HasOne(e => e.InstrumentType)
            .WithMany()
            .HasForeignKey(e => e.InstrumentTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(e => e.InstrumentModel)
            .WithMany()
            .HasForeignKey(e => e.ModelId)
            .OnDelete(DeleteBehavior.Restrict);

        // Optional FK to SparePart (null for Instrument items)
        builder.HasOne(e => e.SparePart)
            .WithMany()
            .HasForeignKey(e => e.SparePartId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
}
