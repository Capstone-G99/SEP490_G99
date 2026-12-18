using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Accounting;

public sealed record ReconcileOrderHistoryCommand(long Id, HistoricalOrderInput Input) : IRequest<OperationOutcome>;

public sealed class ReconcileOrderHistoryCommandHandler(IAccountingRepository repository)
    : IRequestHandler<ReconcileOrderHistoryCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(ReconcileOrderHistoryCommand request, CancellationToken cancellationToken)
    {
        return repository.ReconcileHistoryAsync(request.Id, request.Input, cancellationToken);
    }
}

public sealed record CreateMoneySourceCommand(SourceInput Input) : IRequest<OperationOutcome>;

public sealed class CreateMoneySourceCommandHandler(IAccountingRepository repository)
    : IRequestHandler<CreateMoneySourceCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(CreateMoneySourceCommand request, CancellationToken cancellationToken)
    {
        return repository.CreateSourceAsync(request.Input, cancellationToken);
    }
}

public sealed record SetEmployeeSalaryCommand(SalaryInput Input) : IRequest<OperationOutcome>;

public sealed class SetEmployeeSalaryCommandHandler(IAccountingRepository repository)
    : IRequestHandler<SetEmployeeSalaryCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(SetEmployeeSalaryCommand request, CancellationToken cancellationToken)
    {
        return repository.SalaryAsync(request.Input, cancellationToken);
    }
}

public sealed record GeneratePayrollCommand(PayrollInput Input) : IRequest<OperationOutcome>;

public sealed class GeneratePayrollCommandHandler(IAccountingRepository repository)
    : IRequestHandler<GeneratePayrollCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GeneratePayrollCommand request, CancellationToken cancellationToken)
    {
        return repository.GeneratePayrollAsync(request.Input, cancellationToken);
    }
}

public sealed record RecordCashEntryCommand(CashInput Input) : IRequest<OperationOutcome>;

public sealed class RecordCashEntryCommandHandler(IAccountingRepository repository)
    : IRequestHandler<RecordCashEntryCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(RecordCashEntryCommand request, CancellationToken cancellationToken)
    {
        return repository.RecordCashAsync(request.Input, cancellationToken);
    }
}

public sealed record ConfirmAccountingDeliveryCommand(long Id) : IRequest<OperationOutcome>;

public sealed class ConfirmAccountingDeliveryCommandHandler(IAccountingRepository repository)
    : IRequestHandler<ConfirmAccountingDeliveryCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        ConfirmAccountingDeliveryCommand request,
        CancellationToken cancellationToken)
    {
        return repository.DeliveryAsync(request.Id, cancellationToken);
    }
}

public sealed record SetAccountingCompletionCommand(long Id, DeliveryInput Input) : IRequest<OperationOutcome>;

public sealed class SetAccountingCompletionCommandHandler(IAccountingRepository repository)
    : IRequestHandler<SetAccountingCompletionCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        SetAccountingCompletionCommand request,
        CancellationToken cancellationToken)
    {
        return repository.CompletionAsync(request.Id, request.Input, cancellationToken);
    }
}
