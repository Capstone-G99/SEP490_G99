export const calculatePurchasePreview = (lines, shipping, parts) => {
  const groups = new Map();
  for (const line of lines) {
    const name = (value) =>
      String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLocaleLowerCase('vi');
    const matchedPart = line.sparePartId
      ? parts.find((p) => String(p.sparePartId) === String(line.sparePartId))
      : parts.find(
          (p) =>
            name(p.partName) === name(line.partName) &&
            name(p.category) === name(line.category) &&
            name(p.unit) === name(line.unit),
        );
    const key = matchedPart
      ? `id:${matchedPart.sparePartId}`
      : line.sparePartId
        ? `id:${line.sparePartId}`
        : `new:${[line.partName, line.category, line.unit]
            .map((v) =>
              String(v || '')
                .trim()
                .toLocaleLowerCase('vi'),
            )
            .join('|')}`;
    if (!groups.has(key)) {
      groups.set(key, { lines: [], quantity: 0, goods: 0 });
    }
    const group = groups.get(key);
    group.lines.push(line.key);
    group.quantity += line.boxes.reduce((sum, box) => sum + (Number(box.quantity) || 0), 0);
    group.goods += line.boxes.reduce((sum, box) => sum + (Number(box.purchasePrice) || 0), 0);
    group.part = matchedPart;
  }
  const count = groups.size;
  const totalShipping = Number(shipping) || 0;
  const share = count ? Math.floor((totalShipping / count) * 100 + 1e-7) / 100 : 0;
  const results = [];
  [...groups.values()].forEach((group, index) => {
    const allocatedShipping = index === count - 1 ? totalShipping - share * (count - 1) : share;
    const previousQuantity = Number(group.part?.stockQuantity || 0);
    const previousValue =
      group.part?.stockValue ?? previousQuantity * Number(group.part?.unitPrice || 0);
    results.push({
      ...group,
      allocatedShipping,
      previousQuantity,
      receivedUnitCost: group.quantity > 0 ? (group.goods + allocatedShipping) / group.quantity : 0,
      averageUnitCost:
        group.quantity > 0
          ? (previousValue + group.goods + allocatedShipping) / (previousQuantity + group.quantity)
          : 0,
    });
  });
  return {
    groups: results,
    goods: results.reduce((sum, group) => sum + group.goods, 0),
    quantity: results.reduce((sum, group) => sum + group.quantity, 0),
    shipping: totalShipping,
  };
};
