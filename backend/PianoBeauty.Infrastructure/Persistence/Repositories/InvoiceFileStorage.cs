using System.Globalization;
using Microsoft.Extensions.Hosting;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InvoiceFileStorage(IHostEnvironment environment, PianoBeautyDbContext db) : IInvoiceFileStorage
{
    internal const string Folder = "commercial-invoice-files";

    /// <summary>Writes a new file before linking its path to the saved invoice.</summary>
    public async Task SaveAsync(
        long invoiceId,
        string fileName,
        Stream content,
        CancellationToken ct)
    {
        var directory = Directory.CreateDirectory(Path.Combine(environment.ContentRootPath, "App_Data", Folder));
        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        var storedName = $"{invoiceId.ToString(CultureInfo.InvariantCulture)}-{Guid.NewGuid():N}{extension}";
        var destination = Path.Combine(directory.FullName, storedName);
        var staging = destination + ".tmp";
        try
        {
            await using (var output = new FileStream(staging, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await content.CopyToAsync(output, ct);

            File.Move(staging, destination);
        }
        finally
        {
            File.Delete(staging);
        }

        var metadata = await db.CommercialInvoiceOriginalFiles.FindAsync([invoiceId], ct);
        if (metadata == null)
        {
            metadata = new CommercialInvoiceOriginalFile { InvoiceId = invoiceId };
            db.CommercialInvoiceOriginalFiles.Add(metadata);
        }
        metadata.StoragePath = $"{Folder}/{storedName}";
        metadata.FileName = fileName;
        metadata.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    internal static bool IsSupportedExtension(string extension) =>
        extension.ToLowerInvariant() is ".pdf" or ".xlsx" or ".xls" or ".csv" or ".txt";

    internal static string? ResolvePath(string contentRoot, long invoiceId, string storagePath)
    {
        var id = invoiceId.ToString(CultureInfo.InvariantCulture);
        var prefix = $"{Folder}/{id}-";
        if (!storagePath.StartsWith(prefix, StringComparison.Ordinal)) return null;
        var extension = Path.GetExtension(storagePath);
        if (!IsSupportedExtension(extension)
            || storagePath.Length != prefix.Length + 32 + extension.Length
            || !Guid.TryParseExact(storagePath.AsSpan(prefix.Length, 32), "N", out _))
        {
            return null;
        }
        return Path.Combine(contentRoot, "App_Data", Folder, Path.GetFileName(storagePath));
    }
}
