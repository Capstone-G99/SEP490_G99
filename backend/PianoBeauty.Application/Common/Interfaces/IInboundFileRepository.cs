namespace PianoBeauty.Application.Common.Interfaces;

public sealed record OriginalInvoiceFile(string Path, string DownloadName);

public interface IInboundFileRepository
{
    Task<OriginalInvoiceFile?> FindInvoiceAsync(long invoiceId, string invoiceNumber, CancellationToken ct);
    string? FindContractPdf(long contractId);
    int DeleteLegacyContractFiles();
}
