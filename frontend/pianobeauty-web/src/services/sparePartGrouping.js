export const groupSpareParts = (rawItems, customThresholds = {}) => {
  if (!Array.isArray(rawItems)) {
    return [];
  }
  const groupsMap = new Map();

  for (const item of rawItems) {
    // 1. Identify base code
    const descMatch = (item.description || item.Description)?.match(
      /Mã linh kiện gốc:\s*([^|\n\r]+)/i,
    );
    let baseCode = descMatch ? descMatch[1].trim() : '';
    if (!baseCode) {
      baseCode = (item.partCode || item.PartCode || '').replace(/-\d+$/, '').trim();
    }
    if (!baseCode) {
      baseCode = item.partCode || item.PartCode || 'SP';
    }

    // 2. Identify base name (remove trailing box suffix like " (DB-01)")
    const rawName = item.partName || item.PartName || '';
    const baseName = rawName.replace(/\s*\([^)]*-\d+\)$/, '').trim() || rawName;

    // 3. Category
    const category = item.category || item.Category || 'Khác';

    // Group key
    const groupKey = `${category}:::${baseCode}:::${baseName}`;

    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        groupId: `group-${baseCode}-${category}`,
        partCode: baseCode,
        partName: baseName,
        category: category,
        unit: item.unit || item.Unit || 'Cái',
        items: [],
      });
    }

    groupsMap.get(groupKey).items.push(item);
  }

  return Array.from(groupsMap.values()).map((g) => {
    const totalBoxes = g.items.reduce((sum, item) => sum + (item.stockBoxes?.length ?? 1), 0);
    const totalStock = g.items.reduce(
      (s, it) => s + (Number(it.stockQuantity ?? it.StockQuantity) || 0),
      0,
    );
    const stockValue = g.items.reduce(
      (sum, item) =>
        sum +
        (item.priceBranches?.length
          ? item.priceBranches.reduce(
              (value, branch) =>
                value + Number(branch.totalQuantity || 0) * Number(branch.unitCost || 0),
              0,
            )
          : Number(item.stockQuantity ?? item.StockQuantity ?? 0) *
            Number(item.unitPrice ?? item.UnitPrice ?? 0)),
      0,
    );
    const firstItem = g.items[0];

    // Group threshold: Check customThresholds (localStorage) first, then firstItem's threshold, default to 5
    const storedThreshold = customThresholds[g.groupId];
    const threshold =
      storedThreshold != null
        ? Number(storedThreshold)
        : Number(firstItem.minStockThreshold ?? firstItem.MinStockThreshold ?? 5);

    const isBelow = totalStock < threshold;
    const isOut = totalStock === 0;

    return {
      groupId: g.groupId,
      sparePartId: firstItem.sparePartId || firstItem.SparePartId,
      partCode: g.partCode,
      partName: g.partName,
      category: g.category,
      unit: g.unit,
      totalBoxes,
      stockQuantity: totalStock,
      minStockThreshold: threshold,
      isBelowThreshold: isBelow,
      isOutOfStock: isOut,
      stockValue,
      unitPrice:
        totalStock > 0
          ? stockValue / totalStock
          : Number(firstItem.unitPrice ?? firstItem.UnitPrice ?? 0),
      rawItems: g.items,
      boxes: g.items
        .flatMap((item) => item.stockBoxes || [item])
        .map((it, idx) => ({
          boxIndex: idx + 1,
          boxCode: it.boxCode || it.partCode || it.PartCode,
          boxName: it.partName || it.PartName || g.partName,
          stockQuantity: Number(it.stockQuantity ?? it.StockQuantity) || 0,
          locationId: it.locationId || it.LocationId,
          locationCode: it.locationCode || it.LocationCode,
          locationName: it.locationName || it.LocationName,
          description: it.description || it.Description,
          sparePartId: it.sparePartLotId || it.sparePartId || it.SparePartId,
          unitPrice: Number(it.unitPrice ?? it.UnitPrice ?? 0),
        })),
      priceBranches: Object.values(
        g.items
          .flatMap((item) => item.priceBranches || [])
          .reduce((map, branch) => {
            const key = branch.unitCost;
            if (!map[key]) {
              map[key] = { unitCost: Number(key), totalBoxes: 0, totalQuantity: 0 };
            }
            map[key].totalBoxes += Number(branch.totalBoxes || 0);
            map[key].totalQuantity += Number(branch.totalQuantity || 0);
            return map;
          }, {}),
      ),
    };
  });
};
