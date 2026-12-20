using System.Globalization;
using Microsoft.Extensions.Hosting;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ContractPdfStorage(IHostEnvironment environment) : IContractPdfStorage
{
    private string DirectoryPath => Path.Combine(environment.ContentRootPath, "App_Data", "sales-contract-pdfs");

    public async Task<string> SaveAsync(long contractId, Stream content, CancellationToken ct)
    {
        var fileName = $"{contractId.ToString(CultureInfo.InvariantCulture)}-{Guid.NewGuid():N}.pdf";
        var directory = Directory.CreateDirectory(DirectoryPath);
        var destination = Path.Combine(directory.FullName, fileName);
        var temporary = destination + ".tmp";
        try
        {
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await content.CopyToAsync(output, ct);
            File.Move(temporary, destination);
            return $"sales-contract-pdfs/{fileName}";
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    public string? FindPath(long contractId, string storagePath)
    {
        var prefix = $"sales-contract-pdfs/{contractId.ToString(CultureInfo.InvariantCulture)}-";
        if (!storagePath.StartsWith(prefix, StringComparison.Ordinal)
            || !storagePath.EndsWith(".pdf", StringComparison.Ordinal)
            || storagePath.Length != prefix.Length + 32 + 4
            || !Guid.TryParseExact(storagePath.AsSpan(prefix.Length, 32), "N", out _))
        {
            return null;
        }
        var path = Path.Combine(DirectoryPath, Path.GetFileName(storagePath));
        return File.Exists(path) ? path : null;
    }
}
