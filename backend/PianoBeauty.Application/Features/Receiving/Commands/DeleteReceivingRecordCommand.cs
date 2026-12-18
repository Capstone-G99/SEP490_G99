using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Xoá một phiếu nhập kho đang ở trạng thái <c>Draft</c> (chưa kiểm hàng).
///
/// Vì sao cần:
///   Khi Owner tạo phiếu nhập từ Commercial Invoice, mỗi dòng nhập được gọi
///   bằng một request riêng. Nếu request thứ N thất bại (ví dụ serial trùng với
///   đàn đã có trong kho), các dòng trước đó đã được ghi vào DB và phiếu nhập
///   bị bỏ rơi ở trạng thái <c>Draft</c> với dữ liệu dang dở. Command này cho
///   phép rollback sạch: xoá phiếu nhập cùng toàn bộ dòng nhập của nó.
///
/// Ràng buộc:
///   - Chỉ xoá được phiếu ở trạng thái <c>Draft</c> (chưa kiểm hàng, chưa vào kho).
///   - Phiếu đã materialize đàn vào kho (<c>PendingPlacement</c> trở đi) thì
///     không được xoá — đàn đã nằm trong kho, phải dùng luồng hoàn tất nhập kho.
/// </summary>
public record DeleteReceivingRecordCommand(long ReceivingRecordId)
    : IRequest<Result<bool>>;

public sealed class DeleteReceivingRecordCommandHandler
    : IRequestHandler<DeleteReceivingRecordCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public DeleteReceivingRecordCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(
        DeleteReceivingRecordCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<bool>.Failure("Chưa đăng nhập", 401);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<bool>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        // Chỉ cho xoá phiếu còn ở bước ghi nhận ban đầu. Mọi trạng thái sau đó
        // đều đã/đang đưa đàn vào kho nên phải đi tiếp luồng xếp kho.
        if (!string.Equals(record.Status, ReceivingRecordStatus.Draft, System.StringComparison.Ordinal))
        {
            return Result<bool>.Failure(
                "Chỉ được xoá phiếu nhập đang ở trạng thái nhập liệu (Draft). "
                + "Phiếu đã qua bước kiểm hàng không thể xoá.", 409);
        }

        // Đàn đã materialize vào kho (không xảy ra ở Draft, nhưng đây là chốt chặn
        // an toàn): nếu có dòng đã gắn Instrument thì không được xoá.
        if (record.Instruments.Any(line => line.MaterialisedInstrumentId.HasValue))
        {
            return Result<bool>.Failure(
                "Phiếu nhập đã có nhạc cụ được ghi vào kho, không thể xoá", 409);
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            // Xoá dòng nhập trước, rồi xoá header (FK cascade đã cấu hình nhưng
            // xoá tường minh giúp tránh ràng buộc delete behaviour đổi theo schema).
            if (record.Instruments.Count > 0)
            {
                await _uow.ReceivingInstruments.RemoveRangeAsync(record.Instruments.ToList(), ct);
            }

            if (record.QuantityEntries.Count > 0)
            {
                await _uow.ReceivingQuantityEntries.RemoveRangeAsync(
                    record.QuantityEntries.ToList(), ct);
            }

            await _uow.ReceivingRecords.RemoveAsync(record, ct);
        }, cancellationToken);

        return Result<bool>.Success(true, 200);
    }
}
