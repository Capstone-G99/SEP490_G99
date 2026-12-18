using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IBusinessInventoryRepository
{
    Task<Result<BusinessInventoryResponseDto>> GetRepairMaterialRequestsAsync(CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> IssueRepairMaterialsAsync(
        long id,
        IssueRepairMaterialsDto? input,
        bool isTechnician,
        CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetRepairReviewAsync(long id, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> ApproveOrderIncidentsAsync(long id, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetRepairMaterialsAsync(long? repairOrderId, bool isTechnician, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetOnSiteRepairMaterialsAsync(bool isTechnician, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetSparePartIssuesAsync(bool isTechnician, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> UpdateRepairMaterialUsageAsync(
        long id,
        UpdateMaterialUsageDto input,
        bool isTechnician,
        CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> UpdateOutboundOrderPricesAsync(long id, UpdateOutboundOrderPricesDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetPartGroupsAsync(CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetPartRecommendationsAsync(long id, int quantity, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetInstrumentAssessmentsAsync(long? repairOrderId, long? instrumentId, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> CreateInstrumentAssessmentAsync(
        CreateInstrumentAssessmentDto input,
        bool canAssessOthers,
        bool isTechnician,
        CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> ReviewInstrumentAssessmentAsync(long id, ReviewBusinessInventoryDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> ReviewUnrepairableOrderAsync(
        long repairOrderId,
        ReviewBusinessInventoryDto input,
        CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetCustomerReturnsAsync(CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> RequestCustomerReturnAsync(CreateCustomerReturnDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> ReceiveCustomerReturnAsync(long id, ReceiveCustomerReturnDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> InspectCustomerReturnAsync(long id, InspectCustomerReturnDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> GetStocktakesAsync(bool owner, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> CreateStocktakeAsync(CreateStocktakeDto input, CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> SubmitStocktakeCountAsync(
        long id,
        List<StocktakeCountDto> input,
        bool isAdmin,
        CancellationToken ct);
    Task<Result<BusinessInventoryResponseDto>> ReviewStocktakeCountAsync(long id, ReviewBusinessInventoryDto input, CancellationToken ct);
}
