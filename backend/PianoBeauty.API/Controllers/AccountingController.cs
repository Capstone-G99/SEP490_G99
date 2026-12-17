using MediatR;
using PianoBeauty.Application.Features.Accounting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/accounting")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT")]
public sealed class AccountingController(ISender sender) : ControllerBase
{
    [HttpPost("orders/{id:long}/reconcile-history")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ReconcileHistory(long id, HistoricalOrderInput input, CancellationToken cancellationToken)
    {
        var command = new ReconcileOrderHistoryCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("sources")]
    public async Task<IActionResult> Sources(CancellationToken cancellationToken)
    {
        var query = new GetMoneySourcesQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("sources")]
    public async Task<IActionResult> CreateSource(SourceInput input, CancellationToken cancellationToken)
    {
        var command = new CreateMoneySourceCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("employees")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> Employees(CancellationToken cancellationToken)
    {
        var query = new GetAccountingEmployeesQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("salaries")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> Salary(SalaryInput input, CancellationToken cancellationToken)
    {
        var command = new SetEmployeeSalaryCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("payroll")]
    public async Task<IActionResult> Payroll(CancellationToken cancellationToken)
    {
        var query = new GetPayrollQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("payroll")]
    public async Task<IActionResult> GeneratePayroll(PayrollInput input, CancellationToken cancellationToken)
    {
        var command = new GeneratePayrollCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("entries")]
    public async Task<IActionResult> Entries(CancellationToken cancellationToken)
    {
        var query = new GetCashEntriesQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("entries")]
    public async Task<IActionResult> RecordCash(CashInput input, CancellationToken cancellationToken)
    {
        var command = new RecordCashEntryCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("orders")]
    public async Task<IActionResult> Orders(CancellationToken cancellationToken)
    {
        var query = new GetAccountingOrdersQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("orders/{id:long}/delivery")]
    public async Task<IActionResult> Delivery(long id, CancellationToken cancellationToken)
    {
        var command = new ConfirmAccountingDeliveryCommand(id);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost("orders/{id:long}/completion")]
    public async Task<IActionResult> Completion(long id, DeliveryInput input, CancellationToken cancellationToken)
    {
        var command = new SetAccountingCompletionCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("reports")]
    public async Task<IActionResult> Reports(DateTime from, DateTime to, CancellationToken cancellationToken)
    {
        var query = new GetAccountingReportsQuery(from, to);
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }
}
