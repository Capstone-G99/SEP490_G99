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
        services.AddScoped<IRepairableReportWorkflow, RepairableReportService>();
        services.AddScoped<IRepairWorkflow, RepairWorkflowService>();
        services.AddScoped<IRoleRepository, RoleRepository>();
        services.AddScoped<IPermissionRepository, PermissionRepository>();
        services.AddScoped<IPasswordHasher, BCryptPasswordHasher>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        services.AddScoped<ISecurityActivityLog, SecurityActivityLog>();
        services.AddScoped<IEmailService, SmtpEmailService>();

        // Repositories
        services.AddScoped<IBrandRepository, BrandRepository>();
        services.AddScoped<IInstrumentTypeRepository, InstrumentTypeRepository>();
        services.AddScoped<IInstrumentModelRepository, InstrumentModelRepository>();
        services.AddScoped<IInstrumentRepository, InstrumentRepository>();
        services.AddScoped<IWarehouseLocationRepository, WarehouseLocationRepository>();
        services.AddScoped<ISupplierRepository, SupplierRepository>();
        services.AddScoped<IWarehouseRepository, WarehouseRepository>();
        services.AddScoped<IBatchRepository, BatchRepository>();
        services.AddScoped<IInvoiceReceiptRepository, InvoiceReceiptRepository>();
        services.AddScoped<IInboundDocumentRepository, InboundDocumentRepository>();
        services.AddScoped<IInvoiceFileStorage, InvoiceFileStorage>();
        services.AddScoped<IReceivingRecordRepository, ReceivingRecordRepository>();
        services.AddScoped<IReceivingInstrumentRepository, ReceivingInstrumentRepository>();
        services.AddScoped<IReceivingQuantityEntryRepository, ReceivingQuantityEntryRepository>();
        services.AddScoped<IReceivingInspectionRepository, ReceivingInspectionRepository>();
        services.AddScoped<IWarehousePlacementTaskRepository, WarehousePlacementTaskRepository>();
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
