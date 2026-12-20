using System.Text;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class InboundOriginalFileTests
{
    [Theory]
    [InlineData("invoice.pdf")]
    [InlineData("invoice.PDF")]
    [InlineData("invoice.xlsx")]
    [InlineData("invoice.xls")]
    [InlineData("invoice.csv")]
    [InlineData("invoice.txt")]
    public async Task InvoiceUpload_SavesAllowedFileWithSanitizedNameAndCancellation(string name)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        using var content = new MemoryStream([1, 2, 3]);
        var documents = new Mock<IInboundDocumentRepository>(MockBehavior.Strict);
        documents.Setup(d => d.FindInvoiceAsync("7", ct)).ReturnsAsync(new CommercialInvoice { InvoiceId = 7, InvoiceNo = "INV-7" });
        var storage = new Mock<IInvoiceFileStorage>(MockBehavior.Strict);
        storage.Setup(f => f.SaveAsync(7, name, content, ct)).Returns(Task.CompletedTask);
        var result = await new UploadInvoiceOriginalCommandHandler(documents.Object, storage.Object)
            .Handle(new("7", Path.Combine("folder", name), null, 3, content), ct);
        result.IsSuccess.Should().BeTrue();
        result.Data!.FileName.Should().Be(name);
        result.Data.Size.Should().Be(3);
        result.Data.InvoiceId.Should().Be(7);
        storage.VerifyAll();
    }

    [Theory]
    [InlineData(false, true, 3, "x.pdf", 404, "NOT_FOUND")]
    [InlineData(true, false, 3, "x.pdf", 400, "EMPTY_FILE")]
    [InlineData(true, true, 0, "x.pdf", 400, "EMPTY_FILE")]
    [InlineData(true, true, 3, "x.exe", 400, "INVALID_FILE_TYPE")]
    [InlineData(true, true, 3, "x", 400, "INVALID_FILE_TYPE")]
    public async Task InvoiceUpload_InvalidInputNeverWritesFile(
        bool exists,
        bool hasStream,
        int length,
        string name,
        int status,
        string error)
    {
        var documents = new Mock<IInboundDocumentRepository>();
        documents.Setup(d => d.FindInvoiceAsync("7", default)).ReturnsAsync(exists ? new CommercialInvoice() : null);
        using var content = new MemoryStream([1, 2, 3]);
        var storage = new Mock<IInvoiceFileStorage>(MockBehavior.Strict);
        var result = await new UploadInvoiceOriginalCommandHandler(documents.Object, storage.Object)
            .Handle(new("7", name, "application/pdf", length, hasStream ? content : null), default);
        result.StatusCode.Should().Be(status);
        result.Error.Should().Be(error);
        storage.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("original.PDF", null)]
    [InlineData("original.bin", "application/pdf")]
    public async Task ContractUpload_WritesPdfAndStoresOnlyItsReference(string name, string? contentType)
    {
        using var cancellation = new CancellationTokenSource();
        var ct = cancellation.Token;
        var bytes = Encoding.ASCII.GetBytes("%PDF-1.7\ncontent");
        using var content = new MemoryStream(bytes);
        var documents = new Mock<IInboundDocumentRepository>();
        documents.Setup(d => d.FindContractAsync("SC", ct)).ReturnsAsync(new SalesContract { ContractId = 8, ContractNo = "SC-8" });
        const string path = "sales-contract-pdfs/8-original.pdf";
        var files = new Mock<IContractPdfStorage>(MockBehavior.Strict);
        files.Setup(f => f.SaveAsync(8, It.IsAny<Stream>(), ct))
            .Returns(async (long _, Stream pdf, CancellationToken token) =>
            {
                using var received = new MemoryStream();
                await pdf.CopyToAsync(received, token);
                received.ToArray().Should().Equal(bytes);
                return path;
            });
        var result = await new UploadContractOriginalCommandHandler(documents.Object, files.Object)
            .Handle(new("SC", Path.Combine("folder", name), contentType, bytes.Length, content), ct);
        result.IsSuccess.Should().BeTrue();
        result.Data!.ContractId.Should().Be(8);
        result.Data.FileName.Should().Be(name);
        documents.Verify(d => d.StorePdfAsync(It.Is<SalesContractOriginalPdf>(p =>
            p.ContractId == 8 && p.FileName == name && p.ContentType == "application/pdf" &&
            p.StoragePath == path && p.LegacyContent == null), ct), Times.Once());
        files.Verify(f => f.SaveAsync(8, It.IsAny<Stream>(), ct), Times.Once());
    }

    [Theory]
    [InlineData(false, true, 8, "x.pdf", null, "%PDF-test", 404, "NOT_FOUND")]
    [InlineData(true, false, 8, "x.pdf", null, "%PDF-test", 400, "EMPTY_FILE")]
    [InlineData(true, true, 0, "x.pdf", null, "%PDF-test", 400, "EMPTY_FILE")]
    [InlineData(true, true, 8, "x.txt", "text/plain", "%PDF-test", 400, "INVALID_FILE_TYPE")]
    [InlineData(true, true, 4, "x.pdf", null, "%PDF", 400, "INVALID_PDF")]
    [InlineData(true, true, 8, "x.pdf", null, "BAD-test", 400, "INVALID_PDF")]
    public async Task ContractUpload_InvalidInputNeverStoresPdf(
        bool exists,
        bool hasStream,
        int length,
        string name,
        string? type,
        string data,
        int status,
        string error)
    {
        var documents = new Mock<IInboundDocumentRepository>();
        documents.Setup(d => d.FindContractAsync("SC", default)).ReturnsAsync(exists ? new SalesContract() : null);
        using var content = new MemoryStream(Encoding.ASCII.GetBytes(data));
        var files = new Mock<IContractPdfStorage>(MockBehavior.Strict);
        var result = await new UploadContractOriginalCommandHandler(documents.Object, files.Object)
            .Handle(new("SC", name, type, length, hasStream ? content : null), default);
        result.StatusCode.Should().Be(status);
        result.Error.Should().Be(error);
        documents.Verify(d => d.StorePdfAsync(It.IsAny<SalesContractOriginalPdf>(), default), Times.Never());
        files.VerifyNoOtherCalls();
    }
}
