using PianoBeauty.Application.Features.Receiving.Queries;
using MediatR;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/sales-contracts")]
[Authorize]
[PermissionAuthorize(PermissionCodes.SalesContractRead)]
public class SalesContractsController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IWebHostEnvironment _environment;

    public SalesContractsController(IWebHostEnvironment environment, ISender sender)
    {
        _environment = environment;
        _sender = sender;
    }

    private string GetOriginalPdfPath(long contractId, bool createDirectory = false)
    {
        var directory = Path.Combine(_environment.ContentRootPath, "App_Data", "sales-contract-pdfs");
        if (createDirectory) Directory.CreateDirectory(directory);
        return Path.Combine(directory, $"{contractId}.pdf");
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        return Ok(await _sender.Send(new ListInboundContractsQuery()));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(string id)
    {
        var contract = await _sender.Send(new GetInboundContractQuery(id));
        return contract == null
            ? NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } })
            : Ok(contract);
    }

    [HttpPost("{id}/original-pdf")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> UploadOriginalPdf(string id, IFormFile file, CancellationToken ct)
    {
        using var stream = file?.OpenReadStream();
        var result = await _sender.Send(new UploadContractOriginalCommand(id, file?.FileName ?? "", file?.ContentType, file?.Length ?? 0, stream), ct);
        if (result.IsSuccess) return Ok(result.Data);
        var message = result.Error switch
        {
            "NOT_FOUND" => "Không tìm thấy hợp đồng",
            "EMPTY_FILE" => "File PDF không được để trống",
            "INVALID_FILE_TYPE" => "Chỉ chấp nhận file PDF",
            "INVALID_PDF" => "Nội dung file không phải PDF hợp lệ",
            _ => result.Error
        };
        return StatusCode(result.StatusCode, new { error = new { code = result.Error, message } });
    }

    [HttpGet("{id}/original-pdf")]
    public async Task<IActionResult> DownloadOriginalPdf(string id)
    {
        var contract = await _sender.Send(new GetInboundContractQuery(id));
        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        var stored = await _sender.Send(new GetContractOriginalPdfQuery(contract.ContractId));
        if (stored != null)
        {
            return File(stored.Content, stored.ContentType, stored.FileName, enableRangeProcessing: true);
        }

        // Compatibility for files uploaded before durable database storage was added.
        var filePath = GetOriginalPdfPath(contract.ContractId);
        if (!System.IO.File.Exists(filePath))
        {
            return NotFound(new { error = new { code = "ORIGINAL_PDF_NOT_FOUND", message = "Hợp đồng chưa có file PDF gốc" } });
        }

        return PhysicalFile(filePath, "application/pdf", $"{contract.ContractNo}.pdf", enableRangeProcessing: true);
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> Save([FromBody] SalesContractDto contract, CancellationToken ct = default)
    {
        var result = await _sender.Send(new SaveSalesContractCommand(contract), ct);
        if (!result.IsSuccess)
            return BadRequest(new { error = new { code = "INVALID_CONTRACT_NO", message = result.Error } });
        return result.StatusCode == 201
            ? CreatedAtAction(nameof(GetById), new { id = result.Data!.ContractId }, result.Data)
            : Ok(result.Data);
    }

    [HttpPut("{id}/status")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> UpdateStatus(string id, [FromBody] StatusUpdateRequest request, CancellationToken ct)
    {
        var result = await _sender.Send(new UpdateSalesContractStatusCommand(id, request.Status,
            request.ShortageNotes, request.TotalAmount, request.TotalUnits), ct);
        return result.IsSuccess ? Ok(result.Data) : NotFound(new { error = new { code = "NOT_FOUND", message = result.Error } });
    }

    /// <summary>
    /// Temporary development helper: clears the three inbound workflow tabs
    /// (Sales Contracts, Commercial Invoices and Receiving Records).
    ///
    /// QUAN TRỌNG — phải xoá CẢ đàn đã materialize + ledger kèm theo.
    /// Trước đây endpoint chỉ xoá <c>receivingrecords</c>, khiến:
    ///   - <c>instruments</c> đã materialize (đàn vào kho) bị mồ côi, và
    ///   - <c>inventorytransactions</c> (ledger, FK <c>RESTRICT</c> → instruments)
    ///     cũng mồ côi.
    /// Hệ quả: lần tạo phiếu nhập kho lại từ cùng Commercial Invoice sẽ bị
    /// trả <c>409 Conflict</c> ("Số serial '...' đã tồn tại trong kho hàng")
    /// vì serial của đàn cũ vẫn còn trong bảng <c>instruments</c>.
    /// </summary>
    [HttpDelete("test-data/workflow")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> ClearWorkflowTestData()
    {
        var deletionCounts = await _sender.Send(new ClearInboundWorkflowCommand());

        var pdfDirectory = Path.Combine(_environment.ContentRootPath, "App_Data", "sales-contract-pdfs");
        var deletedPdfFiles = 0;
        if (Directory.Exists(pdfDirectory))
        {
            foreach (var filePath in Directory.EnumerateFiles(pdfDirectory, "*.pdf", SearchOption.TopDirectoryOnly))
            {
                System.IO.File.Delete(filePath);
                deletedPdfFiles++;
            }
        }

        return Ok(new
        {
            deletionCounts.deletedContracts,
            deletionCounts.deletedInvoices,
            deletionCounts.deletedReceivings,
            deletionCounts.detachedReturns,
            deletionCounts.deletedInstruments,
            deletionCounts.deletedTransactions,
            deletedPdfFiles
        });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> Delete(string id)
    {
        return await _sender.Send(new DeleteSalesContractCommand(id))
            ? NoContent()
            : NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
    }
}

public class StatusUpdateRequest
{
    public string Status { get; set; } = "Confirmed";
    public string? ShortageNotes { get; set; }
    public decimal? TotalAmount { get; set; }
    public int? TotalUnits { get; set; }
}
