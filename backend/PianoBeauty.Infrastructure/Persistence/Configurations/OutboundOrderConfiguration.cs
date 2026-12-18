using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public class OutboundOrderConfiguration : IEntityTypeConfiguration<OutboundOrder>
{
    public void Configure(EntityTypeBuilder<OutboundOrder> builder)
    {
        builder.HasKey(x => x.OutboundOrderId);
        builder.Property(x => x.OrderCode).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(30).IsRequired();
        builder.Property(x => x.WorkflowData).HasColumnType("longtext");
        builder.HasIndex(x => x.OrderCode).IsUnique();
        builder.HasIndex(x => x.OutboundDate);
        builder
            .HasOne(x => x.Creator)
            .WithMany()
            .HasForeignKey(x => x.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);
        builder
            .HasOne(x => x.AssignedStaff)
            .WithMany()
            .HasForeignKey(x => x.AssignedTo)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class OutboundOrderItemConfiguration : IEntityTypeConfiguration<OutboundOrderItem>
{
    public void Configure(EntityTypeBuilder<OutboundOrderItem> builder)
    {
        builder.HasKey(x => x.OutboundOrderItemId);
        builder.Property(x => x.Status).HasMaxLength(50);
        builder.Property(x => x.Notes).HasMaxLength(500);
        builder.Property(x => x.RepairOrderId);
        builder.HasIndex(x => new { x.OutboundOrderId, x.InstrumentId }).IsUnique();
        builder
            .HasOne(x => x.OutboundOrder)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.OutboundOrderId)
            .OnDelete(DeleteBehavior.Cascade);
        builder
            .HasOne(x => x.Instrument)
            .WithMany()
            .HasForeignKey(x => x.InstrumentId)
            .OnDelete(DeleteBehavior.Restrict);
        builder
            .HasOne(x => x.InventoryTransaction)
            .WithMany()
            .HasForeignKey(x => x.InventoryTransactionId)
            .OnDelete(DeleteBehavior.Restrict);
        builder
            .HasOne(x => x.ReplacedByItem)
            .WithMany()
            .HasForeignKey(x => x.ReplacedByItemId)
            .OnDelete(DeleteBehavior.SetNull);
        builder
            .HasOne(x => x.RepairOrder)
            .WithMany()
            .HasForeignKey(x => x.RepairOrderId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
