using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class InspectionItemConfiguration : IEntityTypeConfiguration<InspectionItem>
    {
        public void Configure(EntityTypeBuilder<InspectionItem> builder)
        {
            builder.HasKey(e => e.InspectionItemId);
            builder.Property(e => e.Criterion).HasMaxLength(255).IsRequired();
            builder.Property(e => e.Result).HasMaxLength(30).IsRequired();

            builder
                .HasOne(e => e.Inspection)
                .WithMany(e => e.Items)
                .HasForeignKey(e => e.InspectionId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
