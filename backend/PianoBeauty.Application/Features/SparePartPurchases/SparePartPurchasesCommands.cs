using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.SparePartPurchases;

public sealed record ReceiveSparePartPurchaseCommand(PurchaseInput Input) : IRequest<OperationOutcome>;

public sealed class ReceiveSparePartPurchaseCommandHandler(ISparePartPurchasesRepository repository)
    : IRequestHandler<ReceiveSparePartPurchaseCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        ReceiveSparePartPurchaseCommand request,
        CancellationToken cancellationToken)
    {
        return repository.ReceiveAsync(request.Input, cancellationToken);
    }
}
