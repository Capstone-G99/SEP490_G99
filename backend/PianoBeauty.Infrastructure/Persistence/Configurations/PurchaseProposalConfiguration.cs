using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class PurchaseProposalConfiguration : IEntityTypeConfiguration<PurchaseProposal>
{
    public void Configure(EntityTypeBuilder<PurchaseProposal> builder)
    {
        builder.HasKey(item => item.PurchaseProposalId);
        builder.Property(item => item.ProposalCode).HasMaxLength(50).IsRequired();
        builder.Property(item => item.Title).HasMaxLength(200).IsRequired();
        builder.Property(item => item.Description).HasMaxLength(2000);
        builder.Property(item => item.Status).HasMaxLength(30).IsRequired();
        builder.Property(item => item.RejectionReason).HasMaxLength(1000);

        builder.HasIndex(item => item.ProposalCode).IsUnique();
        builder.HasIndex(item => item.Status);
        builder.HasIndex(item => item.CreatedAt);

        builder.HasOne(item => item.Warehouse)
            .WithMany()
            .HasForeignKey(item => item.WarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(item => item.CreatedByUser)
            .WithMany()
            .HasForeignKey(item => item.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(item => item.ReviewedByUser)
            .WithMany()
            .HasForeignKey(item => item.ReviewedBy)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
