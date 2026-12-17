using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.InstrumentSellingPrices;

public sealed record SetSellingPriceCommand(PriceInput Input) : IRequest<OperationOutcome>;

public sealed class SetSellingPriceCommandHandler(IInstrumentSellingPricesRepository repository)
    : IRequestHandler<SetSellingPriceCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(SetSellingPriceCommand request, CancellationToken cancellationToken)
    {
        return repository.SetPriceAsync(request.Input, cancellationToken);
    }
}

public sealed record SetInstrumentPriceCommand(long InstrumentId, InstrumentPriceInput Input) : IRequest<OperationOutcome>;

public sealed class SetInstrumentPriceCommandHandler(IInstrumentSellingPricesRepository repository)
    : IRequestHandler<SetInstrumentPriceCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(SetInstrumentPriceCommand request, CancellationToken cancellationToken)
    {
        return repository.SetInstrumentPriceAsync(request.InstrumentId, request.Input, cancellationToken);
    }
}

public sealed record ResetInstrumentPriceCommand(long InstrumentId) : IRequest<OperationOutcome>;

public sealed class ResetInstrumentPriceCommandHandler(IInstrumentSellingPricesRepository repository)
    : IRequestHandler<ResetInstrumentPriceCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(ResetInstrumentPriceCommand request, CancellationToken cancellationToken)
    {
        return repository.ResetInstrumentPriceAsync(request.InstrumentId, cancellationToken);
    }
}
