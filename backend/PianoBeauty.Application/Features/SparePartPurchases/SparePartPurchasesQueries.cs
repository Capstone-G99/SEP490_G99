using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.SparePartPurchases;

public sealed record GetSparePartPurchasesQuery(long? ReceiptId = null) : IRequest<OperationOutcome>;

public sealed class GetSparePartPurchasesQueryHandler(ISparePartPurchasesRepository repository)
    : IRequestHandler<GetSparePartPurchasesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetSparePartPurchasesQuery request, CancellationToken cancellationToken)
    {
        return repository.ListAsync(cancellationToken, request.ReceiptId);
    }
}

public sealed record CountSparePartPurchasesQuery() : IRequest<OperationOutcome>;

public sealed class CountSparePartPurchasesQueryHandler(ISparePartPurchasesRepository repository)
    : IRequestHandler<CountSparePartPurchasesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(CountSparePartPurchasesQuery request, CancellationToken cancellationToken)
    {
        return repository.CountAsync(cancellationToken);
    }
}

public sealed record GetPurchasedLotsQuery() : IRequest<OperationOutcome>;

public sealed class GetPurchasedLotsQueryHandler(ISparePartPurchasesRepository repository)
    : IRequestHandler<GetPurchasedLotsQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetPurchasedLotsQuery request, CancellationToken cancellationToken)
    {
        return repository.LotsAsync(cancellationToken);
    }
}
