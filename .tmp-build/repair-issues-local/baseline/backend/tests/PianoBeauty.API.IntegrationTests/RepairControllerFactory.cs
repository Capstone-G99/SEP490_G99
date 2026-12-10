using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Handlers;
using PianoBeauty.Application;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

internal static class RepairControllerFactory
{
    public static RepairOrdersController Create(PianoBeautyDbContext db, ICurrentUserService actor)
    {
        var services = new ServiceCollection();
        services.AddSingleton(db);
        services.AddSingleton(actor);
        services.AddSingleton<ICurrentUserService>(actor);
        services.AddSingleton<IRepairOrderRepository>(new RepairOrderRepository(db, actor));
        services.AddApplicationServices();
        services.AddMediatR(configuration =>
            configuration.RegisterServicesFromAssemblyContaining<RepairOrdersApplicationHandler>());
        return new RepairOrdersController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
