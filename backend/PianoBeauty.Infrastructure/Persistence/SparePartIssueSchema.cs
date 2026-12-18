using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

internal static class SparePartIssueSchema
{
    public static void Configure(ModelBuilder model)
    {
        model.Entity<WarrantyRepairTicket>(b =>
        {
            b.Property(x => x.WarrantyRepairTicketId).HasMaxLength(32);
            b.Property(x => x.TicketCode).HasMaxLength(40);
            b.Property(x => x.IssueDescription).HasMaxLength(2000);
            b.Property(x => x.Status).HasMaxLength(20);
            b.Property(x => x.Result).HasMaxLength(20);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.HasIndex(x => x.TicketCode).IsUnique();
            b.HasIndex(x => new { x.OutboundOrderItemId, x.Status });
            b
                .HasOne(x => x.OutboundOrderItem)
                .WithMany()
                .HasForeignKey(x => x.OutboundOrderItemId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.Technician)
                .WithMany()
                .HasForeignKey(x => x.TechnicianId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.RequestedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<SparePartIssue>(b =>
        {
            b.Property(x => x.SparePartIssueId).HasMaxLength(32);
            b.Property(x => x.SlipCode).HasMaxLength(55);
            b.Property(x => x.Source).HasMaxLength(20);
            b.Property(x => x.Status).HasMaxLength(20);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.HasIndex(x => x.SlipCode).IsUnique();
            b.HasIndex(x => x.RepairDetailId).IsUnique();
            b
                .HasOne<RepairDetail>()
                .WithMany()
                .HasForeignKey(x => x.RepairDetailId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<DispatchOrder>()
                .WithMany()
                .HasForeignKey(x => x.DispatchOrderId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<WarrantyRepairTicket>()
                .WithOne(x => x.Issue)
                .HasForeignKey<SparePartIssue>(x => x.WarrantyRepairTicketId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.CreatedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.IssuedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.TechnicianId)
                .OnDelete(DeleteBehavior.Restrict);
            b.ToTable("SparePartIssues", t => t.HasCheckConstraint("CK_SparePartIssues_Source",
                "(Source = 'Workshop' AND RepairDetailId IS NOT NULL AND DispatchOrderId IS NULL AND WarrantyRepairTicketId IS NULL) OR " +
                "(Source = 'OnSite' AND RepairDetailId IS NULL AND DispatchOrderId IS NOT NULL AND WarrantyRepairTicketId IS NULL) OR " +
                "(Source = 'Warranty' AND RepairDetailId IS NULL AND DispatchOrderId IS NULL AND WarrantyRepairTicketId IS NOT NULL)"));
        });
        model.Entity<SparePartIssueItem>(b =>
        {
            b.Property(x => x.RequestedQuantity).HasPrecision(18, 2);
            b
                .HasOne(x => x.Issue)
                .WithMany(x => x.Items)
                .HasForeignKey(x => x.SparePartIssueId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.SparePart)
                .WithMany()
                .HasForeignKey(x => x.SparePartId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<RepairPart>()
                .WithMany()
                .HasForeignKey(x => x.RepairPartId)
                .OnDelete(DeleteBehavior.Restrict);
            b.HasIndex(x => x.RepairPartId).IsUnique();
        });
        model.Entity<SparePartIssueAllocation>(b =>
        {
            b.ToTable("SparePartIssueAllocations");
            b.HasKey(x => x.RepairMaterialAllocationId);
            b
                .Property(x => x.RepairMaterialAllocationId)
                .HasColumnName("SparePartIssueAllocationId");
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.Property(x => x.UnitCost).HasPrecision(18, 2);
            b.HasDiscriminator<string>("AllocationSource")
                .HasValue<SparePartIssueAllocation>("Issue")
                .HasValue<RepairMaterialAllocation>("Workshop");
            b.Property<string>("AllocationSource").HasMaxLength(12);
            b
                .HasOne(x => x.IssueItem)
                .WithMany(x => x.Allocations)
                .HasForeignKey(x => x.SparePartIssueItemId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.Lot)
                .WithMany()
                .HasForeignKey(x => x.SparePartLotId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
