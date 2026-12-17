using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Reports;

public sealed record GetInventorySummaryQuery(DateTime From, DateTime To, string GroupBy) : IRequest<OperationOutcome>;

public sealed class GetInventorySummaryQueryHandler(IReportsRepository repository)
    : IRequestHandler<GetInventorySummaryQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetInventorySummaryQuery request, CancellationToken cancellationToken)
    {
        return repository.GetInventorySummaryAsync(request.From, request.To, request.GroupBy, cancellationToken);
    }
}
