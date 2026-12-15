using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application;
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
        services.AddSingleton<BusinessInventoryOperations>();
        services.AddSingleton<IBusinessInventoryWorkflow, BusinessInventoryWorkflowService>();
        services.AddApplicationServices();
        return new BusinessInventoryController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
