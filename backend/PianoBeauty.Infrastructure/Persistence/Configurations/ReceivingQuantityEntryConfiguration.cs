using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class ReceivingQuantityEntryConfiguration : IEntityTypeConfiguration<ReceivingQuantityEntry>
{
    public void Configure(EntityTypeBuilder<ReceivingQuantityEntry> builder)
    {
        builder.HasKey(e => e.ReceivingQuantityEntryId);
        builder.Property(e => e.ContainerName).HasMaxLength(150).IsRequired();
        builder.Property(e => e.InstrumentName).HasMaxLength(200).IsRequired();
        builder.Property(e => e.Notes).HasMaxLength(1000);
        builder.ToTable(t => t.HasCheckConstraint("CK_ReceivingQuantityEntries_Quantity", "Quantity > 0"));

        builder.HasIndex(e => e.ReceivingRecordId);
        builder.HasIndex(e => e.BatchItemId);
        builder.HasIndex(e => e.LocationId);
        builder.HasIndex(e => new { e.ReceivingRecordId, e.BatchItemId });

        builder.HasOne(e => e.ReceivingRecord)
            .WithMany(r => r.QuantityEntries)
            .HasForeignKey(e => e.ReceivingRecordId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(e => e.BatchItem)
            .WithMany()
            .HasForeignKey(e => e.BatchItemId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(e => e.InstrumentType)
            .WithMany()
            .HasForeignKey(e => e.InstrumentTypeId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(e => e.Model)
            .WithMany()
            .HasForeignKey(e => e.ModelId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(e => e.Location)
            .WithMany()
            .HasForeignKey(e => e.LocationId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(e => e.CreatedByUser)
            .WithMany()
            .HasForeignKey(e => e.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
