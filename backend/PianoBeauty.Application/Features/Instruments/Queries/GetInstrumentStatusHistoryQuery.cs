using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.DTOs;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record GetInstrumentStatusHistoryQuery(long Id) : IRequest<Result<IReadOnlyList<InstrumentStatusHistoryDto>>>;

public class GetInstrumentStatusHistoryQueryHandler(IInstrumentRepository instruments)
    : IRequestHandler<GetInstrumentStatusHistoryQuery, Result<IReadOnlyList<InstrumentStatusHistoryDto>>>
{
    /// <summary>UC-06: returns real chronological status changes (200), 400 for invalid IDs or 404 for missing instruments; does not alter movements.</summary>
    public async Task<Result<IReadOnlyList<InstrumentStatusHistoryDto>>> Handle(GetInstrumentStatusHistoryQuery request, CancellationToken cancellationToken)
    {
        if (request.Id < 1) return Result<IReadOnlyList<InstrumentStatusHistoryDto>>.Failure("ID không hợp lệ", 400);
        if (!await instruments.ExistsAsync(request.Id, cancellationToken))
            return Result<IReadOnlyList<InstrumentStatusHistoryDto>>.Failure("Không tìm thấy nhạc cụ", 404);
        return Result<IReadOnlyList<InstrumentStatusHistoryDto>>.Success(await instruments.GetStatusHistoryAsync(request.Id, cancellationToken));
    }
}
