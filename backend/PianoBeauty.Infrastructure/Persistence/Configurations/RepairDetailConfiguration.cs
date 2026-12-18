using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class RepairDetailConfiguration : IEntityTypeConfiguration<RepairDetail>
    {
        public void Configure(EntityTypeBuilder<RepairDetail> builder)
        {
            builder.HasKey(e => e.RepairDetailId);
            builder.Property(e => e.RepairType).HasMaxLength(100);
            builder.Property(e => e.Status).HasMaxLength(50).IsRequired();

            builder.HasIndex(e => e.RepairOrderId);

            builder
                .HasOne(e => e.RepairOrder)
                .WithMany()
                .HasForeignKey(e => e.RepairOrderId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
