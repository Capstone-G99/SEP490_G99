using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public sealed class PermissionGroupConfiguration : IEntityTypeConfiguration<PermissionGroup>
{
    public void Configure(EntityTypeBuilder<PermissionGroup> builder)
    {
        builder.HasKey(item => item.PermissionGroupId);
        builder.Property(item => item.GroupCode).HasMaxLength(50).IsRequired();
        builder.Property(item => item.GroupName).HasMaxLength(100).IsRequired();
        builder.Property(item => item.Description).HasMaxLength(300);
        builder.HasIndex(item => item.GroupCode).IsUnique();
    }
}
