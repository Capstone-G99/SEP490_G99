using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentModels.DTOs;

namespace PianoBeauty.Application.Features.InstrumentModels.Queries;

public record GetInstrumentModelByIdQuery(long Id) : IRequest<Result<InstrumentModelDetailDto>>;

public class GetInstrumentModelByIdQueryHandler : IRequestHandler<GetInstrumentModelByIdQuery, Result<InstrumentModelDetailDto>>
{
    private readonly IInstrumentModelRepository _modelRepository;

    public GetInstrumentModelByIdQueryHandler(IInstrumentModelRepository modelRepository)
    {
        _modelRepository = modelRepository;
    }

    public async Task<Result<InstrumentModelDetailDto>> Handle(GetInstrumentModelByIdQuery request, CancellationToken cancellationToken)
    {
        var model = await _modelRepository.GetByIdWithDetailsAsync(request.Id);
        if (model == null)
        {
            return Result<InstrumentModelDetailDto>.Failure("Không tìm thấy model", 404);
        }

        var dto = new InstrumentModelDetailDto
        {
            ModelId = model.ModelId,
            BrandId = model.BrandId,
            InstrumentTypeId = model.InstrumentTypeId,
            ModelName = model.ModelName,
            Description = model.Description,
            IsActive = model.IsActive,
            CreatedAt = model.CreatedAt,
            UpdatedAt = model.UpdatedAt,
            Brand = model.Brand != null ? new BrandDto
            {
                BrandId = model.Brand.BrandId,
                BrandName = model.Brand.BrandName
            } : null,
            InstrumentType = model.InstrumentType != null ? new InstrumentTypeDto
            {
                InstrumentTypeId = model.InstrumentType.InstrumentTypeId,
                TypeName = model.InstrumentType.TypeName
            } : null,
            InstrumentCount = 0
        };

        return Result<InstrumentModelDetailDto>.Success(dto);
    }
}
