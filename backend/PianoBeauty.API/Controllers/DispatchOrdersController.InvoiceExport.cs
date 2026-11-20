using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

public partial class DispatchOrdersController
{
    [HttpGet("{id:long}/invoice-export")]
    public async Task<IActionResult> ExportInvoice(long id, CancellationToken ct, [FromQuery] bool includeSellerDetails = false)
    {
        if (actor.UserId is null) return Unauthorized();
        var dispatch = await Query().AsNoTracking().SingleOrDefaultAsync(order => order.DispatchOrderId == id, ct);
        if (dispatch is null) return NotFound();
        if (dispatch.Status is not ("Delivering" or "Delivered" or "Returning" or "Returned") || !dispatch.DispatchedAt.HasValue)
            return Conflict(new { message = "Chỉ xuất Excel hóa đơn sau khi đã xác nhận xuất hàng và có ngày xuất." });

        var order = dispatch.OutboundOrder;
        var buyer = OrderHandoverDeliveryInfo.Read(order.WorkflowData);
        if (buyer is null || string.IsNullOrWhiteSpace(buyer.RecipientName) || string.IsNullOrWhiteSpace(buyer.RecipientAddress))
            return UnprocessableEntity(new { message = "Đơn thiếu tên hoặc địa chỉ người mua để xuất Excel hóa đơn." });

        var payment = OutboundOrderPaymentDetailsMapping.Read(order);
        if (payment is null || !new OutboundOrderPaymentDetailsValidator().Validate(payment).IsValid)
            return UnprocessableEntity(new { message = "Đơn thiếu thông tin thanh toán hoặc thuế suất hợp lệ để xuất Excel hóa đơn." });

        string? buyerTaxCode = null, buyerIdentityNumber = null;
        var identifier = buyer.TaxOrCccd?.Trim();
        if (!string.IsNullOrEmpty(identifier))
        {
            if (Regex.IsMatch(identifier, "^[0-9]{12}$")) buyerIdentityNumber = identifier;
            else if (Regex.IsMatch(identifier, "^[0-9]{10}(-?[0-9]{3})?$")) buyerTaxCode = identifier;
            else return UnprocessableEntity(new { message = "Mã số thuế hoặc căn cước của người mua chưa đúng định dạng trong mẫu hóa đơn." });
        }
        if (buyerTaxCode is not null && string.IsNullOrWhiteSpace(buyer.CompanyName))
            return UnprocessableEntity(new { message = "Cần có tên đơn vị của người mua khi xuất file có mã số thuế." });

        var lines = new List<DispatchInvoiceLine>();
        var instruments = order.Items.Where(item => !item.ReplacedByItemId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && (item.WasIssued || item.Status == "pass")).OrderBy(item => item.OutboundOrderItemId);
        foreach (var item in instruments)
        {
            var instrument = item.Instrument;
            var model = instrument.Model;
            var name = string.Join(' ', new[] { "Đàn piano", model.Brand?.BrandName, model.ModelName }
                .Where(value => !string.IsNullOrWhiteSpace(value)));
            if (!string.IsNullOrWhiteSpace(instrument.SerialNumber)) name += $" - Serial {instrument.SerialNumber}";
            if (item.SalePrice is null or < 0) return MissingInvoicePrice(name);
            lines.Add(new(instrument.InventoryNumber, name, "cây", 1, item.SalePrice.Value));
        }

        var handover = await OutboundProjectionAsync(order, ct);
        foreach (var item in handover.Items.Where(item => item.AccessoryId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
        {
            var quantity = DispatchAccessoryQuantity(item);
            if (quantity <= 0) continue;
            var name = item.Accessory?.AccessoryName ?? $"Phụ kiện #{item.AccessoryId}";
            if (item.SalePrice is null or < 0) return MissingInvoicePrice(name);
            lines.Add(new(item.Accessory?.AccessoryCode, name, item.Accessory?.Unit ?? "cái", quantity, item.SalePrice.Value));
        }
        if (lines.Count == 0) return UnprocessableEntity(new { message = "Đơn không có sản phẩm đã xuất để lập file hóa đơn." });

        var filenameCode = Regex.Replace(order.OrderCode, "[^A-Za-z0-9_-]", "-");
        var workbook = DispatchInvoiceWorkbook.Create(order.OrderCode, dispatch.DispatchedAt.Value, buyer,
            buyerTaxCode, buyerIdentityNumber, payment, lines, includeSellerDetails);
        var fileSuffix = includeSellerDetails ? "Day-du" : "EasyInvoice";
        return File(workbook, DispatchInvoiceWorkbook.ContentType, $"Hoa-don-{filenameCode}-{fileSuffix}.xlsx");
    }

    private IActionResult MissingInvoicePrice(string itemName) =>
        UnprocessableEntity(new { message = $"Sản phẩm {itemName} chưa có giá bán được lưu trên đơn." });
}
