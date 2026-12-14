using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Controllers;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Fact]
    public async Task SaleCannotAccessOrCancelAnotherSalesOrder()
    {
        await using var db = Database();
        await SeedDispatch(db);
        var orderId = db.OutboundOrders.Single().OutboundOrderId;
        var actor = new Actor(2);
        var handovers = As(new OrderHandoversController(null!, actor, db), "SALE_STAFF");
        var outbound = As(new OutboundOrdersController(null!, new OutboundOrderRepository(db), actor), "SALE_STAFF");

        (await handovers.GetById(orderId, default)).Should().BeOfType<ForbidResult>();
        (await handovers.Cancel(orderId, new("test"), default)).Should().BeOfType<ForbidResult>();
        (await handovers.Finalize(orderId, default)).Should().BeOfType<ForbidResult>();
        (await outbound.GetById(orderId, default)).Should().BeOfType<ForbidResult>();
    }

    [Fact]
    public async Task SaleCannotViewOrOperateAnotherSalesDispatch()
    {
        await using var db = Database();
        var id = await SeedDispatch(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(2)), "SALE_STAFF");
        var ownSale = As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        var owner = As(DispatchControllerFactory.Create(db, new Actor(2)), "BUSINESS_OWNER");

        var otherList = (OkObjectResult)await sale.GetAll(default);
        ((System.Collections.IEnumerable)otherList.Value!).Cast<object>().Should().BeEmpty();
        var ownList = (OkObjectResult)await ownSale.GetAll(default);
        ((System.Collections.IEnumerable)ownList.Value!).Cast<object>().Should().ContainSingle();
        var ownerList = (OkObjectResult)await owner.GetAll(default);
        ((System.Collections.IEnumerable)ownerList.Value!).Cast<object>().Should().ContainSingle();

        (await sale.Update(id, new(0), default)).Should().BeOfType<ForbidResult>();
        (await sale.ExportInvoice(id, default)).Should().BeOfType<ForbidResult>();
    }
}
