using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF configuration for <see cref="WarehousePlacementTaskItem"/> (UC-58A).
/// Explicit column mapping, no data annotations. The item status is a
/// concurrency token so a double confirmation of the same placement cannot
/// silently overwrite the first one.
/// </summary>
public sealed class WarehousePlacementTaskItemConfiguration : IEntityTypeConfiguration<WarehousePlacementTaskItem>
{
    public void Configure(EntityTypeBuilder<WarehousePlacementTaskItem> builder)
    {
        builder.ToTable("warehouse_placement_task_items");

        builder.HasKey(e => e.WarehousePlacementTaskItemId);
        builder.Property(e => e.WarehousePlacementTaskItemId).HasColumnName("warehouse_placement_task_item_id");
        builder.Property(e => e.WarehousePlacementTaskId).HasColumnName("warehouse_placement_task_id");
        builder.Property(e => e.ReceivingInstrumentId).HasColumnName("receiving_instrument_id");
        builder.Property(e => e.TargetLocationId).HasColumnName("target_location_id");
        builder.Property(e => e.Status).HasColumnName("status").HasMaxLength(30).IsRequired().IsConcurrencyToken();
        builder.Property(e => e.CompletedByUserId).HasColumnName("completed_by_user_id");
        builder.Property(e => e.CompletedAt).HasColumnName("completed_at");
        builder.Property(e => e.Note).HasColumnName("note").HasMaxLength(500);
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.UpdatedAt).HasColumnName("updated_at");

        builder.HasIndex(e => e.WarehousePlacementTaskId);
        builder.HasIndex(e => e.ReceivingInstrumentId);
        builder.HasIndex(e => e.TargetLocationId);

        builder.HasOne(e => e.Task)
            .WithMany(t => t.Items)
            .HasForeignKey(e => e.WarehousePlacementTaskId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.ReceivingInstrument)
            .WithMany()
            .HasForeignKey(e => e.ReceivingInstrumentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.TargetLocation)
            .WithMany()
            .HasForeignKey(e => e.TargetLocationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(e => e.CompletedByUser)
            .WithMany()
            .HasForeignKey(e => e.CompletedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
