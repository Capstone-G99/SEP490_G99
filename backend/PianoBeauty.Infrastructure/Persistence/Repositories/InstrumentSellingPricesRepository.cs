using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentSellingPrices;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using MySqlConnector;
using System.Text.Json;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InstrumentSellingPricesRepository(PianoBeautyDbContext db, ICurrentUserService actor) : IInstrumentSellingPricesRepository
{
    public async Task<OperationOutcome> GetPricesAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.InstrumentSellingPriceGroups
            .AsNoTracking()
            .OrderBy(price => price.ModelId)
            .ThenBy(price => price.Condition)
                .Select(price => new { price.ModelId, price.Condition, Price = price.SellingPrice, price.Revision })
                    .ToListAsync(ct));
    }

    public async Task<OperationOutcome> SetPriceAsync(PriceInput input, CancellationToken ct)
    {
        if (!actor.UserId.HasValue)
        {
            return OperationOutcome.Unauthenticated();
        }

        if (!InstrumentSellingPrices.IsValidPrice(input.Price))
        {
            return OperationOutcome.Invalid("Giá bán phải từ 0, có tối đa 2 chữ số thập phân và không vượt giới hạn cho phép.");
        }

        var condition = InstrumentPricing.ConditionKey(input.Condition);
        if (condition is not ("New" or "Used" or "Unrepairable"))
        {
            return OperationOutcome.Invalid("Phân loại đàn không hợp lệ.");
        }

        var model = await db.InstrumentModels
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.ModelId == input.ModelId, ct);
        if (model is null || input.BrandId.HasValue && input.BrandId.Value != model.BrandId)
        {
            return OperationOutcome.Invalid("Model hoặc thương hiệu không hợp lệ.");
        }

        try
        {
            var strategy = db.Database.CreateExecutionStrategy();
            var attempt = 0;
            return await strategy.ExecuteAsync(async () =>
            {
                if (attempt++ > 0)
                {
                    db.ChangeTracker.Clear();
                }

                await using var transaction = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(ct) : null;
                var group = await db.InstrumentSellingPriceGroups
                    .AsTracking()
                    .SingleOrDefaultAsync(price => price.ModelId == input.ModelId && price.Condition == condition, ct);
                var before = group is null ? "" : GroupSnapshot(group);
                if (group is null)
                {
                    group = new InstrumentSellingPriceGroup { ModelId = input.ModelId, Condition = condition };
                    db.InstrumentSellingPriceGroups.Add(group);
                }
                group.SellingPrice = input.Price!.Value;
                group.Revision++;
                group.UpdatedAt = DateTime.UtcNow;
                group.ConfiguredBy = actor.UserId.Value;
                await db.SaveChangesAsync(ct);
                Audit(
                    "InstrumentSellingPriceGroup",
                    group.InstrumentSellingPriceGroupId,
                    "SetPrice",
                    before,
                    GroupSnapshot(group));
                await db.SaveChangesAsync(ct);
                if (transaction is not null)
                {
                    await transaction.CommitAsync(ct);
                }

                return (OperationOutcome)OperationOutcome.Success(new
                {
                    group.ModelId,
                    group.Condition,
                    Price = group.SellingPrice,
                    group.Revision
                });
            });
        }
        catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        catch (DbUpdateException exception) when (exception.InnerException is MySqlException { Number: 1062 }) { return PriceConflict(); }
    }

    public async Task<OperationOutcome> GetInstrumentPriceAsync(long instrumentId, CancellationToken ct)
    {
        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        if (instrument is null)
        {
            return OperationOutcome.Missing("Không tìm thấy đàn.");
        }

        await InstrumentSellingPrices.ApplyAsync(db, [instrument], ct);
        return OperationOutcome.Success(new
        {
            instrument.InstrumentId,
            instrument.SellingPrice,
            instrument.GroupSellingPrice,
            instrument.SellingPriceOverride
        });
    }

    public async Task<OperationOutcome> SetInstrumentPriceAsync(long instrumentId, InstrumentPriceInput input, CancellationToken ct)
    {
        if (!actor.UserId.HasValue)
        {
            return OperationOutcome.Unauthenticated();
        }

        if (!InstrumentSellingPrices.IsValidPrice(input.Price))
        {
            return OperationOutcome.Invalid("Giá bán riêng phải từ 0 và có tối đa 2 chữ số thập phân.");
        }

        if (!await db.Instruments.AnyAsync(item => item.InstrumentId == instrumentId, ct))
        {
            return OperationOutcome.Missing("Không tìm thấy đàn.");
        }

        var price = await db.InstrumentSellingPriceOverrides
            .AsTracking()
            .SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        var before = JsonSerializer.Serialize(price?.SellingPrice);
        if (price is null)
        {
            price = new InstrumentSellingPriceOverride { InstrumentId = instrumentId };
            db.InstrumentSellingPriceOverrides.Add(price);
        }
        price.SellingPrice = input.Price!.Value;
        price.Revision++;
        price.UpdatedAt = DateTime.UtcNow;
        price.ConfiguredBy = actor.UserId.Value;
        Audit(
            "InstrumentSellingPriceOverride",
            instrumentId,
            "SetPrice",
            before,
            JsonSerializer.Serialize(price.SellingPrice));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        catch (DbUpdateException exception) when (exception.InnerException is MySqlException { Number: 1062 }) { return PriceConflict(); }
        return await GetInstrumentPriceAsync(instrumentId, ct);
    }

    public async Task<OperationOutcome> ResetInstrumentPriceAsync(long instrumentId, CancellationToken ct)
    {
        if (!actor.UserId.HasValue)
        {
            return OperationOutcome.Unauthenticated();
        }

        if (!await db.Instruments.AnyAsync(item => item.InstrumentId == instrumentId, ct))
        {
            return OperationOutcome.Missing("Không tìm thấy đàn.");
        }

        var price = await db.InstrumentSellingPriceOverrides
            .AsTracking()
            .SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        if (price is not null)
        {
            db.InstrumentSellingPriceOverrides.Remove(price);
            Audit(
                "InstrumentSellingPriceOverride",
                instrumentId,
                "UseGroupPrice",
                JsonSerializer.Serialize(price.SellingPrice),
                "null");
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        }
        return await GetInstrumentPriceAsync(instrumentId, ct);
    }

    private void Audit(
        string type,
        long id,
        string action,
        string before,
        string after)
    {
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = type,
            EntityId = id,
            Action = action,
            BeforeValue = before,
            AfterValue = after,
            PerformedBy = actor.UserId!.Value
        });
    }

    private OperationOutcome PriceConflict()
    {
        return OperationOutcome.Conflict("Giá bán vừa được thay đổi. Vui lòng tải lại trước khi lưu.");
    }
    private static string GroupSnapshot(InstrumentSellingPriceGroup group)
    {
        return JsonSerializer.Serialize(new
        {
            group.ModelId,
            group.Condition,
            group.SellingPrice,
            group.Revision
        });
    }
}
