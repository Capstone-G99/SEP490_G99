using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

internal static class BusinessOperationsModel
{
    public static void Configure(ModelBuilder model)
    {
        OutboundOrderPaymentSchema.Configure(model);
        model.Entity<DispatchOrder>(b =>
        {
            b.HasKey(x => x.DispatchOrderId);
            b.Property(x => x.Status).HasMaxLength(30);
            b.Property(x => x.PaymentStatus).HasMaxLength(30);
            b.Property(x => x.DepositAmount).HasPrecision(18, 2);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b
                .HasOne(x => x.OutboundOrder)
                .WithOne(x => x.DispatchOrder)
                .HasForeignKey<DispatchOrder>(x => x.OutboundOrderId)
                    .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.ReturnReceivingRecord)
                .WithMany()
                .HasForeignKey(x => x.ReturnReceivingRecordId)
                .OnDelete(DeleteBehavior.Restrict);
            b.HasIndex(x => x.ReturnReceivingRecordId).IsUnique();
        });
        model
            .Entity<OutboundOrderItem>()
            .Property(x => x.IssuedCondition)
            .HasMaxLength(50);
        InstrumentSellingPriceSchema.Configure(model);
        model.Ignore<InstrumentPriceVersion>();
        model.Entity<Instrument>().Ignore(x => x.PriceVersion);
        model.Entity<SparePartLot>(b =>
        {
            b.HasKey(x => x.SparePartLotId);
            b.Property(x => x.ContainerName).HasMaxLength(200);
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.Property(x => x.RemainingQuantity).IsConcurrencyToken();
            b.HasIndex(x => new { x.SparePartId, x.UnitCost });
            b
                .HasOne(x => x.SparePart)
                .WithMany()
                .HasForeignKey(x => x.SparePartId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.ReceivingQuantityEntry)
                .WithMany()
                .HasForeignKey(x => x.ReceivingQuantityEntryId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<WarehouseLocation>()
                .WithMany()
                .HasForeignKey(x => x.LocationId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        SparePartIssueSchema.Configure(model);
        model.Entity<RepairMaterialAllocation>(b =>
        {
            b
                .HasOne(x => x.RepairPart)
                .WithMany()
                .HasForeignKey(x => x.RepairPartId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<InstrumentAssessment>(b =>
        {
            b.HasKey(x => x.InstrumentAssessmentId);
            b.Property(x => x.Reason).HasMaxLength(2000);
            b.Property(x => x.Status).HasMaxLength(30).IsConcurrencyToken();
            b
                .HasOne(x => x.Instrument)
                .WithMany()
                .HasForeignKey(x => x.InstrumentId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<RepairOrder>()
                .WithMany()
                .HasForeignKey(x => x.RepairOrderId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<MoneySource>(b => { b.HasKey(x => x.MoneySourceId); b.Property(x => x.Name).HasMaxLength(150); b.Property(x => x.Type).HasMaxLength(30); b.HasIndex(x => x.Name).IsUnique(); });
        model.Entity<SalarySetting>(b =>
        {
            b.HasKey(x => x.SalarySettingId);
            b.HasIndex(x => new { x.UserId, x.EffectiveFrom }).IsUnique();
            b
                .HasOne(x => x.User)
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<PayrollEntry>(b =>
        {
            b.HasKey(x => x.PayrollEntryId);
            b.HasIndex(x => new { x.UserId, x.Year, x.Month }).IsUnique();
            b.Property(x => x.Revision).IsConcurrencyToken();
            b.Property(x => x.SalesChannel).HasMaxLength(30);
            b
                .HasOne(x => x.User)
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<CashEntry>(b =>
        {
            b.HasKey(x => x.CashEntryId);
            b.Property(x => x.RequestKey).HasMaxLength(100);
            b.HasIndex(x => x.RequestKey).IsUnique();
            b.Property(x => x.Direction).HasMaxLength(10);
            b.Property(x => x.Category).HasMaxLength(50);
            b.Property(x => x.SalesChannel).HasMaxLength(30);
            b.Property(x => x.Notes).HasMaxLength(2000);
            b
                .HasOne(x => x.MoneySource)
                .WithMany()
                .HasForeignKey(x => x.MoneySourceId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.Order)
                .WithMany()
                .HasForeignKey(x => x.OutboundOrderId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne(x => x.Payroll)
                .WithMany()
                .HasForeignKey(x => x.PayrollEntryId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<CustomerReturn>(b =>
        {
            b.HasKey(x => x.CustomerReturnId);
            b.HasIndex(x => x.OutboundOrderItemId).IsUnique();
            b.Property(x => x.RequestKey).HasMaxLength(100);
            b.HasIndex(x => x.RequestKey).IsUnique();
            b.Property(x => x.Reason).HasMaxLength(2000);
            b.Property(x => x.Status).HasMaxLength(30).IsConcurrencyToken();
            b
                .HasOne(x => x.Item)
                .WithMany()
                .HasForeignKey(x => x.OutboundOrderItemId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<WarehouseLocation>()
                .WithMany()
                .HasForeignKey(x => x.LocationId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<StocktakeSession>(b =>
        {
            b.HasKey(x => x.StocktakeSessionId);
            b.Property(x => x.Title).HasMaxLength(200);
            b.Property(x => x.Status).HasMaxLength(30).IsConcurrencyToken();
            b
                .HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.AssignedTo)
                .OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<StocktakeLine>(b =>
        {
            b.HasKey(x => x.StocktakeLineId);
            b
                .HasOne(x => x.Session)
                .WithMany(x => x.Lines)
                .HasForeignKey(x => x.StocktakeSessionId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<Instrument>()
                .WithMany()
                .HasForeignKey(x => x.InstrumentId)
                .OnDelete(DeleteBehavior.Restrict);
            b
                .HasOne<SparePartLot>()
                .WithMany()
                .HasForeignKey(x => x.SparePartLotId)
                .OnDelete(DeleteBehavior.Restrict);
            b.Property(x => x.Notes).HasMaxLength(2000);
            b.Property(x => x.SnapshotStatus).HasMaxLength(50);
            b.Property(x => x.SnapshotCondition).HasMaxLength(50);
        });
        model.Entity<BusinessAuditEntry>(b =>
        {
            b.HasKey(x => x.BusinessAuditEntryId);
            b.Property(x => x.EntityType).HasMaxLength(50);
            b.Property(x => x.Action).HasMaxLength(50);
            b.Property(x => x.BeforeValue).HasMaxLength(2000);
            b.Property(x => x.AfterValue).HasMaxLength(2000);
            b.HasIndex(x => new { x.EntityType, x.EntityId, x.OccurredAt });
        });
        model
            .Entity<OutboundOrder>()
            .Property(x => x.SalesChannel)
            .HasMaxLength(30);
        model
            .Entity<OutboundOrder>()
            .Property(x => x.Revision)
            .IsConcurrencyToken();
        model.Entity<Instrument>().Property(x => x.UpdatedAt).IsConcurrencyToken();
        model
            .Entity<Instrument>()
            .Property(x => x.CostBasisAdjustment)
            .HasPrecision(28, 2);
        model
            .Entity<ReceivingRecord>()
            .Property(x => x.Status)
            .IsConcurrencyToken();
        model.Entity<SparePart>().Property(x => x.UpdatedAt).IsConcurrencyToken();
        model
            .Entity<SparePart>()
            .Property(x => x.StockQuantity)
            .IsConcurrencyToken();
        model.Entity<RepairOrder>().Property(x => x.UpdatedAt).IsConcurrencyToken();
        model
            .Entity<RepairOrder>()
            .Property(x => x.IsMaterialsIssued)
            .IsConcurrencyToken();
        model
            .Entity<ReceivingQuantityEntry>()
            .Property(x => x.PurchaseUnitPrice)
            .HasPrecision(18, 2);
        var businessTypes = new[] { typeof(SparePartLot), typeof(SparePartIssueAllocation),
            typeof(InstrumentAssessment), typeof(SalarySetting), typeof(PayrollEntry), typeof(CashEntry), typeof(OutboundOrderItem) };
        foreach (var type in model.Model.GetEntityTypes().Where(t => businessTypes.Contains(t.ClrType)))
        {
            foreach (var property in type
                .GetProperties()
                .Where(p => p.ClrType == typeof(decimal) || p.ClrType == typeof(decimal?)))
            {
                if (property.GetPrecision() is null && property.GetColumnType() is null)
                {
                    property.SetPrecision(18);
                    property.SetScale(2);
                }
            }
        }
    }
}
