using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF configuration for <see cref="WarehousePlacementTask"/> (UC-58A).
/// Uses explicit column mapping (no data annotations on the entity) and marks
/// <see cref="WarehousePlacementTask.Status"/> as a concurrency token so two
/// concurrent staff sessions cannot double-complete the same task.
/// </summary>
public sealed class WarehousePlacementTaskConfiguration : IEntityTypeConfiguration<WarehousePlacementTask>
{
    public void Configure(EntityTypeBuilder<WarehousePlacementTask> builder)
    {
        builder.ToTable("warehouse_placement_tasks");

        builder.HasKey(e => e.WarehousePlacementTaskId);
        builder.Property(e => e.WarehousePlacementTaskId).HasColumnName("warehouse_placement_task_id");
        builder.Property(e => e.TaskCode).HasColumnName("task_code").HasMaxLength(50).IsRequired();
        builder.Property(e => e.ReceivingRecordId).HasColumnName("receiving_record_id");
        builder.Property(e => e.AssignedToUserId).HasColumnName("assigned_to_user_id");
        builder.Property(e => e.CreatedByUserId).HasColumnName("created_by_user_id");
        builder.Property(e => e.Status).HasColumnName("status").HasMaxLength(30).IsRequired().IsConcurrencyToken();
        builder.Property(e => e.Notes).HasColumnName("notes").HasMaxLength(1000);
        builder.Property(e => e.StartedAt).HasColumnName("started_at");
        builder.Property(e => e.CompletedAt).HasColumnName("completed_at");
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.UpdatedAt).HasColumnName("updated_at");

        builder.HasIndex(e => e.TaskCode).IsUnique();
        builder.HasIndex(e => e.ReceivingRecordId);
        builder.HasIndex(e => e.AssignedToUserId);
        builder.HasIndex(e => e.Status);

        builder.HasOne(e => e.ReceivingRecord)
            .WithMany()
            .HasForeignKey(e => e.ReceivingRecordId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.AssignedToUser)
            .WithMany()
            .HasForeignKey(e => e.AssignedToUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(e => e.CreatedBy)
            .WithMany()
            .HasForeignKey(e => e.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
