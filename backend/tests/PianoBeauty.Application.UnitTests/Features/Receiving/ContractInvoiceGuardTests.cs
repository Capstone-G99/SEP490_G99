using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class ContractInvoiceGuardTests
{
    [Fact]
    public async Task ActiveInvoiceBlocksReimportBeforeAnyMutation()
    {
        var contract = new SalesContract { ContractId = 9, ContractNo = "SC-9", PortOfDischarge = "original", Status = "Confirmed" };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(item => item.FindContractForSaveAsync(It.IsAny<SalesContract>(), default)).ReturnsAsync(contract);
        store.Setup(item => item.HasActiveContractInvoiceAsync(9, "SC-9", default)).ReturnsAsync(true);
        var result = await new SaveSalesContractCommandHandler(store.Object).Handle(new(new SalesContractDto
        { ContractId = 9, ContractNo = "SC-9", PortOfDischarge = "changed", SellerName = "new supplier" }), default);
        result.StatusCode.Should().Be(409); contract.PortOfDischarge.Should().Be("original");
        store.Verify(item => item.SaveAsync(default), Times.Never);
        store.Verify(item => item.AddSupplier(It.IsAny<Supplier>()), Times.Never);
    }
}
