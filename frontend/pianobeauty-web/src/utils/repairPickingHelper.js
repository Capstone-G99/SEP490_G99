/**
 * repairPickingHelper.js
 * Hỗ trợ phân bổ thùng linh kiện theo thuật toán "Ưu tiên dùng hết từng thùng 1" (Deplete-Box-First)
 * và quản lý phiếu xuất kho linh kiện cho đơn sửa chữa.
 */

export function parsePickingSlip(order) {
  if (!order) return null;

  // 1. Thử đọc từ localStorage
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

  // 2. Thử parse từ notes <!--PICKING_SLIP_JSON:...-->
  if (order.notes) {
    const match = order.notes.match(/<!--PICKING_SLIP_JSON:(.*?)-->/);
    if (match && match[1]) {
      try {
        return JSON.parse(match[1]);
      } catch (e) {
        // ignore
      }
    }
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
    (loc.containers || []).forEach(c => {
      allAvailableBoxes.push({
        containerName: c.containerName,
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
      const boxItemLower = (box.itemName || '').trim().toLowerCase();
      if (!boxItemLower) return false;
      return boxItemLower === partNameLower ||
        boxItemLower.includes(partNameLower) ||
        partNameLower.includes(boxItemLower) ||
        (sp?.partCode && boxItemLower.includes(sp.partCode.toLowerCase()));
    });

    const candidateOptions = matchingBoxes.map(b => ({ ...b }));
    const partAllocations = [];

    // Bước 1: Kiểm tra xem có thùng nào có số lượng đúng bằng remainingNeed không (Ưu tiên dùng hết 1 thùng)
    const exactMatchIdx = matchingBoxes.findIndex(b => b.quantity === remainingNeed);
    if (exactMatchIdx !== -1) {
      const b = matchingBoxes[exactMatchIdx];
      partAllocations.push({
        allocationId: `${part.repairPartId || part.partName}-box-${b.containerName}-1`,
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        containerName: b.containerName,
        receivingCode: b.receivingCode,
        locationId: b.locationId,
        locationCode: b.locationCode,
        locationName: b.locationName,
        zone: b.zone,
        aisle: b.aisle,
        rack: b.rack,
        locationFull: b.locationFull,
        pickedQty: remainingNeed,
        boxTotalQty: b.quantity,
        isDepleted: true,
        note: 'Dùng hết trọn thùng (100%)'
      });
      remainingNeed = 0;
    } else {
      // Bước 2: Vét cạn các thùng có số lượng <= remainingNeed trước (ưu tiên dùng hết từng thùng 1)
      const depletableBoxes = matchingBoxes
        .filter(b => b.quantity <= remainingNeed)
        .sort((a, b) => {
          if (a.receivedAt && b.receivedAt) {
            return new Date(a.receivedAt) - new Date(b.receivedAt);
          }
          return b.quantity - a.quantity;
        });

      const usedContainerNames = new Set();

      for (const b of depletableBoxes) {
        if (remainingNeed <= 0) break;
        if (b.quantity <= 0) continue;

        const take = Math.min(b.quantity, remainingNeed);
        partAllocations.push({
          allocationId: `${part.repairPartId || part.partName}-box-${b.containerName}-${partAllocations.length + 1}`,
          partName: part.partName,
          sparePartId: sp?.sparePartId,
          partCode: sp?.partCode,
          containerName: b.containerName,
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
          isDepleted: take === b.quantity,
          note: take === b.quantity ? 'Dùng hết trọn thùng (100%)' : `Lấy ${take}/${b.quantity} từ thùng`
        });

        usedContainerNames.add(b.containerName);
        remainingNeed -= take;
      }

      // Nếu vẫn còn thiếu, lấy phần còn lại từ thùng nhỏ nhất tiếp theo có đủ số lượng
      if (remainingNeed > 0) {
        const remainingCandidateBoxes = matchingBoxes
          .filter(b => !usedContainerNames.has(b.containerName) && b.quantity > 0)
          .sort((a, b) => a.quantity - b.quantity);

        if (remainingCandidateBoxes.length > 0) {
          const b = remainingCandidateBoxes[0];
          const take = Math.min(b.quantity, remainingNeed);
          partAllocations.push({
            allocationId: `${part.repairPartId || part.partName}-box-${b.containerName}-${partAllocations.length + 1}`,
            partName: part.partName,
            sparePartId: sp?.sparePartId,
            partCode: sp?.partCode,
            containerName: b.containerName,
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
            isDepleted: take === b.quantity,
            note: take === b.quantity ? 'Dùng hết trọn thùng (100%)' : `Lấy ${take}/${b.quantity} từ thùng`
          });
          remainingNeed -= take;
        }
      }
    }

    // Nếu vẫn còn thiếu (chưa đủ thùng hoặc chưa xếp thùng)
    if (remainingNeed > 0) {
      const rackLoc = sp?.locationId
        ? (warehouseLocations || []).find(l => l.locationId === sp.locationId)
        : null;

      partAllocations.push({
        allocationId: `${part.repairPartId || part.partName}-rack-${partAllocations.length + 1}`,
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        containerName: 'Kệ lưu trữ chung',
        receivingCode: '',
        locationId: rackLoc?.locationId || null,
        locationCode: rackLoc?.locationCode || (sp?.locationId ? `Kệ #${sp.locationId}` : 'Chưa gán kệ'),
        locationName: rackLoc?.locationName || '',
        zone: rackLoc?.zone || '',
        aisle: rackLoc?.aisle || '',
        rack: rackLoc?.rack || '',
        locationFull: rackLoc ? [rackLoc.zone, rackLoc.aisle, rackLoc.rack].filter(Boolean).join(' - ') : 'Kho phụ tùng',
        pickedQty: remainingNeed,
        boxTotalQty: null,
        isDepleted: false,
        note: 'Lấy từ kệ lưu trữ linh kiện'
      });
    }

    allocationsByPart.push({
      repairPartId: part.repairPartId,
      partName: part.partName,
      sparePartId: sp?.sparePartId,
      partCode: sp?.partCode,
      requiredQty,
      stockQuantity: sp ? Number(sp.stockQuantity) || 0 : 0,
      candidateOptions,
      allocations: partAllocations
    });
  });

  return allocationsByPart;
}

