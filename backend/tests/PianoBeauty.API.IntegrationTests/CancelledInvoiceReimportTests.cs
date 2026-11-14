using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public class CancelledInvoiceReimportTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task CancelledInvoice_CannotBeReactivatedByStatusUpdate(bool statusOnly)
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        db.CommercialInvoices.Add(new CommercialInvoice { InvoiceId = 5, InvoiceNo = "EP-261003", Status = "Cancelled" });
        await db.SaveChangesAsync();
        var controller = new InvoicesController(db, null!);
        var result = statusOnly
            ? await controller.UpdateStatus("5", new InvoicesController.UpdateInvoiceStatusDto { Status = "WaitingDelivery" })
            : await controller.UpdateInvoice("5", new InvoicesController.UpdateInvoiceDto { Status = "WaitingDelivery" });
        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal("Cancelled", (await db.CommercialInvoices.FindAsync(5L))!.Status);
    }

    [Theory]
    [InlineData("EP-261003")]
    [InlineData("OLD-INVOICE")]
    public async Task Reimport_ReplacesCancelledInvoiceForContract_AndClearsPreviousWorkflow(string oldInvoiceNo)
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new PianoBeautyDbContext(options);
        var old = new CommercialInvoice
        {
            InvoiceId = 5, InvoiceNo = oldInvoiceNo, ContractNo = "EP-261003", ContractId = 5,
            Status = "Cancelled", ItemsJson = "[]", PaymentNoteJson = "{\"old\":true}",
            FinalTotalAmount = 50, ExchangeRate = 165, ShortageResolution = "Deduct",
            ShortageDeductedAmount = 20, ReceivingRecordId = 9, ReceivingCode = "OLD-RECEIPT",
            ReceivingRecordJson = "{}", CompensationStatus = "Pending", CompensationNote = "Old shortage",
        };
        db.CommercialInvoices.Add(old);
        await db.SaveChangesAsync();

        var controller = new InvoicesController(db, null!);
        var result = await controller.Save(new CommercialInvoice
        {
            InvoiceNo = "EP-261003", ContractNo = " ep-261003 ", ContractId = 5,
            Status = "PendingConfirmation", ReconciliationStatus = "MATCHED",
            ReconciliationSummary = "{\"matchedCount\":1}",
            ItemsJson = "[{\"modelNo\":\"CA93\"}]", TotalAmount = 15000, TotalUnits = 1,
        });

        var saved = Assert.IsType<CommercialInvoice>(Assert.IsType<OkObjectResult>(result).Value);
        Assert.Equal(5, saved.InvoiceId);
        Assert.Single(await db.CommercialInvoices.ToListAsync());
        Assert.Equal("PendingConfirmation", saved.Status);
        Assert.Equal("MATCHED", saved.ReconciliationStatus);
        Assert.Equal(15000, saved.TotalAmount);
        Assert.Contains("CA93", saved.ItemsJson);
        Assert.Null(saved.PaymentNoteJson);
        Assert.Null(saved.FinalTotalAmount);
        Assert.Null(saved.ShortageResolution);
        Assert.Null(saved.ShortageDeductedAmount);
        Assert.Null(saved.ExchangeRate);
        Assert.Null(saved.ReceivingRecordId);
        Assert.Null(saved.ReceivingCode);
        Assert.Null(saved.ReceivingRecordJson);
        Assert.Null(saved.CompensationStatus);
        Assert.Null(saved.CompensationNote);
    }
}
