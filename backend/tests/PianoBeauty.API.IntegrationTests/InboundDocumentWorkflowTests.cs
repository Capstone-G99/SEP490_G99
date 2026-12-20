using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting.Internal;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public sealed class InboundDocumentWorkflowTests
{
    [Fact]
    public async Task InvoiceOriginal_IsReadFromItsFileReferenceAndPreservesLegacyDownloads()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        db.CommercialInvoices.Add(new CommercialInvoice { InvoiceId = 31, InvoiceNo = "INV-31" });
        await db.SaveChangesAsync();
        var temporary = Directory.CreateTempSubdirectory();
        try
        {
            var environment = new HostingEnvironment { ContentRootPath = temporary.FullName };
            var storage = new InvoiceFileStorage(environment, db);
            var files = new InboundFileRepository(environment, db);
            var directory = temporary.CreateSubdirectory("App_Data/commercial-invoice-files");
            var legacyPath = Path.Combine(directory.FullName, "31.pdf");
            await File.WriteAllTextAsync(legacyPath, "%PDF-1.0 old");
            await File.WriteAllTextAsync(Path.Combine(directory.FullName, "31.name"), "old-original.pdf");
            var query = new FindInvoiceFileQueryHandler(files);
            var legacy = await query.Handle(new(31, "INV-31"), default);
            Assert.Equal(legacyPath, legacy!.Path);
            Assert.Equal("old-original.pdf", legacy.DownloadName);

            var bytes = "%PDF-1.7 new"u8.ToArray();
            using var pdf = new MemoryStream(bytes);
            var handler = new UploadInvoiceOriginalCommandHandler(new InboundDocumentRepository(db), storage);
            var uploaded = await handler.Handle(new("31", "new-original.pdf", "application/pdf", bytes.Length, pdf), default);
            Assert.True(uploaded.IsSuccess);
            var metadata = await db.CommercialInvoiceOriginalFiles.SingleAsync();
            Assert.StartsWith("commercial-invoice-files/31-", metadata.StoragePath);
            Assert.Equal("new-original.pdf", metadata.FileName);
            Assert.False(Path.IsPathRooted(metadata.StoragePath));
            var latest = await query.Handle(new(31, "INV-31"), default);
            Assert.Equal(metadata.FileName, latest!.DownloadName);
            Assert.Equal(bytes, await File.ReadAllBytesAsync(latest.Path));

            // A missing current attachment must not silently serve an earlier upload for the same invoice.
            File.Delete(latest.Path);
            Assert.Null(await query.Handle(new(31, "INV-31"), default));
            Assert.True(File.Exists(legacyPath));
        }
        finally
        {
            temporary.Delete(recursive: true);
        }
    }

    [Fact]
    public async Task ContractPreviewAndSave_ReportConflicts_AndCorrectedContractCanOpenInvoice()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        db.Instruments.Add(new Instrument
        {
            InventoryNumber = "INV-PIANO",
            SerialNumber = "JALMO2192",
            Condition = "Used",
            Status = "Available"
        });
        await db.SaveChangesAsync();

        var instruments = new InstrumentRepository(db);
        var documents = new InboundDocumentRepository(db);
        var preview = new ValidateContractSerialsQueryHandler(instruments);
        var save = new SaveSalesContractCommandHandler(documents, instruments);
        var conflicts = await preview.Handle(new([new(1, " jalmo2192 "), new(2, "0002"), new(3, "0002")]), default);
        Assert.Equal(new[] { "SERIAL_ALREADY_IN_STOCK", "SERIAL_DUPLICATED_IN_CONTRACT", "SERIAL_DUPLICATED_IN_CONTRACT" },
            conflicts.Select(conflict => conflict.Code));
        var contract = new SalesContractDto
        {
            ContractNo = "SC-CONFLICT",
            SellerName = "Supplier A",
            ItemsJson = """[{"modelNo":"U3","serialNo":" jalmo2192 "},{"serialNo":"0002"},{"serialNo":"0002"}]"""
        };
        var rejected = Assert.IsType<ContractSerialConflictResult>(await save.Handle(new(contract), default));
        Assert.Equal(409, rejected.StatusCode);
        Assert.Equal(conflicts, rejected.Conflicts);
        Assert.Empty(await db.SalesContracts.ToListAsync());
        Assert.Empty(await db.Suppliers.ToListAsync());

        contract.ItemsJson = """[{"category":"PIANO","modelNo":"U3","serialNo":"0002"},{"category":"ACCESSORY","serialNo":"JALMO2192"}]""";
        var created = await save.Handle(new(contract), default);
        Assert.Equal(201, created.StatusCode);
        var validItems = contract.ItemsJson;
        contract.ItemsJson = """[{"serialNo":"JALMO2192"}]""";
        Assert.Equal(409, (await save.Handle(new(contract), default)).StatusCode);
        Assert.Equal(validItems, (await db.SalesContracts.SingleAsync()).ItemsJson);

        var invoice = await new SaveCommercialInvoiceCommandHandler(documents).Handle(new(new CommercialInvoiceDto
        {
            InvoiceNo = "INV-VALID",
            ContractNo = contract.ContractNo,
            ContractId = created.Data!.ContractId
        }), default);
        Assert.Equal(201, invoice.StatusCode);
        Assert.Single(await db.Instruments.ToListAsync());
    }

    [Fact]
    public async Task SaveImportAndOpen_RecordDocumentsWithoutPostingStock()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        var documents = new InboundDocumentRepository(db);
        var save = new SaveSalesContractCommandHandler(documents, new InstrumentRepository(db));
        var contract = new SalesContractDto { ContractNo = "SC-1", SellerName = "Supplier A" };
        var ct = CancellationToken.None;
        var created = await save.Handle(new(contract), ct);
        Assert.Equal(201, created.StatusCode);
        Assert.Equal(200, (await save.Handle(new(contract), ct)).StatusCode);
        Assert.Single(await db.Suppliers.ToListAsync());

        var directory = Directory.CreateTempSubdirectory();
        try
        {
            var storage = new ContractPdfStorage(new HostingEnvironment { ContentRootPath = directory.FullName });
            using var pdf = new MemoryStream(Encoding.ASCII.GetBytes("%PDF-1.4"));
            var upload = new UploadContractOriginalCommandHandler(documents, storage);
            var file = await upload.Handle(new("SC-1", "sc.pdf", "application/pdf", pdf.Length, pdf), ct);
            Assert.Equal(created.Data!.ContractId, file.Data!.ContractId);

            var metadata = await db.SalesContractOriginalPdfs.SingleAsync();
            Assert.Null(metadata.LegacyContent);
            Assert.StartsWith("sales-contract-pdfs/", metadata.StoragePath!);
            Assert.Null(storage.FindPath(created.Data.ContractId, "sales-contract-pdfs/../other.pdf"));
            var downloadable = await new GetContractOriginalPdfQueryHandler(documents, storage)
                .Handle(new(created.Data.ContractId), ct);
            Assert.Equal(pdf.ToArray(), await File.ReadAllBytesAsync(downloadable!.PhysicalPath!, ct));
            Assert.Equal("sc.pdf", downloadable.FileName);
        }
        finally
        {
            directory.Delete(recursive: true);
        }

        var import = new SaveCommercialInvoiceCommandHandler(documents);
        var invoice = await import.Handle(new(new CommercialInvoiceDto
        {
            InvoiceNo = "INV-1",
            ContractNo = contract.ContractNo,
            ContractId = created.Data!.ContractId
        }), ct);
        Assert.Equal(201, invoice.StatusCode);
        var open = await new UpdateInvoiceStatusHandler(documents).Handle(new("INV-1", "AwaitingReceiving", null), ct);
        Assert.Equal("AwaitingReceiving", open.Data!.Status);
        Assert.Equal(open.Data.Status, (await db.SalesContracts.SingleAsync()).Status);
        Assert.False(await db.ReceivingRecords.AnyAsync());
        Assert.False(await db.InventoryTransactions.AnyAsync());
    }
}
