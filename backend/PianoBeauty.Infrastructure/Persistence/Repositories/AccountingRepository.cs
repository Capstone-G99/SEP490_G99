using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Accounting;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class AccountingRepository(PianoBeautyDbContext db, ICurrentUserService actor) : IAccountingRepository
{
    private static void FinalizeDispatchedInstruments(IEnumerable<OutboundOrderItem> items, DateTime now)
    {
        foreach (var item in items.Where(i => i.WasIssued && !i.ReplacedByItemId.HasValue && i.Instrument.Status == "Dispatching"))
        {
            item.Instrument.Status = InventoryLifecycle.NormalizeCondition(item.Instrument.Condition) == "Unrepairable" ? "Scrapped" : "Sold";
            item.Instrument.UpdatedAt = now;
        }
    }

    public async Task<OperationOutcome> ReconcileHistoryAsync(long id, HistoricalOrderInput input, CancellationToken ct)
    {
        if (!BusinessAccounting.IsSalesChannel(input.SalesChannel) || input.DeliveredAt == default || input.Items.Count == 0
            || input.Items.Any(i => i.SalePrice < 0 || i.CostPrice < 0 || i.SalePrice > 9999999999999999m || i.CostPrice > 9999999999999999m))
        {
            return OperationOutcome.Invalid();
        }

        var order = await db.OutboundOrders
            .Include(o => o.Items)
            .ThenInclude(i => i.Instrument)
            .SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
        if (order is null)
        {
            return OperationOutcome.Missing();
        }

        var issued = order.Items.Where(i => i.WasIssued).ToList();
        if (order.Status != "Completed" || order.IsBusinessCompleted || issued.All(i => i.SalePrice != null && i.CostPrice != null))
        {
            return OperationOutcome.Conflict("Đơn không cần đối chiếu giá lịch sử.");
        }

        if (input.Items.Select(i => i.OutboundOrderItemId).Distinct().Count() != issued.Count || issued.Any(i => !input.Items.Any(x => x.OutboundOrderItemId == i.OutboundOrderItemId)))
        {
            return OperationOutcome.Invalid("Cần đối chiếu đủ sản phẩm thực xuất.");
        }

        foreach (var item in issued)
        {
            var value = input.Items.Single(i => i.OutboundOrderItemId == item.OutboundOrderItemId);
            item.SalePrice ??= value.SalePrice;
            item.CostPrice ??= value.CostPrice;
        }
        order.SalesChannel = input.SalesChannel;
        order.DeliveredAt ??= input.DeliveredAt;
        order.Revision++;
        FinalizeDispatchedInstruments(issued, DateTime.UtcNow);
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "OutboundOrder",
            EntityId = id,
            Action = "HistoricalReconciliation",
            BeforeValue = "Missing historical prices",
            AfterValue = $"{input.SalesChannel}; {input.DeliveredAt:O}; {issued.Count} items; Sale {issued.Sum(i => i.SalePrice ?? 0)}; Cost {issued.Sum(i => i.CostPrice ?? 0)}",
            PerformedBy = actor.UserId!.Value
        });
        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success();
    }

    public async Task<OperationOutcome> SourcesAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.MoneySources.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct));
    }

    public async Task<OperationOutcome> CreateSourceAsync(SourceInput input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Length > 150 || input.Type is not ("Cash" or "Bank"))
        {
            return OperationOutcome.Invalid("Tên hoặc loại nguồn tiền không hợp lệ.");
        }

        if (await db.MoneySources.AnyAsync(x => x.Name == input.Name.Trim(), ct))
        {
            return OperationOutcome.Conflict("Nguồn tiền đã tồn tại.");
        }

        var source = new MoneySource { Name = input.Name.Trim(), Type = input.Type };
        db.MoneySources.Add(source);
        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success(source);
    }

    public async Task<OperationOutcome> EmployeesAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.Users
            .AsNoTracking()
            .Select(u => new
            {
                u.UserId,
                u.FullName,
                u.Username,
                u.IsActive,
                Role = u.Role.RoleCode,
                Salaries = db.SalarySettings
                    .Where(s => s.UserId == u.UserId)
                    .OrderByDescending(s => s.EffectiveFrom)
                    .Select(s => new { s.SalarySettingId, s.MonthlySalary, s.EffectiveFrom })
                        .ToList()
            })
                .ToListAsync(ct));
    }

    public async Task<OperationOutcome> SalaryAsync(SalaryInput input, CancellationToken ct)
    {
        if (input.Amount < 0 || input.Amount > 9999999999999999m || !await db.Users.AnyAsync(u => u.UserId == input.UserId, ct))
        {
            return OperationOutcome.Invalid("Nhân viên hoặc mức lương không hợp lệ.");
        }

        var date = input.EffectiveFrom.Date;
        var existing = await db.SalarySettings.FirstOrDefaultAsync(s => s.UserId == input.UserId && s.EffectiveFrom.Date == date, ct);
        if (existing is not null)
        {
            existing.MonthlySalary = input.Amount;
            existing.ConfiguredBy = actor.UserId!.Value;
        }
        else
        {
            var setting = new SalarySetting { UserId = input.UserId, MonthlySalary = input.Amount, EffectiveFrom = date, ConfiguredBy = actor.UserId!.Value };
            db.SalarySettings.Add(setting);
        }
        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success(new
        {
            message = "Lưu lương thành công"
        });
    }

    public async Task<OperationOutcome> PayrollAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.PayrollEntries
            .AsNoTracking()
            .OrderByDescending(p => p.Year)
            .ThenByDescending(p => p.Month)
            .Select(p => new
            {
                p.PayrollEntryId,
                p.UserId,
                p.User.FullName,
                p.Year,
                p.Month,
                p.Amount,
                p.PaidAmount,
                Status = p.PaidAmount >= p.Amount ? "Paid" : "Unpaid"
            })
                .ToListAsync(ct));
    }

    public async Task<OperationOutcome> GeneratePayrollAsync(PayrollInput input, CancellationToken ct)
    {
        if (input.Year < 2000 || input.Year > 2100 || input.Month < 1 || input.Month > 12)
        {
            return OperationOutcome.Invalid("Kỳ lương không hợp lệ.");
        }

        var date = new DateTime(input.Year, input.Month, 1);
        var settings = await db.SalarySettings
            .Include(s => s.User)
            .Where(s => s.EffectiveFrom <= date && s.User.IsActive)
            .OrderByDescending(s => s.EffectiveFrom)
            .ToListAsync(ct);
        var existing = await db.PayrollEntries
            .Where(p => p.Year == input.Year && p.Month == input.Month)
            .Select(p => p.UserId)
            .ToListAsync(ct);
        foreach (var setting in settings.DistinctBy(s => s.UserId).Where(s => !existing.Contains(s.UserId)))
        {
            db.PayrollEntries.Add(new PayrollEntry { UserId = setting.UserId, Year = input.Year, Month = input.Month, Amount = setting.MonthlySalary });
        }

        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success(new
        {
            message = "Đã tạo các khoản lương còn thiếu, giữ nguyên lương đã chốt."
        });
    }

    public async Task<OperationOutcome> EntriesAsync(CancellationToken ct)
    {
        return OperationOutcome.Success(await db.CashEntries
            .AsNoTracking()
            .OrderByDescending(e => e.OccurredAt)
            .Select(e => new
            {
                e.CashEntryId,
                e.RequestKey,
                e.MoneySourceId,
                Source = e.MoneySource.Name,
                e.Direction,
                e.Category,
                e.Amount,
                e.OccurredAt,
                e.OutboundOrderId,
                e.PayrollEntryId,
                e.SalesChannel,
                e.Notes,
                e.CreatedBy
            })
                .ToListAsync(ct));
    }

    public async Task<OperationOutcome> RecordCashAsync(CashInput input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.RequestKey) || input.RequestKey.Length > 100 || input.Amount <= 0 || input.Amount > 9999999999999999m
            || input.Direction is not ("In" or "Out") || input.Category is not ("SalePayment" or "Refund" or "Salary" or "OperatingExpense" or "PurchasePayment" or "Other")
            || input.OccurredAt == default
            || input.Notes.Length > 2000 || (input.SalesChannel != "Unallocated" && !BusinessAccounting.IsSalesChannel(input.SalesChannel)))
        {
            return OperationOutcome.Invalid("Chứng từ không hợp lệ.");
        }

        if ((input.Category == "SalePayment" && input.Direction != "In") || (input.Category is "Refund" or "Salary" or "OperatingExpense" or "PurchasePayment" && input.Direction != "Out"))
        {
            return OperationOutcome.Invalid("Loại chứng từ không khớp thu/chi.");
        }

        var existing = await db.CashEntries
            .AsNoTracking()
            .SingleOrDefaultAsync(e => e.RequestKey == input.RequestKey, ct);
        if (existing != null)
        {
            if (existing.MoneySourceId != input.MoneySourceId || existing.Amount != input.Amount || existing.Direction != input.Direction
                || existing.Category != input.Category || existing.OutboundOrderId != input.OutboundOrderId || existing.PayrollEntryId != input.PayrollEntryId
                || (input.Category is not ("SalePayment" or "Refund" or "Salary") && existing.SalesChannel != input.SalesChannel)
                || existing.Notes != input.Notes.Trim())
            {
                return OperationOutcome.Conflict("Mã chứng từ đã được dùng cho một nội dung khác.");
            }

            return OperationOutcome.Success(new
            {
                existing.CashEntryId,
                message = "Chứng từ đã được ghi nhận trước đó."
            });
        }
        if (!await db.MoneySources.AnyAsync(s => s.MoneySourceId == input.MoneySourceId && s.IsActive, ct))
        {
            return OperationOutcome.Invalid("Nguồn tiền không hợp lệ.");
        }

        OperationOutcome? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var channel = input.SalesChannel;
            if (input.Category is "SalePayment" or "Refund")
            {
                var order = await db.OutboundOrders
                    .Include(o => o.Items)
                    .SingleOrDefaultAsync(o => o.OutboundOrderId == input.OutboundOrderId, ct);
                if (order is null || order.Status is not ("PendingDispatch" or "Dispatched" or "Completed" or "Failed") || order.IsBusinessCompleted
                    || order.Items.Any(i => i.WasIssued && (i.SalePrice == null || i.CostPrice == null)))
                {
                    failure = OperationOutcome.Conflict("Đơn chưa xuất, đã chốt hoặc chưa đối chiếu giá lịch sử.");
                    return;
                }
                var returnItems = await db.CustomerReturns
                    .Where(r => r.Item.OutboundOrderId == order.OutboundOrderId && r.Status != "Requested")
                    .Select(r => r.OutboundOrderItemId)
                    .ToListAsync(ct);
                var due = order.Items.Where(i => i.WasIssued).Sum(i => i.SalePrice ?? 0);
                var returnedValue = order.Items
                    .Where(i => returnItems.Contains(i.OutboundOrderItemId))
                    .Sum(i => i.SalePrice ?? 0);
                var received = await db.CashEntries
                    .Where(e => e.OutboundOrderId == order.OutboundOrderId && e.Category == "SalePayment")
                    .SumAsync(e => (decimal?)e.Amount, ct) ?? 0;
                var refunded = await db.CashEntries
                    .Where(e => e.OutboundOrderId == order.OutboundOrderId && e.Category == "Refund")
                    .SumAsync(e => (decimal?)e.Amount, ct) ?? 0;
                if (input.Category == "SalePayment" && received - refunded + input.Amount > due - returnedValue
                    || input.Category == "Refund" && refunded + input.Amount > Math.Max(0, received - (due - returnedValue)))
                {
                    failure = OperationOutcome.Invalid("Số tiền vượt số còn phải thu/phải hoàn.");
                    return;
                }
                order.Revision++;
                channel = order.SalesChannel;
            }
            else if (input.OutboundOrderId.HasValue)
            {
                failure = OperationOutcome.Invalid("Chỉ thu bán hàng/hoàn tiền được gắn đơn xuất.");
                return;
            }
            if (input.Category == "Salary")
            {
                var payroll = await db.PayrollEntries.SingleOrDefaultAsync(p => p.PayrollEntryId == input.PayrollEntryId, ct);
                if (payroll is null || payroll.PaidAmount + input.Amount > payroll.Amount)
                {
                    failure = OperationOutcome.Invalid("Khoản lương không hợp lệ hoặc thanh toán vượt mức.");
                    return;
                }
                payroll.PaidAmount += input.Amount;
                payroll.Revision++;
                channel = payroll.SalesChannel;
            }
            else if (input.PayrollEntryId.HasValue)
            {
                failure = OperationOutcome.Invalid("Liên kết lương không hợp lệ.");
                return;
            }
            db.CashEntries.Add(new CashEntry
            {
                RequestKey = input.RequestKey,
                MoneySourceId = input.MoneySourceId,
                Direction = input.Direction,
                Category = input.Category,
                Amount = input.Amount,
                OccurredAt = input.OccurredAt,
                OutboundOrderId = input.OutboundOrderId,
                PayrollEntryId = input.PayrollEntryId,
                SalesChannel = channel,
                Notes = input.Notes.Trim(),
                CreatedBy = actor.UserId!.Value
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? OperationOutcome.Success(new
        {
            message = "Đã ghi nhận chứng từ."
        });
    }

    public async Task<OperationOutcome> OrdersAsync(CancellationToken ct)
    {
        var orders = await db.OutboundOrders
            .AsNoTracking()
            .Include(o => o.DispatchOrder)
            .Include(o => o.Items)
            .Where(o => (o.Status == "Completed" || o.Status == "PendingDispatch" || o.Status == "Dispatched" || o.Status == "Failed") && o.Items.Any(i => i.WasIssued))
                .ToListAsync(ct);
        var entries = await db.CashEntries
            .AsNoTracking()
            .Where(e => e.OutboundOrderId != null)
            .ToListAsync(ct);
        var returns = await db.CustomerReturns
            .AsNoTracking()
            .Include(r => r.Item)
            .Where(r => r.Status != "Requested")
            .ToListAsync(ct);
        return OperationOutcome.Success(orders.Select(o =>
        {
            var returned = returns
                .Where(r => r.Item.OutboundOrderId == o.OutboundOrderId)
                .Sum(r => r.Item.SalePrice ?? 0);
            var gross = o.Items.Where(i => i.WasIssued).Sum(i => i.SalePrice ?? 0);
            var paid = entries
                .Where(e => e.OutboundOrderId == o.OutboundOrderId && e.Category == "SalePayment")
                .Sum(e => e.Amount);
            var refunded = entries
                .Where(e => e.OutboundOrderId == o.OutboundOrderId && e.Category == "Refund")
                .Sum(e => e.Amount);
            var balance = gross - returned - paid + refunded;
            var missingPrices = o.Items.Any(i => i.WasIssued && (i.SalePrice == null || i.CostPrice == null));
            return new
            {
                o.OutboundOrderId,
                o.OrderCode,
                o.SalesChannel,
                o.DeliveredAt,
                o.IsBusinessCompleted,
                DispatchOrderId = o.DispatchOrder?.DispatchOrderId,
                DeliveryStatus = returns.Any(r => r.Item.OutboundOrderId == o.OutboundOrderId) ? "Returned" : o.DeliveredAt.HasValue ? "Delivered" : "Undelivered",
                MissingHistoricalPrices = missingPrices,
                Revenue = gross - returned,
                Paid = paid,
                Refunded = refunded,
                Receivable = Math.Max(0, balance),
                RefundDue = Math.Max(0, -balance),
                PaymentStatus = missingPrices ? "NeedsReconciliation" : balance <= 0 ? "Paid" : "Unpaid",
                RefundStatus = balance < 0 ? "Unrefunded" : returned > 0 && refunded > 0 ? "Refunded" : "NotApplicable"
            };
        }));
    }

    public async Task<OperationOutcome> DeliveryAsync(long id, CancellationToken ct)
    {
        var order = await db.OutboundOrders
            .Include(o => o.Items)
            .ThenInclude(i => i.Instrument)
            .SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
        if (order is null)
        {
            return OperationOutcome.Missing();
        }

        if (await db.DispatchOrders.AnyAsync(d => d.OutboundOrderId == id, ct))
        {
            return OperationOutcome.Conflict("Cập nhật giao hàng tại màn hình Quản lý đơn đang xuất.");
        }

        if (order.Status != "Completed" || order.IsBusinessCompleted)
        {
            return OperationOutcome.Conflict("Đơn chưa xuất hoặc đã chốt.");
        }

        if (order.DeliveredAt.HasValue)
        {
            return OperationOutcome.Success();
        }

        var issued = order.Items
            .Where(i => i.WasIssued && !i.ReplacedByItemId.HasValue)
            .ToList();
        if (issued.Count == 0 || issued.Any(i => i.Instrument.Status is not ("Dispatching" or "Sold" or "Scrapped")))
        {
            return OperationOutcome.Conflict("Sản phẩm không còn ở trạng thái đang xuất.");
        }

        var now = DateTime.UtcNow;
        FinalizeDispatchedInstruments(issued, now);
        order.DeliveredAt = now;
        order.Revision++;
        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success();
    }

    public async Task<OperationOutcome> CompletionAsync(long id, DeliveryInput input, CancellationToken ct)
    {
        var order = await db.OutboundOrders
            .Include(o => o.Items)
            .SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
        if (order is null)
        {
            return OperationOutcome.Missing();
        }

        if (order.Status != "Completed" || !order.DeliveredAt.HasValue)
        {
            return OperationOutcome.Conflict("Đơn chưa giao.");
        }

        if (order.Items.Any(i => i.WasIssued && (i.SalePrice == null || i.CostPrice == null)) || !BusinessAccounting.IsSalesChannel(order.SalesChannel))
        {
            return OperationOutcome.Conflict("Cần đối chiếu giá lịch sử và mô hình bán trước khi chốt đơn.");
        }

        if (input.Complete)
        {
            var returns = await db.CustomerReturns
                .Include(r => r.Item)
                .Where(r => r.Item.OutboundOrderId == id)
                .ToListAsync(ct);
            if (returns.Any(r => r.Status is "Requested" or "Received"))
            {
                return OperationOutcome.Conflict("Hàng hoàn chưa xử lý xong.");
            }

            var due = order.Items.Where(i => i.WasIssued).Sum(i => i.SalePrice ?? 0) - returns.Sum(r => r.Item.SalePrice ?? 0);
            var paid = await db.CashEntries
                .Where(e => e.OutboundOrderId == id)
                .SumAsync(e => (decimal?)(e.Direction == "In" ? e.Amount : -e.Amount), ct) ?? 0;
            if (paid != due)
            {
                return OperationOutcome.Conflict("Chưa tất toán tiền thu/hoàn.");
            }
        }
        order.IsBusinessCompleted = input.Complete;
        order.Revision++;
        await db.SaveChangesAsync(ct);
        return OperationOutcome.Success();
    }

    public async Task<OperationOutcome> ReportsAsync(DateTime from, DateTime to, CancellationToken ct)
    {
        if (to <= from)
        {
            return OperationOutcome.Invalid("Khoảng báo cáo không hợp lệ.");
        }

        var items = await db.OutboundOrderItems
            .AsNoTracking()
            .Include(i => i.OutboundOrder)
            .Where(i => i.WasIssued && i.OutboundOrder.DeliveredAt >= from && i.OutboundOrder.DeliveredAt < to)
            .ToListAsync(ct);
        var returns = await db.CustomerReturns
            .AsNoTracking()
            .Include(r => r.Item)
            .ThenInclude(i => i.OutboundOrder)
            .Where(r => r.ReceivedAt >= from && r.ReceivedAt < to)
            .ToListAsync(ct);
        var cash = await db.CashEntries
            .AsNoTracking()
            .Where(e => e.OccurredAt >= from && e.OccurredAt < to)
            .ToListAsync(ct);
        var payroll = await db.PayrollEntries.AsNoTracking().ToListAsync(ct);
        var rows = new[] { "Wholesale", "Retail", "Unallocated", "Unclassified" }
            .Select(channel =>
        {
            var revenue = items
                .Where(i => i.OutboundOrder.SalesChannel == channel)
                .Sum(i => i.SalePrice ?? 0)
                - returns
                    .Where(r => r.Item.OutboundOrder.SalesChannel == channel)
                    .Sum(r => r.Item.SalePrice ?? 0);
            var cost = items
                .Where(i => i.OutboundOrder.SalesChannel == channel)
                .Sum(i => i.CostPrice ?? 0)
                - returns
                    .Where(r => r.Item.OutboundOrder.SalesChannel == channel)
                    .Sum(r => r.Item.CostPrice ?? 0);
            var expense = cash
                .Where(e => e.Category == "OperatingExpense" && e.SalesChannel == channel)
                .Sum(e => e.Amount)
                + payroll
                    .Where(p => p.SalesChannel == channel && new DateTime(p.Year, p.Month, 1) >= from && new DateTime(p.Year, p.Month, 1) < to)
                    .Sum(p => p.Amount);
            return new
            {
                SalesChannel = channel,
                Revenue = revenue,
                Cost = cost,
                GrossProfit = revenue - cost,
                Expense = expense,
                NetProfit = revenue - cost - expense,
                GrossMargin = BusinessAccounting.Margin(revenue - cost, revenue),
                NetMargin = BusinessAccounting.Margin(revenue - cost - expense, revenue)
            };
        })
            .ToArray();
        var totalRevenue = rows.Sum(r => r.Revenue);
        var grossProfit = rows.Sum(r => r.GrossProfit);
        var netProfit = rows.Sum(r => r.NetProfit);
        return OperationOutcome.Success(new
        {
            From = from,
            ToExclusive = to,
            Channels = rows,
            Total = new
            {
                Revenue = totalRevenue,
                Cost = rows.Sum(r => r.Cost),
                GrossProfit = grossProfit,
                Expense = rows.Sum(r => r.Expense),
                NetProfit = netProfit,
                GrossMargin = BusinessAccounting.Margin(grossProfit, totalRevenue),
                NetMargin = BusinessAccounting.Margin(netProfit, totalRevenue)
            },
            CashIn = cash.Where(e => e.Direction == "In").Sum(e => e.Amount),
            CashOut = cash.Where(e => e.Direction == "Out").Sum(e => e.Amount),
            MissingHistoricalPrices = items.Count(i => i.SalePrice == null || i.CostPrice == null)
        });
    }
}
