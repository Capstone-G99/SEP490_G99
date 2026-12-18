/**
 * repairPickingHelper.js
 * Hỗ trợ phân bổ thùng linh kiện theo thuật toán "Ưu tiên dùng hết từng thùng 1" (Deplete-Box-First)
 * và quản lý phiếu xuất kho linh kiện cho đơn sửa chữa.
 */

export function formatLocationFull(loc) {
  if (!loc) {
    return '';
  }
  if (typeof loc === 'string') {
    return loc;
  }
  const parts = [];
  if (loc.zone) {
    const cleanZone = String(loc.zone).trim();
    parts.push(cleanZone.toLowerCase().startsWith('khu') ? cleanZone : `Khu vực ${cleanZone}`);
  }
  if (loc.aisle) {
    const cleanAisle = String(loc.aisle).trim();
    parts.push(cleanAisle.toLowerCase().startsWith('dãy') ? cleanAisle : `Dãy ${cleanAisle}`);
  }
  if (loc.rack) {
    const cleanRack = String(loc.rack).trim();
    parts.push(
      cleanRack.toLowerCase().startsWith('kệ') || cleanRack.toLowerCase().startsWith('ô')
        ? cleanRack
        : `Kệ ${cleanRack}`,
    );
  }
  if (parts.length > 0) {
    return parts.join(' - ');
  }
  return loc.locationName || loc.locationCode || '';
}

export function formatPickingLocationLabel(locationCode, ...labels) {
  const code = locationCode?.trim();
  return (
    labels
      .map((label) => (code ? label?.replace(` (${code})`, '') : label)?.trim())
      .find((label) => label && label !== code) || '—'
  );
}

export function extractBoxCode(notes, fallback = '') {
  if (!notes) {
    return fallback;
  }
  const match = String(notes).match(/Mã thùng:\s*([^;\n\r]+)/i);
  return match ? match[1].trim() : fallback;
}

function getBasePartCode(partCode) {
  const code = String(partCode || '')
    .trim()
    .toLowerCase();
  if (!code) {
    return '';
  }
  const lastDashIndex = code.lastIndexOf('-');
  return lastDashIndex > 0 ? code.slice(0, lastDashIndex).trim() : code;
}

export function getPartStockContainers(location) {
  if (!Array.isArray(location?.partStock)) {
    return location?.containers || [];
  }
  return location.partStock.map((stock) => {
    const original = (location.containers || []).find(
      (c) => c.receivingQuantityEntryId === stock.receivingQuantityEntryId,
    );
    let boxCode =
      stock.boxCode || original?.boxCode || extractBoxCode(stock.notes || original?.notes);

    // Xử lý làm sạch tên thùng / mã thùng nếu chưa có hoặc là "Kệ lưu trữ chung"
    if (!boxCode || boxCode === 'Kệ lưu trữ chung' || stock.containerName === 'Kệ lưu trữ chung') {
      const matchThung = String(stock.notes || '').match(/Thùng\s*#?\d+/i);
      if (matchThung) {
        boxCode = matchThung[0];
      } else if (stock.partCode) {
        boxCode = `Thùng ${stock.partCode}`;
      } else if (location.locationCode) {
        boxCode = `Kệ ${location.locationCode}`;
      }
    }

    let containerName = stock.containerName;
    if (!containerName || containerName === 'Kệ lưu trữ chung') {
      containerName = boxCode
        ? `${boxCode}${stock.partCode && !boxCode.includes(stock.partCode) ? ` (${stock.partCode})` : ''}`
        : `Kệ ${location.locationCode || 'Chưa gán'}`;
    }

    const sparePartLotId = stock.sparePartLotId || original?.sparePartLotId || null;

    return {
      ...original,
      ...stock,
      boxCode: boxCode || containerName,
      containerName: containerName || boxCode,
      partCode: stock.partCode || original?.partCode || '',
      itemName: stock.partName,
      unitCost: Number(stock.unitCost) || 0,
      sparePartLotId,
      boxId: sparePartLotId
        ? `lot-${sparePartLotId}`
        : `legacy-${stock.sparePartId}-${location.locationId}`,
      quantity: stock.remainingQuantity,
      receivedQuantity: stock.receivedQuantity,
      stockLedger: true,
    };
  });
}

export function serverPickingSlip(order, locations, repairDetailId = null) {
  if (!order) {
    return null;
  }
  const items = (locations || []).flatMap((location) =>
    getPartStockContainers(location).flatMap((box) =>
      (box.withdrawals || [])
        .filter((w) => {
          if (Number(w.repairOrderId) !== Number(order.repairOrderId)) {
            return false;
          }
          if (repairDetailId && Number(w.repairDetailId) !== Number(repairDetailId)) {
            return false;
          }
          return true;
        })
        .map((w) => {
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
            locationFull:
              formatLocationFull(location) || location.locationName || location.locationCode,
            isDepleted: box.quantity === 0,
          };
        }),
    ),
  );
  return items.length
    ? {
        slipCode: `XK-LK-${order.repairOrderId}`,
        repairOrderId: order.repairOrderId,
        technicianName: order.technicianUsername,
        status: 'PICKED',
        items,
      }
    : null;
}

