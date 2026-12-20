using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class InboundDocumentReadDeleteTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task InvoiceDetail_MapsIdentityOrReturnsNull(bool exists)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.FindInvoiceAsync("INV", ct)).ReturnsAsync(exists ? new CommercialInvoice
        {
            InvoiceId = 7,
            InvoiceNo = "INV",
            ContractNo = "SC",
            Status = "WaitingDelivery",
            TotalAmount = 300
        } : null);
        var result = await new GetInboundInvoiceQueryHandler(store.Object).Handle(new("INV"), ct);
        if (exists)
            result.Should().BeEquivalentTo(new
            {
                InvoiceId = 7L,
                InvoiceNo = "INV",
                ContractNo = "SC",
                Status = "WaitingDelivery",
                TotalAmount = 300m
            });
        else
            result.Should().BeNull();
        store.VerifyAll();
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData("SC", true)]
    public async Task InvoiceList_ForwardsContractAndOrdering(string? contract, bool newest)
    {
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.ListInvoicesAsync(contract, newest, default)).ReturnsAsync([new() { InvoiceId = 7, InvoiceNo = "INV" }]);
        var result = await new ListInboundInvoicesQueryHandler(store.Object).Handle(new(contract, newest), default);
        result.Should().ContainSingle().Which.InvoiceNo.Should().Be("INV");
        store.VerifyAll();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task PdfDownload_PreservesLegacyBytesContentTypeAndName(bool exists)
    {
        var bytes = new byte[] { 37, 80, 68, 70, 45 };
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.GetOriginalPdfAsync(8, default)).ReturnsAsync(exists ? new SalesContractOriginalPdf
        {
            LegacyContent = bytes,
            ContentType = "application/pdf",
            FileName = "original.pdf"
        } : null);
        var files = new Mock<IContractPdfStorage>(MockBehavior.Strict);
        var result = await new GetContractOriginalPdfQueryHandler(store.Object, files.Object).Handle(new(8), default);
        if (exists)
            result.Should().BeEquivalentTo(new
            {
                LegacyContent = bytes,
                ContentType = "application/pdf",
                FileName = "original.pdf"
            });
        else
            result.Should().BeNull();
    }

    [Fact]
    public async Task PdfDownload_UsesTheFileReference()
    {
        const string reference = "sales-contract-pdfs/8-original.pdf";
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        var files = new Mock<IContractPdfStorage>(MockBehavior.Strict);
        store.Setup(s => s.GetOriginalPdfAsync(8, default)).ReturnsAsync(new SalesContractOriginalPdf
        {
            FileName = "original.pdf",
            StoragePath = reference
        });
        var fullPath = Path.GetFullPath("original.pdf");
        files.Setup(f => f.FindPath(8, reference)).Returns(fullPath);
        var result = await new GetContractOriginalPdfQueryHandler(store.Object, files.Object).Handle(new(8), default);
        result!.PhysicalPath.Should().Be(fullPath);
        result.FileName.Should().Be("original.pdf");
        result.LegacyContent.Should().BeNull();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task InvoiceDelete_OnlyRemovesAndSavesExistingDocument(bool exists)
    {
        var item = new CommercialInvoice { InvoiceId = 7 };
        var store = new Mock<IInboundDocumentRepository>();
        store.Setup(s => s.FindInvoiceAsync("7", default)).ReturnsAsync(exists ? item : null);
        (await new DeleteCommercialInvoiceCommandHandler(store.Object).Handle(new("7"), default)).Should().Be(exists);
        store.Verify(s => s.RemoveInvoice(item), exists ? Times.Once() : Times.Never());
        store.Verify(s => s.SaveAsync(default), exists ? Times.Once() : Times.Never());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ContractDelete_ForwardsRepositoryOutcomeAndToken(bool deleted)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var store = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        store.Setup(s => s.DeleteContractAsync("SC", ct)).ReturnsAsync(deleted);
        (await new DeleteSalesContractCommandHandler(store.Object).Handle(new("SC"), ct)).Should().Be(deleted);
        store.VerifyAll();
    }
}
