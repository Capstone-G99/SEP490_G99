using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class RepairPartConfiguration : IEntityTypeConfiguration<RepairPart>
    {
        public void Configure(EntityTypeBuilder<RepairPart> builder)
        {
            builder.HasKey(e => e.RepairPartId);
            builder.Property(e => e.PartName).HasMaxLength(255).IsRequired();
            builder.Property(e => e.Quantity).HasColumnType("DECIMAL(18,3)");
            builder.Property(e => e.UnitCost).HasColumnType("DECIMAL(18,2)");
            builder.Property(e => e.TotalCost).HasColumnType("DECIMAL(18,2)");

            builder.HasIndex(e => e.RepairDetailId);

            builder
                .HasOne(e => e.RepairDetail)
                .WithMany()
                .HasForeignKey(e => e.RepairDetailId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
