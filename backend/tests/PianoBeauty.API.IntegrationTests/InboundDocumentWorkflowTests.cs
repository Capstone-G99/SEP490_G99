using System.Text;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public sealed class InboundDocumentWorkflowTests
{
    [Fact]
    public async Task SaveImportAndOpen_RecordDocumentsWithoutPostingStock()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        var documents = new InboundDocumentRepository(db);
        var save = new SaveSalesContractCommandHandler(documents);
        var contract = new SalesContractDto { ContractNo = "SC-1", SellerName = "Supplier A" };
        var ct = CancellationToken.None;
        var created = await save.Handle(new(contract), ct);
        Assert.Equal(201, created.StatusCode);
        Assert.Equal(200, (await save.Handle(new(contract), ct)).StatusCode);
        Assert.Single(await db.Suppliers.ToListAsync());

        using var pdf = new MemoryStream(Encoding.ASCII.GetBytes("%PDF-1.4"));
        var upload = new UploadContractOriginalCommandHandler(documents);
        var file = await upload.Handle(new("SC-1", "sc.pdf", "application/pdf", pdf.Length, pdf), ct);
        Assert.Equal(created.Data!.ContractId, file.Data!.ContractId);
        Assert.Equal(pdf.ToArray(), (await db.SalesContractOriginalPdfs.SingleAsync()).Content);

        var import = new SaveCommercialInvoiceCommandHandler(documents);
        var invoice = await import.Handle(new(new CommercialInvoiceDto
        {
            InvoiceNo = "INV-1", ContractNo = contract.ContractNo, ContractId = created.Data.ContractId
        }), ct);
        Assert.Equal(201, invoice.StatusCode);
        var open = await new UpdateInvoiceStatusHandler(documents).Handle(new("INV-1", "AwaitingReceiving", null), ct);
        Assert.Equal("AwaitingReceiving", open.Data!.Status);
        Assert.Equal(open.Data.Status, (await db.SalesContracts.SingleAsync()).Status);
        Assert.False(await db.ReceivingRecords.AnyAsync());
        Assert.False(await db.InventoryTransactions.AnyAsync());
    }
}
