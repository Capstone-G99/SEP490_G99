using MediatR;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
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
        var orders = new RepairOrderRepository(db, actor);
        services.AddSingleton<IRepairOrderRepository>(orders);
        services.AddSingleton<IRepairDetailRepository>(new RepairDetailRepository(db));
        services.AddSingleton<IRepairPartRepository>(new RepairPartRepository(db));
        services.AddSingleton<IRepairHistoryRepository>(new RepairHistoryReader(db));
        services.AddSingleton<IRepairableReportWorkflow>(new RepairableReportService(db, actor));
        services.AddSingleton<IRepairWorkflow>(new RepairWorkflowService(db, actor));
        services.AddApplicationServices();
        return new RepairOrdersController(
            services.BuildServiceProvider().GetRequiredService<ISender>(),
            orders,
            actor,
            new RepairWorkflowService(db, actor));
    }
}
