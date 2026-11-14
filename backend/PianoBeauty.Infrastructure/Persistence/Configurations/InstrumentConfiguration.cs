using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InstrumentConfiguration : IEntityTypeConfiguration<Instrument>
    {
        public void Configure(EntityTypeBuilder<Instrument> builder)
    {
            builder.HasKey(e => e.InstrumentId);
            builder.Property(e => e.InventoryNumber).HasMaxLength(50).IsRequired();
            builder.Property(e => e.SerialNumber).HasMaxLength(100);
            builder.Property(e => e.Color).HasMaxLength(100);
            builder.Property(e => e.Size).HasMaxLength(50);
            builder.Property(e => e.Condition).HasMaxLength(50).IsRequired();
            // Status decides whether an instrument may be reserved for an outbound
            // order. Including it in the UPDATE predicate prevents two concurrent
            // sales requests from reserving the same instrument.
            builder.Property(e => e.Status).HasMaxLength(50).IsRequired().IsConcurrencyToken();

            builder.Property(e => e.PurchasePrice).HasColumnType("DECIMAL(18,2)");
            builder.Property(e => e.CurrentCostPrice).HasColumnType("DECIMAL(18,2)");

            builder.HasIndex(e => e.InventoryNumber).IsUnique();
            builder.HasIndex(e => e.SerialNumber);
            builder.HasIndex(e => e.Status);
            builder.HasIndex(e => e.Condition);
            builder.HasIndex(e => e.ModelId);
            builder.HasIndex(e => e.BatchId);
            builder.HasIndex(e => e.InstrumentTypeId);
            builder.HasIndex(e => e.LocationId);

            builder.HasOne(e => e.Batch).WithMany(b => b.Instruments).HasForeignKey(e => e.BatchId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(e => e.InstrumentType).WithMany().HasForeignKey(e => e.InstrumentTypeId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(e => e.Model).WithMany().HasForeignKey(e => e.ModelId).OnDelete(DeleteBehavior.Restrict);
            builder.HasOne(e => e.Location).WithMany().HasForeignKey(e => e.LocationId).OnDelete(DeleteBehavior.Restrict);
        }
    }
}

