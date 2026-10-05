using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Suppliers.DTOs;

namespace PianoBeauty.Application.Features.Suppliers.Queries;

public record GetSupplierByIdQuery(long Id) : IRequest<Result<SupplierDetailDto>>;

public class GetSupplierByIdQueryHandler : IRequestHandler<GetSupplierByIdQuery, Result<SupplierDetailDto>>
{
    private readonly ISupplierRepository _supplierRepository;
    private readonly IBatchRepository _batchRepository;

    public GetSupplierByIdQueryHandler(ISupplierRepository supplierRepository, IBatchRepository batchRepository)
    {
        _supplierRepository = supplierRepository;
        _batchRepository = batchRepository;
    }

    public async Task<Result<SupplierDetailDto>> Handle(GetSupplierByIdQuery request, CancellationToken cancellationToken)
    {
        var supplier = await _supplierRepository.GetByIdAsync(request.Id);
        if (supplier == null)
        {
            return Result<SupplierDetailDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        var batches = await _batchRepository.GetBySupplierIdAsync(request.Id);
        var batchCount = batches.Count;

        var dto = new SupplierDetailDto
        {
            SupplierId = supplier.SupplierId,
            SupplierCode = supplier.SupplierCode,
            SupplierName = supplier.SupplierName,
            Phone = supplier.Phone,
            Email = supplier.Email,
            Address = supplier.Address,
            Status = supplier.Status,
            CreatedAt = supplier.CreatedAt,
            UpdatedAt = supplier.UpdatedAt,
            BatchCount = batchCount,
            InstrumentCount = 0
        };

        return Result<SupplierDetailDto>.Success(dto);
    }
}
