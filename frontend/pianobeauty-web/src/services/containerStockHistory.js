const qty = (value) => Number(value) || 0;
const time = (value) => Date.parse(value) || 0;
const auditLabels = {
  shortage: 'Hao hụt qua kiểm kê',
  lost: 'Mất cả thùng qua kiểm kê',
  surplus: 'Dư thừa qua kiểm kê',
  damaged_box: 'Hư hỏng thùng qua kiểm kê',
  damaged: 'Hư hỏng qua kiểm kê',
  good: 'Đầy đủ nguyên vẹn qua kiểm kê',
};

export function containerStockHistory(container) {
  const initialQty = qty(container.receivedQuantity);
  const remainingQty = qty(container.quantity);
  const unit = container.unit || 'đơn vị';
  const withdrawals = container.withdrawals || [];
  const adjustments = container.stockAdjustments || [];
  const totalPicked = withdrawals.reduce((sum, w) => sum + qty(w.quantity), 0);
  const totalReturned = withdrawals.reduce((sum, w) => sum + qty(w.returnedQuantity), 0);
  const consumedQty = withdrawals.reduce((sum, w) => sum + qty(w.usedQuantity), 0);
  const pendingQty = withdrawals.reduce(
    (sum, w) =>
      sum + (w.usedQuantity == null ? Math.max(0, qty(w.quantity) - qty(w.returnedQuantity)) : 0),
    0,
  );
  const auditDecrease = adjustments.reduce(
    (sum, a) => sum + Math.max(0, qty(a.before) - qty(a.after)),
    0,
  );
  const auditIncrease = adjustments.reduce(
    (sum, a) => sum + Math.max(0, qty(a.after) - qty(a.before)),
    0,
  );
  const unexplainedDelta =
    remainingQty - (initialQty - totalPicked + totalReturned + auditIncrease - auditDecrease);
  const events = withdrawals.flatMap((w) => {
    const technician = w.technicianName || 'Chưa ghi nhận tên KTV';
    // Warranty stock is issued and consumed together when the report is saved.
    if (w.warrantySlipCode) {
      const usage = w.usedQuantity == null ? 'Chưa chốt số thực dùng.' : `Đã xác nhận dùng ${qty(w.usedQuantity)} ${unit}.`;
      return [{
        kind: 'out',
        date: w.issuedAt,
        delta: -qty(w.quantity),
        title: 'Xuất linh kiện bảo hành',
        description: `${technician} nhận ${qty(w.quantity)} ${unit}. Phiếu xuất bảo hành ${w.warrantySlipCode}. ${usage}`,
        cause: `Hết do xuất bảo hành theo phiếu ${w.warrantySlipCode}.`,
      }];
    }
    const roundNumber = qty(w.repairRound);
    const totalRounds = qty(w.totalRepairRounds);
    const roundLabel = w.onSiteSlipCode ? 'Sửa chữa tận nơi' : roundNumber
      ? `Đợt ${roundNumber}${totalRounds > 1 ? `/${totalRounds}` : ''}${w.isCurrentRepairRound ? ' — hiện tại' : ' — đã chốt'}`
      : 'Chưa xác định đợt';
    const order = w.onSiteSlipCode
      ? `Phiếu xuất tận nơi ${w.onSiteSlipCode}`
      : `Đơn sửa chữa #${w.repairOrderId} · ${roundLabel}`;
    const result = [
      {
        kind: 'out',
        date: w.issuedAt,
        delta: -qty(w.quantity),
        title: `Xuất cho KTV sửa chữa — ${roundLabel}`,
        description: `${technician} nhận ${qty(w.quantity)} ${unit}. ${order}.${w.isIssuedAtEstimated ? ' Mốc giờ hiển thị là lúc tạo đợt vì dữ liệu cũ chưa lưu thời điểm xuất riêng.' : ''}`,
        cause: `Hết do xuất cho KTV ${technician} sửa chữa (${order}).`,
      },
    ];
    // An on-site slip stays open until all surplus across its boxes is returned.
    if (w.onSiteSlipCode && (w.status === 'Issued' ||
        qty(w.usedQuantity) + qty(w.returnedQuantity) < qty(w.quantity))) {
      return result;
    }
    if (w.usedQuantity != null || qty(w.returnedQuantity) > 0) {
      result.push({
        kind: 'return',
        date: w.returnedAt,
        afterIssue: w.issuedAt,
        delta: qty(w.returnedQuantity),
        title: `${qty(w.returnedQuantity) > 0 ? 'Hoàn linh kiện về thùng' : 'Chốt sử dụng sửa chữa'} — ${roundLabel}`,
        description: `${technician} — ${order}. ${w.usedQuantity != null ? `Đã xác nhận dùng ${qty(w.usedQuantity)} ${unit}.` : 'Chưa chốt số thực dùng.'} Hoàn lại ${qty(w.returnedQuantity)} ${unit}.`,
      });
    }
    return result;
  });
  for (const adjustment of adjustments) {
    const delta = qty(adjustment.after) - qty(adjustment.before);
    const label = auditLabels[adjustment.status] || 'Điều chỉnh qua kiểm kê';
    events.push({
      kind: delta < 0 ? 'out' : delta > 0 ? 'return' : 'finalized',
      date: adjustment.appliedAt,
      delta,
      before: qty(adjustment.before),
      after: qty(adjustment.after),
      taskId: adjustment.taskId,
      title: label,
      description: `${qty(adjustment.before)} → ${qty(adjustment.after)} ${unit}. Owner duyệt: ${adjustment.approvedBy || 'Chưa ghi nhận'}. Báo cáo ${adjustment.reportId}.`,
      cause: `Hết do ${label.toLocaleLowerCase('vi-VN')} (báo cáo ${adjustment.reportId}).`,
    });
  }
  // A return without a recorded timestamp must not precede its issue.
  events.sort((a, b) => time(a.date ?? a.afterIssue) - time(b.date ?? b.afterIssue));
  let balance = initialQty;
  let depletion = null;
  let hasCountedBalance = false;
  for (const event of events) {
    const before = event.before ?? balance;
    balance = event.after ?? balance + event.delta;
    if (event.after != null) {
      hasCountedBalance = true;
    }
    if (balance > 0) {
      depletion = null;
    }
    if (before > 0 && balance === 0 && event.delta < 0) {
      depletion = event;
    }
  }
  // Never infer technician use or a depletion date from an unexplained stock difference.
  if ((!hasCountedBalance && unexplainedDelta !== 0) || balance !== remainingQty) {
    depletion = null;
  }
  const depletionReason = container.isManuallyDepleted
    ? 'Được đánh dấu hết thủ công; chưa có chứng từ xác định nguyên nhân.'
    : depletion?.cause || 'Chưa đủ lịch sử chứng từ để xác định nguyên nhân hết hàng.';
  return {
    ...container,
    unit,
    initialQty,
    remainingQty,
    totalPicked,
    totalReturned,
    consumedQty,
    pendingQty,
    auditDecrease,
    auditIncrease,
    unexplainedDelta,
    events,
    isDepleted: remainingQty <= 0,
    depletedAt: depletion?.date || null,
    depletionReason,
  };
}
