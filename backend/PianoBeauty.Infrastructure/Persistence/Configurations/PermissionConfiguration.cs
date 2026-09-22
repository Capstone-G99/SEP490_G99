using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class PermissionConfiguration : IEntityTypeConfiguration<Permission>
    {
        public void Configure(EntityTypeBuilder<Permission> builder)
    {
            builder.HasKey(e => e.PermissionId);
            builder.Property(e => e.PermissionCode).HasMaxLength(100).IsRequired();
            builder.Property(e => e.PermissionName).HasMaxLength(150).IsRequired();
            builder.Property(e => e.Description).HasMaxLength(500);

            builder.HasIndex(e => e.PermissionCode).IsUnique();
        }
    }
}

