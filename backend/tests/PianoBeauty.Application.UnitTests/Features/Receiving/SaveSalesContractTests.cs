using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class SaveSalesContractTests
{
    [Theory]
    [InlineData(" Yamaha Japan ", "NCC-YJ")]
    [InlineData("Yamaha", "NCC-YAMAHA")]
    [InlineData("!?", "NCC-SUP")]
    public async Task NewSupplier_UsesUniqueCodeAndBoundsContactFields(string seller, string expectedCode)
    {
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.SupplierCodeExistsAsync(expectedCode, default)).ReturnsAsync(true);
        var dto = new SalesContractDto
        {
            ContractNo = "SC",
            SellerName = seller,
            SellerPhone = new string('1', 31),
            SellerAddress = new string('a', 501),
            Status = ""
        };
        var result = await new SaveSalesContractCommandHandler(store.Object, Mock.Of<IInstrumentRepository>()).Handle(new(dto), default);
        result.StatusCode.Should().Be(201);
        result.Data!.Status.Should().Be("Confirmed");
        store.Verify(s => s.AddSupplier(It.Is<Supplier>(v => v.SupplierCode == expectedCode + "-1"
            && v.SupplierName == seller.Trim() && v.Phone!.Length == 30 && v.Address!.Length == 500 && v.Status == "Active")), Times.Once());
        store.Verify(s => s.AddContract(It.IsAny<SalesContract>()), Times.Once());
        store.Verify(s => s.SaveAsync(default), Times.Once());
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData(" ", false)]
    [InlineData("Yamaha", true)]
    public async Task MissingOrExistingSupplier_DoesNotCreateDuplicate(string? seller, bool exists)
    {
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.SupplierExistsAsync("Yamaha", default)).ReturnsAsync(exists);
        var result = await new SaveSalesContractCommandHandler(store.Object, Mock.Of<IInstrumentRepository>()).Handle(new(new()
        {
            ContractNo = "SC",
            SellerName = seller
        }), default);
        result.IsSuccess.Should().BeTrue();
        store.Verify(s => s.AddSupplier(It.IsAny<Supplier>()), Times.Never());
        store.Verify(s => s.SupplierCodeExistsAsync(It.IsAny<string>(), default), Times.Never());
    }

    [Theory]
    [InlineData(null, "WaitingDelivery")]
    [InlineData("", "WaitingDelivery")]
    [InlineData("Confirmed", "Confirmed")]
    public async Task Reimport_PreservesIdentityAndOnlyAppliesNonblankStatus(string? status, string expected)
    {
        var date = DateTime.UtcNow.AddDays(-3);
        var existing = new SalesContract { ContractId = 8, ContractNo = "SC", Status = "WaitingDelivery", CreatedAt = date };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindContractForSaveAsync(It.IsAny<SalesContract>(), default)).ReturnsAsync(existing);
        var result = await new SaveSalesContractCommandHandler(store.Object, Mock.Of<IInstrumentRepository>()).Handle(new(new()
        {
            ContractNo = "SC",
            Status = status!,
            TotalUnits = 2,
            TotalAmount = 300,
            ItemsJson = "[]",
            Currency = null!
        }), default);
        result.StatusCode.Should().Be(200);
        existing.ContractId.Should().Be(8);
        existing.CreatedAt.Should().Be(date);
        existing.Status.Should().Be(expected);
        existing.TotalAmount.Should().Be(300);
        existing.TotalUnits.Should().Be(2);
        existing.Currency.Should().Be("JPY");
        store.Verify(s => s.AddContract(It.IsAny<SalesContract>()), Times.Never());
    }

    [Fact]
    public async Task SupplierLookupFailure_DoesNotSaveContract()
    {
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.SupplierExistsAsync("Yamaha", default)).ThrowsAsync(new InvalidOperationException("database failure"));
        Func<Task> action = () => new SaveSalesContractCommandHandler(store.Object, Mock.Of<IInstrumentRepository>()).Handle(new(new() { ContractNo = "SC", SellerName = "Yamaha" }), default);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("database failure");
        store.Verify(s => s.AddContract(It.IsAny<SalesContract>()), Times.Never());
        store.Verify(s => s.SaveAsync(default), Times.Never());
    }
}
