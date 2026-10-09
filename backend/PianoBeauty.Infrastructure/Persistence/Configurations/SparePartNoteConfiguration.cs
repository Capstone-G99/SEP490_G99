using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class SparePartNoteConfiguration : IEntityTypeConfiguration<SparePartNote>
{
    public void Configure(EntityTypeBuilder<SparePartNote> builder)
    {
        builder.ToTable("SparePartNotes");
        builder.HasKey(n => n.SparePartNoteId);
        builder.Property(n => n.SparePartNoteId).ValueGeneratedOnAdd();

        builder.Property(n => n.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(n => n.Description)
            .HasMaxLength(2000);

        builder.Property(n => n.Status)
            .IsRequired()
            .HasMaxLength(50)
            .HasDefaultValue("Draft");

        builder.Property(n => n.ConvertedToProposalId).IsRequired(false);

        // FK: Warehouse (Restrict — không cho xóa kho nếu còn Note)
        builder.HasOne(n => n.Warehouse)
            .WithMany()
            .HasForeignKey(n => n.WarehouseId)
            .OnDelete(DeleteBehavior.Restrict);

        // FK: User (Restrict)
        builder.HasOne(n => n.Creator)
            .WithMany()
            .HasForeignKey(n => n.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);

        // FK: Supplier (optional, Restrict)
        builder.HasOne(n => n.PreferredSupplier)
            .WithMany()
            .HasForeignKey(n => n.PreferredSupplierId)
            .OnDelete(DeleteBehavior.Restrict);

        // FK: PurchaseProposal (optional, Restrict — Note chỉ tham chiếu, không sở hữu)
        builder.HasOne(n => n.ConvertedToProposal)
            .WithMany()
            .HasForeignKey(n => n.ConvertedToProposalId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(n => n.Status);
        builder.HasIndex(n => n.WarehouseId);
        builder.HasIndex(n => n.CreatedBy);
        builder.HasIndex(n => n.ConvertedToProposalId);
    }
}