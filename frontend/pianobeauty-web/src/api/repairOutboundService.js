/**
 * repairOutboundService.js
 * Quản lý lịch sử và trạng thái các đơn xuất linh kiện sửa chữa trong Quản Lý Xuất Kho.
 *
 * Vòng đời đơn xuất linh kiện:
 * 1. Manager duyệt đơn kiểm định -> Trạng thái: "Chờ repair technician nhận hàng" (WAITING_TECHNICIAN_PICKUP)
 * 2. Technician bấm "Đã nhận linh kiện" -> Trạng thái: "Repair technician đã lấy hàng" (TECHNICIAN_PICKED)
 * 3. Manager hủy đơn trước khi KTV nhận -> XÓA lịch sử đơn xuất này khỏi hệ thống.
 * 4. Manager hủy đơn sau khi KTV đã lấy linh kiện:
 *    - TH1: KTV báo cáo ĐÃ DÙNG -> Trạng thái: "Hủy sửa chữa và hao hụt linh kiện" (CANCELLED_PART_WASTED)
 *    - TH2: KTV báo cáo CHƯA DÙNG & HOÀN LẠI -> Trạng thái: "Hủy đơn sửa chữa và hoàn hàng" (CANCELLED_PART_RETURNED),
 *           cộng hoàn lại đúng số lượng vào thùng và vị trí kho ban đầu.
 */

// Version the browser cache so stale repair-picking slips from a reset database
// cannot reappear in the outbound list. The old key is removed once on load.
const LEGACY_STORAGE_KEYS = ['pb_repair_outbound_orders'];
const STORAGE_KEY = 'pb_repair_outbound_orders_v2';

const clearLegacyStorage = () => {
  LEGACY_STORAGE_KEYS.forEach((key) => {
    if (key !== STORAGE_KEY) {
      localStorage.removeItem(key);
    }
  });
};

export const REPAIR_OUTBOUND_STATUSES = {
  WAITING_TECHNICIAN_PICKUP: {
    code: 'WAITING_TECHNICIAN_PICKUP',
    label: 'Chờ repair technician nhận hàng',
    class: 'warning',
    color: '#d97706',
    bgColor: '#fef3c7',
  },
  TECHNICIAN_PICKED: {
    code: 'TECHNICIAN_PICKED',
    label: 'Repair technician đã lấy hàng',
    class: 'success',
    color: '#059669',
    bgColor: '#d1fae5',
  },
  CANCELLED_PART_WASTED: {
    code: 'CANCELLED_PART_WASTED',
    label: 'Hủy sửa chữa và hao hụt linh kiện',
    class: 'danger',
    color: '#dc2626',
    bgColor: '#fee2e2',
  },
  CANCELLED_PART_RETURNED: {
    code: 'CANCELLED_PART_RETURNED',
    label: 'Hủy đơn sửa chữa và hoàn hàng',
    class: 'info',
    color: '#7c3aed',
    bgColor: '#ede9fe',
  },
};

