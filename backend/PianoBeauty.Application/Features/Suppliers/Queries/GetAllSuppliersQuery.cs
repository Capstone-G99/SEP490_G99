using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Suppliers.DTOs;

namespace PianoBeauty.Application.Features.Suppliers.Queries;

public record GetAllSuppliersQuery(string? Status = null, string? Search = null) : IRequest<Result<IReadOnlyList<SupplierDto>>>;

public class GetAllSuppliersQueryHandler : IRequestHandler<GetAllSuppliersQuery, Result<IReadOnlyList<SupplierDto>>>
{
    private readonly ISupplierRepository _repository;

    public GetAllSuppliersQueryHandler(ISupplierRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<SupplierDto>>> Handle(GetAllSuppliersQuery request, CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Domain.Entities.Supplier> suppliers;

        if (!string.IsNullOrEmpty(request.Status))
        {
            suppliers = await _repository.GetByStatusAsync(request.Status);
        }
        else
        {
            suppliers = await _repository.GetAllAsync();
        }

        var dtos = suppliers.Select(s => new SupplierDto
        {
            SupplierId = s.SupplierId,
            SupplierCode = s.SupplierCode,
            SupplierName = s.SupplierName,
            Phone = s.Phone,
            Email = s.Email,
            Address = s.Address,
            Status = s.Status,
            CreatedAt = s.CreatedAt,
            UpdatedAt = s.UpdatedAt
        }).ToList();

        return Result<IReadOnlyList<SupplierDto>>.Success(dtos);
    }
}
