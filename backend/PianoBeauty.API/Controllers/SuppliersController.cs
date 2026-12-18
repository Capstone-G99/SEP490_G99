using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Suppliers.Commands;
using PianoBeauty.Application.Features.Suppliers.DTOs;
using PianoBeauty.Application.Features.Suppliers.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/suppliers")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class SuppliersController : ControllerBase
{
    private readonly IMediator _mediator;

    public SuppliersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SupplierDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? status = null,
        [FromQuery] string? search = null)
    {
        var result = await _mediator.Send(new GetAllSuppliersQuery(status, search));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SUPPLIER_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(SupplierDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetSupplierByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SUPPLIER_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SupplierDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateSupplierDto dto)
    {
        var result = await _mediator.Send(new CreateSupplierCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SUPPLIER_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SupplierDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateSupplierDto dto)
    {
        var result = await _mediator.Send(new UpdateSupplierCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SUPPLIER_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteSupplierCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SUPPLIER_ERROR",
                    message = result.Error
                }
            });
    }
}
