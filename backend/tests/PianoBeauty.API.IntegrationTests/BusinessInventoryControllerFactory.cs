using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

internal static class BusinessInventoryControllerFactory
{
    public static BusinessInventoryController Create(PianoBeautyDbContext db, ICurrentUserService actor)
    {
        var services = new ServiceCollection();
        services.AddSingleton(db);
        services.AddSingleton(actor);
        services.AddSingleton<ICurrentUserService>(actor);
        services.AddSingleton<IInstrumentGroupRepository, InstrumentGroupRepository>();
        services.AddSingleton<IBusinessInventoryRepository, BusinessInventoryRepository>();
        services.AddApplicationServices();
        return new BusinessInventoryController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
