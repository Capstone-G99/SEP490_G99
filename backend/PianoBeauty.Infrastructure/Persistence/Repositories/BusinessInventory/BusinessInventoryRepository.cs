using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository(PianoBeautyDbContext db, ICurrentUserService actor)
    : IBusinessInventoryRepository
{
    private static Result<BusinessInventoryResponseDto> Ok()
    {
        return Result<BusinessInventoryResponseDto>.Success(new(IsEmpty: true));
    }

    private static Result<BusinessInventoryResponseDto> Ok(object value)
    {
        return Result<BusinessInventoryResponseDto>.Success(new(value));
    }

    private static Result<BusinessInventoryResponseDto> NotFound()
    {
        return Result<BusinessInventoryResponseDto>.Failure(BusinessInventoryResponseDto.DefaultError, 404);
    }

    private static Result<BusinessInventoryResponseDto> Forbid()
    {
        return Result<BusinessInventoryResponseDto>.Failure(BusinessInventoryResponseDto.DefaultError, 403);
    }

    private static Result<BusinessInventoryResponseDto> BadRequest(string message)
    {
        return Result<BusinessInventoryResponseDto>.Failure(message, 400);
    }

    private static Result<BusinessInventoryResponseDto> Conflict(string message)
    {
        return Result<BusinessInventoryResponseDto>.Failure(message, 409);
    }
}
