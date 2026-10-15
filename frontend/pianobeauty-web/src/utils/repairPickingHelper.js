/**
 * repairPickingHelper.js
 * Hỗ trợ phân bổ thùng linh kiện theo thuật toán "Ưu tiên dùng hết từng thùng 1" (Deplete-Box-First)
 * và quản lý phiếu xuất kho linh kiện cho đơn sửa chữa.
 */

export function extractBoxCode(notes, fallback = '') {
  if (!notes) return fallback;
  const match = String(notes).match(/Mã thùng:\s*([^;\n\r]+)/i);
  return match ? match[1].trim() : fallback;
}

export function getPartStockContainers(location) {
  if (!Array.isArray(location?.partStock)) return location?.containers || [];
  return location.partStock.map(stock => {
    const original = (location.containers || []).find(c => c.receivingQuantityEntryId === stock.receivingQuantityEntryId);
    const boxCode = stock.boxCode || original?.boxCode || extractBoxCode(stock.notes || original?.notes) || stock.containerName;
    return {
      ...original,
      ...stock,
      boxCode,
      partCode: stock.partCode || original?.partCode || '',
      itemName: stock.partName,
      unitCost: Number(stock.unitCost) || 0,
      boxId: stock.sparePartLotId ? `lot-${stock.sparePartLotId}` : `legacy-${stock.sparePartId}-${location.locationId}`,
      quantity: stock.remainingQuantity,
      receivedQuantity: stock.receivedQuantity,
      stockLedger: true,
    };
  });
}

export function serverPickingSlip(order, locations, repairDetailId = null) {
  if (!order) return null;
  const items = (locations || []).flatMap(location => getPartStockContainers(location).flatMap(box =>
    (box.withdrawals || []).filter(w => {
      if (Number(w.repairOrderId) !== Number(order.repairOrderId)) return false;
      if (repairDetailId && w.repairDetailId && Number(w.repairDetailId) !== Number(repairDetailId)) return false;
      return true;
    }).map(w => {
      const unitCost = w.unitCost != null ? Number(w.unitCost) : Number(box.unitCost) || 0;
      const pickedQty = Number(w.quantity) || 0;
      return {
        ...box,
        ...w,
        repairMaterialAllocationId: w.repairMaterialAllocationId,
        repairDetailId: w.repairDetailId,
        sparePartLotId: box.sparePartLotId,
        partCode: w.partCode || box.partCode || '',
        partName: box.itemName || w.partName,
        boxTotalQty: box.receivedQuantity,
        pickedQty,
        usedQuantity: w.usedQuantity,
        returnedQuantity: w.returnedQuantity,
        unitCost,
        totalCost: (w.usedQuantity != null ? Number(w.usedQuantity) : pickedQty) * unitCost,
        boxCode: box.boxCode || box.containerName,
        locationId: location.locationId,
        locationCode: location.locationCode,
        locationName: location.locationName,
        locationFull: location.locationName || location.locationCode,
        isDepleted: box.quantity === 0,
      };
    })));
  return items.length ? { slipCode: `XK-LK-${order.repairOrderId}`, repairOrderId: order.repairOrderId,
    technicianName: order.technicianUsername, status: 'PICKED', items } : null;
}

/**
 * Tìm material đối chiếu 1-1 chính xác, không gán 1 bản ghi material cho 2 dòng khác nhau.
 */
