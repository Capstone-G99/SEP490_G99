using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class PurchaseProposalItemConfiguration : IEntityTypeConfiguration<PurchaseProposalItem>
{
    public void Configure(EntityTypeBuilder<PurchaseProposalItem> builder)
    {
        builder.HasKey(item => item.PurchaseProposalItemId);
        builder.Property(item => item.NoteSnapshot).HasMaxLength(2000).IsRequired();
        builder.Property(item => item.InstrumentName).HasMaxLength(200).IsRequired();
        builder.Property(item => item.Condition).HasMaxLength(50).IsRequired();
        builder.Property(item => item.PurchasePrice).HasPrecision(18, 2).IsRequired();
        builder.HasIndex(item => item.ModelId);

        builder.HasOne(item => item.PurchaseProposal)
            .WithMany(proposal => proposal.Items)
            .HasForeignKey(item => item.PurchaseProposalId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(item => item.InstrumentType)
            .WithMany()
            .HasForeignKey(item => item.InstrumentTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(item => item.Model)
            .WithMany()
            .HasForeignKey(item => item.ModelId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.ToTable(table => table.HasCheckConstraint(
            "CK_PurchaseProposalItems_RecommendedQuantity",
            "RecommendedQuantity > 0"));
    }
}
