using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InboundFileRepository(IHostEnvironment environment, PianoBeautyDbContext db) : IInboundFileRepository
{
    public async Task<OriginalInvoiceFile?> FindInvoiceAsync(long invoiceId, string invoiceNumber, CancellationToken ct)
    {
        var metadata = await db.CommercialInvoiceOriginalFiles.AsNoTracking()
            .SingleOrDefaultAsync(file => file.InvoiceId == invoiceId, ct);
        if (metadata != null)
        {
            var path = InvoiceFileStorage.ResolvePath(environment.ContentRootPath, invoiceId, metadata.StoragePath);
            return path != null && File.Exists(path) ? new OriginalInvoiceFile(path, metadata.FileName) : null;
        }

        var directory = Path.Combine(environment.ContentRootPath, "App_Data", InvoiceFileStorage.Folder);
        if (!Directory.Exists(directory)) return null;
        var filePath = Directory.EnumerateFiles(directory, FormattableString.Invariant($"{invoiceId}.*"))
            .FirstOrDefault(path => InvoiceFileStorage.IsSupportedExtension(Path.GetExtension(path)));
        if (filePath == null)
        {
            return null;
        }

        var namePath = Path.Combine(directory, FormattableString.Invariant($"{invoiceId}.name"));
        var downloadName = System.IO.File.Exists(namePath)
            ? Path.GetFileName(await File.ReadAllTextAsync(namePath, ct))
            : $"{invoiceNumber}{Path.GetExtension(filePath)}";
        return new OriginalInvoiceFile(filePath, downloadName);
    }

    public string? FindContractPdf(long contractId)
    {
        var path = Path.Combine(environment.ContentRootPath, "App_Data", "sales-contract-pdfs", $"{contractId}.pdf");
        return File.Exists(path) ? path : null;
    }

    public int DeleteLegacyContractFiles()
    {
        var pdfDirectory = Path.Combine(environment.ContentRootPath, "App_Data", "sales-contract-pdfs");
        var deletedPdfFiles = 0;
        if (Directory.Exists(pdfDirectory))
        {
            foreach (var filePath in Directory.EnumerateFiles(pdfDirectory, "*.pdf", SearchOption.TopDirectoryOnly))
            {
                System.IO.File.Delete(filePath);
                deletedPdfFiles++;
            }
        }

        return deletedPdfFiles;
    }
}
