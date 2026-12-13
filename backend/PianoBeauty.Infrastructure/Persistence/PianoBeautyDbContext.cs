using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Common.Interfaces;
using System.Text.Json;

namespace PianoBeauty.Infrastructure.Persistence
{
    public class PianoBeautyDbContext : DbContext
    {
        private readonly ICurrentUserService? _currentUser;

        public PianoBeautyDbContext(DbContextOptions<PianoBeautyDbContext> options, ICurrentUserService? currentUser = null)
            : base(options)
        {
            _currentUser = currentUser;
        }

        /// <summary>UC-06: atomically appends actual instrument status transitions with actor/time alongside the state update; reads and unchanged values create no audit entry.</summary>
        public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
        {
            ChangeTracker.DetectChanges();
            foreach (var entry in ChangeTracker.Entries<Instrument>().Where(item => item.State == EntityState.Modified).ToList())
            {
                var status = entry.Property(item => item.Status);
                if (!status.IsModified) continue;
                var stored = await entry.GetDatabaseValuesAsync(cancellationToken);
                var before = stored?.GetValue<string>(nameof(Instrument.Status));
                if (before == null || before == status.CurrentValue) continue;
                var beforeJson = JsonSerializer.Serialize(before);
                var afterJson = JsonSerializer.Serialize(status.CurrentValue);
                if (BusinessAuditEntries.Local.Any(item => Entry(item).State == EntityState.Added
                    && item.EntityType == "Instrument" && item.EntityId == entry.Entity.InstrumentId
                    && item.Action == "StatusChanged" && item.BeforeValue == beforeJson && item.AfterValue == afterJson)) continue;
                BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "Instrument", EntityId = entry.Entity.InstrumentId, Action = "StatusChanged",
                    BeforeValue = beforeJson, AfterValue = afterJson, PerformedBy = _currentUser?.UserId ?? 0,
                    OccurredAt = DateTime.UtcNow
                });
            }
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }

        public DbSet<User> Users { get; set; } = null!;
        public DbSet<PasswordResetRequest> PasswordResetRequests { get; set; } = null!;
        public DbSet<Role> Roles { get; set; } = null!;
        public DbSet<Permission> Permissions { get; set; } = null!;
        public DbSet<PermissionGroup> PermissionGroups { get; set; } = null!;
        public DbSet<RolePermission> RolePermissions { get; set; } = null!;
        public DbSet<InstrumentType> InstrumentTypes { get; set; } = null!;
        public DbSet<Brand> Brands { get; set; } = null!;
        public DbSet<InstrumentModel> InstrumentModels { get; set; } = null!;
        public DbSet<Supplier> Suppliers { get; set; } = null!;
        public DbSet<Instrument> Instruments { get; set; } = null!;
        public DbSet<InstrumentSellingPriceGroup> InstrumentSellingPriceGroups => Set<InstrumentSellingPriceGroup>();
        public DbSet<InstrumentSellingPriceOverride> InstrumentSellingPriceOverrides => Set<InstrumentSellingPriceOverride>();
        public DbSet<WarehouseLocation> WarehouseLocations { get; set; } = null!;
        public DbSet<WarehouseFloorPlan> WarehouseFloorPlans => Set<WarehouseFloorPlan>();
        public DbSet<InventoryTransaction> InventoryTransactions { get; set; } = null!;
        public DbSet<Inspection> Inspections { get; set; } = null!;
        public DbSet<InspectionItem> InspectionItems { get; set; } = null!;
        public DbSet<RepairOrder> RepairOrders { get; set; } = null!;
        public DbSet<RepairDetail> RepairDetails { get; set; } = null!;
        public DbSet<RepairPart> RepairParts { get; set; } = null!;
        public DbSet<SparePart> SpareParts { get; set; } = null!;
        public DbSet<SparePartNote> SparePartNotes { get; set; } = null!;
        public DbSet<SparePartNoteItem> SparePartNoteItems { get; set; } = null!;
        public DbSet<ReceivingRecord> ReceivingRecords { get; set; } = null!;
        public DbSet<ReceivingInstrument> ReceivingInstruments { get; set; } = null!;
        public DbSet<ReceivingQuantityEntry> ReceivingQuantityEntries { get; set; } = null!;
        public DbSet<ReceivingInspection> ReceivingInspections { get; set; } = null!;
        public DbSet<WarehousePlacementTask> WarehousePlacementTasks { get; set; } = null!;
        public DbSet<WarehousePlacementTaskItem> WarehousePlacementTaskItems { get; set; } = null!;
        public DbSet<StockAdjustment> StockAdjustments { get; set; } = null!;
        public DbSet<OutboundOrder> OutboundOrders { get; set; } = null!;
        public DbSet<OutboundOrderPaymentDetails> OutboundOrderPaymentDetails { get; set; } = null!;
        public DbSet<DispatchOrder> DispatchOrders => Set<DispatchOrder>();
        public DbSet<OutboundOrderItem> OutboundOrderItems { get; set; } = null!;
        public DbSet<SalesContract> SalesContracts => Set<SalesContract>();
        public DbSet<SalesContractOriginalPdf> SalesContractOriginalPdfs => Set<SalesContractOriginalPdf>();
        public DbSet<CommercialInvoice> CommercialInvoices => Set<CommercialInvoice>();
        public DbSet<Accessory> Accessories => Set<Accessory>();
        public DbSet<SparePartPurchaseReceipt> SparePartPurchaseReceipts => Set<SparePartPurchaseReceipt>();
        public DbSet<InventoryAuditStockApplication> InventoryAuditStockApplications => Set<InventoryAuditStockApplication>();
        public DbSet<InventoryAuditTask> InventoryAuditTasks => Set<InventoryAuditTask>();
        public DbSet<OrderHandover> OrderHandovers => Set<OrderHandover>();
        public DbSet<OrderHandoverItem> OrderHandoverItems => Set<OrderHandoverItem>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(PianoBeautyDbContext).Assembly);
            BusinessOperationsModel.Configure(modelBuilder);
            SparePartPurchaseSchema.Configure(modelBuilder);
            InventoryAuditStockSchema.Configure(modelBuilder);
            OperationalStateSchema.Configure(modelBuilder);
            InventoryAuditTaskSchema.Configure(modelBuilder);
            WarehouseFloorPlanSchema.Configure(modelBuilder);
            SalesContractOriginalPdfSchema.Configure(modelBuilder);

            modelBuilder.Entity<SalesContract>(entity =>
            {
                entity.ToTable("sales_contracts");
                entity.HasKey(e => e.ContractId);
                entity.Property(e => e.ContractId).HasColumnName("contract_id");
                entity.Property(e => e.ContractNo).HasColumnName("contract_no").HasMaxLength(100).IsRequired();
                entity.Property(e => e.ContractDate).HasColumnName("contract_date");
                entity.Property(e => e.SellerName).HasColumnName("seller_name").HasMaxLength(255);
                entity.Property(e => e.SellerAddress).HasColumnName("seller_address");
                entity.Property(e => e.SellerPhone).HasColumnName("seller_phone").HasMaxLength(50);
                entity.Property(e => e.SellerFax).HasColumnName("seller_fax").HasMaxLength(50);
                entity.Property(e => e.BuyerName).HasColumnName("buyer_name").HasMaxLength(255);
                entity.Property(e => e.BuyerAddress).HasColumnName("buyer_address");
                entity.Property(e => e.BuyerPhone).HasColumnName("buyer_phone").HasMaxLength(50);
                entity.Property(e => e.BuyerTaxCode).HasColumnName("buyer_tax_code").HasMaxLength(50);
                entity.Property(e => e.PortOfLoading).HasColumnName("port_of_loading").HasMaxLength(100);
                entity.Property(e => e.PortOfDischarge).HasColumnName("port_of_discharge").HasMaxLength(100);
                entity.Property(e => e.TermsOfPayment).HasColumnName("terms_of_payment").HasMaxLength(255);
                entity.Property(e => e.DateOfShipment).HasColumnName("date_of_shipment").HasMaxLength(100);
                entity.Property(e => e.TotalUnits).HasColumnName("total_units");
                entity.Property(e => e.TotalAmount).HasColumnName("total_amount").HasPrecision(18, 2);
                entity.Property(e => e.Currency).HasColumnName("currency").HasMaxLength(10);
                entity.Property(e => e.ContainerInfo).HasColumnName("container_info").HasMaxLength(100);
                entity.Property(e => e.Status).HasColumnName("status").HasMaxLength(50);
                entity.Property(e => e.ShortageNotes).HasColumnName("shortage_notes");
                entity.Property(e => e.BankDetails).HasColumnName("bank_details");
                entity.Property(e => e.ItemsJson).HasColumnName("items_json");
                entity.Property(e => e.CreatedAt).HasColumnName("created_at");
                entity.Property(e => e.UpdatedAt).HasColumnName("updated_at");
            });

            modelBuilder.Entity<CommercialInvoice>(entity =>
            {
                entity.ToTable("commercial_invoices");
                entity.HasKey(e => e.InvoiceId);
                entity.Property(e => e.InvoiceId).HasColumnName("invoice_id");
                entity.Property(e => e.InvoiceNo).HasColumnName("invoice_no").HasMaxLength(100).IsRequired();
                entity.Property(e => e.ContractNo).HasColumnName("contract_no").HasMaxLength(100);
                entity.Property(e => e.ContractId).HasColumnName("contract_id");
                entity.Property(e => e.InvoiceDate).HasColumnName("invoice_date");
                entity.Property(e => e.SellerName).HasColumnName("seller_name").HasMaxLength(255);
                entity.Property(e => e.SellerAddress).HasColumnName("seller_address");
                entity.Property(e => e.BuyerName).HasColumnName("buyer_name").HasMaxLength(255);
                entity.Property(e => e.BuyerAddress).HasColumnName("buyer_address");
                entity.Property(e => e.PortOfLoading).HasColumnName("port_of_loading").HasMaxLength(100);
                entity.Property(e => e.PortOfDischarge).HasColumnName("port_of_discharge").HasMaxLength(100);
                entity.Property(e => e.TotalUnits).HasColumnName("total_units");
                entity.Property(e => e.TotalAmount).HasColumnName("total_amount").HasPrecision(18, 2);
                entity.Property(e => e.Currency).HasColumnName("currency").HasMaxLength(10);
                entity.Property(e => e.ReconciliationStatus).HasColumnName("reconciliation_status").HasMaxLength(50);
                entity.Property(e => e.ReconciliationSummary).HasColumnName("reconciliation_summary");
                entity.Property(e => e.Status).HasColumnName("status").HasMaxLength(50);
                entity.Property(e => e.ItemsJson).HasColumnName("items_json");
                entity.Property(e => e.PaymentNoteJson).HasColumnName("payment_note_json");
                entity.Property(e => e.FinalTotalAmount).HasColumnName("final_total_amount").HasPrecision(18, 2);
                entity.Property(e => e.ShortageResolution).HasColumnName("shortage_resolution").HasMaxLength(50);
                entity.Property(e => e.ShortageDeductedAmount).HasColumnName("shortage_deducted_amount").HasPrecision(18, 2);
                entity.Property(e => e.ExchangeRate).HasColumnName("exchange_rate").HasPrecision(18, 4);
                entity.Property(e => e.ReceivingRecordId).HasColumnName("receiving_record_id");
                entity.Property(e => e.ReceivingCode).HasColumnName("receiving_code").HasMaxLength(100);
                entity.Property(e => e.CompensationStatus).HasColumnName("compensation_status").HasMaxLength(50);
                entity.Property(e => e.CompensationNote).HasColumnName("compensation_note");
                entity.Property(e => e.ReceivingRecordJson).HasColumnName("receiving_record_json");
                entity.Property(e => e.CreatedAt).HasColumnName("created_at");
                entity.Property(e => e.UpdatedAt).HasColumnName("updated_at");
            });

            // These legacy purchase-planning tables were physically removed by
            // migrations 20261114153659 and 20261115000100. Keep their CLR
            // classes only so historical migrations compile; they must not be
            // part of the current EF model or be queried at runtime.
            modelBuilder.Ignore<Batch>();
            modelBuilder.Ignore<BatchItem>();
            modelBuilder.Ignore<DiscrepancyReport>();
        }
        public DbSet<SparePartLot> SparePartLots => Set<SparePartLot>();
        public DbSet<RepairMaterialAllocation> RepairMaterialAllocations => Set<RepairMaterialAllocation>();
        public DbSet<SparePartIssue> SparePartIssues => Set<SparePartIssue>();
        public DbSet<SparePartIssueItem> SparePartIssueItems => Set<SparePartIssueItem>();
        public DbSet<SparePartIssueAllocation> SparePartIssueAllocations => Set<SparePartIssueAllocation>();
        public DbSet<WarrantyRepairTicket> WarrantyRepairTickets => Set<WarrantyRepairTicket>();
        public DbSet<InstrumentAssessment> InstrumentAssessments => Set<InstrumentAssessment>();
        public DbSet<MoneySource> MoneySources => Set<MoneySource>();
        public DbSet<SalarySetting> SalarySettings => Set<SalarySetting>();
        public DbSet<PayrollEntry> PayrollEntries => Set<PayrollEntry>();
        public DbSet<CashEntry> CashEntries => Set<CashEntry>();
        public DbSet<CustomerReturn> CustomerReturns => Set<CustomerReturn>();
        public DbSet<StocktakeSession> StocktakeSessions => Set<StocktakeSession>();
        public DbSet<StocktakeLine> StocktakeLines => Set<StocktakeLine>();
        public DbSet<BusinessAuditEntry> BusinessAuditEntries => Set<BusinessAuditEntry>();
        public DbSet<OperationalState> OperationalStates => Set<OperationalState>();
    }
}
