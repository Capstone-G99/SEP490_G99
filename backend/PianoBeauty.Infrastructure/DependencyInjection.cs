using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Identity;
using PianoBeauty.Infrastructure.Identity.Authorization;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;
using PianoBeauty.Infrastructure.Email;

namespace PianoBeauty.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
        services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();

        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IPasswordResetRequestRepository, PasswordResetRequestRepository>();
        services.AddScoped<IInspectionRepository, InspectionRepository>();
        services.AddScoped<IInspectionItemRepository, InspectionItemRepository>();
        services.AddScoped<IRepairOrderRepository, RepairOrderRepository>();
        services.AddScoped<IRepairDetailRepository, RepairDetailRepository>();
        services.AddScoped<IRepairPartRepository, RepairPartRepository>();
        services.AddScoped<IRepairableReportRepository, RepairableReportRepository>();
        services.AddScoped<IOutboundSelectionRepository, OutboundSelectionRepository>();
        services.AddScoped<IDispatchOrderRepository, DispatchOrderRepository>();
        services.AddScoped<IRepairAccessRepository, RepairAccessRepository>();
        services.AddScoped<IRepairAssignmentRepository, RepairAssignmentRepository>();
        services.AddScoped<IRoleRepository, RoleRepository>();
        services.AddScoped<IPermissionRepository, PermissionRepository>();
        services.AddScoped<IPasswordHasher, BCryptPasswordHasher>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        services.AddScoped<IEmailService, SmtpEmailService>();

        // Repositories
        services.AddScoped<IBrandRepository, BrandRepository>();
        services.AddScoped<IInstrumentTypeRepository, InstrumentTypeRepository>();
        services.AddScoped<IInstrumentModelRepository, InstrumentModelRepository>();
        services.AddSingleton<PianoBeauty.Application.Features.Addresses.IAddressRepository, AddressGeocodingService>();
        services.AddScoped<WarehouseTransferTaskStore>();
        services.AddScoped<InventoryAuditStore>();
        services.AddScoped<IInventoryAuditTaskRepository, InventoryAuditTaskRepository>();
        services.AddScoped<IRepairHistoryRepository, RepairHistoryReader>();
        services.AddScoped<IInboundFileRepository, InboundFileRepository>();
        services.AddScoped<PianoBeauty.Application.Features.Receiving.Queries.IExchangeRateRepository, ExchangeRateRepository>();
        services.AddScoped<IAccountingRepository, AccountingRepository>();
        services.AddScoped<IInstrumentSellingPricesRepository, InstrumentSellingPricesRepository>();
        services.AddScoped<IPermissionGroupsRepository, PermissionGroupsRepository>();
        services.AddScoped<IReportsRepository, ReportsRepository>();
        services.AddScoped<ISparePartPurchasesRepository, SparePartPurchasesRepository>();
        services.AddScoped<IWarehouseFloorPlanRepository, WarehouseFloorPlanRepository>();
        services.AddScoped<IWarehouseLocationMaintenanceRepository, WarehouseLocationMaintenanceRepository>();
        services.AddScoped<IWarehouseTransferTasksRepository, WarehouseTransferTasksRepository>();
        services.AddScoped<IBusinessInventoryRepository, BusinessInventoryRepository>();
        services.AddScoped<IInstrumentGroupRepository, InstrumentGroupRepository>();
        services.AddScoped<IInstrumentRepository, InstrumentRepository>();
        services.AddScoped<IWarehouseLocationRepository, WarehouseLocationRepository>();
        services.AddScoped<ISupplierRepository, SupplierRepository>();
        services.AddScoped<IWarehouseRepository, WarehouseRepository>();
        services.AddScoped<IBatchRepository, BatchRepository>();
        services.AddScoped<IInvoiceReceiptRepository, InvoiceReceiptRepository>();
        services.AddScoped<IInboundDocumentRepository, InboundDocumentRepository>();
        services.AddScoped<IContractPdfStorage, ContractPdfStorage>();
        services.AddScoped<IInvoiceFileStorage, InvoiceFileStorage>();
        services.AddScoped<IReceivingRecordRepository, ReceivingRecordRepository>();
        services.AddScoped<IReceivingInstrumentRepository, ReceivingInstrumentRepository>();
        services.AddScoped<IReceivingQuantityEntryRepository, ReceivingQuantityEntryRepository>();
        services.AddScoped<IReceivingInspectionRepository, ReceivingInspectionRepository>();
        services.AddScoped<IDiscrepancyReportRepository, DiscrepancyReportRepository>();
        services.AddScoped<IInventoryTransactionRepository, InventoryTransactionRepository>();
        services.AddScoped<IStockAdjustmentRepository, StockAdjustmentRepository>();
        services.AddScoped<ISparePartRepository, SparePartRepository>();
        services.AddScoped<ISparePartNoteRepository, SparePartNoteRepository>();
        services.AddScoped<IOutboundOrderRepository, OutboundOrderRepository>();
        services.AddScoped<IOrderHandoverRepository, OrderHandoverRepository>();
        services.AddScoped<IAccessoryRepository, AccessoryRepository>();

        return services;
    }
}
