using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Handlers;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

internal static class BusinessInventoryControllerFactory
{
    public static BusinessInventoryController Create(PianoBeautyDbContext db, ICurrentUserService actor)
    {
        var services = new ServiceCollection();
        services.AddSingleton(db);
        services.AddSingleton(actor);
        services.AddSingleton<ICurrentUserService>(actor);
        services.AddMediatR(configuration =>
            configuration.RegisterServicesFromAssemblyContaining<BusinessInventoryApplicationHandler>());
        return new BusinessInventoryController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
