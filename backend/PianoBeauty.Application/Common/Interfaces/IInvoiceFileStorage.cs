
namespace PianoBeauty.Application.Common.Interfaces;

public interface IInvoiceFileStorage
{
    Task SaveAsync(
        long invoiceId,
        string fileName,
        Stream content,
        CancellationToken ct);
}
