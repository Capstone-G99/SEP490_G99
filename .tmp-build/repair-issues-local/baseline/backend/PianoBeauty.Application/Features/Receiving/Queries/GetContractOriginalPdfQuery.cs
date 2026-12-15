using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetContractOriginalPdfQuery(long ContractId) : IRequest<ContractPdfDto?>;

public sealed class GetContractOriginalPdfQueryHandler(IInboundDocumentRepository store)
    : IRequestHandler<GetContractOriginalPdfQuery, ContractPdfDto?>
{
    public async Task<ContractPdfDto?> Handle(GetContractOriginalPdfQuery request, CancellationToken ct)
    {
        var pdf = await store.GetOriginalPdfAsync(request.ContractId, ct);
        return pdf == null ? null : new ContractPdfDto(pdf.Content, pdf.ContentType, pdf.FileName);
    }
}