export function findMatchingMaterial(item, materials, usedAllocationIds = new Set()) {
  if (!materials || !materials.length || !item) return null;

  let candidateMaterials = materials;
  if (item.repairDetailId) {
    const detailMatches = materials.filter(m => Number(m.repairDetailId) === Number(item.repairDetailId));
    if (detailMatches.length > 0) {
      candidateMaterials = detailMatches;
    }
  }

  // 1. Khớp chính xác theo ID phân bổ (repairMaterialAllocationId)
  if (item.repairMaterialAllocationId) {
    const found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      Number(m.repairMaterialAllocationId) === Number(item.repairMaterialAllocationId)
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 2. Khớp chính xác theo sparePartLotId
  const lotId = item.sparePartLotId || (typeof item.boxId === 'string' && item.boxId.startsWith('lot-') ? Number(item.boxId.replace('lot-', '')) : null);
  if (lotId) {
    const found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      Number(m.sparePartLotId) === Number(lotId)
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  const hasUnitCost = item.unitCost != null && !isNaN(Number(item.unitCost));
  const itemCost = hasUnitCost ? Number(item.unitCost) : null;
  const itemQty = Number(item.pickedQty ?? item.quantity);
  const partNameLower = (item.partName || '').trim().toLowerCase();
  const boxCodeLower = (item.boxCode || item.containerName || '').trim().toLowerCase();

  // 3. Khớp theo tên + đúng mức giá + đúng số lượng xuất (nếu có giá)
  if (hasUnitCost) {
    let found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower &&
      Number(m.unitCost) === itemCost &&
      Number(m.quantity) === itemQty
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }

    // 4. Khớp theo tên + đúng mức giá
    found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower &&
      Number(m.unitCost) === itemCost
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 5. Khớp theo tên + đúng số lượng xuất + đúng mã thùng
  if (boxCodeLower) {
    const found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower &&
      Number(m.quantity) === itemQty &&
      (m.containerName || '').trim().toLowerCase() === boxCodeLower
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 6. Khớp theo tên + đúng số lượng xuất
  let found = candidateMaterials.find(m =>
    !usedAllocationIds.has(m.repairMaterialAllocationId) &&
    (m.partName || '').trim().toLowerCase() === partNameLower &&
    Number(m.quantity) === itemQty
  );
  if (found) {
    usedAllocationIds.add(found.repairMaterialAllocationId);
    return found;
  }

  // 7. Khớp theo tên + đúng mã thùng (nếu có)
  if (boxCodeLower) {
    found = candidateMaterials.find(m =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower &&
      (m.containerName || '').trim().toLowerCase() === boxCodeLower
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 8. Khớp fallback theo tên
  found = candidateMaterials.find(m =>
    !usedAllocationIds.has(m.repairMaterialAllocationId) &&
    (m.partName || '').trim().toLowerCase() === partNameLower
  );
  if (found) {
    usedAllocationIds.add(found.repairMaterialAllocationId);
    return found;
  }

  return null;
}

export function issueMaterialsPayload(slip) {
  const items = slip?.items || [];
  if (!items.length) return {};
  const validPicks = items
    .filter(i => i.repairPartId && !i.isShortage)
    .map(i => {
      const lotId = i.sparePartLotId || (typeof i.boxId === 'string' && i.boxId.startsWith('lot-') ? Number(i.boxId.replace('lot-', '')) : null);
      return {
        repairPartId: Number(i.repairPartId),
        sparePartLotId: lotId ? Number(lotId) : null,
        quantity: Number(i.pickedQty ?? i.quantity) || 0
      };
    })
    .filter(p => p.quantity > 0);
  if (!validPicks.length) return {};
  return { picks: validPicks };
}

export function parsePickingSlip(order) {
  if (!order) return null;

  // 1. Ưu tiên parse từ notes <!--PICKING_SLIP_JSON:...--> vì notes được đồng bộ trực tiếp từ DB
  if (order.notes) {
    const match = order.notes.match(/<!--PICKING_SLIP_JSON:(.*?)-->/);
    if (match && match[1]) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          return parsed;
        }
      } catch (e) {
        // ignore
      }
    }
  }

  // 2. Fallback đọc từ localStorage
  try {
    const cached = localStorage.getItem(`repair_picking_slip_${order.repairOrderId}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    // ignore
  }

  return null;
}

export function savePickingSlip(repairOrderId, pickingSlip) {
  try {
    localStorage.setItem(`repair_picking_slip_${repairOrderId}`, JSON.stringify(pickingSlip));
  } catch (e) {
    console.error("Failed to save picking slip to localStorage", e);
  }
}

/**
 * Thuật toán phân bổ thùng linh kiện:
 * Ưu tiên dùng hết từng thùng 1 thay vì lộn xộn (Deplete-Box-First & Exact-Match First).
 */
export function autoAllocateContainers(parts, sparePartsDb, warehouseLocations) {
  const sparePartLocations = (warehouseLocations || []).filter(
    loc => (loc.locationType || '').toUpperCase() === 'SPARE_PART' || (Array.isArray(loc.containers) && loc.containers.length > 0)
  );

  // Danh sách thùng khả dụng làm phẳng
  const allAvailableBoxes = [];
  sparePartLocations.forEach(loc => {
    getPartStockContainers(loc).filter(c => Number(c.quantity) > 0).forEach((c, cIdx) => {
      const boxId = c.boxId || (c.receivingQuantityEntryId
        ? String(c.receivingQuantityEntryId)
        : `${loc.locationId}_${c.containerName}_${cIdx}`);

      allAvailableBoxes.push({
        sparePartId: c.sparePartId, sparePartLotId: c.sparePartLotId,
        boxId,
        partCode: c.partCode || '',
        receivingQuantityEntryId: c.receivingQuantityEntryId,
        containerName: c.containerName,
        boxCode: c.boxCode || c.containerName,
        unitCost: Number(c.unitCost) || 0,
        receivingCode: c.receivingCode || (c.receivingRecordId ? `#${c.receivingRecordId}` : ''),
        quantity: Number(c.quantity) || 0,
        itemName: c.itemName || '',
        receivedAt: c.receivedAt,
        locationId: loc.locationId,
        locationCode: loc.locationCode,
        locationName: loc.locationName,
        zone: loc.zone,
        aisle: loc.aisle,
        rack: loc.rack,
        locationFull: [loc.zone, loc.aisle, loc.rack].filter(Boolean).join(' - ') || loc.locationName || loc.locationCode || 'Chưa rõ'
      });
    });
  });

  const allocationsByPart = [];

  (parts || []).forEach(part => {
    const partNameLower = (part.partName || '').trim().toLowerCase();
    const sp = (sparePartsDb || []).find(s =>
      (part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId)) ||
      (s.partName && s.partName.trim().toLowerCase() === partNameLower)
    );

    const requiredQty = Number(part.quantity) || 0;
    let remainingNeed = requiredQty;

    // Tìm các thùng chứa linh kiện này
    const matchingBoxes = allAvailableBoxes.filter(box => {
      if (Number(box.quantity) <= 0) return false;
      if (box.sparePartId != null && sp?.sparePartId != null) return Number(box.sparePartId) === Number(sp.sparePartId);
      const boxItemLower = (box.itemName || '').trim().toLowerCase();
      if (!boxItemLower) return false;
      return boxItemLower === partNameLower ||
        boxItemLower.includes(partNameLower) ||
        partNameLower.includes(boxItemLower) ||
        (sp?.partCode && boxItemLower.includes(sp.partCode.toLowerCase()));
    });

    // Ưu tiên thùng giá rẻ hơn trước (0 VNĐ ngoài PO trước, rồi tới giá thấp dần).
    // Nếu cùng mức giá: Ưu tiên thùng có số lượng <= remainingNeed để vét cạn trọn thùng (deplete-box), hoặc FIFO
    matchingBoxes.sort((a, b) => {
      const costA = Number(a.unitCost) || 0;
      const costB = Number(b.unitCost) || 0;
      if (costA !== costB) return costA - costB;
      const canDepleteA = a.quantity <= remainingNeed;
      const canDepleteB = b.quantity <= remainingNeed;
      if (canDepleteA !== canDepleteB) return canDepleteA ? -1 : 1;
      if (a.receivedAt && b.receivedAt) {
        return new Date(a.receivedAt) - new Date(b.receivedAt);
      }
      return b.quantity - a.quantity;
    });

    const candidateOptions = matchingBoxes.map(b => ({ ...b }));
    const partAllocations = [];

    for (const b of matchingBoxes) {
      if (remainingNeed <= 0) break;
      if (b.quantity <= 0) continue;

      const take = Math.min(b.quantity, remainingNeed);
      const isDepleted = take === b.quantity;
      const unitCost = Number(b.unitCost) || 0;
      const isOutsidePo = unitCost === 0 || (b.containerName && b.containerName.includes('Ngoài PO'));

      partAllocations.push({
        allocationId: `${part.repairPartId || part.partName}-box-${b.boxId}-${partAllocations.length + 1}`,
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        containerName: b.containerName,
        boxCode: b.boxCode || b.containerName,
        boxId: b.boxId,
        receivingQuantityEntryId: b.receivingQuantityEntryId,
        sparePartLotId: b.sparePartLotId,
        receivingCode: b.receivingCode,
        locationId: b.locationId,
        locationCode: b.locationCode,
        locationName: b.locationName,
        zone: b.zone,
        aisle: b.aisle,
        rack: b.rack,
        locationFull: b.locationFull,
        pickedQty: take,
        boxTotalQty: b.quantity,
        unitCost: unitCost,
        totalCost: take * unitCost,
        isDepleted,
        isOutsidePo,
        note: isOutsidePo
          ? (isDepleted ? `Dùng hết trọn thùng (Ngoài PO - 0 ₫)` : `Lấy ${take}/${b.quantity} (Ngoài PO - 0 ₫)`)
          : (isDepleted ? 'Dùng hết trọn thùng (100%)' : `Lấy ${take}/${b.quantity} từ thùng`)
      });

      remainingNeed -= take;
    }

    // Khi liệt kê hết thùng mà vẫn thiếu thì dòng cuối sẽ là số lượng còn thiếu
    if (remainingNeed > 0) {
      const defaultPrice = Number(part.unitCost) || Number(sp?.unitPrice) || 0;
      partAllocations.push({
        allocationId: `${part.repairPartId || part.partName}-shortage`,
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        containerName: 'Số lượng còn thiếu',
        boxCode: '—',
        isShortage: true,
        receivingCode: '',
        locationId: null,
        locationCode: '—',
        locationName: '',
        zone: '',
        aisle: '',
        rack: '',
        locationFull: 'Không đủ tồn kho',
        pickedQty: remainingNeed,
        boxTotalQty: null,
        unitCost: defaultPrice,
        totalCost: remainingNeed * defaultPrice,
        isDepleted: false,
        note: `Còn thiếu ${remainingNeed} cái`
      });
    }

    allocationsByPart.push({
      repairPartId: part.repairPartId,
      partName: part.partName,
      sparePartId: sp?.sparePartId,
      partCode: sp?.partCode,
      requiredQty,
      stockQuantity: sp ? Number(sp.stockQuantity) || 0 : 0,
      hasShortage: remainingNeed > 0,
      shortageQty: remainingNeed,
      candidateOptions,
      allocations: partAllocations.map(a => ({
        ...a,
        repairPartId: part.repairPartId,
        sparePartLotId: a.sparePartLotId || candidateOptions.find(c => c.boxId === a.boxId)?.sparePartLotId
      }))
    });

    partAllocations.filter(a => !a.isShortage).forEach(a => {
      const box = allAvailableBoxes.find(b => b.boxId === a.boxId);
      if (box) box.quantity = Math.max(0, box.quantity - Number(a.pickedQty));
    });
  });

  return allocationsByPart;
}

