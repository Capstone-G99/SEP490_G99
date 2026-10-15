using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Batches.Commands;

public record UpdateBatchCommand(long Id, UpdateBatchDto Dto) : IRequest<Result<BatchDto>>;

public class UpdateBatchCommandHandler : IRequestHandler<UpdateBatchCommand, Result<BatchDto>>
{
    private readonly IBatchRepository _repository;
    private readonly ISupplierRepository _supplierRepository;

    public UpdateBatchCommandHandler(IBatchRepository repository, ISupplierRepository supplierRepository)
    {
        _repository = repository;
        _supplierRepository = supplierRepository;
    }

    public async Task<Result<BatchDto>> Handle(UpdateBatchCommand request, CancellationToken cancellationToken = default)
    {
        var batch = await _repository.GetByIdAsync(request.Id);
        if (batch == null)
        {
            return Result<BatchDto>.Failure("Không tìm thấy lô hàng", 404);
        }

        if (request.Dto.SupplierId.HasValue &&
            !await _supplierRepository.ExistsAsync(request.Dto.SupplierId.Value))
        {
            return Result<BatchDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        batch.Source = request.Dto.Source ?? batch.Source;
        if (request.Dto.SupplierId.HasValue)
        {
            batch.SupplierId = request.Dto.SupplierId;
        }
        if (request.Dto.ReceivedDate.HasValue)
        {
            batch.ReceivedDate = request.Dto.ReceivedDate;
        }
        if (request.Dto.Notes is not null)
        {
            batch.Notes = request.Dto.Notes;
        }
        if (!string.IsNullOrWhiteSpace(request.Dto.Status))
        {
            batch.Status = request.Dto.Status.Trim();
        }

        await _repository.UpdateAsync(batch);

        var dto = new BatchDto
        {
            BatchId = batch.BatchId,
            BatchCode = batch.BatchCode,
            Source = batch.Source,
            SupplierId = batch.SupplierId,
            ReceivedDate = batch.ReceivedDate,
            Notes = batch.Notes,
            Status = batch.Status,
            CreatedAt = batch.CreatedAt,
            UpdatedAt = batch.UpdatedAt
        };

        return Result<BatchDto>.Success(dto);
    }
}

public class UpdateBatchCommandValidator : AbstractValidator<UpdateBatchCommand>
{
    public UpdateBatchCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.Source)
            .MaximumLength(100).WithMessage("Nguồn gốc không được vượt quá 100 ký tự");
    }
}
