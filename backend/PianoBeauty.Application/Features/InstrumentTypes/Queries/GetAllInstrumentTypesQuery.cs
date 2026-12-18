using MediatR;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;

namespace PianoBeauty.Application.Features.InstrumentTypes.Queries;

public record GetAllInstrumentTypesQuery(bool? IsActive = null) : IRequest<Result<IReadOnlyList<InstrumentTypeDto>>>;

public class GetAllInstrumentTypesQueryHandler : IRequestHandler<GetAllInstrumentTypesQuery, Result<IReadOnlyList<InstrumentTypeDto>>>
{
    private readonly IInstrumentTypeRepository _repository;

    public GetAllInstrumentTypesQueryHandler(IInstrumentTypeRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<InstrumentTypeDto>>> Handle(
        GetAllInstrumentTypesQuery request,
        CancellationToken cancellationToken = default)
    {
        var instrumentTypes = await _repository.GetAllAsync();

        if (request.IsActive.HasValue)
        {
            instrumentTypes = instrumentTypes.Where(t => t.IsActive == request.IsActive.Value).ToList();
        }

        var dtos = instrumentTypes
            .Select(t => new InstrumentTypeDto
        {
            InstrumentTypeId = t.InstrumentTypeId,
            TypeName = t.TypeName,
            Description = t.Description,
            IsActive = t.IsActive,
            CreatedAt = t.CreatedAt,
            UpdatedAt = t.UpdatedAt
        })
            .ToList();

        return Result<IReadOnlyList<InstrumentTypeDto>>.Success(dtos);
    }
}
