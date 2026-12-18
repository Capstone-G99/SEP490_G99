using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public static class PurchaseOrderReceivingStatus
{
    public const string AwaitingDelivery = "AwaitingDelivery";
    public const string AwaitingReceiving = "AwaitingReceiving";
    public const string PartiallyReceived = "PartiallyReceived";
    public const string Inspecting = "Inspecting";
    public const string WaitingSupplemental = "WaitingSupplemental";
    public const string Completed = "Completed";

    internal static async Task SynchronizeAsync(
        IUnitOfWork unitOfWork,
        ReceivingRecord record,
        int linkedQuantityAdjustment = 0)
    {
        if (record.Batch is null)
        {
            return;
        }

        var orderedQuantity = record.Batch.BatchItems.Sum(item => item.Quantity);
        var receivedQuantity = record.QuantityEntries
            .Where(entry => entry.BatchItemId.HasValue)
            .Sum(entry => entry.Quantity) + linkedQuantityAdjustment;

        record.Batch.Status = receivedQuantity <= 0
            ? AwaitingReceiving
            : receivedQuantity < orderedQuantity
                ? PartiallyReceived
                : Inspecting;

        await unitOfWork.Batches.UpdateAsync(record.Batch);
    }

    internal static async Task CompleteAsync(IUnitOfWork unitOfWork, ReceivingRecord record)
    {
        if (record.Batch is null)
        {
            return;
        }

        // Nếu lô này còn có bất kỳ đơn con/hậu duệ nào chưa Completed thì KHÔNG được Completed!
        var descendants = await GetAllDescendantBatchesAsync(unitOfWork, record.Batch.BatchId);
        if (descendants.Count > 0 && descendants.Any(b => b.Status != Completed))
        {
            record.Batch.Status = WaitingSupplemental;
            await unitOfWork.Batches.UpdateAsync(record.Batch);
            return;
        }

        record.Batch.Status = Completed;
        await unitOfWork.Batches.UpdateAsync(record.Batch);

        if (record.Batch.ParentBatchId.HasValue)
        {
            await CheckAndCompleteParentBatchAsync(unitOfWork, record.Batch.ParentBatchId.Value);
        }
    }

    internal static async Task CheckAndCompleteParentBatchAsync(IUnitOfWork unitOfWork, long parentBatchId)
    {
        var allDescendants = await GetAllDescendantBatchesAsync(unitOfWork, parentBatchId);

        if (allDescendants.Count > 0 && allDescendants.All(b => b.Status == Completed))
        {
            var parentBatch = await unitOfWork.Batches.GetByIdAsync(parentBatchId);
            if (parentBatch != null && parentBatch.Status != Completed)
            {
                parentBatch.Status = Completed;
                await unitOfWork.Batches.UpdateAsync(parentBatch);
            }

            var parentRecords = await unitOfWork.ReceivingRecords.GetByBatchIdAsync(parentBatchId);
            foreach (var pr in parentRecords.Where(r => r.Status == WaitingSupplemental || r.Status == "PendingSupplementalPO"))
            {
                pr.Status = Completed;
                pr.UpdatedAt = DateTime.UtcNow;
                await unitOfWork.ReceivingRecords.UpdateAsync(pr);
            }

            if (parentBatch?.ParentBatchId.HasValue == true)
            {
                await CheckAndCompleteParentBatchAsync(unitOfWork, parentBatch.ParentBatchId.Value);
            }
        }
    }

    internal static async Task<List<Batch>> GetAllDescendantBatchesAsync(IUnitOfWork unitOfWork, long batchId)
    {
        var descendants = new List<Batch>();
        var directChildren = await unitOfWork.Batches.GetByParentBatchIdAsync(batchId);
        foreach (var child in directChildren)
        {
            descendants.Add(child);
            var grandChildren = await GetAllDescendantBatchesAsync(unitOfWork, child.BatchId);
            descendants.AddRange(grandChildren);
        }
        return descendants;
    }
}
