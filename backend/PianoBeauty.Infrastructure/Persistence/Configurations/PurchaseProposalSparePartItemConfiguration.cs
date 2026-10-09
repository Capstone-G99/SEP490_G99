using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class PurchaseProposalSparePartItemConfiguration
    : IEntityTypeConfiguration<PurchaseProposalSparePartItem>
{
    public void Configure(EntityTypeBuilder<PurchaseProposalSparePartItem> builder)
    {
        builder.HasKey(item => item.PurchaseProposalSparePartItemId);

        builder.Property(item => item.PartName)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(item => item.Category)
            .HasMaxLength(100);

        builder.Property(item => item.Unit)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(item => item.PurchasePrice)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(item => item.NoteSnapshot)
            .HasMaxLength(2000)
            .IsRequired();

        // Unique constraint: PartName + PurchaseProposalId (prevent duplicate lines)
        builder.HasIndex(item => new { item.PurchaseProposalId, item.PartName })
            .IsUnique();

        builder.HasOne(item => item.PurchaseProposal)
            .WithMany(proposal => proposal.SparePartItems)
            .HasForeignKey(item => item.PurchaseProposalId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(item => item.SparePart)
            .WithMany(sp => sp.PurchaseProposalItems)
            .HasForeignKey(item => item.SparePartId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.ToTable(table => table.HasCheckConstraint(
            "CK_PurchaseProposalSparePartItems_RecommendedQuantity",
            "RecommendedQuantity > 0"));
    }
}
