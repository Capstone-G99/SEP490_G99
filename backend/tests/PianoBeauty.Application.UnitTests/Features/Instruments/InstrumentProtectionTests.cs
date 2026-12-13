using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Instruments.Commands;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Instruments;

public class InstrumentProtectionTests
{
    [Theory]
    [InlineData("Reserved")]
    [InlineData("Dispatching")]
    public async Task UpdateProtectedStockDoesNotMutateFields(string status)
    {
        var instrument = new Instrument { InstrumentId = 7, Status = status, ModelId = 3, SerialNumber = "original" };
        var repository = new Mock<IInstrumentRepository>();
        repository.Setup(item => item.GetByIdAsync(7)).ReturnsAsync(instrument);
        var handler = new UpdateInstrumentCommandHandler(repository.Object, Mock.Of<IInstrumentModelRepository>(), Mock.Of<IWarehouseLocationRepository>());
        var result = await handler.Handle(new UpdateInstrumentCommand(7, new UpdateInstrumentDto { ModelId = 9, SerialNumber = "changed", Status = status }));
        Assert.Equal(409, result.StatusCode);
        Assert.Equal(3, instrument.ModelId);
        Assert.Equal("original", instrument.SerialNumber);
        repository.Verify(item => item.UpdateAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("Available", true)]
    [InlineData("Reserved", false)]
    [InlineData("Dispatching", false)]
    [InlineData("Lost", false)]
    public async Task ArchiveReferencedOrProtectedStockIsRejected(string status, bool referenced)
    {
        var instrument = new Instrument { InstrumentId = 7, Status = status };
        var repository = new Mock<IInstrumentRepository>();
        repository.Setup(item => item.GetByIdAsync(7)).ReturnsAsync(instrument);
        repository.Setup(item => item.HasReferencesAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync(referenced);
        var result = await new DeleteInstrumentCommandHandler(repository.Object).Handle(new DeleteInstrumentCommand(7));
        Assert.Equal(409, result.StatusCode);
        Assert.Equal(status, instrument.Status);
        repository.Verify(item => item.UpdateAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task ArchiveUnreferencedAvailableStockRetainsIdentity()
    {
        var instrument = new Instrument { InstrumentId = 7, Status = "Available" };
        var repository = new Mock<IInstrumentRepository>();
        repository.Setup(item => item.GetByIdAsync(7)).ReturnsAsync(instrument);
        var result = await new DeleteInstrumentCommandHandler(repository.Object).Handle(new DeleteInstrumentCommand(7));
        Assert.Equal(204, result.StatusCode);
        Assert.Equal(7, instrument.InstrumentId);
        Assert.Equal("Scrapped", instrument.Status);
        repository.Verify(item => item.UpdateAsync(instrument, It.IsAny<CancellationToken>()), Times.Once);
    }
}
