using MediatR;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record FindInvoiceFileQuery(long InvoiceId, string InvoiceNumber) : IRequest<OriginalInvoiceFile?>;
public sealed record FindContractPdfQuery(long ContractId) : IRequest<string?>;

public sealed class FindInvoiceFileQueryHandler(IInboundFileRepository files)
    : IRequestHandler<FindInvoiceFileQuery, OriginalInvoiceFile?>
{
    public Task<OriginalInvoiceFile?> Handle(FindInvoiceFileQuery request, CancellationToken cancellationToken)
    {
        return files.FindInvoiceAsync(request.InvoiceId, request.InvoiceNumber, cancellationToken);
    }
}

public sealed class FindContractPdfQueryHandler(IInboundFileRepository files)
    : IRequestHandler<FindContractPdfQuery, string?>
{
    public Task<string?> Handle(FindContractPdfQuery request, CancellationToken cancellationToken)
    {
        return Task.FromResult(files.FindContractPdf(request.ContractId));
    }
}
