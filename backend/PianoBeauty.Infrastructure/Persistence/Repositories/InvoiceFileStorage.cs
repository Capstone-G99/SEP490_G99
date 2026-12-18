using Microsoft.Extensions.Hosting;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InvoiceFileStorage(IHostEnvironment environment) : IInvoiceFileStorage
{
    public async Task SaveAsync(
        long invoiceId,
        string fileName,
        Stream content,
        CancellationToken ct)
    {
        var directory = Path.Combine(environment.ContentRootPath, "App_Data", "commercial-invoice-files");
        Directory.CreateDirectory(directory);
        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        var destination = Path.Combine(directory, $"{invoiceId}{extension}");
        var staging = Path.Combine(directory, Path.GetRandomFileName());
        try
        {
            await using (var output = new FileStream(staging, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await content.CopyToAsync(output, ct);

            File.Move(staging, destination, overwrite: true);
            foreach (var old in Directory.EnumerateFiles(directory, $"{invoiceId}.*"))
            {
                if (old != destination && Path.GetExtension(old) != ".name")
                {
                    File.Delete(old);
                }
            }

            await File.WriteAllTextAsync(Path.Combine(directory, $"{invoiceId}.name"), fileName, ct);
        }
        finally
        {
            File.Delete(staging);
        }
    }
}
