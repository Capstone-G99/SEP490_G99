using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application;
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
        services.AddSingleton<DispatchOrderOperations>();
        services.AddSingleton<IDispatchOrderWorkflow, DispatchOrderWorkflowService>();
        services.AddApplicationServices();
        return new DispatchOrdersController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
