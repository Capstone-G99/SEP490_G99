using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentModels.DTOs;

namespace PianoBeauty.Application.Features.InstrumentModels.Queries;

public record GetAllInstrumentModelsQuery(
    long? BrandId = null,
    long? InstrumentTypeId = null,
    bool? IsActive = null) : IRequest<Result<IReadOnlyList<InstrumentModelDto>>>;

public class GetAllInstrumentModelsQueryHandler : IRequestHandler<GetAllInstrumentModelsQuery, Result<IReadOnlyList<InstrumentModelDto>>>
{
    private readonly IInstrumentModelRepository _repository;

    public GetAllInstrumentModelsQueryHandler(IInstrumentModelRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<InstrumentModelDto>>> Handle(
        GetAllInstrumentModelsQuery request,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Domain.Entities.InstrumentModel> models;

        if (request.BrandId.HasValue)
        {
            models = await _repository.GetByBrandIdAsync(request.BrandId.Value);
        }
        else if (request.InstrumentTypeId.HasValue)
        {
            models = await _repository.GetByTypeIdAsync(request.InstrumentTypeId.Value);
        }
        else
        {
            models = await _repository.GetAllAsync();
        }

        if (request.IsActive.HasValue)
        {
            models = models.Where(m => m.IsActive == request.IsActive.Value).ToList();
        }

        var dtos = models
            .Select(m => new InstrumentModelDto
        {
            ModelId = m.ModelId,
            BrandId = m.BrandId,
            InstrumentTypeId = m.InstrumentTypeId,
            ModelName = m.ModelName,
            Description = m.Description,
            IsActive = m.IsActive,
            CreatedAt = m.CreatedAt,
            UpdatedAt = m.UpdatedAt
        })
            .ToList();

        return Result<IReadOnlyList<InstrumentModelDto>>.Success(dtos);
    }
}
