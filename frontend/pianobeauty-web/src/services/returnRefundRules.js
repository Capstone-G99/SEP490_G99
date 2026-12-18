export function getReturnRefundState(order, directReturn, onSiteRepair) {
  let confirmation = directReturn || {};
  if (order.refundConfirmation) {
    try {
      confirmation =
        (typeof order.refundConfirmation === 'string'
          ? JSON.parse(order.refundConfirmation)
          : order.refundConfirmation) || {};
    } catch {
      /* Legacy confirmation remains available. */
    }
  }
  const records = confirmation.items || [];
  const collected = ['Paid', 'Deposit'].includes(order.paymentStatus);
  const rows = (order.items || []).map((item) => {
    const audit =
      item.itemRefundConfirmation ||
      records.find((record) => String(record.instrumentId) === String(item.instrumentId));
    const refunded =
      Boolean(audit) ||
      (item.returnedToWarehouse && (order.paymentStatus === 'Refunded' || item.refundConfirmed));
    const liquidation = ['unrepairable', 'không thể sửa chữa'].includes(
      String(item.condition || '')
        .trim()
        .toLowerCase(),
    );
    const waiting =
      item.instrumentStatus === 'PendingInspection' ||
      (!item.instrumentStatus &&
        directReturn?.status === 'InspectionAssigned' &&
        (directReturn.inspectionItemIds || []).some(
          (id) => String(id) === String(item.instrumentId),
        ));
    const canConfirm =
      collected &&
      ['Returned', 'Returning'].includes(order.status) &&
      item.returnedToWarehouse &&
      !refunded &&
      !liquidation &&
      !waiting;
    return {
      ...item,
      audit,
      refunded,
      canConfirm,
      refundLabel: refunded
        ? 'Đã hoàn tiền'
        : !item.returnedToWarehouse
          ? 'Khách đang giữ đàn'
          : liquidation
            ? 'Hàng thanh lý không được hoàn'
            : waiting
              ? 'Chờ KTV kiểm tra'
              : !collected
                ? 'Chưa thu tiền khách'
                : 'Chưa xác nhận hoàn tiền',
    };
  });
  const refundedCount = rows.filter((item) => item.refunded).length;
  const label =
    order.paymentStatus === 'Refunded' || (rows.length > 0 && refundedCount === rows.length)
      ? 'Đã hoàn tiền'
      : refundedCount > 0
        ? 'Đã hoàn tiền một phần'
        : collected
          ? 'Chưa xác nhận hoàn tiền'
          : 'Chưa thu tiền khách';
  return {
    visible: ['Returned', 'Returning'].includes(order.status) || refundedCount > 0,
    canConfirm: rows.some((item) => item.canConfirm),
    label,
    confirmation,
    rows,
    refundedCount,
    blockedReason: '',
  };
}
