using Microsoft.AspNetCore.Hosting;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InboundFileRepository(IWebHostEnvironment environment) : IInboundFileRepository
{
    public async Task<OriginalInvoiceFile?> FindInvoiceAsync(long invoiceId, string invoiceNumber)
    {
        var directory = GetOriginalFileDirectory();
        var filePath = Directory.GetFiles(directory, $"{invoiceId}.*")
            .FirstOrDefault(path => !string.Equals(Path.GetExtension(path), ".name", StringComparison.OrdinalIgnoreCase));
        if (filePath == null)
        {
            return null;
        }

        var namePath = Path.Combine(directory, $"{invoiceId}.name");
        var downloadName = System.IO.File.Exists(namePath)
            ? Path.GetFileName(await System.IO.File.ReadAllTextAsync(namePath))
            : $"{invoiceNumber}{Path.GetExtension(filePath)}";
        return new OriginalInvoiceFile(filePath, downloadName);
    }

    private string GetOriginalFileDirectory()
    {
        var directory = Path.Combine(environment.ContentRootPath, "App_Data", "commercial-invoice-files");
        Directory.CreateDirectory(directory);
        return directory;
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
