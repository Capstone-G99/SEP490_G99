using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetDiscrepancyReportsQuery : IRequest<Result<IReadOnlyList<DiscrepancyReportDto>>>;

public sealed class GetDiscrepancyReportsQueryHandler
    : IRequestHandler<GetDiscrepancyReportsQuery, Result<IReadOnlyList<DiscrepancyReportDto>>>
{
    private readonly IDiscrepancyReportRepository _reports;
    public GetDiscrepancyReportsQueryHandler(IDiscrepancyReportRepository reports) => _reports = reports;

    public async Task<Result<IReadOnlyList<DiscrepancyReportDto>>> Handle(GetDiscrepancyReportsQuery request, CancellationToken cancellationToken)
    {
        var reports = await _reports.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<DiscrepancyReportDto>>.Success(reports.Select(item => DiscrepancyReportMapper.ToDto(item)).ToList());
    }
}