/**
 * Tìm material đối chiếu 1-1 chính xác, không gán 1 bản ghi material cho 2 dòng khác nhau.
 */
export function findMatchingMaterial(item, materials, usedAllocationIds = new Set()) {
  if (!materials || !materials.length || !item) {
    return null;
  }

  let candidateMaterials = materials;
  if (item.repairDetailId) {
    const detailMatches = materials.filter(
      (m) => Number(m.repairDetailId) === Number(item.repairDetailId),
    );
    if (detailMatches.length > 0) {
      candidateMaterials = detailMatches;
    }
  }

  // 1. Khớp chính xác theo ID phân bổ (repairMaterialAllocationId)
  if (item.repairMaterialAllocationId) {
    const found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        Number(m.repairMaterialAllocationId) === Number(item.repairMaterialAllocationId),
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 2. Khớp chính xác theo sparePartLotId
  const lotId =
    item.sparePartLotId ||
    (typeof item.boxId === 'string' && item.boxId.startsWith('lot-')
      ? Number(item.boxId.replace('lot-', ''))
      : null);
  if (lotId) {
    const found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        Number(m.sparePartLotId) === Number(lotId),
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
    let found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        (m.partName || '').trim().toLowerCase() === partNameLower &&
        Number(m.unitCost) === itemCost &&
        Number(m.quantity) === itemQty,
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }

    // 4. Khớp theo tên + đúng mức giá
    found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        (m.partName || '').trim().toLowerCase() === partNameLower &&
        Number(m.unitCost) === itemCost,
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 5. Khớp theo tên + đúng số lượng xuất + đúng mã thùng
  if (boxCodeLower) {
    const found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        (m.partName || '').trim().toLowerCase() === partNameLower &&
        Number(m.quantity) === itemQty &&
        (m.containerName || '').trim().toLowerCase() === boxCodeLower,
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 6. Khớp theo tên + đúng số lượng xuất
  let found = candidateMaterials.find(
    (m) =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower &&
      Number(m.quantity) === itemQty,
  );
  if (found) {
    usedAllocationIds.add(found.repairMaterialAllocationId);
    return found;
  }

  // 7. Khớp theo tên + đúng mã thùng (nếu có)
  if (boxCodeLower) {
    found = candidateMaterials.find(
      (m) =>
        !usedAllocationIds.has(m.repairMaterialAllocationId) &&
        (m.partName || '').trim().toLowerCase() === partNameLower &&
        (m.containerName || '').trim().toLowerCase() === boxCodeLower,
    );
    if (found) {
      usedAllocationIds.add(found.repairMaterialAllocationId);
      return found;
    }
  }

  // 8. Khớp fallback theo tên
  found = candidateMaterials.find(
    (m) =>
      !usedAllocationIds.has(m.repairMaterialAllocationId) &&
      (m.partName || '').trim().toLowerCase() === partNameLower,
  );
  if (found) {
    usedAllocationIds.add(found.repairMaterialAllocationId);
    return found;
  }

  return null;
}

// Persisted allocations retain original issued quantities after RepairPart.quantity
// is recalculated to actual usage, including for earlier repair rounds.
export function materialAllocationsForPart(part, materials = []) {
  if (!part?.repairPartId || !part?.repairDetailId) {
    return [];
  }
  return materials
    .filter(
      (material) =>
        Number(material.repairPartId) === Number(part.repairPartId) &&
        Number(material.repairDetailId) === Number(part.repairDetailId),
    )
    .map((material) => ({
      ...material,
      pickedQty: Number(material.quantity) || 0,
      boxCode: material.containerName,
      isShortage: false,
      isOutsidePo: Number(material.unitCost) === 0,
    }));
}

export function calculateRepairCostSummary(
  lines = [],
  materials = [],
  cost = {},
  completed = false,
) {
  const partsCost =
    completed && cost?.repairOrderPartsCost != null
      ? Number(cost.repairOrderPartsCost) || 0
      : lines.length > 0
        ? lines
            .filter((line) => !line.isShortage)
            .reduce((sum, line) => sum + (Number(line.totalCost) || 0), 0)
        : Number(cost?.repairOrderPartsCost) || 0;
  const currentCost = Number(cost?.currentCostPrice ?? cost?.purchasePrice) || 0;
  // CurrentCostPrice already contains reported usage from this order. Replace
  // that amount with the full order estimate rather than adding it twice.
  const bookedOrderCost =
    cost?.currentCostPrice == null
      ? 0
      : materials.reduce(
          (sum, row) => sum + (Number(row.usedQuantity) || 0) * (Number(row.unitCost) || 0),
          0,
        );
  return {
    partsCost,
    costAfterRepair: completed ? currentCost : currentCost - bookedOrderCost + partsCost,
  };
}

export function issueMaterialsPayload(slip) {
  const items = slip?.items || [];
  if (!items.length) {
    return {};
  }
  const validPicks = items
    .filter((i) => i.repairPartId && !i.isShortage)
    .map((i) => {
      const lotId =
        i.sparePartLotId ||
        (typeof i.boxId === 'string' && i.boxId.startsWith('lot-')
          ? Number(i.boxId.replace('lot-', ''))
          : null);
      return {
        repairPartId: Number(i.repairPartId),
        sparePartLotId: lotId ? Number(lotId) : null,
        quantity: Number(i.pickedQty ?? i.quantity) || 0,
      };
    })
    .filter((p) => p.quantity > 0);
  if (!validPicks.length) {
    return {};
  }
  return { picks: validPicks };
}

export function parsePickingSlip(order) {
  if (!order) {
    return null;
  }

  // Đơn hàng chưa duyệt (PENDING, INSPECTING, PENDING_REVIEW, REJECTED) và chưa xuất linh kiện
  // tuyệt đối không có phiếu xuất kho hiệu lực
  const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
  if (unapprovedStatuses.includes(order.status) && !order.isMaterialsIssued) {
    try {
      localStorage.removeItem(`repair_picking_slip_${order.repairOrderId}`);
    } catch (e) {
      // ignore
    }
    return null;
  }

  // 1. Ưu tiên parse từ notes <!--PICKING_SLIP_JSON:...--> vì notes được đồng bộ trực tiếp từ DB
  if (order.notes) {
    const match = order.notes.match(/<!--PICKING_SLIP_JSON:(.*?)-->/);
    if (match && match[1]) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          if (
            !parsed.repairOrderId ||
            Number(parsed.repairOrderId) === Number(order.repairOrderId)
          ) {
            return parsed;
          }
        }
      } catch (e) {
        // ignore
      }
    }
  }

  // 2. Fallback đọc từ localStorage (kiểm tra chặt chẽ đúng mã đơn và nhạc cụ)
  try {
    const cached = localStorage.getItem(`repair_picking_slip_${order.repairOrderId}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        // Kiểm tra khớp repairOrderId
        if (parsed.repairOrderId && Number(parsed.repairOrderId) !== Number(order.repairOrderId)) {
          localStorage.removeItem(`repair_picking_slip_${order.repairOrderId}`);
          return null;
        }
        // Kiểm tra khớp nhạc cụ / serial để tránh rác từ DB cũ
        if (
          parsed.instrumentId &&
          order.instrumentId &&
          Number(parsed.instrumentId) !== Number(order.instrumentId)
        ) {
          localStorage.removeItem(`repair_picking_slip_${order.repairOrderId}`);
          return null;
        }
        if ((order.inventoryNumber || order.serialNumber) && parsed.instrumentSerial) {
          const curSerial = (order.inventoryNumber || order.serialNumber).trim();
          const parsedSerial = String(parsed.instrumentSerial).trim();
          if (
            curSerial &&
            parsedSerial &&
            curSerial !== parsedSerial &&
            !parsedSerial.startsWith('#') &&
            !curSerial.startsWith('#')
          ) {
            localStorage.removeItem(`repair_picking_slip_${order.repairOrderId}`);
            return null;
          }
        }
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
    console.error('Failed to save picking slip to localStorage', e);
  }
}

/**
 * Thuật toán phân bổ thùng linh kiện:
 * Ưu tiên dùng hết từng thùng 1 thay vì lộn xộn (Deplete-Box-First & Exact-Match First).
 */
export function autoAllocateContainers(
  parts,
  sparePartsDb,
  warehouseLocations,
  { allowRedistribution = false } = {},
) {
  const sparePartLocations = (warehouseLocations || []).filter(
    (loc) =>
      (loc.locationType || '').toUpperCase() === 'SPARE_PART' ||
      (Array.isArray(loc.containers) && loc.containers.length > 0),
  );

  // Danh sách thùng khả dụng làm phẳng
  const allAvailableBoxes = [];
  sparePartLocations.forEach((loc) => {
    getPartStockContainers(loc)
      .filter((c) => Number(c.quantity) > 0)
      .forEach((c, cIdx) => {
        const boxId =
          c.boxId ||
          (c.receivingQuantityEntryId
            ? String(c.receivingQuantityEntryId)
            : `${loc.locationId}_${c.containerName}_${cIdx}`);

        allAvailableBoxes.push({
          sparePartId: c.sparePartId,
          sparePartLotId: c.sparePartLotId,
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
          locationFull:
            formatLocationFull(loc) ||
            [loc.zone, loc.aisle, loc.rack].filter(Boolean).join(' - ') ||
            loc.locationName ||
            loc.locationCode ||
            'Chưa rõ',
        });
      });
  });

  // Bổ sung các phụ tùng từ sparePartsDb nếu chưa có trong allAvailableBoxes (đảm bảo vị trí kệ đầy đủ)
  (sparePartsDb || []).forEach((sp) => {
    if (sp.locationId && Number(sp.stockQuantity) > 0) {
      const alreadyIncluded = allAvailableBoxes.some(
        (b) => Number(b.sparePartId) === Number(sp.sparePartId),
      );
      if (!alreadyIncluded) {
        const loc = (warehouseLocations || []).find(
          (l) => Number(l.locationId) === Number(sp.locationId),
        );
        let boxCode = null;
        if (sp.description) {
          const matchThung = String(sp.description).match(/Thùng\s*#?\d+/i);
          if (matchThung) {
            boxCode = matchThung[0];
          } else {
            const m = String(sp.description).match(/Mã thùng:\s*([^;\n\r|]+)/i);
            if (m) {
              boxCode = m[1].trim();
            }
          }
        }
        if (!boxCode && sp.partCode) {
          boxCode = `Thùng ${sp.partCode}`;
        }
        if (!boxCode && loc?.locationCode) {
          boxCode = `Kệ ${loc.locationCode}`;
        }

        const containerName = boxCode
          ? `${boxCode}${sp.partCode && !boxCode.includes(sp.partCode) ? ` (${sp.partCode})` : ''}`
          : `Kệ ${loc?.locationCode || 'Chưa gán'}`;

        allAvailableBoxes.push({
          sparePartId: sp.sparePartId,
          boxId: `sp-${sp.sparePartId}-${sp.locationId}`,
          partCode: sp.partCode || '',
          containerName,
          boxCode: boxCode || containerName,
          unitCost: Number(sp.unitPrice) || 0,
          quantity: Number(sp.stockQuantity) || 0,
          itemName: sp.partName,
          receivedAt: sp.createdAt,
          locationId: sp.locationId,
          locationCode: loc?.locationCode || `Kệ #${sp.locationId}`,
          locationName: loc?.locationName || '',
          zone: loc?.zone || '',
          aisle: loc?.aisle || '',
          rack: loc?.rack || '',
          locationFull: loc
            ? formatLocationFull(loc) ||
              [loc.zone, loc.aisle, loc.rack].filter(Boolean).join(' - ') ||
              loc.locationName ||
              loc.locationCode
            : `Kệ #${sp.locationId}`,
        });
      }
    }
  });

  const stockByBoxId = allowRedistribution
    ? new Map(allAvailableBoxes.map((box) => [box.boxId, box.quantity]))
    : null;
  const allocationsByPart = [];

  (parts || []).forEach((part) => {
    const partNameLower = (part.partName || '').trim().toLowerCase();
    const cleanPartName = partNameLower.replace(/\s*\([^)]*\)\s*$/, '').trim();
    // Luôn ưu tiên tuyệt đối SparePartId. Không gộp với điều kiện tên trong cùng
    // một find(), vì một linh kiện trùng tên nhưng khác ID có thể đứng trước ID thật.
    let sp = part.sparePartId
      ? (sparePartsDb || []).find((s) => Number(s.sparePartId) === Number(part.sparePartId))
      : null;
    if (!sp && partNameLower) {
      sp = (sparePartsDb || []).find(
        (s) => (s.partName || '').trim().toLowerCase() === partNameLower,
      );
    }
    if (!sp && cleanPartName) {
      sp = (sparePartsDb || []).find((s) => {
        const sName = (s.partName || '')
          .trim()
          .toLowerCase()
          .replace(/\s*\([^)]*\)\s*$/, '')
          .trim();
        return sName === cleanPartName;
      });
    }

    const currentSpCode = (sp?.partCode || part.partCode || '').trim().toLowerCase();
    const currentBaseCode = getBasePartCode(currentSpCode);

    const requiredQty = Number(part.quantity) || 0;
    let remainingNeed = requiredQty;

    // Tìm các thùng chứa linh kiện này across all available shelves
    const matchingBoxes = allAvailableBoxes.filter((box) => {
      if (!stockByBoxId && Number(box.quantity) <= 0) {
        return false;
      }

      // 1. Khớp chính xác theo sparePartId
      if (
        box.sparePartId != null &&
        sp?.sparePartId != null &&
        Number(box.sparePartId) === Number(sp.sparePartId)
      ) {
        return true;
      }

      // 2. Khớp theo mã linh kiện hoặc mã gốc (bỏ đúng hậu tố sau dấu gạch cuối),
      // đồng bộ với quy tắc kiểm tra của backend để không chọn nhầm các mã chỉ cùng tiền tố.
      const boxPartCode = (box.partCode || '').trim().toLowerCase();
      const boxBaseCode = getBasePartCode(boxPartCode);
      if (
        boxPartCode &&
        currentSpCode &&
        (boxPartCode === currentSpCode || (currentBaseCode && boxBaseCode === currentBaseCode))
      ) {
        return true;
      }

      // 3. Khớp theo tên linh kiện sạch
      const boxItemLower = (box.itemName || '').trim().toLowerCase();
      const cleanBoxItem = boxItemLower.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (cleanBoxItem && cleanPartName && cleanBoxItem === cleanPartName) {
        return true;
      }

      // 4. Khớp fallback theo tên gốc
      if (boxItemLower && boxItemLower === partNameLower) {
        return true;
      }

      return false;
    });

    // Ưu tiên thùng giá rẻ hơn trước (0 VNĐ ngoài PO trước, rồi tới giá thấp dần).
    // Nếu cùng mức giá: Ưu tiên thùng có số lượng <= remainingNeed để vét cạn trọn thùng (deplete-box), hoặc FIFO
    matchingBoxes.sort((a, b) => {
      const costA = Number(a.unitCost) || 0;
      const costB = Number(b.unitCost) || 0;
      if (costA !== costB) {
        return costA - costB;
      }
      const canDepleteA = a.quantity <= remainingNeed;
      const canDepleteB = b.quantity <= remainingNeed;
      if (canDepleteA !== canDepleteB) {
        return canDepleteA ? -1 : 1;
      }
      if (a.receivedAt && b.receivedAt) {
        return new Date(a.receivedAt) - new Date(b.receivedAt);
      }
      return b.quantity - a.quantity;
    });

    const candidateOptions = matchingBoxes.map((b) => ({
      ...b,
      quantity: stockByBoxId?.get(b.boxId) ?? b.quantity,
    }));
    const partAllocations = [];

    for (const b of matchingBoxes) {
      if (remainingNeed <= 0) {
        break;
      }
      if (b.quantity <= 0) {
        continue;
      }

      const take = Math.min(b.quantity, remainingNeed);
      const isDepleted = take === b.quantity;
      const unitCost = Number(b.unitCost) || 0;
      const isOutsidePo =
        unitCost === 0 || (b.containerName && b.containerName.includes('Ngoài PO'));

      partAllocations.push({
        allocationId: `${part.repairPartId || part.partName}-box-${b.boxId}-${partAllocations.length + 1}`,
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode || part.partCode,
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
          ? isDepleted
            ? `Dùng hết trọn thùng (Ngoài PO - 0 ₫)`
            : `Lấy ${take}/${b.quantity} (Ngoài PO - 0 ₫)`
          : isDepleted
            ? 'Dùng hết trọn thùng (100%)'
            : `Đủ hàng · Lấy ${take}/${b.quantity} · Còn ${b.quantity - take}`,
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
        note: `Còn thiếu ${remainingNeed} cái`,
      });
    }

    // Tính tổng tồn kho khả dụng từ các thùng khớp
    const totalMatchingStock =
      matchingBoxes.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0) ||
      (sp ? Number(sp.stockQuantity) || 0 : 0);

    allocationsByPart.push({
      repairPartId: part.repairPartId,
      partName: part.partName,
      sparePartId: sp?.sparePartId,
      partCode: sp?.partCode || part.partCode,
      requiredQty,
      stockQuantity: totalMatchingStock,
      hasShortage: remainingNeed > 0,
      shortageQty: remainingNeed,
      candidateOptions,
      allocations: partAllocations.map((a) => ({
        ...a,
        repairPartId: part.repairPartId,
        sparePartLotId:
          a.sparePartLotId || candidateOptions.find((c) => c.boxId === a.boxId)?.sparePartLotId,
      })),
    });

    partAllocations
      .filter((a) => !a.isShortage)
      .forEach((a) => {
        const box = allAvailableBoxes.find((b) => b.boxId === a.boxId);
        if (box) {
          box.quantity = Math.max(0, box.quantity - Number(a.pickedQty));
        }
      });
  });

  return allocationsByPart;
}
