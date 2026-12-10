using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Instruments.Queries;

public record InstrumentAgeOptionDto(string Value, string Label, int SortDays);

public record GetInstrumentAgeOptionsQuery : IRequest<Result<IReadOnlyList<InstrumentAgeOptionDto>>>;

public class GetInstrumentAgeOptionsQueryHandler(IInstrumentRepository instrumentRepository)
    : IRequestHandler<GetInstrumentAgeOptionsQuery, Result<IReadOnlyList<InstrumentAgeOptionDto>>>
{
    public async Task<Result<IReadOnlyList<InstrumentAgeOptionDto>>> Handle(
        GetInstrumentAgeOptionsQuery request,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow.Date;
        var instruments = await instrumentRepository.GetAllAsync();
        var options = instruments
            .Select(instrument =>
            {
                var receivedAt = instrument.ReceivedAt ?? instrument.CreatedAt;
                var days = Math.Max(0, (int)(now - receivedAt.Date).TotalDays);
                if (days >= 365)
                {
                    var years = days / 365;
                    return new InstrumentAgeOptionDto($"{years} năm", $"{years} năm", years * 365);
                }
                if (days >= 30)
                {
                    var months = days / 30;
                    return new InstrumentAgeOptionDto($"{months} tháng", $"{months} tháng", months * 30);
                }
                return new InstrumentAgeOptionDto($"{days} ngày", $"{days} ngày", days);
            })
            .GroupBy(option => option.Value, StringComparer.OrdinalIgnoreCase)
            .Select(group => group.First())
            .OrderBy(option => option.SortDays)
            .ToList();

        return Result<IReadOnlyList<InstrumentAgeOptionDto>>.Success(options);
    }
}
