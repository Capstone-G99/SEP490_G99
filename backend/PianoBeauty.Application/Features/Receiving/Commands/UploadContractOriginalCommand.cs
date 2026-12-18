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

public sealed class UploadContractOriginalCommandHandler(IInboundDocumentRepository documents) : IRequestHandler<UploadContractOriginalCommand, Result<ContractFileDto>>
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

        await using var buffer = new MemoryStream((int)Math.Min(request.Length, int.MaxValue));
        await request.Content.CopyToAsync(buffer, ct);
        var content = buffer.ToArray();
        if (content.Length < 5 || content[0] != (byte)'%' || content[1] != (byte)'P'
            || content[2] != (byte)'D' || content[3] != (byte)'F' || content[4] != (byte)'-')
        {
            return Result<ContractFileDto>.Failure("INVALID_PDF", 400);
        }

        await documents.StorePdfAsync(new SalesContractOriginalPdf
        {
            ContractId = contract.ContractId,
            FileName = Path.GetFileName(request.FileName),
            ContentType = "application/pdf",
            Content = content,
            UpdatedAt = DateTime.UtcNow
        }, ct);
        return Result<ContractFileDto>.Success(new(contract.ContractId, contract.ContractNo, Path.GetFileName(request.FileName), request.Length));
    }
}
