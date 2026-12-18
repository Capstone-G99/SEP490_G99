using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Reports;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IReportsRepository
{
    Task<OperationOutcome> GetInventorySummaryAsync(
        DateTime from,
        DateTime to,
        string groupBy,
        CancellationToken cancellationToken);
}
