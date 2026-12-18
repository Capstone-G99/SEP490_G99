using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class SparePartNoteItemConfiguration : IEntityTypeConfiguration<SparePartNoteItem>
{
    public void Configure(EntityTypeBuilder<SparePartNoteItem> builder)
    {
        builder.ToTable("SparePartNoteItems");
        builder.HasKey(i => i.SparePartNoteItemId);
        builder.Property(i => i.SparePartNoteItemId).ValueGeneratedOnAdd();

        builder
            .Property(i => i.PartNameSnapshot)
            .IsRequired()
            .HasMaxLength(200);

        builder
            .Property(i => i.UnitSnapshot)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(i => i.Note)
            .HasMaxLength(2000);

        builder.Property(i => i.RecommendedQuantity)
            .IsRequired();

        builder
            .Property(i => i.EstimatedUnitPrice)
            .IsRequired()
            .HasColumnType("decimal(18,2)");

        // FK: SparePartNote (Cascade — xóa Note xóa items)
        builder
            .HasOne(i => i.SparePartNote)
            .WithMany(n => n.Items)
            .HasForeignKey(i => i.SparePartNoteId)
            .OnDelete(DeleteBehavior.Cascade);

        // FK: SparePart (Restrict — không cho xóa SparePart nếu còn trong Note)
        builder
            .HasOne(i => i.SparePart)
            .WithMany()
            .HasForeignKey(i => i.SparePartId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(i => i.SparePartNoteId);
        builder.HasIndex(i => i.SparePartId);
    }
}
