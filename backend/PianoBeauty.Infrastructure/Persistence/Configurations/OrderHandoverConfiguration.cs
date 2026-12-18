using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Configurations;

public class OrderHandoverConfiguration : IEntityTypeConfiguration<OrderHandover>
{
    public void Configure(EntityTypeBuilder<OrderHandover> builder)
    {
        builder.ToTable("orderhandovers");
        builder.HasKey(x => x.OrderHandoverId);
        builder.Property(x => x.HandoverCode).HasMaxLength(100).IsRequired();
        builder.Property(x => x.CustomerName).HasMaxLength(255).IsRequired();
        builder.Property(x => x.CustomerPhone).HasMaxLength(50);
        builder.Property(x => x.DeliveryAddress).HasMaxLength(500);
        builder.Property(x => x.SalesChannel).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Notes);

        builder.HasIndex(x => x.HandoverCode).IsUnique();
        builder.HasIndex(x => x.Status);

        builder
            .HasOne(x => x.SaleStaff)
            .WithMany()
            .HasForeignKey(x => x.SaleStaffId)
            .OnDelete(DeleteBehavior.Restrict);
        builder
            .HasOne(x => x.OutboundOrder)
            .WithMany()
            .HasForeignKey(x => x.OutboundOrderId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class OrderHandoverItemConfiguration : IEntityTypeConfiguration<OrderHandoverItem>
{
    public void Configure(EntityTypeBuilder<OrderHandoverItem> builder)
    {
        builder.ToTable("orderhandoveritems");
        builder.HasKey(x => x.OrderHandoverItemId);
        builder.Property(x => x.SalePrice).HasPrecision(18, 2);
        builder.Property(x => x.Notes).HasMaxLength(500);

        builder
            .HasOne(x => x.OrderHandover)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.OrderHandoverId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Property(x => x.Quantity).HasDefaultValue(1);
        builder
            .HasOne(x => x.Instrument)
            .WithMany()
            .HasForeignKey(x => x.InstrumentId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);
        builder
            .HasOne(x => x.Accessory)
            .WithMany()
            .HasForeignKey(x => x.AccessoryId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x => x.AccessoryId);
    }
}
