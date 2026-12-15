using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

internal static class InventoryAuditControllerFactory
{
    public static InventoryAuditTasksController Create(PianoBeautyDbContext db, ICurrentUserService actor)
    {
        var services = new ServiceCollection();
        services.AddSingleton(db);
        services.AddSingleton(actor);
        services.AddSingleton<ICurrentUserService>(actor);
        services.AddSingleton(new InventoryAuditStore(db));
        services.AddSingleton<InventoryAuditTaskOperations>();
        services.AddSingleton<IInventoryAuditTaskWorkflow, InventoryAuditTaskWorkflowService>();
        services.AddApplicationServices();
        return new InventoryAuditTasksController(services.BuildServiceProvider().GetRequiredService<ISender>());
    }
}
