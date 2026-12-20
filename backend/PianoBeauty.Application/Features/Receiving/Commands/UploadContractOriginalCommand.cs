using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record ContractFileDto(
    long ContractId,
    string ContractNo,
    string FileName,
    long Size);
public sealed record UploadContractOriginalCommand(
    string Id,
    string FileName,
    string? ContentType,
    long Length,
    Stream? Content)
    : IRequest<Result<ContractFileDto>>;

public sealed class UploadContractOriginalCommandHandler(
    IInboundDocumentRepository documents,
    IContractPdfStorage files) : IRequestHandler<UploadContractOriginalCommand, Result<ContractFileDto>>
{
    /// <summary>Attach the original document to its saved contract after checking its identity and file type.</summary>
    public async Task<Result<ContractFileDto>> Handle(UploadContractOriginalCommand request, CancellationToken ct)
    {
        var contract = await documents.FindContractAsync(request.Id, ct);
        if (contract == null)
        {
            return Result<ContractFileDto>.Failure("NOT_FOUND", 404);
        }

        if (request.Content == null || request.Length == 0)
        {
            return Result<ContractFileDto>.Failure("EMPTY_FILE", 400);
        }

        if (!string.Equals(Path.GetExtension(request.FileName), ".pdf", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(request.ContentType, "application/pdf", StringComparison.OrdinalIgnoreCase))
        {
            return Result<ContractFileDto>.Failure("INVALID_FILE_TYPE", 400);
        }

        var signature = new byte[5];
        if (await request.Content.ReadAtLeastAsync(signature, signature.Length, throwOnEndOfStream: false, cancellationToken: ct)
            != signature.Length || !signature.AsSpan().SequenceEqual("%PDF-"u8))
        {
            return Result<ContractFileDto>.Failure("INVALID_PDF", 400);
        }

        // MVC's form file stream can be rewound. Retain support for other input streams.
        using var buffer = request.Content.CanSeek ? null : new MemoryStream();
        if (buffer == null)
        {
            request.Content.Seek(-signature.Length, SeekOrigin.Current);
        }
        else
        {
            await buffer.WriteAsync(signature, ct);
            await request.Content.CopyToAsync(buffer, ct);
            buffer.Position = 0;
        }

        var storagePath = await files.SaveAsync(contract.ContractId, buffer ?? request.Content, ct);
        var fileName = Path.GetFileName(request.FileName);
        await documents.StorePdfAsync(new SalesContractOriginalPdf
        {
            ContractId = contract.ContractId,
            FileName = fileName,
            ContentType = "application/pdf",
            StoragePath = storagePath,
            UpdatedAt = DateTime.UtcNow
        }, ct);
        return Result<ContractFileDto>.Success(new(contract.ContractId, contract.ContractNo, fileName, request.Length));
    }
}
