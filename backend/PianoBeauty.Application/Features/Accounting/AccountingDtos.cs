
namespace PianoBeauty.Application.Features.Accounting;

public record SourceInput(string Name, string Type);

public record SalaryInput(long UserId, decimal Amount, DateTime EffectiveFrom);

public record PayrollInput(int Year, int Month);

public record CashInput(
    string RequestKey,
    long MoneySourceId,
    string Direction,
    string Category,
    decimal Amount,
    DateTime OccurredAt,
        long? OutboundOrderId,
        long? PayrollEntryId,
        string SalesChannel,
        string Notes);

public record DeliveryInput(bool Complete);

public record HistoricalPriceLine(long OutboundOrderItemId, decimal SalePrice, decimal CostPrice);

public record HistoricalOrderInput(
    string SalesChannel,
    DateTime DeliveredAt,
    List<HistoricalPriceLine> Items);
