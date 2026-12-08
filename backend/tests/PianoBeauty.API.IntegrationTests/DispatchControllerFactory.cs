using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Handlers;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

internal static class DispatchControllerFactory
{
    public static DispatchOrdersController Create(PianoBeautyDbContext db, ICurrentUserService actor)
    {
        var services = new ServiceCollection();
        services.AddSingleton(db);
        services.AddSingleton(actor);
        services.AddSingleton<ICurrentUserService>(actor);
        services.AddMediatR(configuration =>
            configuration.RegisterServicesFromAssemblyContaining<DispatchOrdersApplicationHandler>());
        return new DispatchOrdersController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
