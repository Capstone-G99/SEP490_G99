using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InventoryTransactionConfiguration : IEntityTypeConfiguration<InventoryTransaction>
    {
        public void Configure(EntityTypeBuilder<InventoryTransaction> builder)
        {
            builder.HasKey(e => e.InventoryTransactionId);
            builder.Property(e => e.TransactionType).HasMaxLength(50).IsRequired();
            builder.Property(e => e.ReferenceType).HasMaxLength(50);

            builder.HasIndex(e => e.InstrumentId);
            builder.HasIndex(e => e.TransactionDate);
            builder.HasIndex(e => e.TransactionType);

            builder
                .HasOne(e => e.Instrument)
                .WithMany()
                .HasForeignKey(e => e.InstrumentId)
                .OnDelete(DeleteBehavior.Restrict);
            builder
                .HasOne(e => e.FromLocation)
                .WithMany()
                .HasForeignKey(e => e.FromLocationId)
                .OnDelete(DeleteBehavior.Restrict);
            builder
                .HasOne(e => e.ToLocation)
                .WithMany()
                .HasForeignKey(e => e.ToLocationId)
                .OnDelete(DeleteBehavior.Restrict);
            builder
                .HasOne(e => e.PerformedByUser)
                .WithMany()
                .HasForeignKey(e => e.PerformedBy)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
