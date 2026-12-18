using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class RoleConfiguration : IEntityTypeConfiguration<Role>
    {
        public void Configure(EntityTypeBuilder<Role> builder)
        {
            builder.HasKey(e => e.RoleId);
            builder.Property(e => e.RoleCode).HasMaxLength(50).IsRequired();
            builder.Property(e => e.RoleName).HasMaxLength(100).IsRequired();
            builder.Property(e => e.Description).HasMaxLength(500);

            builder.HasIndex(e => e.RoleCode).IsUnique();
            builder.HasIndex(e => e.RoleName).IsUnique();
        }
    }
}
