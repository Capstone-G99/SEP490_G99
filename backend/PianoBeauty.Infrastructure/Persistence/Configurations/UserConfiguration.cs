using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations
{
    public class UserConfiguration : IEntityTypeConfiguration<User>
    {
        public void Configure(EntityTypeBuilder<User> builder)
        {
            builder.HasKey(e => e.UserId);
            builder.Property(e => e.Username).HasMaxLength(100).IsRequired();
            builder.Property(e => e.Email).HasMaxLength(255);
            builder.Property(e => e.PasswordHash).HasMaxLength(255).IsRequired();
            builder.Property(e => e.FullName).HasMaxLength(255).IsRequired();
            builder.Property(e => e.Phone).HasMaxLength(30);
            builder
                .Property(e => e.FailedLoginAttempts)
                .HasDefaultValue(0)
                .IsRequired();

            builder.HasIndex(e => e.Username).IsUnique();
            builder.HasIndex(e => e.Email).IsUnique();

            builder
                .HasOne(e => e.Role)
                .WithMany()
                .HasForeignKey(e => e.RoleId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
