using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class RepairAssignmentConfiguration : IEntityTypeConfiguration<RepairAssignment>, IEntityTypeConfiguration<RepairAssignmentItem>
{
    public void Configure(EntityTypeBuilder<RepairAssignment> builder)
    {
        builder.ToTable("RepairAssignments");
        builder.HasKey(x => x.RepairAssignmentId);
        builder.Property(x => x.OverdueReason).HasMaxLength(1000);
    }

    public void Configure(EntityTypeBuilder<RepairAssignmentItem> builder)
    {
        builder.ToTable("RepairAssignmentItems");
        builder.HasKey(x => x.RepairOrderId);
        builder.Property(x => x.RepairOrderId).ValueGeneratedNever();
        builder
            .HasOne(x => x.RepairOrder)
            .WithOne(x => x.AssignmentItem)
            .HasForeignKey<RepairAssignmentItem>(x => x.RepairOrderId)
                .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(x => x.RepairAssignmentId).HasDatabaseName("ix_repair_assignment");
        builder
            .HasOne(x => x.Assignment)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.RepairAssignmentId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
