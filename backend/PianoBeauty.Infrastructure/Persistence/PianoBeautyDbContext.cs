using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence
{
    public class PianoBeautyDbContext : DbContext
    {
        public PianoBeautyDbContext(DbContextOptions<PianoBeautyDbContext> options)
            : base(options)
        {
        }

        public DbSet<User> Users { get; set; } = null!;
        public DbSet<PasswordResetRequest> PasswordResetRequests { get; set; } = null!;
        public DbSet<Role> Roles { get; set; } = null!;
        public DbSet<Permission> Permissions { get; set; } = null!;
        public DbSet<RolePermission> RolePermissions { get; set; } = null!;
        public DbSet<InstrumentType> InstrumentTypes { get; set; } = null!;
        public DbSet<Brand> Brands { get; set; } = null!;
        public DbSet<InstrumentModel> InstrumentModels { get; set; } = null!;
        public DbSet<PurchaseProposal> PurchaseProposals { get; set; } = null!;
        public DbSet<PurchaseProposalItem> PurchaseProposalItems { get; set; } = null!;
        public DbSet<PurchaseProposalSparePartItem> PurchaseProposalSparePartItems { get; set; } = null!;
        public DbSet<Supplier> Suppliers { get; set; } = null!;
        public DbSet<Batch> Batches { get; set; } = null!;
        public DbSet<BatchItem> BatchItems { get; set; } = null!;
        public DbSet<DiscrepancyReport> DiscrepancyReports { get; set; } = null!;
        public DbSet<Instrument> Instruments { get; set; } = null!;
        public DbSet<InstrumentSellingPriceGroup> InstrumentSellingPriceGroups { get; set; } = null!;
        public DbSet<WarehouseLocation> WarehouseLocations { get; set; } = null!;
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
        public DbSet<StockAdjustment> StockAdjustments { get; set; } = null!;
        public DbSet<OutboundOrder> OutboundOrders { get; set; } = null!;
        public DbSet<DispatchOrder> DispatchOrders => Set<DispatchOrder>();
        public DbSet<OutboundOrderItem> OutboundOrderItems { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            modelBuilder.ApplyConfigurationsFromAssembly(typeof(PianoBeautyDbContext).Assembly);
            BusinessOperationsModel.Configure(modelBuilder);
        }
        public DbSet<InstrumentPriceVersion> InstrumentPriceVersions => Set<InstrumentPriceVersion>();
        public DbSet<SparePartLot> SparePartLots => Set<SparePartLot>();
        public DbSet<RepairMaterialAllocation> RepairMaterialAllocations => Set<RepairMaterialAllocation>();
        public DbSet<InstrumentAssessment> InstrumentAssessments => Set<InstrumentAssessment>();
        public DbSet<MoneySource> MoneySources => Set<MoneySource>();
        public DbSet<SalarySetting> SalarySettings => Set<SalarySetting>();
        public DbSet<PayrollEntry> PayrollEntries => Set<PayrollEntry>();
        public DbSet<CashEntry> CashEntries => Set<CashEntry>();
        public DbSet<CustomerReturn> CustomerReturns => Set<CustomerReturn>();
        public DbSet<StocktakeSession> StocktakeSessions => Set<StocktakeSession>();
        public DbSet<StocktakeLine> StocktakeLines => Set<StocktakeLine>();
        public DbSet<BusinessAuditEntry> BusinessAuditEntries => Set<BusinessAuditEntry>();
    }
}
