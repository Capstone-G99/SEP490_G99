using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Accounting;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IAccountingRepository
{
    Task<OperationOutcome> ReconcileHistoryAsync(long id, HistoricalOrderInput input, CancellationToken ct);
    Task<OperationOutcome> SourcesAsync(CancellationToken ct);
    Task<OperationOutcome> CreateSourceAsync(SourceInput input, CancellationToken ct);
    Task<OperationOutcome> EmployeesAsync(CancellationToken ct);
    Task<OperationOutcome> SalaryAsync(SalaryInput input, CancellationToken ct);
    Task<OperationOutcome> PayrollAsync(CancellationToken ct);
    Task<OperationOutcome> GeneratePayrollAsync(PayrollInput input, CancellationToken ct);
    Task<OperationOutcome> EntriesAsync(CancellationToken ct);
    Task<OperationOutcome> RecordCashAsync(CashInput input, CancellationToken ct);
    Task<OperationOutcome> OrdersAsync(CancellationToken ct);
    Task<OperationOutcome> DeliveryAsync(long id, CancellationToken ct);
    Task<OperationOutcome> CompletionAsync(long id, DeliveryInput input, CancellationToken ct);
    Task<OperationOutcome> ReportsAsync(DateTime from, DateTime to, CancellationToken ct);
}
