using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

internal static class PurchaseOrderReceivingStatus
{
    internal const string AwaitingDelivery = "AwaitingDelivery";
    internal const string PartiallyReceived = "PartiallyReceived";
    internal const string Inspecting = "Inspecting";
    internal const string Completed = "Completed";

    internal static async Task SynchronizeAsync(
        IUnitOfWork unitOfWork,
        ReceivingRecord record,
        int linkedQuantityAdjustment = 0)
    {
        if (record.Batch is null)
            return;

        var orderedQuantity = record.Batch.BatchItems.Sum(item => item.Quantity);
        var receivedQuantity = record.QuantityEntries
            .Where(entry => entry.BatchItemId.HasValue)
            .Sum(entry => entry.Quantity) + linkedQuantityAdjustment;

        record.Batch.Status = receivedQuantity <= 0
            ? AwaitingDelivery
            : receivedQuantity < orderedQuantity
                ? PartiallyReceived
                : Inspecting;

        await unitOfWork.Batches.UpdateAsync(record.Batch);
    }

    internal static async Task CompleteAsync(IUnitOfWork unitOfWork, ReceivingRecord record)
    {
        if (record.Batch is null)
            return;

        record.Batch.Status = Completed;
        await unitOfWork.Batches.UpdateAsync(record.Batch);

        if (record.Batch.ParentBatchId.HasValue)
        {
            await CheckAndCompleteParentBatchAsync(unitOfWork, record.Batch.ParentBatchId.Value);
        }
    }

    internal static async Task CheckAndCompleteParentBatchAsync(IUnitOfWork unitOfWork, long parentBatchId)
    {
        var childBatches = await unitOfWork.Batches.GetByParentBatchIdAsync(parentBatchId);

        if (childBatches.Count > 0 && childBatches.All(b => b.Status == Completed))
        {
            var parentBatch = await unitOfWork.Batches.GetByIdAsync(parentBatchId);
            if (parentBatch != null && parentBatch.Status != Completed)
            {
                parentBatch.Status = Completed;
                await unitOfWork.Batches.UpdateAsync(parentBatch);
            }

            var parentRecords = await unitOfWork.ReceivingRecords.GetByBatchIdAsync(parentBatchId);
            foreach (var pr in parentRecords.Where(r => r.Status == "WaitingSupplemental" || r.Status == "PendingSupplementalPO"))
            {
                pr.Status = Completed;
                pr.UpdatedAt = DateTime.UtcNow;
                await unitOfWork.ReceivingRecords.UpdateAsync(pr);
            }
        }
    }
}
