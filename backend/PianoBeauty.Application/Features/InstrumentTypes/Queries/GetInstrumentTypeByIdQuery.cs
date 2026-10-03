using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;

namespace PianoBeauty.Application.Features.InstrumentTypes.Queries;

public record GetInstrumentTypeByIdQuery(long Id) : IRequest<Result<InstrumentTypeDetailDto>>;

public class GetInstrumentTypeByIdQueryHandler : IRequestHandler<GetInstrumentTypeByIdQuery, Result<InstrumentTypeDetailDto>>
{
    private readonly IInstrumentTypeRepository _typeRepository;
    private readonly IInstrumentModelRepository _modelRepository;

    public GetInstrumentTypeByIdQueryHandler(
        IInstrumentTypeRepository typeRepository,
        IInstrumentModelRepository modelRepository)
    {
        _typeRepository = typeRepository;
        _modelRepository = modelRepository;
    }

    public async Task<Result<InstrumentTypeDetailDto>> Handle(GetInstrumentTypeByIdQuery request, CancellationToken cancellationToken)
    {
        var instrumentType = await _typeRepository.GetByIdAsync(request.Id);
        if (instrumentType == null)
        {
            return Result<InstrumentTypeDetailDto>.Failure("Không tìm thấy loại nhạc cụ", 404);
        }

        var models = await _modelRepository.GetByTypeIdAsync(request.Id);
        var modelCount = models.Count;

        var dto = new InstrumentTypeDetailDto
        {
            InstrumentTypeId = instrumentType.InstrumentTypeId,
            TypeCode = instrumentType.TypeCode,
            TypeName = instrumentType.TypeName,
            Description = instrumentType.Description,
            IsActive = instrumentType.IsActive,
            CreatedAt = instrumentType.CreatedAt,
            UpdatedAt = instrumentType.UpdatedAt,
            ModelCount = modelCount,
            InstrumentCount = 0
        };

        return Result<InstrumentTypeDetailDto>.Success(dto);
    }
}
