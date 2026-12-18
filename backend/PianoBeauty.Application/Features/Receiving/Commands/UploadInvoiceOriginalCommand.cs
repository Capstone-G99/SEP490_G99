using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record InvoiceFileDto(
    long InvoiceId,
    string InvoiceNo,
    string FileName,
    long Size);
public sealed record UploadInvoiceOriginalCommand(
    string Id,
    string FileName,
    string? ContentType,
    long Length,
    Stream? Content)
    : IRequest<Result<InvoiceFileDto>>;

public sealed class UploadInvoiceOriginalCommandHandler(IInboundDocumentRepository documents, IInvoiceFileStorage files) : IRequestHandler<UploadInvoiceOriginalCommand, Result<InvoiceFileDto>>
{
    /// <summary>Attach the original document to its saved invoice after checking its identity and file type.</summary>
    public async Task<Result<InvoiceFileDto>> Handle(UploadInvoiceOriginalCommand request, CancellationToken ct)
    {
        var invoice = await documents.FindInvoiceAsync(request.Id, ct);
        if (invoice == null)
        {
            return Result<InvoiceFileDto>.Failure("NOT_FOUND", 404);
        }

        if (request.Content == null || request.Length == 0)
        {
            return Result<InvoiceFileDto>.Failure("EMPTY_FILE", 400);
        }

        var extension = Path.GetExtension(request.FileName).ToLowerInvariant();
        var allowedExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".pdf", ".xlsx", ".xls", ".csv", ".txt" };
        if (!allowedExtensions.Contains(extension))
        {
            return Result<InvoiceFileDto>.Failure("INVALID_FILE_TYPE", 400);
        }

        await files.SaveAsync(invoice.InvoiceId, Path.GetFileName(request.FileName), request.Content, ct);
        return Result<InvoiceFileDto>.Success(new(invoice.InvoiceId, invoice.InvoiceNo, Path.GetFileName(request.FileName), request.Length));
    }
}
