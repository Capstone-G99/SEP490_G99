using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application;
using PianoBeauty.Application.Common.Behaviors;

namespace PianoBeauty.API.IntegrationTests;

public sealed class ControllerArchitectureTests
{
    [Fact]
    public void ControllersUseMediatRAndDoNotInjectPersistence()
    {
        var controllers = typeof(BusinessInventoryController).Assembly
            .GetTypes()
            .Where(type => !type.IsAbstract && typeof(ControllerBase).IsAssignableFrom(type))
            .ToList();

        controllers.Should().NotBeEmpty();

        foreach (var controller in controllers)
        {
            var dependencies = controller
                .GetConstructors()
                .SelectMany(constructor => constructor.GetParameters())
                .Concat(controller
                    .GetMethods()
                    .SelectMany(method => method.GetParameters())
                    .Where(parameter => parameter.IsDefined(typeof(FromServicesAttribute), true)))
                .Select(parameter => parameter.ParameterType)
                .ToList();

            dependencies.Should().Contain(type => typeof(ISender).IsAssignableFrom(type), controller.Name);
            dependencies.Should().NotContain(type =>
                typeof(DbContext).IsAssignableFrom(type)
                || type.Name.EndsWith("Repository")
                || type.Name == "IUnitOfWork"
                || (type.Namespace != null && type.Namespace.StartsWith("PianoBeauty.Infrastructure")),
                controller.Name);
        }
    }

    [Fact]
    public void ApplicationRegistersValidationBehaviorForMediatorRequests()
    {
        var services = new ServiceCollection();
        services.AddApplicationServices();

        services.Should().Contain(service =>
            service.ServiceType == typeof(IPipelineBehavior<,>)
            && service.ImplementationType == typeof(ValidationBehavior<,>));
    }
}
