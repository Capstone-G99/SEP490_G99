export const canPickRepairBox = (box) =>
  Boolean(box.sparePartLotId || (box.sparePartId && box.locationId));

export function getRepairPickLimit(line, box, quantitiesByBox, previousBox = box) {
  const previousQuantity = previousBox.valid ? Number(previousBox.quantityPicked) : 0;
  const remainingInReport = line.requiredQty - line.picked + previousQuantity;
  const reservedInBox =
    (quantitiesByBox.get(box.boxId) || 0) -
    (previousBox.boxId === box.boxId ? previousQuantity : 0);
  return Math.max(0, Math.floor(Math.min(remainingInReport, box.quantity - reservedInBox)));
}

export function getRepairPickPlan(parts, draft) {
  const quantitiesByBox = new Map();
  const picks = [];
  let requiresOverrideReason = false;
  const lines = parts.map((part) => {
    const suggested = Object.fromEntries(
      part.allocations.filter((row) => !row.isShortage).map((row) => [row.boxId, row.pickedQty]),
    );
    const boxes = part.candidateOptions.filter(canPickRepairBox).map((box) => {
      const isSuggested = Object.hasOwn(suggested, box.boxId);
      const isSelected = draft
        ? Object.hasOwn(draft[part.repairPartId] || {}, box.boxId)
        : isSuggested;
      const quantity = draft
        ? (draft[part.repairPartId]?.[box.boxId] ?? '')
        : (suggested[box.boxId] ?? '');
      const picked = Number(quantity);
      const valid = Number.isInteger(picked) && picked >= 0 && picked <= box.quantity;
      requiresOverrideReason ||= picked !== (suggested[box.boxId] ?? 0);
      if (valid && picked > 0) {
        quantitiesByBox.set(box.boxId, (quantitiesByBox.get(box.boxId) || 0) + picked);
        picks.push({
          repairPartId: part.repairPartId,
          sparePartLotId: box.sparePartLotId || null,
          ...(box.sparePartLotId ? {} : { legacySparePartId: box.sparePartId }),
          locationId: box.locationId,
          quantity: picked,
        });
      }
      return { ...box, quantityPicked: quantity, valid, isSelected };
    });
    const picked = boxes.reduce(
      (sum, box) => sum + (box.valid ? Number(box.quantityPicked) : 0),
      0,
    );
    return { ...part, boxes, picked };
  });
  const checkedLines = lines.map((line) => ({
    ...line,
    isComplete:
      line.picked === line.requiredQty &&
      line.boxes.every(
        (box) =>
          !box.isSelected || (box.valid && (quantitiesByBox.get(box.boxId) || 0) <= box.quantity),
      ),
  }));
  const ready = checkedLines.length > 0 && checkedLines.every((line) => line.isComplete);
  return { lines: checkedLines, quantitiesByBox, picks, ready, requiresOverrideReason };
}
