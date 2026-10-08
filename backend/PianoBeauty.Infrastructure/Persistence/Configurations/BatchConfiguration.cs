using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class BatchConfiguration : IEntityTypeConfiguration<Batch>
    {
        public void Configure(EntityTypeBuilder<Batch> builder)
    {
            builder.HasKey(e => e.BatchId);
            builder.Property(e => e.BatchCode).HasMaxLength(100).IsRequired();
            builder.Property(e => e.Source).HasMaxLength(100);

            builder.HasIndex(e => e.BatchCode).IsUnique();
            builder.HasIndex(e => e.SupplierId);
            builder.HasIndex(e => e.PurchaseProposalId).IsUnique();
            builder.HasIndex(e => e.ParentBatchId);

            builder.HasOne(e => e.Supplier)
                .WithMany()
                .HasForeignKey(e => e.SupplierId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.Warehouse)
                .WithMany()
                .HasForeignKey(e => e.WarehouseId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.PurchaseProposal)
                .WithMany(e => e.PurchaseOrders)
                .HasForeignKey(e => e.PurchaseProposalId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.ParentBatch)
                .WithMany(e => e.SupplementalBatches)
                .HasForeignKey(e => e.ParentBatchId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasMany(e => e.BatchItems)
                .WithOne(e => e.Batch)
                .HasForeignKey(e => e.BatchId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}

