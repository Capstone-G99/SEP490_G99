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

const STORAGE_KEY = 'pb_repair_outbound_orders';

export const REPAIR_OUTBOUND_STATUSES = {
  WAITING_TECHNICIAN_PICKUP: {
    code: 'WAITING_TECHNICIAN_PICKUP',
    label: 'Chờ repair technician nhận hàng',
    class: 'warning',
    color: '#d97706',
    bgColor: '#fef3c7'
  },
  TECHNICIAN_PICKED: {
    code: 'TECHNICIAN_PICKED',
    label: 'Repair technician đã lấy hàng',
    class: 'success',
    color: '#059669',
    bgColor: '#d1fae5'
  },
  CANCELLED_PART_WASTED: {
    code: 'CANCELLED_PART_WASTED',
    label: 'Hủy sửa chữa và hao hụt linh kiện',
    class: 'danger',
    color: '#dc2626',
    bgColor: '#fee2e2'
  },
  CANCELLED_PART_RETURNED: {
    code: 'CANCELLED_PART_RETURNED',
    label: 'Hủy đơn sửa chữa và hoàn hàng',
    class: 'info',
    color: '#7c3aed',
    bgColor: '#ede9fe'
  }
};

const repairOutboundService = {
  getAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Error reading repair outbound orders:', e);
      return [];
    }
  },

  getByRepairOrderId(repairOrderId) {
    const list = this.getAll();
    return list.find(o => String(o.repairOrderId) === String(repairOrderId)) || null;
  },

  saveAll(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('Error saving repair outbound orders:', e);
    }
  },

  // 1. Khi Manager duyệt báo cáo kiểm định và chỉ định vị trí
  createOutbound(order, items, approvedBy) {
    const list = this.getAll();
    const repairOrderId = order.repairOrderId;
    const existingIndex = list.findIndex(o => String(o.repairOrderId) === String(repairOrderId));

    const newRecord = {
      outboundOrderId: `XK-LK-${repairOrderId}`,
      orderCode: `XK-LK-${repairOrderId}`,
      repairOrderId: repairOrderId,
      outboundType: 'SPARE_PART',
      outboundDate: new Date().toISOString(),
      instrumentId: order.instrumentId,
      instrumentSerial: order.inventoryNumber || `#${order.instrumentId}`,
      technicianId: order.technicianId,
      technicianName: order.technicianUsername || 'Chưa phân công',
      approvedBy: approvedBy || 'Manager',
      status: 'WAITING_TECHNICIAN_PICKUP',
      statusLabel: 'Chờ repair technician nhận hàng',
      items: (items || []).map(a => ({
        partName: a.partName,
        sparePartId: a.sparePartId,
        partCode: a.partCode || '',
        quantity: Number(a.pickedQty) || 1,
        containerName: a.containerName || 'Kệ chung',
        locationId: a.locationId || null,
        locationCode: a.locationCode || 'Chưa gán',
        locationFull: a.locationFull || '',
        isDepleted: Boolean(a.isDepleted),
        note: a.note || ''
      })),
      remarks: `Xuất linh kiện sửa chữa đàn ${order.inventoryNumber || `#${order.instrumentId}`}`
    };

    if (existingIndex >= 0) {
      list[existingIndex] = { ...list[existingIndex], ...newRecord };
    } else {
      list.unshift(newRecord);
    }

    this.saveAll(list);
    return newRecord;
  },

  // 2. Khi Repair Technician nhận hàng
  markTechnicianPicked(repairOrderId) {
    const list = this.getAll();
    const index = list.findIndex(o => String(o.repairOrderId) === String(repairOrderId));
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
  removeByRepairOrderId(repairOrderId) {
    const list = this.getAll();
    const updated = list.filter(o => String(o.repairOrderId) !== String(repairOrderId));
    this.saveAll(updated);
    return true;
  },

  // 4a. Manager hủy sau khi KTV đã lấy linh kiện & KTV báo cáo ĐÃ DÙNG
  cancelWithWasted(repairOrderId, reason) {
    const list = this.getAll();
    const index = list.findIndex(o => String(o.repairOrderId) === String(repairOrderId));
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
  cancelWithReturned(repairOrderId, reason) {
    const list = this.getAll();
    const index = list.findIndex(o => String(o.repairOrderId) === String(repairOrderId));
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
  }
};

export default repairOutboundService;

