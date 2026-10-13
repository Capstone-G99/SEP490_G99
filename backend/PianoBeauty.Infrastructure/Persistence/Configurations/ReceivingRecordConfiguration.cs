using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class ReceivingRecordConfiguration : IEntityTypeConfiguration<ReceivingRecord>
    {
        public void Configure(EntityTypeBuilder<ReceivingRecord> builder)
        {
            builder.HasKey(e => e.ReceivingRecordId);
            builder.Property(e => e.ReceivingCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.Status).HasMaxLength(30).IsRequired();
            builder.Property(e => e.Notes).HasMaxLength(1000);

            builder.HasIndex(e => e.ReceivingCode).IsUnique();
            builder.HasIndex(e => e.SupplierId);
            builder.HasIndex(e => e.BatchId);
            builder.HasIndex(e => e.WarehouseId);
            builder.HasIndex(e => e.Status);
            builder.HasIndex(e => e.ReceivedDate);
            builder.HasIndex(e => e.RepairTechnicianId);

            builder.HasOne(e => e.Supplier)
                .WithMany()
                .HasForeignKey(e => e.SupplierId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.Batch)
                .WithMany()
                .HasForeignKey(e => e.BatchId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.Warehouse)
                .WithMany()
                .HasForeignKey(e => e.WarehouseId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.CreatedByUser)
                .WithMany()
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(e => e.RepairTechnician)
                .WithMany()
                .HasForeignKey(e => e.RepairTechnicianId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
