using System.Globalization;
using System.IO.Compression;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

internal sealed record DispatchInvoiceLine(
    string? Code,
    string Name,
    string Unit,
    int Quantity,
    decimal UnitPrice);

internal static class DispatchInvoiceWorkbook
{
    public const string ContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private const string InvoiceSheetPath = "xl/worksheets/sheet1.xml";
    private const string TemplateName = "PianoBeauty.Infrastructure.Templates.DispatchInvoiceUpload.xlsx";
    private const string SellerEmail = "sunrise.ieco@gmail.com";
    private const string SellerBankAccountNumber = "20235566888";
    private static readonly XNamespace Sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly Regex InvalidXmlCharacters = new("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\uFFFE\\uFFFF]", RegexOptions.CultureInvariant);

    public static byte[] Create(
        string orderCode,
        DateTime dispatchedAt,
        OrderHandoverDeliveryInfoDto buyer,
        string? buyerTaxCode,
            string? buyerIdentityNumber,
            OutboundOrderPaymentDetailsDto payment,
        IReadOnlyList<DispatchInvoiceLine> lines,
            bool includeSellerDetails)
    {
        using var output = new MemoryStream();
        using (var template = typeof(DispatchInvoiceWorkbook).Assembly.GetManifestResourceStream(TemplateName)
            ?? throw new InvalidOperationException("Missing dispatch invoice template."))
        {
            template.CopyTo(output);
        }
        output.Position = 0;
        using (var archive = new ZipArchive(output, ZipArchiveMode.Update, leaveOpen: true))
        {
            var entry = archive.GetEntry(InvoiceSheetPath) ?? throw new InvalidDataException("Missing invoice worksheet.");
            XDocument document;
            using (var input = entry.Open())
                document = XDocument.Load(input);
            var data = document.Root!.Element(Sheet + "sheetData")!;
            var header = data.Elements(Sheet + "row").First();
            var originalRows = header.ElementsAfterSelf(Sheet + "row").ToArray();
            var cellStyles = originalRows
                .First()
                .Elements(Sheet + "c")
                .Where(cell => cell.Attribute("s") is not null)
                .ToDictionary(cell => ((string)cell.Attribute("r")!)[..^1], cell => (string)cell.Attribute("s")!);
            foreach (var row in originalRows)
            {
                row.Remove();
            }

            if (!includeSellerDetails)
            {
                header
                    .Elements(Sheet + "c")
                    .Where(cell => (string?)cell.Attribute("r") is "BL1" or "BM1")
                    .Remove();
                document.Root.Element(Sheet + "cols")?.Elements(Sheet + "col")
                    .Where(column => (int?)column.Attribute("min") is 64 or 65)
                        .Remove();
            }

            // The upload template stores dates as dd/MM/yyyy text. The database stores UTC.
            var issueDate = DateTime.SpecifyKind(dispatchedAt, DateTimeKind.Utc).AddHours(7)
                .ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
            var taxRate = payment.TaxRate!.Value;
            var templateTaxCode = taxRate is 0 or 5 or 8 or 10 ? taxRate : -3;
            var paymentLabel = payment.PaymentMethod == "BankTransfer" ? "Chuyển khoản" : "Tiền mặt";
            var discountRate = payment.DiscountRate.GetValueOrDefault();

            for (var index = 0; index < lines.Count; index++)
            {
                var line = lines[index];
                var gross = line.UnitPrice * line.Quantity;
                var discount = RoundMoney(gross * discountRate / 100);
                var net = RoundMoney(gross - discount);
                var tax = RoundMoney(net * taxRate / 100);
                var values = new Dictionary<string, object?>
                {
                    ["A"] = orderCode,
                    ["B"] = issueDate,
                    ["D"] = buyer.RecipientName,
                    ["E"] = buyer.CompanyName,
                    ["F"] = buyerTaxCode,
                    ["G"] = buyer.RecipientAddress,
                    ["H"] = buyer.RecipientPhone,
                    ["K"] = payment.CustomerBankAccountNumber,
                    ["L"] = payment.CustomerBankName,
                    ["M"] = paymentLabel,
                    ["N"] = templateTaxCode,
                    ["O"] = templateTaxCode == -3 ? taxRate : null,
                    ["P"] = line.Code,
                    ["Q"] = line.Name,
                    ["R"] = line.Unit,
                    ["S"] = line.Quantity,
                    ["T"] = line.UnitPrice,
                    ["U"] = net,
                    ["V"] = "VND",
                    ["W"] = index + 1,
                    ["X"] = 1,
                    ["Y"] = buyer.RecipientEmail,
                    ["Z"] = buyer.DeliveryNotes,
                    ["AA"] = 1,
                    ["AE"] = discountRate > 0 ? discountRate : null,
                    ["AF"] = discount > 0 ? discount : null,
                    ["AG"] = tax,
                    ["AI"] = buyerIdentityNumber,
                };
                // Ordinary goods (TinhChat = 1) leave the special-goods columns empty in both formats.
                if (includeSellerDetails)
                {
                    values["BL"] = SellerEmail;
                    values["BM"] = SellerBankAccountNumber;
                }
                data.Add(CreateRow(index + 2, values, cellStyles));
            }

            var lastColumn = includeSellerDetails ? "BM" : "BK";
            document.Root.Element(Sheet + "dimension")?.SetAttributeValue("ref", $"A1:{lastColumn}{lines.Count + 1}");
            entry.Delete();
            using var stream = archive.CreateEntry(InvoiceSheetPath, CompressionLevel.Optimal).Open();
            document.Save(stream, SaveOptions.DisableFormatting);
        }
        return output.ToArray();
    }

    private static decimal RoundMoney(decimal value)
    {
        return Math.Round(value, 2, MidpointRounding.AwayFromZero);
    }

    private static XElement CreateRow(
        int number,
        Dictionary<string, object?> values,
        Dictionary<string, string> styles)
    {
        var row = new XElement(Sheet + "row", new XAttribute("r", number));
        foreach (var (column, value) in values
            .OrderBy(entry => entry.Key.Length)
            .ThenBy(entry => entry.Key, StringComparer.Ordinal))
        {
            if (value is null or string { Length: 0 })
            {
                continue;
            }

            var cell = new XElement(Sheet + "c", new XAttribute("r", $"{column}{number}"));
            if (styles.TryGetValue(column, out var style))
            {
                cell.SetAttributeValue("s", style);
            }

            if (value is string text)
            {
                cell.SetAttributeValue("t", "inlineStr");
                cell.Add(new XElement(Sheet + "is", new XElement(
                    Sheet + "t",
                    new XAttribute(XNamespace.Xml + "space", "preserve"),
                        InvalidXmlCharacters.Replace(text, string.Empty))));
            }
            else
            {
                cell.Add(new XElement(Sheet + "v", Convert.ToString(value, CultureInfo.InvariantCulture)));
            }
            row.Add(cell);
        }
        return row;
    }
}
