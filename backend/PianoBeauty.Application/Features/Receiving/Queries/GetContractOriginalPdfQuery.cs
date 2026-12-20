using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetContractOriginalPdfQuery(long ContractId) : IRequest<ContractPdfDto?>;

public sealed class GetContractOriginalPdfQueryHandler(IInboundDocumentRepository store, IContractPdfStorage files)
    : IRequestHandler<GetContractOriginalPdfQuery, ContractPdfDto?>
{
    public async Task<ContractPdfDto?> Handle(GetContractOriginalPdfQuery request, CancellationToken ct)
    {
        var pdf = await store.GetOriginalPdfAsync(request.ContractId, ct);
        if (pdf == null) return null;
        var physicalPath = pdf.StoragePath == null ? null : files.FindPath(request.ContractId, pdf.StoragePath);
        return physicalPath == null && pdf.LegacyContent == null
            ? null
            : new ContractPdfDto(physicalPath, pdf.LegacyContent, pdf.ContentType, pdf.FileName);
    }
}
