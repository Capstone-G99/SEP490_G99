export function sparePartReceiptToReceivingRecord(receipt) {
  const lines = Array.isArray(receipt?.details?.lines) ? receipt.details.lines : [];
  const boxes = lines.flatMap((line) => (Array.isArray(line.boxes) ? line.boxes : []));
  const totalUnits = lines.reduce((sum, line) => sum + Number(line.receivedQuantity || 0), 0);
  const units = [...new Set(lines.map((line) => line.unit).filter(Boolean))];
  const accessoryCount = lines.filter((line) => line.itemType === 'ACCESSORY').length;
  const containerCount = boxes.filter((box) => !String(box.boxCode || '').includes('-PK')).length;
  const quantityLabel = `${totalUnits} ${units.length === 1 ? units[0] : 'đơn vị'}`;
  return {
    receivingRecordId: `SPARE-PURCHASE-${receipt.id}`,
    receivingCode: receipt.receiptCode,
    supplierName: receipt.sourceName || 'Nguồn mua ngoài',
    receivedDate: receipt.receivedAt,
    createdAt: receipt.createdAt,
    updatedAt: receipt.createdAt,
    status: receipt.status || 'Completed',
    totalUnits,
    sparePartCount: containerCount,
    receivedQuantityLabel: [
      containerCount ? `${containerCount} thùng linh kiện` : null,
      accessoryCount ? `${accessoryCount} loại phụ kiện` : null,
      quantityLabel,
    ]
      .filter(Boolean)
      .join(' · '),
    notes: receipt.details?.notes || null,
    isSparePartPurchase: true,
    purchaseReceipt: receipt,
  };
}
