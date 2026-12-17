using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Accounting;

public sealed record GetMoneySourcesQuery() : IRequest<OperationOutcome>;

public sealed class GetMoneySourcesQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetMoneySourcesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetMoneySourcesQuery request, CancellationToken cancellationToken)
    {
        return repository.SourcesAsync(cancellationToken);
    }
}

public sealed record GetAccountingEmployeesQuery() : IRequest<OperationOutcome>;

public sealed class GetAccountingEmployeesQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetAccountingEmployeesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetAccountingEmployeesQuery request, CancellationToken cancellationToken)
    {
        return repository.EmployeesAsync(cancellationToken);
    }
}

public sealed record GetPayrollQuery() : IRequest<OperationOutcome>;

public sealed class GetPayrollQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetPayrollQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetPayrollQuery request, CancellationToken cancellationToken)
    {
        return repository.PayrollAsync(cancellationToken);
    }
}

public sealed record GetCashEntriesQuery() : IRequest<OperationOutcome>;

public sealed class GetCashEntriesQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetCashEntriesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetCashEntriesQuery request, CancellationToken cancellationToken)
    {
        return repository.EntriesAsync(cancellationToken);
    }
}

public sealed record GetAccountingOrdersQuery() : IRequest<OperationOutcome>;

public sealed class GetAccountingOrdersQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetAccountingOrdersQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetAccountingOrdersQuery request, CancellationToken cancellationToken)
    {
        return repository.OrdersAsync(cancellationToken);
    }
}

public sealed record GetAccountingReportsQuery(DateTime From, DateTime To) : IRequest<OperationOutcome>;

public sealed class GetAccountingReportsQueryHandler(IAccountingRepository repository)
    : IRequestHandler<GetAccountingReportsQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetAccountingReportsQuery request, CancellationToken cancellationToken)
    {
        return repository.ReportsAsync(request.From, request.To, cancellationToken);
    }
}