const repairOutboundService = {
  /**
   * Khử trùng lặp và chuẩn hóa danh sách các phiếu xuất kho linh kiện sửa chữa.
   * Xử lý trường hợp:
   * - Phiếu cũ legacy không có -D hoặc thiếu repairDetailId bị trùng lặp với các đợt mới.
   * - Phân định rõ ràng Đợt 1, Đợt 2 theo repairDetailId.
   */
  cleanAndDeduplicate(list = [], materials = []) {
    if (!Array.isArray(list)) {
      return [];
    }

    // 1. Tách riêng phiếu sửa chữa tận nơi (isDispatchRepair) để không bị gộp nhầm với đơn sửa chữa tại kho
    const dispatchMap = new Map();
    const workshopRaw = [];
    list.forEach((o) => {
      if (!o) {
        return;
      }
      const isDispatch =
        Boolean(o.isDispatchRepair) ||
        (typeof o.outboundOrderId === 'string' && o.outboundOrderId.startsWith('XK-LK-DSP-'));
      if (isDispatch) {
        const key = String(o.outboundOrderIdRef || o.dispatchOrderId || o.outboundOrderId);
        const existing = dispatchMap.get(key);
        dispatchMap.set(
          key,
          existing
            ? { ...existing, ...o, isDispatchRepair: true }
            : { ...o, isDispatchRepair: true },
        );
      } else if (o.repairOrderId) {
        workshopRaw.push(o);
      }
    });

    // 2. Chuẩn hóa từng bản ghi sửa chữa tại kho trong list
    const normalizedList = workshopRaw.map((o) => {
      let detailId = o.repairDetailId != null ? Number(o.repairDetailId) : null;

      // Nếu chưa có detailId, thử trích xuất từ outboundOrderId (e.g. XK-LK-1-D2)
      if (!detailId && typeof o.outboundOrderId === 'string') {
        const match = o.outboundOrderId.match(/-D(\d+)$/i);
        if (match) {
          detailId = Number(match[1]);
        }
      }

      // Hoặc trích xuất từ items
      if (!detailId && Array.isArray(o.items)) {
        const itemWithDetail = o.items.find((i) => i.repairDetailId != null);
        if (itemWithDetail) {
          detailId = Number(itemWithDetail.repairDetailId);
        }
      }

      return {
        ...o,
        repairOrderId: Number(o.repairOrderId),
        repairDetailId: detailId,
        roundNumber: o.roundNumber ? Number(o.roundNumber) : null,
      };
    });

    // 2. Nhóm theo repairOrderId
    const orderMap = new Map();
    normalizedList.forEach((item) => {
      const rId = item.repairOrderId;
      if (!orderMap.has(rId)) {
        orderMap.set(rId, []);
      }
      orderMap.get(rId).push(item);
    });

    const cleaned = [...dispatchMap.values()];

    for (const [repairOrderId, orderItems] of orderMap.entries()) {
      // Lấy các allocations thuộc về repairOrderId này từ materials backend (nếu có)
      const orderMaterials = (materials || []).filter(
        (m) => Number(m.repairOrderId) === repairOrderId,
      );

      // Danh sách các repairDetailId hợp lệ từ backend materials
      const backendDetailIds = [
        ...new Set(
          orderMaterials
            .map((m) => m.repairDetailId)
            .filter(Boolean)
            .map(Number),
        ),
      ].sort((a, b) => a - b);

      // Nếu có bản ghi nào chưa xác định được detailId:
      orderItems.forEach((item) => {
        if (!item.repairDetailId) {
          // Cố gắng tìm detailId từ backend materials dựa vào số lượng hoặc part
          if (backendDetailIds.length === 1) {
            item.repairDetailId = backendDetailIds[0];
          } else if (
            backendDetailIds.length > 1 &&
            Array.isArray(item.items) &&
            item.items.length > 0
          ) {
            const totalQty = item.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
            for (const dId of backendDetailIds) {
              const matsOfDetail = orderMaterials.filter((m) => Number(m.repairDetailId) === dId);
              const detailQty = matsOfDetail.reduce((s, m) => s + (Number(m.quantity) || 0), 0);
              if (totalQty === detailQty) {
                item.repairDetailId = dId;
                break;
              }
            }
          }
        }
      });

      // 3. Khử trùng lặp (Deduplication) cho từng repairDetailId
      // Nếu đã có các bản ghi có định dạng -D{detailId}, các bản ghi generic cũ không có -D sẽ bị loại bỏ
      const hasDFormatted = orderItems.some(
        (o) => typeof o.outboundOrderId === 'string' && /-D\d+$/i.test(o.outboundOrderId),
      );

      // Nhóm các bản ghi của đơn này theo detailId
      const detailMap = new Map();
      const unassigned = [];

      orderItems.forEach((item) => {
        if (item.repairDetailId) {
          if (!detailMap.has(item.repairDetailId)) {
            detailMap.set(item.repairDetailId, []);
          }
          detailMap.get(item.repairDetailId).push(item);
        } else {
          unassigned.push(item);
        }
      });

      const keptOrderItems = [];

      // Với mỗi detailId, chọn 1 bản ghi tốt nhất (ưu tiên bản ghi có -D{detailId})
      for (const [dId, itemsOfDetail] of detailMap.entries()) {
        if (itemsOfDetail.length === 1) {
          keptOrderItems.push(itemsOfDetail[0]);
        } else {
          const best =
            itemsOfDetail.find(
              (o) =>
                typeof o.outboundOrderId === 'string' && o.outboundOrderId.endsWith(`-D${dId}`),
            ) ||
            itemsOfDetail.find(
              (o) => typeof o.outboundOrderId === 'string' && o.outboundOrderId.includes('-D'),
            ) ||
            itemsOfDetail[0];
          keptOrderItems.push(best);
        }
      }

      // Với các bản ghi chưa có detailId:
      if (!hasDFormatted && unassigned.length > 0) {
        if (keptOrderItems.length === 0) {
          keptOrderItems.push(...unassigned);
        }
      }

      // 4. Sắp xếp các đợt theo repairDetailId hoặc ngày tạo để đánh số Đợt 1, Đợt 2...
      keptOrderItems.sort((a, b) => {
        if (a.repairDetailId && b.repairDetailId) {
          return a.repairDetailId - b.repairDetailId;
        }
        return new Date(a.outboundDate || 0) - new Date(b.outboundDate || 0);
      });

      const totalRounds = keptOrderItems.length;
      keptOrderItems.forEach((rec, idx) => {
        const roundNum = idx + 1;
        rec.roundNumber = roundNum;
        if (totalRounds > 1 && rec.repairDetailId) {
          rec.outboundOrderId = `XK-LK-${rec.repairOrderId}-D${rec.repairDetailId}`;
          rec.orderCode = `XK-LK-${rec.repairOrderId} (Đợt ${roundNum})`;
        } else if (totalRounds > 1) {
          rec.outboundOrderId = `XK-LK-${rec.repairOrderId}-${roundNum}`;
          rec.orderCode = `XK-LK-${rec.repairOrderId} (Đợt ${roundNum})`;
        } else {
          rec.orderCode = `XK-LK-${rec.repairOrderId}`;
        }
        cleaned.push(rec);
      });
    }

    // Sắp xếp tổng danh sách theo thời gian giảm dần
    cleaned.sort((a, b) => new Date(b.outboundDate || 0) - new Date(a.outboundDate || 0));

    return cleaned;
  },

  getAll() {
    try {
      clearLegacyStorage();
      const raw = localStorage.getItem(STORAGE_KEY);
      const storedValue = raw ? JSON.parse(raw) : [];
      // Old/reset browser data may contain the literal JSON value `null` (or an
      // object from an earlier schema). Normalize it before reading `.length`.
      const parsed = Array.isArray(storedValue) ? storedValue : [];
      const cleaned = this.cleanAndDeduplicate(parsed);
      if (
        raw &&
        (!Array.isArray(storedValue) ||
          cleaned.length !== parsed.length ||
          JSON.stringify(cleaned) !== raw)
      ) {
        this.saveAll(cleaned);
      }
      return cleaned;
    } catch (e) {
      console.error('Error reading repair outbound orders:', e);
      return [];
    }
  },

  getByRepairOrderId(repairOrderId, detailId = null, orderInfo = null) {
    const list = this.getAllByRepairOrderId(repairOrderId, orderInfo);
    if (detailId) {
      const match = list.find((o) => Number(o.repairDetailId) === Number(detailId));
      if (match) {
        return match;
      }
    }
    return list.length > 0 ? list[list.length - 1] : null;
  },

  getAllByRepairOrderId(repairOrderId, orderInfo = null) {
    const list = this.getAll();
    return list.filter((o) => {
      if (Number(o.repairOrderId) !== Number(repairOrderId)) {
        return false;
      }
      if (orderInfo) {
        // Nếu truyền orderInfo mà đơn chưa duyệt và chưa xuất linh kiện -> không có phiếu xuất hợp lệ
        const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
        if (
          orderInfo.status &&
          unapprovedStatuses.includes(orderInfo.status) &&
          !orderInfo.isMaterialsIssued
        ) {
          return false;
        }
        // Kiểm tra khớp instrumentId
        if (
          orderInfo.instrumentId &&
          o.instrumentId &&
          Number(o.instrumentId) !== Number(orderInfo.instrumentId)
        ) {
          return false;
        }
        // Kiểm tra khớp số serial
        if ((orderInfo.inventoryNumber || orderInfo.serialNumber) && o.instrumentSerial) {
          const curSerial = (orderInfo.inventoryNumber || orderInfo.serialNumber).trim();
          const slipSerial = String(o.instrumentSerial).trim();
          if (
            curSerial &&
            slipSerial &&
            curSerial !== slipSerial &&
            !slipSerial.startsWith('#') &&
            !curSerial.startsWith('#')
          ) {
            return false;
          }
        }
      }
      return true;
    });
  },

  cleanMismatchedRecords(repairOrderId, orderInfo) {
    if (!repairOrderId || !orderInfo) {
      return;
    }
    try {
      const list = this.getAll();
      const filtered = list.filter((o) => {
        if (Number(o.repairOrderId) !== Number(repairOrderId)) {
          return true;
        }
        const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
        if (
          orderInfo.status &&
          unapprovedStatuses.includes(orderInfo.status) &&
          !orderInfo.isMaterialsIssued
        ) {
          return false; // Đơn chưa duyệt không được có phiếu xuất cũ
        }
        if (
          orderInfo.instrumentId &&
          o.instrumentId &&
          Number(o.instrumentId) !== Number(orderInfo.instrumentId)
        ) {
          return false; // Thuộc về đàn khác từ DB cũ
        }
        if ((orderInfo.inventoryNumber || orderInfo.serialNumber) && o.instrumentSerial) {
          const curSerial = (orderInfo.inventoryNumber || orderInfo.serialNumber).trim();
          const slipSerial = String(o.instrumentSerial).trim();
          if (
            curSerial &&
            slipSerial &&
            curSerial !== slipSerial &&
            !slipSerial.startsWith('#') &&
            !curSerial.startsWith('#')
          ) {
            return false;
          }
        }
        return true;
      });
      if (filtered.length !== list.length) {
        this.saveAll(filtered);
      }
    } catch (e) {
      console.error('Error cleaning mismatched repair outbound orders:', e);
    }
  },

  saveAll(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('Error saving repair outbound orders:', e);
    }
  },

  // 1. Khi Manager duyệt báo cáo kiểm định và chỉ định vị trí
  createOutbound(order, items, approvedBy, detailId = null, roundNumber = 1) {
    const list = this.getAll();
    const repairOrderId = Number(order.repairOrderId);
    const currentDetailId = detailId
      ? Number(detailId)
      : order.activeDetailId
        ? Number(order.activeDetailId)
        : items?.[0]?.repairDetailId
          ? Number(items[0].repairDetailId)
          : null;
    const totalRounds = (order.details || []).length;
    const roundIdx =
      roundNumber ||
      (currentDetailId && order.details
        ? order.details.findIndex((d) => Number(d.repairDetailId) === currentDetailId) + 1
        : 1);

    const outboundOrderId = currentDetailId
      ? `XK-LK-${repairOrderId}-D${currentDetailId}`
      : roundIdx > 1
        ? `XK-LK-${repairOrderId}-${roundIdx}`
        : `XK-LK-${repairOrderId}`;

    const orderCode =
      totalRounds > 1 || roundIdx > 1
        ? `XK-LK-${repairOrderId} (Đợt ${roundIdx})`
        : `XK-LK-${repairOrderId}`;

    const existingIndex = list.findIndex(
      (o) =>
        (currentDetailId &&
          o.repairDetailId &&
          Number(o.repairDetailId) === Number(currentDetailId)) ||
        o.outboundOrderId === outboundOrderId,
    );

    const newRecord = {
      outboundOrderId,
      orderCode,
      repairOrderId,
      repairDetailId: currentDetailId || null,
      roundNumber: roundIdx,
      outboundType: 'SPARE_PART',
      outboundDate: new Date().toISOString(),
      instrumentId: order.instrumentId,
      instrumentSerial: order.inventoryNumber || `#${order.instrumentId}`,
      technicianId: order.technicianId,
      technicianName: order.technicianName?.trim() || order.technicianUsername || 'Chưa phân công',
      approvedBy: approvedBy || 'Manager',
      status: 'WAITING_TECHNICIAN_PICKUP',
      statusLabel: 'Chờ repair technician nhận hàng',
      items: (items || []).map((a) => ({
        partName: a.partName,
        sparePartId: a.sparePartId,
        sparePartLotId:
          a.sparePartLotId ||
          (typeof a.boxId === 'string' && a.boxId.startsWith('lot-')
            ? Number(a.boxId.replace('lot-', ''))
            : null),
        repairMaterialAllocationId: a.repairMaterialAllocationId || null,
        repairDetailId: currentDetailId || a.repairDetailId || null,
        partCode: a.partCode || '',
        quantity: Number(a.pickedQty ?? a.quantity) || 1,
        unitCost: a.unitCost != null ? Number(a.unitCost) : undefined,
        containerName: a.boxCode || a.containerName || 'Kệ chung',
        locationId: a.locationId || null,
        locationCode: a.locationCode || 'Chưa gán',
        locationFull: a.locationFull || '',
        isDepleted: Boolean(a.isDepleted),
        note: a.note || '',
      })),
      remarks: `Xuất linh kiện sửa chữa đàn ${order.inventoryNumber || `#${order.instrumentId}`}${roundIdx > 1 ? ` (Đợt ${roundIdx})` : ''}`,
    };

    if (existingIndex >= 0) {
      list[existingIndex] = { ...list[existingIndex], ...newRecord };
    } else {
      list.unshift(newRecord);
    }

    const cleaned = this.cleanAndDeduplicate(list);
    this.saveAll(cleaned);
    return newRecord;
  },

  // 2. Khi Repair Technician nhận hàng
  markTechnicianPicked(repairOrderId, detailId = null) {
    const list = this.getAll();
    let index = -1;
    if (detailId) {
      index = list.findIndex(
        (o) =>
          Number(o.repairOrderId) === Number(repairOrderId) &&
          Number(o.repairDetailId) === Number(detailId),
      );
    }
    if (index < 0) {
      index = list.findIndex((o) => Number(o.repairOrderId) === Number(repairOrderId));
    }
    if (index >= 0) {
      list[index].status = 'TECHNICIAN_PICKED';
      list[index].statusLabel = 'Repair technician đã lấy hàng';
      list[index].pickedAt = new Date().toISOString();
      this.saveAll(list);
      return list[index];
    }
    return null;
  },

  // 3. Manager hủy trước khi KTV nhận hàng -> Xóa lịch sử đơn xuất này
  removeByRepairOrderId(repairOrderId, detailId = null) {
    const list = this.getAll();
    const updated = list.filter((o) => {
      if (Number(o.repairOrderId) !== Number(repairOrderId)) {
        return true;
      }
      if (detailId && o.repairDetailId && Number(o.repairDetailId) !== Number(detailId)) {
        return true;
      }
      return false;
    });
    this.saveAll(updated);
    return true;
  },

  // 4a. Manager hủy sau khi KTV đã lấy linh kiện & KTV báo cáo ĐÃ DÙNG
  cancelWithWasted(repairOrderId, reason, detailId = null) {
    const list = this.getAll();
    let index = -1;
    if (detailId) {
      index = list.findIndex(
        (o) =>
          Number(o.repairOrderId) === Number(repairOrderId) &&
          Number(o.repairDetailId) === Number(detailId),
      );
    }
    if (index < 0) {
      index = list.findIndex((o) => Number(o.repairOrderId) === Number(repairOrderId));
    }
    if (index >= 0) {
      list[index].status = 'CANCELLED_PART_WASTED';
      list[index].statusLabel = 'Hủy sửa chữa và hao hụt linh kiện';
      list[index].cancelledAt = new Date().toISOString();
      list[index].cancelReason = reason || 'Kỹ thuật viên báo cáo linh kiện đã sử dụng (hao hụt)';
      this.saveAll(list);
      return list[index];
    }
    return null;
  },

  // 4b. Manager hủy sau khi KTV đã lấy linh kiện & KTV báo cáo CHƯA DÙNG (HOÀN HÀNG)
  cancelWithReturned(repairOrderId, reason, detailId = null) {
    const list = this.getAll();
    let index = -1;
    if (detailId) {
      index = list.findIndex(
        (o) =>
          Number(o.repairOrderId) === Number(repairOrderId) &&
          Number(o.repairDetailId) === Number(detailId),
      );
    }
    if (index < 0) {
      index = list.findIndex((o) => Number(o.repairOrderId) === Number(repairOrderId));
    }
    if (index >= 0) {
      list[index].status = 'CANCELLED_PART_RETURNED';
      list[index].statusLabel = 'Hủy đơn sửa chữa và hoàn hàng';
      list[index].cancelledAt = new Date().toISOString();
      list[index].cancelReason = reason || 'Kỹ thuật viên chưa sử dụng và đã hoàn trả lại kho';
      list[index].isReturnedToLocation = true;
      this.saveAll(list);
      return list[index];
    }
    return null;
  },

  // 5. Tạo phiếu xuất linh kiện sửa chữa tận nơi cho khách khi Owner duyệt
  createDispatchRepairOutbound({
    dispatchOrderId,
    outboundOrderId,
    orderCode,
    instrument,
    staffId,
    staffName,
    approvedBy,
    parts,
    remarks,
  }) {
    const list = this.getAll();
    const outboundOrderCode = `XK-LK-DSP-${outboundOrderId}`;
    const newRecord = {
      outboundOrderId: outboundOrderCode,
      orderCode: outboundOrderCode,
      dispatchOrderId: Number(dispatchOrderId),
      outboundOrderIdRef: Number(outboundOrderId),
      repairOrderId: Number(outboundOrderId),
      isDispatchRepair: true,
      outboundType: 'SPARE_PART',
      outboundDate: new Date().toISOString(),
      instrumentId: instrument?.instrumentId,
      instrumentSerial: instrument?.serialNumber || `#${instrument?.instrumentId || ''}`,
      technicianId: staffId,
      technicianName: staffName || 'Nhân viên kho',
      approvedBy: approvedBy || 'Owner',
      status: 'TECHNICIAN_PICKED',
      statusLabel: 'Repair technician đã lấy hàng',
      items: (parts || []).map((p) => ({
        partName: p.partName,
        sparePartId: p.sparePartId,
        partCode: p.partCode || '',
        quantity: Number(p.quantity) || 1,
        unitCost: p.unitCost != null ? Number(p.unitCost) : undefined,
        containerName: p.containerName || 'Kho phụ tùng',
        locationCode: p.locationCode || 'Kho phụ tùng',
        note: p.note || `Sửa chữa tận nơi DSP-${outboundOrderId}`,
      })),
      remarks:
        remarks || `Xuất linh kiện sửa chữa tận nơi đơn xuất ${orderCode || outboundOrderId}`,
    };
    const existingIndex = list.findIndex((o) => o.outboundOrderId === outboundOrderCode);
    if (existingIndex >= 0) {
      list[existingIndex] = { ...list[existingIndex], ...newRecord };
    } else {
      list.unshift(newRecord);
    }
    this.saveAll(list);
    return newRecord;
  },
};

export default repairOutboundService;
