using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Addresses;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

internal static class ControllerTestSender
{
    public static ISender Create(
        PianoBeautyDbContext db,
        ICurrentUserService? actor = null,
        WarehouseTransferTaskStore? store = null)
    {
        var services = new ServiceCollection();
        services.AddApplicationServices();
        services.AddSingleton(db);
        if (actor != null)
            services.AddSingleton(actor);
        if (store != null)
            services.AddSingleton(store);
        services.AddScoped<IAccountingRepository, AccountingRepository>();
        services.AddScoped<IInstrumentSellingPricesRepository, InstrumentSellingPricesRepository>();
        services.AddScoped<ISparePartPurchasesRepository, SparePartPurchasesRepository>();
        services.AddScoped<IWarehouseFloorPlanRepository, WarehouseFloorPlanRepository>();
        services.AddScoped<IWarehouseLocationMaintenanceRepository, WarehouseLocationMaintenanceRepository>();
        services.AddScoped<IWarehouseTransferTasksRepository, WarehouseTransferTasksRepository>();
        return services.BuildServiceProvider().GetRequiredService<ISender>();
    }

    public static ISender ForAddresses(IAddressRepository addresses)
    {
        var services = new ServiceCollection();
        services.AddApplicationServices();
        services.AddSingleton(addresses);
        return services.BuildServiceProvider().GetRequiredService<ISender>();
    }
}
