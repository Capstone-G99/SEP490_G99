using System.Globalization;
using System.IO.Compression;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData("8", "0001234567", "8", null, "38")]
    [InlineData("7.25", "000123456789", "-3", "7.25", "34.44")]
    public async Task DispatchInvoiceExport_FillsTemplateUsingOnlyShippedProducts(string taxRate, string buyerIdentifier,
        string expectedTaxCode, string? expectedOtherTax, string expectedFirstLineTax)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "PendingDispatch", "New", "Used", "New");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).ThenInclude(o => o.Items).SingleAsync();
        var order = dispatch.OutboundOrder;
        var items = order.Items.OrderBy(item => item.OutboundOrderItemId).ToArray();
        items[1].Notes = "[REMOVED_FROM_HANDOVER]";
        items[2].WasIssued = false;
        items[2].Status = "missing";
        var accessory = new Accessory { AccessoryId = 71, AccessoryCode = "ACC-71", AccessoryName = "Ghế piano", Unit = "cái" };
        db.Accessories.Add(accessory);
        var accessoryRows = JsonSerializer.Serialize(new[]
        {
            new { accessoryId = accessory.AccessoryId, quantity = 4, salePrice = 100m, notes = "[OUTBOUND_PICKING:status=missing;available=2]" },
        });
        order.WorkflowData = OrderHandoverDeliveryInfo.Write($"[ACCESSORY_ITEMS:{accessoryRows}:ACCESSORY_ITEMS]", new()
        {
            RecipientName = "Khách thử", CompanyName = "Công ty thử", RecipientPhone = "0912345678",
            RecipientAddress = "18 Đường thử", TaxOrCccd = buyerIdentifier, RecipientEmail = "buyer@example.test",
            DeliveryNotes = "=Số cổng 2",
        });
        OutboundOrderPaymentDetailsMapping.Apply(order, new()
        {
            PaymentMethod = "BankTransfer", CustomerBankAccountNumber = "0010123456", CustomerBankName = "ACB",
            TaxRate = decimal.Parse(taxRate, CultureInfo.InvariantCulture), DiscountRate = 5,
        });
        await Save(db);
        var controller = As(new DispatchOrdersController(db, new Actor(1)), "BUSINESS_OWNER");
        (await controller.ExportInvoice(id, default)).Should().BeOfType<ConflictObjectResult>();

        dispatch.Status = "Delivering";
        dispatch.DispatchedAt = new DateTime(2026, 11, 19, 21, 0, 0, DateTimeKind.Utc);
        await Save(db);
        var result = (await controller.ExportInvoice(id, default, includeSellerDetails: true))
            .Should().BeOfType<FileContentResult>().Subject;
        result.FileDownloadName.Should().Be("Hoa-don-DISPATCH-FLOW-Day-du.xlsx");
        result.ContentType.Should().Be("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

        using var archive = new ZipArchive(new MemoryStream(result.FileContents));
        var invoice = ReadWorkbookXml(archive, "xl/worksheets/sheet1.xml");
        var guide = ReadWorkbookXml(archive, "xl/worksheets/sheet2.xml");
        var book = ReadWorkbookXml(archive, "xl/workbook.xml");
        XNamespace sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        book.Descendants(sheet + "sheet").Select(element => (string?)element.Attribute("name"))
            .Should().Equal("Hóa đơn", "Nghiệp vụ", "Mã quốc gia");
        invoice.Descendants(sheet + "row").Should().HaveCount(3);
        InvoiceCell(invoice, "A2").Should().Be("DISPATCH-FLOW");
        InvoiceCell(invoice, "A3").Should().Be("DISPATCH-FLOW");
        InvoiceCell(invoice, "B2").Should().Be("20/11/2026");
        InvoiceCell(invoice, "F2").Should().Be(buyerIdentifier.Length == 10 ? buyerIdentifier : null);
        InvoiceCell(invoice, "AI2").Should().Be(buyerIdentifier.Length == 12 ? buyerIdentifier : null);
        InvoiceCell(invoice, "K2").Should().Be("0010123456");
        InvoiceCell(invoice, "L2").Should().Be("ACB");
        InvoiceCell(invoice, "M2").Should().Be("Chuyển khoản");
        InvoiceCell(invoice, "N2").Should().Be(expectedTaxCode);
        InvoiceCell(invoice, "O2").Should().Be(expectedOtherTax);
        InvoiceCell(invoice, "P2").Should().Be("FLOW-1");
        InvoiceCell(invoice, "P3").Should().Be("ACC-71");
        InvoiceCell(invoice, "S3").Should().Be("2");
        InvoiceCell(invoice, "U2").Should().Be("475");
        InvoiceCell(invoice, "AE2").Should().Be("5");
        InvoiceCell(invoice, "AF2").Should().Be("25");
        decimal.Parse(InvoiceCell(invoice, "AG2")!, CultureInfo.InvariantCulture).Should().Be(decimal.Parse(expectedFirstLineTax, CultureInfo.InvariantCulture));
        InvoiceCell(invoice, "Z2").Should().Be("=Số cổng 2");
        invoice.Descendants(sheet + "f").Should().BeEmpty();
        InvoiceCell(guide, "G3").Should().Be("0202185970");
        InvoiceCell(guide, "G2").Should().Be("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI XUẤT NHẬP KHẨU SUNRISE");
        InvoiceCell(guide, "G4").Should().NotBeNullOrWhiteSpace();
        InvoiceCell(invoice, "Y2").Should().Be("buyer@example.test");
        InvoiceCell(invoice, "BL1").Should().Be("Email bên bán");
        InvoiceCell(invoice, "BM1").Should().Be("Tài khoản bên bán (A/C number)");
        InvoiceCell(invoice, "BL2").Should().Be("sunrise.ieco@gmail.com");
        InvoiceCell(invoice, "BL3").Should().Be("sunrise.ieco@gmail.com");
        InvoiceCell(invoice, "BM2").Should().Be("20235566888");
        InvoiceCell(invoice, "BM3").Should().Be("20235566888");
        var sellerAccountCell = invoice.Descendants(sheet + "c").Single(cell => (string?)cell.Attribute("r") == "BM2");
        ((string?)sellerAccountCell.Attribute("t")).Should().Be("inlineStr");
        InvoiceCell(guide, "G5").Should().Be("sunrise.ieco@gmail.com");
        InvoiceCell(guide, "G6").Should().Be("20235566888");
        archive.Entries.Should().NotContain(entry => entry.FullName.StartsWith("xl/externalLinks/"));

        var upload = (await controller.ExportInvoice(id, default)).Should().BeOfType<FileContentResult>().Subject;
        upload.FileDownloadName.Should().Be("Hoa-don-DISPATCH-FLOW-EasyInvoice.xlsx");
        using var uploadArchive = new ZipArchive(new MemoryStream(upload.FileContents));
        var uploadSheet = ReadWorkbookXml(uploadArchive, "xl/worksheets/sheet1.xml");
        uploadSheet.Descendants(sheet + "row").First().Elements(sheet + "c").Should().HaveCount(63);
        InvoiceCell(uploadSheet, "BL1").Should().BeNull();
        InvoiceCell(uploadSheet, "BM1").Should().BeNull();
        foreach (var rowNumber in new[] { 2, 3 })
        {
            foreach (var exportedSheet in new[] { invoice, uploadSheet })
            {
                InvoiceCell(exportedSheet, $"X{rowNumber}").Should().Be("1");
                foreach (var column in new[] { "AP", "AS", "AT" })
                    InvoiceCell(exportedSheet, $"{column}{rowNumber}").Should().BeNull();
            }
            foreach (var column in new[] { "BL", "BM" })
                InvoiceCell(uploadSheet, $"{column}{rowNumber}").Should().BeNull();
        }
        InvoiceCell(uploadSheet, "K2").Should().Be("0010123456");
        InvoiceCell(uploadSheet, "Y2").Should().Be("buyer@example.test");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("0.00")]
    public async Task DispatchInvoiceExport_LeavesDiscountCellsBlankWhenNoDiscount(string? discountRate)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.DispatchedAt = DateTime.UtcNow;
        dispatch.OutboundOrder.WorkflowData = OrderHandoverDeliveryInfo.Write(null, new()
        {
            RecipientName = "Khách thử", RecipientAddress = "18 Đường thử",
        });
        OutboundOrderPaymentDetailsMapping.Apply(dispatch.OutboundOrder, new()
        {
            PaymentMethod = "Cash", TaxRate = 8,
            DiscountRate = discountRate is null ? null : decimal.Parse(discountRate, CultureInfo.InvariantCulture),
        });
        await Save(db);

        var result = (await As(new DispatchOrdersController(db, new Actor(1)), "BUSINESS_OWNER")
            .ExportInvoice(id, default)).Should().BeOfType<FileContentResult>().Subject;
        using var archive = new ZipArchive(new MemoryStream(result.FileContents));
        var invoice = ReadWorkbookXml(archive, "xl/worksheets/sheet1.xml");
        InvoiceCell(invoice, "AE2").Should().BeNull();
        InvoiceCell(invoice, "AF2").Should().BeNull();
        decimal.Parse(InvoiceCell(invoice, "U2")!, CultureInfo.InvariantCulture).Should().Be(500m);
        decimal.Parse(InvoiceCell(invoice, "AG2")!, CultureInfo.InvariantCulture).Should().Be(40m);
    }

    [Fact]
    public async Task DispatchInvoiceExport_RejectsMissingPaymentData()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.DispatchedAt = DateTime.UtcNow;
        dispatch.OutboundOrder.WorkflowData = OrderHandoverDeliveryInfo.Write(null, new()
        {
            RecipientName = "Khách", RecipientAddress = "Địa chỉ",
        });
        await Save(db);
        (await As(new DispatchOrdersController(db, new Actor(1)), "BUSINESS_OWNER").ExportInvoice(id, default))
            .Should().BeOfType<UnprocessableEntityObjectResult>();
    }

    private static XDocument ReadWorkbookXml(ZipArchive archive, string path)
    {
        using var stream = archive.GetEntry(path)!.Open();
        return XDocument.Load(stream);
    }

    private static string? InvoiceCell(XDocument document, string address)
    {
        var ns = document.Root!.Name.Namespace;
        var cell = document.Descendants(ns + "c").SingleOrDefault(item => (string?)item.Attribute("r") == address);
        return cell?.Element(ns + "is")?.Value ?? cell?.Element(ns + "v")?.Value;
    }
}
