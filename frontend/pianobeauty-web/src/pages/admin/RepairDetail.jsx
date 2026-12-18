import RepairReviewWarning from '../business/RepairReviewWarning';
import RepairHistoryModal from '../../components/repairs/RepairHistoryModal';
import RepairDeadlinePanel from '../../components/repairs/RepairDeadlinePanel';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import { useRepairClock } from '../../utils/repairDeadline';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Package,
  UserRound,
  Wrench,
  CheckCircle,
  XCircle,
  AlertTriangle,
  AlertCircle,
  X,
  Printer,
  ChevronDown,
  History,
} from 'lucide-react';
import repairService from '../../api/repairService';
import sparePartService from '../../api/sparePartService';
import { warehouseLocationService } from '../../api/masterDataService';
import { getCurrentUser } from '../../api/authService';
import {
  autoAllocateContainers,
  calculateRepairCostSummary,
  findMatchingMaterial,
  materialAllocationsForPart,
  formatLocationFull,
  formatPickingLocationLabel,
  parsePickingSlip,
  savePickingSlip,
  serverPickingSlip,
} from '../../utils/repairPickingHelper';
import repairOutboundService from '../../api/repairOutboundService';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import { getRepairDisplayStatus, REWORK_REQUEST_MARKER } from '../../utils/repairDisplayStatus';
import { businessGet, businessPost, businessError } from '../../api/businessService';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './RepairManagement.css';

const STATUS_LABELS = {
  NOT_FOUND: 'Không tìm thấy',
  PENDING: 'Chờ kiểm định',
  INSPECTING: 'Đang kiểm định',
  REWORK_REQUESTED: 'Yêu cầu sửa lại',
  PENDING_REVIEW: 'Chờ xem xét',
  REPORT_SUBMITTED: 'Đã gửi báo cáo',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt (Chờ LK)',
  IN_PROGRESS: 'Đang sửa chữa',
  PENDING_QA: 'Chờ QC',
  COMPLETED: 'Hoàn thành',
  UNREPAIRABLE: 'Không thể sửa chữa',
  CANCELLED: 'Đã hủy',
};

const getAllocationSummary = (part) => {
  const required = Number(part.requiredQty) || 0;
  const allocated = (part.allocations || [])
    .filter((row) => !row.isShortage)
    .reduce((sum, row) => sum + (Number(row.pickedQty) || 0), 0);
  return {
    allocated,
    missing: Math.max(0, required - allocated),
    excess: Math.max(0, allocated - required),
    stockDeficit: Math.max(0, required - (Number(part.stockQuantity) || 0)),
  };
};

const formatRepairType = (repairType, fallback = 'Hạng mục sửa chữa') => {
  const value = String(repairType || '').trim();
  if (!value) {
    return fallback;
  }
  if (value.toUpperCase() === 'MATERIAL_SUPPLEMENT') {
    return 'Đề xuất bổ sung linh kiện';
  }
  if (value.toUpperCase() === 'REPAIRABLE') {
    return 'Báo cáo có thể sửa chữa';
  }
  return value.toUpperCase() === 'INSPECTION_PASS' ? 'Báo cáo kiểm định' : value;
};

const STATUS_GUIDANCE = {
  PENDING: 'Chờ kỹ thuật viên nhận và kiểm định đàn.',
  INSPECTING:
    'Kỹ thuật viên đang kiểm định. Kết quả và đề xuất linh kiện sẽ xuất hiện trong báo cáo.',
  REWORK_REQUESTED:
    'Đã gửi yêu cầu sửa lại cho kỹ thuật viên. Báo cáo mới sẽ xuất hiện sau khi kỹ thuật viên gửi.',
  PENDING_REVIEW: 'Xem báo cáo mới nhất và kiểm tra linh kiện trước khi duyệt.',
  REPORT_SUBMITTED: 'Báo cáo kiểm định đã được ghi nhận để theo dõi tiến độ sửa chữa.',
  APPROVED: 'Báo cáo đã được duyệt. Chờ bàn giao linh kiện cho kỹ thuật viên.',
  IN_PROGRESS: 'Theo dõi số lượng thực dùng, hoàn dư và các đề xuất bổ sung trong quá trình sửa.',
  PENDING_QA: 'Kỹ thuật viên đã gửi kết quả. Kiểm tra đối chiếu linh kiện trước khi nghiệm thu.',
  COMPLETED: 'Đơn đã hoàn thành. Bạn có thể xem chi phí thực tế và lịch sử truy vết.',
  CANCELLED: 'Đơn đã hủy. Xem lịch sử để kiểm tra lý do và các thay đổi đã ghi nhận.',
  UNREPAIRABLE: 'Đàn được kết luận không thể sửa chữa. Xem báo cáo và lịch sử xử lý.',
};

const formatDate = (value) => formatDateTime(value, 'Chưa cập nhật');

const formatCurrency = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;

const getStorageLocationLabel = (allocation) => {
  const structuredLocation = formatLocationFull({
    zone: allocation?.zone,
    aisle: allocation?.aisle,
    rack: allocation?.rack,
  });
  if (structuredLocation) {
    return structuredLocation;
  }

  const boxValues = new Set(
    [allocation?.boxCode, allocation?.containerName]
      .map((value) =>
        String(value || '')
          .trim()
          .toLowerCase(),
      )
      .filter(Boolean),
  );
  return (
    [allocation?.locationFull, allocation?.locationName, allocation?.locationCode]
      .map((value) => String(value || '').trim())
      .find((value) => value && !boxValues.has(value.toLowerCase())) || 'Chưa gán vị trí lưu kho'
  );
};

export default function RepairDetail() {
  const { repairOrderId } = useParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const now = useRepairClock();
  const canResolveDeadline = ['BUSINESS_OWNER', 'OWNER'].includes(
    String(currentUser?.roleCode || currentUser?.role || '').toUpperCase(),
  );
  const canViewHistory = ['BUSINESS_OWNER', 'OWNER', 'ADMIN'].includes(
    String(currentUser?.roleCode || currentUser?.role || '').toUpperCase(),
  );
  const [deadlineRevision, setDeadlineRevision] = useState(0);
  const [order, setOrder] = useState(null);
  const [parts, setParts] = useState([]);
  const [cost, setCost] = useState(null);
  const [sparePartsDb, setSparePartsDb] = useState([]);
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [repairMaterials, setRepairMaterials] = useState([]);
  const [pickingSlip, setPickingSlip] = useState(null);
  const [selectedRoundFilter, setSelectedRoundFilter] = useState('ALL');
  const [isReportSectionCollapsed, setIsReportSectionCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals state
  const [showHistory, setShowHistory] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [allocatedParts, setAllocatedParts] = useState([]);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [boxPopoverPosition, setBoxPopoverPosition] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!openDropdownId) {
      return;
    }
    const handleClickOutside = (e) => {
      if (
        !e.target.closest('.repair-box-picker-wrap') &&
        !e.target.closest('.repair-box-popover')
      ) {
        setOpenDropdownId(null);
        setBoxPopoverPosition(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdownId]);

  useEffect(() => {
    let active = true;

    const loadDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const [orderData, partData, costData, spData, locData, matData] = await Promise.all([
          repairService.getOrderById(repairOrderId),
          repairService.getParts({ repairOrderId }),
          repairService.getCostByOrder(repairOrderId),
          sparePartService.getAll(),
          warehouseLocationService.getAll({ locationType: 'SPARE_PART' }).catch(() => []),
          businessGet('business-inventory/repair-materials', { repairOrderId }).catch(() => []),
        ]);
        if (!active) {
          return;
        }
        setOrder(orderData);
        setParts(partData);
        setCost(costData);
        const spList = Array.isArray(spData) ? spData : [];
        const locList = Array.isArray(locData) ? locData : [];
        const matList = Array.isArray(matData) ? matData : [];
        setSparePartsDb(spList);
        setWarehouseLocations(locList);
        setRepairMaterials(matList);

        const detailList = orderData.details || [];
        const actDetail =
          detailList.length > 0
            ? [...detailList]
                .filter((d) => ['PENDING', 'INSPECTING'].includes(d.status))
                .sort((a, b) => b.repairDetailId - a.repairDetailId)[0] ||
              [...detailList].sort((a, b) => b.repairDetailId - a.repairDetailId)[0]
            : null;
        const actParts = actDetail
          ? partData.filter((p) => p.repairDetailId === actDetail.repairDetailId)
          : partData;

        // Dọn dẹp các phiếu xuất kho rác / lệch nhạc cụ nếu có
        repairOutboundService.cleanMismatchedRecords(orderData.repairOrderId, orderData);

        // Đọc hoặc tự động tạo phiếu xuất kho linh kiện
        const isUnapproved = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'].includes(
          orderData.status,
        );
        let slip = null;
        if (!isUnapproved || orderData.isMaterialsIssued || matList.length > 0) {
          slip = !orderData.isMaterialsIssued
            ? parsePickingSlip(orderData) || null
            : serverPickingSlip(orderData, locList, actDetail?.repairDetailId) ||
              parsePickingSlip(orderData);
        }

        if (slip) {
          setPickingSlip(slip);
        } else if (orderData?.status === 'APPROVED' && !orderData.isMaterialsIssued) {
          if (actParts.length > 0) {
            const autoAlloc = autoAllocateContainers(actParts, spList, locList);
            setPickingSlip({
              slipCode: `XK-LK-${orderData.repairOrderId}`,
              createdAt: orderData.updatedAt || orderData.createdAt,
              approvedBy: 'Manager',
              repairOrderId: orderData.repairOrderId,
              instrumentId: orderData.instrumentId,
              instrumentSerial:
                orderData.serialNumber || orderData.inventoryNumber || `#${orderData.instrumentId}`,
              technicianName: orderData.technicianUsername || 'Kỹ thuật viên',
              status: orderData.status === 'APPROVED' ? 'PENDING_PICKING' : 'PICKED',
              items: autoAlloc.flatMap((p) => p.allocations),
            });
          } else {
            setPickingSlip(null);
          }
        } else {
          setPickingSlip(null);
        }
      } catch (cause) {
        if (active) {
          setError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn sửa chữa.'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [repairOrderId, deadlineRevision]);

  const isUnrepairableOrder = useMemo(() => {
    if (!order) {
      return false;
    }
    const hasUnrepairableDetail = order.details?.some(
      (d) =>
        (d.repairType && d.repairType.toLowerCase().includes('không thể sửa')) ||
        (d.description && d.description.toLowerCase().includes('không thể sửa')),
    );
    const hasUnrepairableNote =
      order.notes?.includes('KHÔNG THỂ SỬA CHỮA') ||
      order.notes?.toLowerCase().includes('không thể sửa chữa');
    return Boolean(hasUnrepairableDetail || hasUnrepairableNote);
  }, [order]);

  const handleApproveUnrepairableOrder = async () => {
    const confirmed = await modal.confirm({
      title: 'Duyệt báo cáo không thể sửa chữa',
      message:
        'Bạn có chắc chắn muốn duyệt kết luận không thể sửa chữa? Sau khi xác nhận, đàn sẽ được chuyển vào khu thanh lý.',
      variant: 'danger',
      confirmText: 'Xác nhận duyệt',
      cancelText: 'Quay lại',
    });
    if (!confirmed) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(
        `business-inventory/repair-orders/${order.repairOrderId}/review-unrepairable`,
        {
          approve: true,
          notes: 'Owner đã duyệt kết luận không thể sửa chữa.',
        },
      );
      await modal.alert(
        'Đã duyệt báo cáo và chuyển đàn vào khu thanh lý.',
        'Duyệt báo cáo thành công',
        { variant: 'success' },
      );
      window.location.reload();
    } catch (err) {
      await modal.alert(businessError(err), 'Không thể duyệt báo cáo', { variant: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectUnrepairableOrder = async () => {
    const reason = await modal.prompt({
      title: 'Từ chối báo cáo - Yêu cầu kiểm định lại',
      message: 'Nhập lý do từ chối để Kỹ thuật viên thực hiện kiểm định lại:',
      placeholder: 'Nhập lý do và nội dung cần kiểm định lại...',
      required: true,
      variant: 'warning',
      confirmText: 'Xác nhận từ chối',
      cancelText: 'Hủy',
      inputType: 'textarea',
    });
    if (reason === null) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(
        `business-inventory/repair-orders/${order.repairOrderId}/review-unrepairable`,
        {
          approve: false,
          notes: reason.trim(),
        },
      );
      const updatedOrder = await repairService.getOrderById(order.repairOrderId).catch(() => null);
      const rejectionVersion = updatedOrder?.updatedAt || new Date().toISOString();
      notificationService.add({
        dedupKey: `repair_order_reinspection_${order.repairOrderId}_${rejectionVersion}`,
        type: 'REPAIR_ORDER_REINSPECTION_REQUIRED',
        role: 'REPAIR_TECHNICIAN',
        targetUserId: order.technicianId,
        targetUsername: order.technicianUsername || null,
        title: 'Yêu cầu kiểm định lại',
        desc: `Owner đã từ chối báo cáo của phiếu #${order.repairOrderId}. Lý do: ${reason.trim()}`,
        time: 'Vừa xong',
        createdAt: rejectionVersion,
        data: {
          repairOrderId: order.repairOrderId,
          instrumentId: order.instrumentId,
          technicianId: order.technicianId,
          reason: reason.trim(),
        },
      });
      await modal.alert(
        'Đã gửi yêu cầu kiểm định lại tới Kỹ thuật viên.',
        'Gửi yêu cầu thành công',
        { variant: 'success' },
      );
      window.location.reload();
    } catch (err) {
      await modal.alert(businessError(err), 'Không thể từ chối báo cáo', { variant: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const partsByDetail = useMemo(
    () =>
      parts.reduce((result, part) => {
        const key = String(part.repairDetailId);
        result[key] = [...(result[key] || []), part];
        return result;
      }, {}),
    [parts],
  );

  const activeDetail = useMemo(() => {
    if (!order?.details?.length) {
      return null;
    }
    const newestFirst = [...order.details].sort((a, b) => b.repairDetailId - a.repairDetailId);
    if (newestFirst[0].repairType === 'REPAIRABLE') {
      return newestFirst[0];
    }
    return (
      newestFirst.find((d) => ['PENDING', 'INSPECTING', 'PENDING_REVIEW'].includes(d.status)) ||
      newestFirst[0]
    );
  }, [order]);

  const isNoRepairNeededReport = useMemo(() => {
    if (!order?.details?.length) {
      return false;
    }
    const latest = [...order.details].sort(
      (a, b) => Number(b.repairDetailId) - Number(a.repairDetailId),
    )[0];
    return (
      String(latest?.repairType || '')
        .trim()
        .toUpperCase() === 'INSPECTION_PASS'
    );
  }, [order?.details]);

  const handleApproveNoRepairNeeded = async () => {
    const confirmed = await modal.confirm({
      title: 'Duyệt hoàn thành kiểm định',
      message:
        'Xác nhận đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại? Đơn sửa chữa sẽ được hoàn thành ngay.',
      variant: 'primary',
      confirmText: 'Duyệt hoàn thành',
      cancelText: 'Quay lại',
    });
    if (!confirmed) {
      return;
    }
    setSubmitting(true);
    try {
      await repairService.completeOrder(order.repairOrderId, {
        notes:
          `${order.notes || ''}\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.`.trim(),
      });
      notificationService.add({
        dedupKey: `repair_no_repeat_completed_${order.repairOrderId}`,
        type: 'REPAIR_ORDER_COMPLETED',
        role: 'REPAIR_TECHNICIAN',
        targetUserId: order.technicianId,
        targetUsername: order.technicianUsername || null,
        title: 'Báo cáo không cần sửa chữa lại đã được duyệt',
        desc: `Owner đã duyệt hoàn thành đơn #${order.repairOrderId}. Đàn ${order.serialNumber || order.inventoryNumber || ''} đạt kiểm định và không cần sửa chữa lại.`,
        time: 'Vừa xong',
        data: { repairOrderId: order.repairOrderId, instrumentId: order.instrumentId },
      });
      window.location.reload();
    } catch (err) {
      await modal.alert(apiErrorMessage(err, 'Không thể duyệt hoàn thành báo cáo.'), 'Lỗi', {
        variant: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const latestDetailId = useMemo(() => {
    if (!order?.details?.length) {
      return null;
    }
    return Math.max(...order.details.map((detail) => Number(detail.repairDetailId) || 0));
  }, [order?.details]);

  // Làm sạch ghi chú, loại bỏ các đoạn JSON kỹ thuật hoặc khối phiếu xuất kho tự sinh
  const cleanOrderNotes = useMemo(() => {
    if (!order?.notes) {
      return '';
    }
    return order.notes
      .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:[\s\S]*?-->|$)/gi, '')
      .replace(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/gi, '')
      .trim();
  }, [order?.notes]);

  const inspectionRequestHistory = useMemo(() => {
    const notes = cleanOrderNotes || '';
    const firstSystemMarker = notes.search(
      /\[(?:KẾT LUẬN KIỂM ĐỊNH|Owner từ chối|Owner đã duyệt|Yêu cầu sửa lại|Lý do hủy đơn|Hủy khi|Hủy đơn)/i,
    );
    const initialRequest = (
      firstSystemMarker >= 0 ? notes.slice(0, firstSystemMarker) : notes
    ).trim();
    const rejectionReasons = [
      ...notes.matchAll(/\[Owner từ chối báo cáo không thể sửa\]:\s*([^\r\n]+)/gi),
    ]
      .map((match) => match[1]?.trim())
      .filter(Boolean);
    const followUpRequests = [
      ...notes.matchAll(
        /\[(?:Owner từ chối báo cáo không thể sửa|Yêu cầu sửa lại)\]:\s*([^\r\n]+)/gi,
      ),
    ]
      .map((match) => match[1]?.trim())
      .filter(Boolean);
    return { initialRequest, rejectionReasons, followUpRequests };
  }, [cleanOrderNotes]);

  const getInspectionRequestForDetail = (detail, index) => {
    const requestFromHistory =
      index === 0
        ? inspectionRequestHistory.initialRequest
        : inspectionRequestHistory.followUpRequests[index - 1];
    if (requestFromHistory) {
      return requestFromHistory;
    }

    const storedNote = String(detail?.notes || '').trim();
    const isGeneratedTechnicianNote = /^(?:Kết luận kiểm định|Báo cáo kiểm định)/i.test(storedNote);
    if (storedNote && !isGeneratedTechnicianNote) {
      // Dữ liệu cũ có thể chứa thêm yêu cầu của Owner dành cho đợt kế tiếp.
      // Phần đứng trước marker mới thực sự thuộc về đợt đang hiển thị.
      const ownRoundRequest = storedNote
        .split(
          /\s*\[Owner từ chối(?: báo cáo không thể sửa)?(?:\s*-\s*Yêu cầu kiểm định lại)?\]\s*:/i,
        )[0]
        .trim();
      if (ownRoundRequest) {
        return ownRoundRequest;
      }
    }

    return '';
  };

  const activeParts = useMemo(() => {
    if (!activeDetail) {
      return parts;
    }
    return parts.filter((p) => Number(p.repairDetailId) === Number(activeDetail.repairDetailId));
  }, [parts, activeDetail]);

  // Kiểm tra tồn kho của từng phụ tùng
  const getStockStatus = (part) => {
    const partNameLower = (part.partName || '').trim().toLowerCase();
    const cleanPartName = partNameLower.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const spCode = (part.partCode || '').trim().toLowerCase();
    const spCodePrefix = spCode.split('-')[0].trim();

    // Tìm tất cả các spare part khớp trong database (theo sparePartId, tên part, hoặc cùng prefix mã)
    const matchingSps = (sparePartsDb || []).filter((s) => {
      if (part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId)) {
        return true;
      }
      const sName = (s.partName || '').trim().toLowerCase();
      const cleanSName = sName.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (
        sName === partNameLower ||
        (cleanPartName &&
          (cleanSName === cleanPartName ||
            cleanSName.includes(cleanPartName) ||
            cleanPartName.includes(cleanSName)))
      ) {
        return true;
      }
      const sCode = (s.partCode || '').trim().toLowerCase();
      if (
        spCode &&
        sCode &&
        (sCode === spCode || (spCodePrefix && sCode.startsWith(spCodePrefix)))
      ) {
        return true;
      }
      return false;
    });

    const primarySp =
      matchingSps.find(
        (s) => part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId),
      ) || matchingSps[0];
    const totalStock = matchingSps.reduce((sum, s) => sum + (Number(s.stockQuantity) || 0), 0);
    const required = Number(part.quantity) || 0;
    const isAlreadyIssued =
      order?.isMaterialsIssued || ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(order?.status);
    const isShortage = !isAlreadyIssued && required > totalStock;

    if (matchingSps.length === 0 && !primarySp) {
      return {
        stock: null,
        required,
        deficit: 0,
        isShortage: false,
        text: 'Không rõ tồn kho',
        sp: null,
      };
    }

    return {
      stock: totalStock,
      required,
      deficit: Math.max(0, required - totalStock),
      isShortage,
      text: `Tồn kho: ${totalStock}`,
      sp: primarySp,
    };
  };

  // Phân tích và nhóm danh sách phụ tùng theo các nhánh giá (Ví dụ: Ngoài PO giá 0đ, Trong PO có giá)
  const displayedPartLines = useMemo(() => {
    if (!parts || parts.length === 0) {
      return [];
    }

    // Nếu đã có picking slip thì lấy thông tin phân bổ từ picking slip
    const slipItems = pickingSlip?.items || [];

    // Nếu chưa có picking slip, tự động phân bổ theo thuật toán ưu tiên giá rẻ hơn (0đ ngoài PO trước)
    const autoAllocMap = new Map();
    if (slipItems.length === 0 && sparePartsDb.length > 0 && warehouseLocations.length > 0) {
      const autoAlloc = autoAllocateContainers(parts, sparePartsDb, warehouseLocations);
      autoAlloc.forEach((item) => {
        autoAllocMap.set(item.repairPartId || item.partName, item.allocations || []);
      });
    }

    const lines = [];

    parts.forEach((part) => {
      const detail = order?.details?.find((item) => item.repairDetailId === part.repairDetailId);
      const isHistoricalPart = activeDetail && part.repairDetailId !== activeDetail.repairDetailId;
      const stockInfo = isHistoricalPart
        ? { isShortage: false, text: 'Đã cấp ở lần trước' }
        : getStockStatus(part);

      // Tìm các dòng phân bổ cho part này (từ pickingSlip hoặc từ autoAlloc)
      let partAllocs = slipItems.filter(
        (item) =>
          (part.repairPartId && Number(item.repairPartId) === Number(part.repairPartId)) ||
          (!item.repairPartId &&
            item.partName?.trim().toLowerCase() === part.partName?.trim().toLowerCase()),
      );

      if (partAllocs.length === 0) {
        partAllocs = autoAllocMap.get(part.repairPartId || part.partName) || [];
      }

      // Every round uses its own persisted allocations, even when the current
      // picking slip only contains the newest supplemental request.
      const persistedAllocs = materialAllocationsForPart(part, repairMaterials);
      if (persistedAllocs.length > 0) {
        partAllocs = persistedAllocs;
      }

      if (partAllocs.length === 0) {
        // Fallback: nếu không tìm thấy phân bổ thùng nào, hiển thị 1 dòng gốc
        lines.push({
          key: `part-${part.repairPartId}`,
          partId: part.repairPartId,
          partName: part.partName,
          repairType: detail?.repairType || detail?.description || '—',
          quantity: Number(part.quantity) || 0,
          unitCost: Number(part.unitCost) || 0,
          totalCost:
            Number(part.totalCost) || (Number(part.quantity) || 0) * (Number(part.unitCost) || 0),
          notes: part.notes || '—',
          isHistoricalPart,
          stockInfo,
          isOutsidePo: (Number(part.unitCost) || 0) === 0,
          boxCode: null,
          containerName: null,
          isShortage: false,
        });
      } else {
        // Có phân bổ: Gom theo mức giá
        const branchGroups = new Map();
        partAllocs.forEach((alloc) => {
          const unitCost = Number(alloc.unitCost) || 0;
          const isShortage = Boolean(alloc.isShortage);
          const isOutsidePo = unitCost === 0 || Boolean(alloc.isOutsidePo);
          const branchKey = `${unitCost}_${isShortage}_${isOutsidePo}`;

          if (!branchGroups.has(branchKey)) {
            branchGroups.set(branchKey, {
              partId: part.repairPartId,
              partName: part.partName,
              repairType: detail?.repairType || detail?.description || '—',
              quantity: 0,
              initialQuantity: 0,
              usedQuantity: 0,
              returnedQuantity: 0,
              hasUsageReported: false,
              unitCost,
              totalCost: 0,
              isHistoricalPart,
              stockInfo,
              isOutsidePo,
              isShortage,
              boxes: [],
              notes: part.notes,
            });
          }

          const group = branchGroups.get(branchKey);
          const pickedQty = Number(alloc.pickedQty ?? alloc.quantity) || 0;
          const hasReport = alloc.usedQuantity != null;
          const usedQty = hasReport ? Number(alloc.usedQuantity) : pickedQty;
          const retQty = Number(alloc.returnedQuantity) || 0;

          if (hasReport) {
            group.hasUsageReported = true;
          }
          group.initialQuantity += pickedQty;
          group.usedQuantity += usedQty;
          group.returnedQuantity += retQty;

          // Số lượng tính toán: Nếu đã có báo cáo thực dùng thì lấy thực dùng (kể cả 0), chưa có thì lấy số nhận
          const effectiveQty = hasReport ? usedQty : pickedQty;
          group.quantity += effectiveQty;
          group.totalCost += effectiveQty * unitCost;

          if (alloc.boxCode || alloc.containerName) {
            group.boxes.push(alloc.boxCode || alloc.containerName);
          }
        });

        branchGroups.forEach((group, bKey) => {
          const uniqueBoxes = Array.from(new Set(group.boxes)).filter(Boolean);
          let noteText = '';
          if (group.isShortage) {
            noteText = `⚠️ Còn thiếu trong kho ${group.quantity} cái`;
          } else if (group.hasUsageReported) {
            if (group.quantity === 0 && group.returnedQuantity > 0) {
              noteText = `Đã hoàn dư về kho 100% (Thực dùng: 0 cái, Hoàn: ${group.returnedQuantity} cái)${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
            } else if (group.returnedQuantity > 0) {
              noteText = `Thực dùng ${group.quantity}/${group.initialQuantity} cái (Đã hoàn dư ${group.returnedQuantity} cái)${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
            } else if (group.isOutsidePo) {
              noteText = `Linh kiện ngoài PO (Miễn phí 0 ₫)${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
            } else {
              noteText = `${group.notes ? group.notes + ' · ' : ''}Lô nhập PO${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
            }
          } else if (group.isOutsidePo) {
            noteText = `Linh kiện ngoài PO (Miễn phí 0 ₫)${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
          } else {
            noteText = `${group.notes ? group.notes + ' · ' : ''}Lô nhập PO${uniqueBoxes.length > 0 ? ` · Thùng: ${uniqueBoxes.join(', ')}` : ''}`;
          }

          lines.push({
            key: `part-${part.repairPartId}-${bKey}`,
            partId: part.repairPartId,
            partName: group.partName,
            repairType: group.repairType,
            quantity: group.quantity,
            initialQuantity: group.initialQuantity,
            usedQuantity: group.usedQuantity,
            returnedQuantity: group.returnedQuantity,
            hasUsageReported: group.hasUsageReported,
            unitCost: group.unitCost,
            totalCost: group.totalCost,
            notes: noteText,
            isHistoricalPart: group.isHistoricalPart,
            stockInfo: group.stockInfo,
            isOutsidePo: group.isOutsidePo,
            isShortage: group.isShortage,
            boxes: uniqueBoxes,
          });
        });
      }
    });

    lines.sort((a, b) => {
      if (a.quantity > 0 && b.quantity === 0) {
        return -1;
      }
      if (a.quantity === 0 && b.quantity > 0) {
        return 1;
      }
      return (Number(a.unitCost) || 0) - (Number(b.unitCost) || 0);
    });

    return lines;
  }, [parts, pickingSlip, order, activeDetail, sparePartsDb, warehouseLocations, repairMaterials]);

  // Sum every round; quantities and prices come from each part's own allocations.
  const { partsCost: effectivePartsCost, costAfterRepair: displayedCostAfterRepair } = useMemo(
    () =>
      calculateRepairCostSummary(
        displayedPartLines,
        repairMaterials,
        cost,
        order?.status === 'COMPLETED',
      ),
    [displayedPartLines, repairMaterials, cost, order?.status],
  );

  // Tổng số lượng linh kiện hoàn trả kho theo báo cáo thực dùng
  const totalPickingReturned = useMemo(() => {
    return (repairMaterials || []).reduce((s, m) => s + (Number(m.returnedQuantity) || 0), 0);
  }, [repairMaterials]);

  // Tổng hợp và kiểm tra danh sách phụ tùng thiếu tồn kho (CHỈ TÍNH BÁO CÁO MỚI CỦA LẦN HIỆN TẠI VÀ KHI CHƯA TẠO PHIẾU XUẤT)
  const partsStockCheck = useMemo(() => {
    // Sau khi đã tạo phiếu xuất linh kiện để sửa chữa thì không hiển thị cảnh báo tồn kho nữa
    if (
      order?.isMaterialsIssued ||
      ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(order?.status)
    ) {
      return {
        shortages: [],
        hasShortage: false,
      };
    }

    const shortageMap = new Map();

    activeParts.forEach((part) => {
      const sp = sparePartsDb.find(
        (s) =>
          (part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId)) ||
          (s.partName && s.partName.trim().toLowerCase() === part.partName?.trim().toLowerCase()),
      );
      const key = sp ? `sp-${sp.sparePartId}` : `name-${part.partName}`;
      const current = shortageMap.get(key) || {
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        required: 0,
        stock: sp ? Number(sp.stockQuantity) || 0 : 0,
        foundInDb: Boolean(sp),
      };
      current.required += Number(part.quantity) || 0;
      shortageMap.set(key, current);
    });

    const shortages = [];
    for (const item of shortageMap.values()) {
      if (item.foundInDb && item.required > item.stock) {
        shortages.push({
          ...item,
          deficit: item.required - item.stock,
        });
      }
    }

    return {
      shortages,
      hasShortage: shortages.length > 0,
    };
  }, [activeParts, sparePartsDb, pickingSlip, order]);

  // Kiểm tra thiếu tồn kho toàn diện: từ danh mục phụ tùng hoặc từ các dòng phân bổ thiếu
  const hasStockShortage = useMemo(() => {
    if (
      order?.isMaterialsIssued ||
      ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(order?.status)
    ) {
      return false;
    }
    if (partsStockCheck.hasShortage) {
      return true;
    }
    if (allocatedParts.some((p) => getAllocationSummary(p).stockDeficit > 0)) {
      return true;
    }
    return false;
  }, [pickingSlip, order, partsStockCheck, allocatedParts]);

  const hasIncompleteAllocation = allocatedParts.some((part) => {
    const summary = getAllocationSummary(part);
    return summary.missing > 0 || summary.excess > 0;
  });

  // Danh sách phiếu xuất kho đầy đủ theo tất cả các đợt kiểm định
  const allPickingSlips = useMemo(() => {
    if (!order) {
      return [];
    }

    const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
    const allMaterials = repairMaterials || [];

    // Nếu toàn bộ đơn hàng chưa duyệt và chưa xuất linh kiện và không có vật tư backend:
    if (
      unapprovedStatuses.includes(order.status) &&
      !order.isMaterialsIssued &&
      allMaterials.length === 0
    ) {
      return [];
    }

    const detailList =
      order.details && order.details.length > 0
        ? [...order.details].sort((a, b) => a.repairDetailId - b.repairDetailId)
        : [
            {
              repairDetailId: activeDetail?.repairDetailId || 1,
              roundNumber: 1,
              status: order.status,
            },
          ];

    const totalRounds = detailList.length;
    const allOutboundOrders = repairOutboundService.getAllByRepairOrderId(
      order.repairOrderId,
      order,
    );

    const slips = detailList.map((d, idx) => {
      const roundNum = idx + 1;
      const detailId = d.repairDetailId;
      const isCurrentActive =
        activeDetail && Number(detailId) === Number(activeDetail.repairDetailId);
      const isDetailUnapproved = d.status && unapprovedStatuses.includes(d.status);
      const roundMats = allMaterials.filter((m) => Number(m.repairDetailId) === Number(detailId));

      // Nếu đợt kiểm định này chưa duyệt và chưa có vật tư backend: không có phiếu xuất kho
      if (isDetailUnapproved && roundMats.length === 0 && !order.isMaterialsIssued) {
        return null;
      }

      let slipItems = serverPickingSlip(order, warehouseLocations, detailId)?.items || [];

      if (!slipItems.length && roundMats.length > 0) {
        slipItems = roundMats.map((m) => ({
          partName: m.partName,
          partCode: m.partCode || '',
          quantity: m.quantity,
          pickedQty: m.quantity,
          usedQuantity: m.usedQuantity,
          returnedQuantity: m.returnedQuantity,
          containerName: m.containerName || 'Kệ chung',
          locationCode: m.locationCode || 'Chưa gán kệ',
          locationName: m.locationName || '',
          locationFull: m.locationName || m.locationCode || '',
          unitCost: m.unitCost,
          repairPartId: m.repairPartId,
          sparePartLotId: m.sparePartLotId,
          repairDetailId: detailId,
          note:
            m.returnedQuantity > 0
              ? `Đã hoàn trả ${m.returnedQuantity} cái`
              : m.usedQuantity != null
                ? 'Đã sử dụng'
                : 'Lấy từ kho',
        }));
      }

      if (!slipItems.length && !isDetailUnapproved) {
        const outRecord =
          allOutboundOrders.find((o) => Number(o.repairDetailId) === Number(detailId)) ||
          (roundNum === 1 ? allOutboundOrders.find((o) => !o.repairDetailId) : null);
        if (outRecord && outRecord.items?.length > 0) {
          slipItems = outRecord.items.map((i) => ({
            partName: i.partName,
            partCode: i.partCode || '',
            quantity: i.quantity,
            pickedQty: i.quantity,
            usedQuantity: i.usedQuantity,
            returnedQuantity: i.returnedQuantity,
            containerName: i.containerName || 'Kệ chung',
            locationCode: i.locationCode || 'Chưa gán kệ',
            locationFull: i.locationFull || i.locationName || '',
            unitCost: i.unitCost,
            repairPartId: i.repairPartId,
            sparePartLotId: i.sparePartLotId,
            repairDetailId: detailId,
            isDepleted: i.isDepleted,
            note: i.note || 'Lấy từ kho',
          }));
        }
      }

      if (!slipItems.length && isCurrentActive && !order.isMaterialsIssued && !isDetailUnapproved) {
        if (order.status === 'APPROVED' && activeParts.length > 0) {
          const alloc = autoAllocateContainers(activeParts, sparePartsDb, warehouseLocations);
          slipItems = alloc.flatMap((p) => p.allocations);
        } else {
          const parsed = parsePickingSlip(order);
          if (parsed?.items?.length) {
            slipItems = parsed.items;
          }
        }
      }

      // Nếu không có linh kiện nào trong đợt này -> không tạo phiếu
      if (!slipItems.length) {
        return null;
      }

      if (roundMats.length > 0 && slipItems.length > 0) {
        const usedAllocIds = new Set();
        slipItems = slipItems.map((item) => {
          const mat = findMatchingMaterial(item, roundMats, usedAllocIds);
          if (mat) {
            return {
              ...item,
              partCode: item.partCode || mat.partCode || '',
              usedQuantity: mat.usedQuantity,
              returnedQuantity: mat.returnedQuantity,
              unitCost: mat.unitCost != null ? Number(mat.unitCost) : item.unitCost,
            };
          }
          return item;
        });
      }

      const outRecord = allOutboundOrders.find(
        (o) => Number(o.repairDetailId) === Number(detailId),
      );
      const isPicked = !isCurrentActive
        ? true
        : order.isMaterialsIssued ||
          ['IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(order.status) ||
          outRecord?.status === 'TECHNICIAN_PICKED';

      const slipCode =
        totalRounds > 1
          ? `XK-LK-${order.repairOrderId} (Đợt ${roundNum})`
          : `XK-LK-${order.repairOrderId}`;

      const totalQty = slipItems.reduce((s, i) => s + (Number(i.pickedQty ?? i.quantity) || 0), 0);
      const totalReturned = slipItems.reduce((s, i) => s + (Number(i.returnedQuantity) || 0), 0);
      const totalUsed = slipItems.reduce(
        (s, i) =>
          s +
          (i.usedQuantity != null
            ? Number(i.usedQuantity)
            : Number(i.pickedQty ?? i.quantity) || 0),
        0,
      );

      return {
        repairDetailId: detailId,
        roundNumber: roundNum,
        slipCode,
        isCurrentActive,
        isPicked,
        status: isPicked ? 'TECHNICIAN_PICKED' : 'WAITING_TECHNICIAN_PICKUP',
        approvedBy: outRecord?.approvedBy || 'Manager',
        createdAt: outRecord?.outboundDate || order.updatedAt || order.createdAt,
        items: slipItems,
        totalQty,
        totalReturned,
        totalUsed,
      };
    });

    return slips.filter(Boolean);
  }, [order, activeDetail, activeParts, sparePartsDb, warehouseLocations, repairMaterials]);

  const visiblePickingSlips = useMemo(() => {
    if (selectedRoundFilter === 'ALL') {
      return allPickingSlips;
    }
    return allPickingSlips.filter((s) => Number(s.repairDetailId) === Number(selectedRoundFilter));
  }, [allPickingSlips, selectedRoundFilter]);

  // Click Duyệt kiểm định: Phân bổ vị trí kho cho các phụ tùng thuộc báo cáo kiểm định của lần hiện tại
  const handleApproveInspectionClick = () => {
    if (activeParts.length > 0) {
      const autoAlloc = autoAllocateContainers(activeParts, sparePartsDb, warehouseLocations);
      setAllocatedParts(autoAlloc);
      setShowLocationModal(true);
    } else {
      setShowApproveModal(true);
    }
  };

  // Đổi thùng cho một dòng phân bổ linh kiện trong modal
  const handleContainerChange = (partIndex, allocIndex, targetContainerName, targetBoxId) => {
    setAllocatedParts((prev) => {
      const updated = [...prev];
      const partItem = { ...updated[partIndex] };
      const allocs = [...partItem.allocations];
      const selectedBox = partItem.candidateOptions.find((b) =>
        targetBoxId
          ? String(b.boxId) === String(targetBoxId)
          : b.containerName === targetContainerName,
      );
      if (selectedBox) {
        const prevPicked = allocs[allocIndex].pickedQty || selectedBox.quantity;
        const newPicked = Math.min(prevPicked, selectedBox.quantity);
        allocs[allocIndex] = {
          ...allocs[allocIndex],
          containerName: selectedBox.containerName,
          boxCode: selectedBox.boxCode || selectedBox.containerName,
          boxId: selectedBox.boxId,
          receivingQuantityEntryId: selectedBox.receivingQuantityEntryId,
          sparePartLotId: selectedBox.sparePartLotId,
          receivingCode: selectedBox.receivingCode,
          locationId: selectedBox.locationId,
          locationCode: selectedBox.locationCode,
          locationName: selectedBox.locationName,
          zone: selectedBox.zone,
          aisle: selectedBox.aisle,
          rack: selectedBox.rack,
          locationFull: selectedBox.locationFull,
          boxTotalQty: selectedBox.quantity,
          pickedQty: newPicked,
          isDepleted: newPicked === selectedBox.quantity,
          note:
            newPicked === selectedBox.quantity
              ? 'Dùng hết trọn thùng (100%)'
              : `Lấy ${newPicked}/${selectedBox.quantity} từ thùng`,
        };

        // Tính lại số lượng còn thiếu sau khi đổi thùng
        const totalPickedFromBoxes = allocs
          .filter((a) => !a.isShortage)
          .reduce((sum, a) => sum + (Number(a.pickedQty) || 0), 0);
        const deficit = Math.max(0, partItem.requiredQty - totalPickedFromBoxes);
        const shortageIdx = allocs.findIndex((a) => a.isShortage);

        if (deficit > 0) {
          if (shortageIdx !== -1) {
            allocs[shortageIdx] = {
              ...allocs[shortageIdx],
              pickedQty: deficit,
              note: `Còn thiếu ${deficit} cái`,
            };
          } else {
            allocs.push({
              allocationId: `${partItem.repairPartId || partItem.partName}-shortage`,
              partName: partItem.partName,
              sparePartId: partItem.sparePartId,
              partCode: partItem.partCode,
              containerName: 'Số lượng còn thiếu',
              isShortage: true,
              receivingCode: '',
              locationId: null,
              locationCode: '—',
              locationFull: 'Không đủ tồn kho',
              pickedQty: deficit,
              boxTotalQty: null,
              isDepleted: false,
              note: `Còn thiếu ${deficit} cái`,
            });
          }
        } else if (shortageIdx !== -1) {
          allocs.splice(shortageIdx, 1);
        }
      }
      partItem.allocations = allocs;
      partItem.hasShortage = allocs.some((a) => a.isShortage);
      updated[partIndex] = partItem;
      return updated;
    });
  };

  // Cập nhật số lượng lấy cho một dòng phân bổ
  const handlePickedQtyChange = (partIndex, allocIndex, newQty) => {
    setAllocatedParts((prev) => {
      const updated = [...prev];
      const partItem = { ...updated[partIndex] };
      const allocs = [...partItem.allocations];
      const maxBox = allocs[allocIndex].boxTotalQty || 9999;
      const qty = Math.max(1, Math.min(Number(newQty) || 1, maxBox));
      const isDep = allocs[allocIndex].boxTotalQty ? qty === allocs[allocIndex].boxTotalQty : false;
      allocs[allocIndex] = {
        ...allocs[allocIndex],
        pickedQty: qty,
        isDepleted: isDep,
        note: isDep
          ? 'Dùng hết trọn thùng (100%)'
          : allocs[allocIndex].boxTotalQty
            ? `Lấy ${qty}/${allocs[allocIndex].boxTotalQty} từ thùng`
            : allocs[allocIndex].note,
      };

      // Tính lại số lượng còn thiếu sau khi chỉnh số lượng lấy
      const totalPickedFromBoxes = allocs
        .filter((a) => !a.isShortage)
        .reduce((sum, a) => sum + (Number(a.pickedQty) || 0), 0);
      const deficit = Math.max(0, partItem.requiredQty - totalPickedFromBoxes);
      const shortageIdx = allocs.findIndex((a) => a.isShortage);

      if (deficit > 0) {
        if (shortageIdx !== -1) {
          allocs[shortageIdx] = {
            ...allocs[shortageIdx],
            pickedQty: deficit,
            note: `Còn thiếu ${deficit} cái`,
          };
        } else {
          allocs.push({
            allocationId: `${partItem.repairPartId || partItem.partName}-shortage`,
            partName: partItem.partName,
            sparePartId: partItem.sparePartId,
            partCode: partItem.partCode,
            containerName: 'Số lượng còn thiếu',
            isShortage: true,
            receivingCode: '',
            locationId: null,
            locationCode: '—',
            locationFull: 'Không đủ tồn kho',
            pickedQty: deficit,
            boxTotalQty: null,
            isDepleted: false,
            note: `Còn thiếu ${deficit} cái`,
          });
        }
      } else if (shortageIdx !== -1) {
        allocs.splice(shortageIdx, 1);
      }

      partItem.allocations = allocs;
      partItem.hasShortage = allocs.some((a) => a.isShortage);
      updated[partIndex] = partItem;
      return updated;
    });
  };

  // Thực thi duyệt báo cáo kiểm định kèm chỉ định vị trí kho và tạo phiếu xuất kho linh kiện
  const executeApproveInspectionWithLocations = async () => {
    if (hasStockShortage) {
      alert(
        'Thiếu linh kiện tồn kho nên không thể duyệt đơn sửa chữa. Vui lòng nhập bổ sung linh kiện vào kho.',
      );
      return;
    }
    if (hasIncompleteAllocation) {
      await modal.alert(
        'Vui lòng phân bổ đúng số lượng KTV đề xuất từ các thùng trước khi duyệt. Tồn kho vẫn còn nhưng số lượng được chọn chưa khớp yêu cầu.',
        'Chưa hoàn tất phân bổ',
        { variant: 'warning' },
      );
      return;
    }
    setSubmitting(true);
    try {
      const flattenedItems = allocatedParts
        .flatMap((p) => p.allocations)
        .filter((a) => !a.isShortage);
      const currentUser = getCurrentUser();
      const currentDetail = activeDetail;
      const detailIndex = (order.details || []).findIndex(
        (d) => d.repairDetailId === currentDetail?.repairDetailId,
      );
      const roundNumber = detailIndex >= 0 ? detailIndex + 1 : order.details?.length || 1;
      const slipCode =
        roundNumber > 1
          ? `XK-LK-${order.repairOrderId}.${roundNumber}`
          : `XK-LK-${order.repairOrderId}`;
      const newSlip = {
        slipCode,
        createdAt: new Date().toISOString(),
        approvedBy: currentUser?.fullName || currentUser?.username || 'Manager',
        repairOrderId: order.repairOrderId,
        instrumentId: order.instrumentId,
        repairDetailId: currentDetail?.repairDetailId,
        roundNumber,
        instrumentSerial: order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`,
        technicianName: order.technicianUsername || 'Kỹ thuật viên',
        status: 'PENDING_PICKING',
        items: flattenedItems.map((a) => ({
          ...a,
          repairDetailId: currentDetail?.repairDetailId,
        })),
      };

      // Loại bỏ các khối phiếu cũ nếu có để tránh tràn ký tự
      const baseNotes = (order.notes || '')
        .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:.*?-->|$)/gi, '')
        .replace(/<!--PICKING_SLIP_JSON:.*?-->/gi, '')
        .trim();

      const updatedOrder = await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: 'APPROVED',
        notes: baseNotes,
      });
      savePickingSlip(order.repairOrderId, newSlip);
      repairOutboundService.createOutbound(
        order,
        flattenedItems,
        newSlip.approvedBy,
        currentDetail?.repairDetailId,
        roundNumber,
      );

      // Gửi thông báo đến Kỹ thuật viên phụ trách & Nhân viên kho
      try {
        const instSerial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
        const instName =
          [order.brandName, order.modelName].filter(Boolean).join(' ') || 'Đàn piano';

        notificationService.add({
          type: 'REPAIR_ORDER_APPROVED',
          role: 'REPAIR_TECHNICIAN',
          targetUserId: order.technicianId,
          targetUsername: order.technicianUsername || null,
          title: 'Báo cáo kiểm định đã được duyệt',
          desc: `Đơn sửa chữa #${order.repairOrderId} (${instName} - Serial: ${instSerial}) đã được duyệt và tạo phiếu xuất linh kiện #${newSlip.slipCode}. Vui lòng kiểm tra và tiến hành sửa chữa.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: order.repairOrderId,
            instrumentId: order.instrumentId,
            technicianId: order.technicianId,
            serialNumber: instSerial,
            slipCode: newSlip.slipCode,
          },
        });

        notificationService.add({
          type: 'REPAIR_PARTS_OUTBOUND_READY',
          role: 'WAREHOUSE_STAFF',
          title: 'Yêu cầu chuẩn bị linh kiện sửa chữa',
          desc: `Phiếu xuất linh kiện #${newSlip.slipCode} cho đơn sửa chữa #${order.repairOrderId} (${instName} - Serial: ${instSerial}) đã được duyệt. Vui lòng chuẩn bị linh kiện.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: order.repairOrderId,
            instrumentId: order.instrumentId,
            technicianId: order.technicianId,
            slipCode: newSlip.slipCode,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo duyệt kiểm định có linh kiện:', notifErr);
      }

      setShowLocationModal(false);
      setShowWarningModal(false);
      setShowApproveModal(false);
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, 'Không thể duyệt báo cáo kiểm định.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Thực thi duyệt báo cáo kiểm định khi không có phụ tùng thay thế
  const executeApproveInspection = async () => {
    setSubmitting(true);
    try {
      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: 'APPROVED',
        notes: order.notes,
      });

      // Gửi thông báo đến Kỹ thuật viên phụ trách
      try {
        const instSerial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
        const instName =
          [order.brandName, order.modelName].filter(Boolean).join(' ') || 'Đàn piano';
        notificationService.add({
          type: 'REPAIR_ORDER_APPROVED',
          role: 'REPAIR_TECHNICIAN',
          targetUserId: order.technicianId,
          targetUsername: order.technicianUsername || null,
          title: 'Báo cáo kiểm định đã được duyệt',
          desc: `Đơn sửa chữa #${order.repairOrderId} (${instName} - Serial: ${instSerial}) đã được duyệt. Vui lòng tiến hành sửa chữa.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: order.repairOrderId,
            instrumentId: order.instrumentId,
            technicianId: order.technicianId,
            serialNumber: instSerial,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo duyệt kiểm định:', notifErr);
      }

      setShowWarningModal(false);
      setShowApproveModal(false);
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, 'Không thể duyệt báo cáo kiểm định.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveQA = async () => {
    // QA chỉ được duyệt sau khi KTV đã chủ động chốt tiêu hao của đúng đợt
    // sửa hiện tại. Không tự động lấy số cấp phát làm số thực dùng vì điều đó
    // sẽ chốt nhầm linh kiện vừa cấp thêm cho đợt sửa lại.
    try {
      const mats = await businessGet('business-inventory/repair-materials', {
        repairOrderId: order.repairOrderId,
      });
      const currentDetailId = Number(activeDetail?.repairDetailId);
      const currentRoundMats = Array.isArray(mats)
        ? mats.filter((m) => !currentDetailId || Number(m.repairDetailId) === currentDetailId)
        : [];
      if (currentRoundMats.some((m) => m.usedQuantity == null)) {
        await modal.alert(
          'Kỹ thuật viên chưa chốt số lượng thực dùng của linh kiện trong đợt sửa hiện tại.',
          'Chưa chốt linh kiện thực dùng',
          { variant: 'warning' },
        );
        return;
      }
    } catch (matErr) {
      console.warn('Could not validate material usage before QA approve', matErr);
      await modal.alert(
        'Không thể kiểm tra số lượng linh kiện thực dùng. Vui lòng thử lại.',
        'Không thể duyệt QA',
        { variant: 'danger' },
      );
      return;
    }

    const confirmed = await modal.confirm({
      title: 'Xác nhận duyệt sửa chữa hoàn thành',
      message:
        'Bạn có chắc chắn muốn duyệt báo cáo chất lượng và xác nhận sửa chữa hoàn thành? Số lượng linh kiện thực dùng đã chốt của từng đợt sẽ được giữ nguyên. Sau khi xác nhận, đơn sửa chữa sẽ chuyển sang trạng thái “Hoàn thành” và Kỹ thuật viên sẽ nhận được thông báo.',
      variant: 'success',
      confirmText: 'Duyệt hoàn thành',
      cancelText: 'Quay lại',
    });
    if (!confirmed) {
      return;
    }
    try {
      await repairService.completeOrder(order.repairOrderId, {
        completionDate: new Date().toISOString(),
        notes: order.notes,
      });

      // Gửi thông báo nghiệm thu hoàn tất đến Kỹ thuật viên phụ trách
      try {
        const instSerial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
        const instName =
          [order.brandName, order.modelName].filter(Boolean).join(' ') || 'Đàn piano';
        notificationService.add({
          type: 'REPAIR_ORDER_COMPLETED',
          role: 'REPAIR_TECHNICIAN',
          targetUserId: order.technicianId,
          targetUsername: order.technicianUsername || null,
          title: 'Đơn sửa chữa đã được nghiệm thu hoàn tất',
          desc: `Đơn sửa chữa #${order.repairOrderId} (${instName} - Serial: ${instSerial}) đã được duyệt nghiệm thu hoàn tất.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: order.repairOrderId,
            instrumentId: order.instrumentId,
            technicianId: order.technicianId,
            serialNumber: instSerial,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo nghiệm thu:', notifErr);
      }

      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, 'Không thể duyệt sửa chữa.'));
    }
  };

  const handleRejectQA = async () => {
    if (submitting) {
      return;
    }
    const reason = await modal.prompt({
      title: 'Yêu cầu sửa chữa lại',
      message: 'Mô tả rõ nội dung chưa đạt và hạng mục Kỹ thuật viên cần sửa lại:',
      placeholder: 'Ví dụ: Phím La vẫn bị kẹt, cần kiểm tra và căn chỉnh lại...',
      required: true,
      variant: 'warning',
      confirmText: 'Gửi yêu cầu sửa lại',
      cancelText: 'Hủy',
      inputType: 'textarea',
    });
    if (reason === null) {
      return;
    }
    setSubmitting(true);
    try {
      localStorage.removeItem(`repair_picking_slip_${order.repairOrderId}`);
      const updatedOrder = await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: 'INSPECTING',
        notes:
          (order.notes ? order.notes + '\n' : '') + REWORK_REQUEST_MARKER + ' ' + reason.trim(),
      });

      // Gửi thông báo yêu cầu sửa lại đến Kỹ thuật viên phụ trách
      try {
        const instSerial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
        const instName =
          [order.brandName, order.modelName].filter(Boolean).join(' ') || 'Đàn piano';
        notificationService.add({
          dedupKey: `repair_order_rework_${order.repairOrderId}_${updatedOrder.updatedAt || 'latest'}`,
          type: 'REPAIR_ORDER_REWORK',
          role: 'REPAIR_TECHNICIAN',
          targetUserId: order.technicianId,
          targetUsername: order.technicianUsername || null,
          title: 'Yêu cầu sửa chữa lại đàn',
          desc: `Đơn sửa chữa #${order.repairOrderId} (${instName} - Serial: ${instSerial}) có yêu cầu sửa lại từ Owner: “${reason.trim()}”.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: order.repairOrderId,
            instrumentId: order.instrumentId,
            technicianId: order.technicianId,
            serialNumber: instSerial,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo yêu cầu sửa lại:', notifErr);
      }

      await modal.alert(
        'Đã gửi yêu cầu sửa lại cho kỹ thuật viên. Trạng thái đơn là Yêu cầu sửa lại.',
        'Gửi yêu cầu thành công',
        { variant: 'success' },
      );
      window.location.reload();
    } catch (err) {
      await modal.alert(
        apiErrorMessage(err, 'Không thể gửi yêu cầu sửa chữa lại.'),
        'Gửi yêu cầu thất bại',
        { variant: 'danger' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayStatus = order ? getRepairDisplayStatus(order) : '';
  const needsReview = ['PENDING_REVIEW', 'PENDING_QA'].includes(displayStatus);

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="repair-detail-page">
          <button
            type="button"
            className="repair-back-button back-action-button"
            onClick={() => navigate('/repair')}
          >
            <ArrowLeft size={17} /> Quay lại
          </button>

          {loading && <UnifiedLoading message="Đang tải chi tiết sửa chữa..." />}
          {error && (
            <div
              className="repair-detail-state repair-detail-state-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {order && !loading && (
            <>
              <section className="repair-detail-hero">
                <div className="repair-detail-title">
                  <div className="repair-detail-icon">
                    <Wrench size={26} />
                  </div>
                  <div>
                    <span>CHI TIẾT ĐƠN SỬA CHỮA</span>
                    <div className="repair-detail-titleline">
                      <h1>
                        {order.repairAssignmentId
                          ? `Đơn SC-${order.repairAssignmentId}`
                          : `Đơn #${order.repairOrderId}`}
                      </h1>
                      <span
                        className={`repair-detail-status repair-detail-status-${displayStatus === 'REPORT_SUBMITTED' ? 'approved' : displayStatus?.toLowerCase()}`}
                      >
                        {STATUS_LABELS[displayStatus] || displayStatus}
                      </span>
                      {order.isSourceCancelled && order.status !== 'CANCELLED' && (
                        <span className="repair-detail-status repair-detail-status-cancelled">Đã hủy</span>
                      )}
                      {order.isSourceCancelled &&
                        order.canContinueAfterCancellation &&
                        !['COMPLETED', 'CANCELLED', 'UNREPAIRABLE'].includes(order.status) && (
                          <span className="repair-detail-status repair-detail-status-in_progress">Tiếp tục sửa</span>
                        )}
                    </div>
                    <p>Serial: <strong>
                        {order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`}
                      </strong>
                    </p>
                    <p className="repair-detail-instrument-model">
                      {[order.modelName, order.makerName].filter(Boolean).join(' · ') ||
                        'Chưa có thông tin model'}
                    </p>
                  </div>
                </div>
                <div
                  className="repair-detail-hero-controls"
                  aria-label="Thao tác đơn sửa chữa"
                >
                  {canViewHistory && (
                    <button
                      type="button"
                      className="repair-btn-secondary"
                      onClick={() => setShowHistory(true)}
                    >
                      <History size={16} /> Xem lịch sử truy vết
                  </button>
                  )}

                  {/* Nút Duyệt kiểm định */}
                  {order.status === 'PENDING_REVIEW' &&
                    (isUnrepairableOrder ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={handleApproveUnrepairableOrder}
                          disabled={submitting}
                          style={{
                            padding: '8px 16px',
                            background: '#dc2626',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 'bold',
                            fontSize: '13px',
                          }}
                        >
                          <CheckCircle size={16} /> Duyệt không thể sửa (Chuyển chờ thanh lý)
                        </button>
                        <button
                          onClick={handleRejectUnrepairableOrder}
                          disabled={submitting}
                          style={{
                            padding: '8px 16px',
                            background: '#f59e0b',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 'bold',
                            fontSize: '13px',
                          }}
                        >
                          <X size={16} /> Từ chối (Yêu cầu kiểm định lại)
                        </button>
                      </div>
                    ) : (
                      (isNoRepairNeededReport ||
                        activeDetail?.repairType === 'MATERIAL_SUPPLEMENT') && (
                        <button
                          onClick={
                            isNoRepairNeededReport
                              ? handleApproveNoRepairNeeded
                              : handleApproveInspectionClick
                          }
                          disabled={submitting || hasStockShortage}
                          title={
                            hasStockShortage
                              ? 'Không thể duyệt vì số lượng linh kiện trong kho không đủ'
                              : undefined
                          }
                          style={{
                            padding: '8px 16px',
                            background: hasStockShortage ? '#94a3b8' : '#10b981',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: hasStockShortage ? 'not-allowed' : 'pointer',
                            opacity: hasStockShortage ? 0.7 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 'bold',
                            fontSize: '13px',
                          }}
                        >
                          <CheckCircle size={16} /> {isNoRepairNeededReport
                            ? 'Duyệt hoàn thành'
                            : 'Duyệt cấp bổ sung linh kiện'}
                        </button>
                      )
                    ))}

                  {/* Nút Duyệt QA / Yêu cầu sửa lại */}
                  {order.status === 'PENDING_QA' && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={handleApproveQA}
                        disabled={submitting}
                        style={{
                          padding: '8px 16px',
                          background: '#10b981',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: 'bold',
                          fontSize: '13px',
                        }}
                      >
                        <CheckCircle size={16} /> Duyệt hoàn thành
                      </button>
                      <button
                        onClick={handleRejectQA}
                        disabled={submitting}
                        style={{
                          padding: '8px 16px',
                          background: '#f97316',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: submitting ? 'not-allowed' : 'pointer',
                          opacity: submitting ? 0.65 : 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: 'bold',
                          fontSize: '13px',
                        }}
                      >
                        <XCircle size={16} /> {submitting ? 'Đang gửi...' : 'Yêu cầu sửa lại'}
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {canResolveDeadline && (
                <RepairDeadlinePanel
                  key={order.repairAssignmentId}
                  order={order}
                  owner
                  now={now}
                  onChanged={() => setDeadlineRevision((revision) => revision + 1)}
                />
              )}
              <section className="repair-summary-grid">
                <article>
                  <UserRound size={19} />
                  <span>Kỹ thuật viên</span>
                  <strong>
                    {order.technicianName?.trim() || order.technicianUsername || 'Chưa phân công'}
                  </strong>
                </article>
                <article>
                  <CalendarDays size={19} />
                  <span>Ngày bắt đầu</span>
                  <strong>{formatDate(order.startDate)}</strong>
                </article>
                {(order.status === 'COMPLETED' || !order.deadline) && (
                  <article>
                    <CalendarDays size={19} />
                    <span>
                      {order.status === 'COMPLETED' ? 'Ngày hoàn thành' : 'Hạn hoàn thành dự kiến'}
                    </span>
                    <strong>{formatDate(order.completionDate)}</strong>
                  </article>
                )}
                <article>
                  <ClipboardList size={19} />
                  <span>Số hạng mục</span>
                  <strong>{order.details?.length || 0}</strong>
                </article>
              </section>

              <div
                className={`repair-status-guidance ${needsReview ? 'needs-review' : ''}`}
                role="status"
              >
                <ClipboardList size={18} />
                <div>
                  <strong>{needsReview ? 'Cần bạn xem xét' : 'Tiến độ xử lý'}</strong>
                  <p>{STATUS_GUIDANCE[displayStatus] || STATUS_LABELS[displayStatus]}</p>
                </div>
              </div>

              <div className="repair-review-warning">
                <RepairReviewWarning order={order} />
              </div>

              <section
                className="repair-detail-section repair-report-section"
                id="repair-reports"
                aria-labelledby="repair-reports-title"
              >
                <div className="repair-section-heading">
                  <div>
                    <span className="repair-section-number">01</span>
                    <div>
                      <h2 id="repair-reports-title">Báo cáo &amp; hạng mục sửa chữa</h2>
                      <p>Nội dung kiểm định, đề xuất bổ sung và kết quả xử lý theo từng đợt.</p>
                    </div>
                  </div>
                  <div className="repair-section-heading-actions">
                    <span className="repair-section-count">
                      {order.details?.length || 0} hạng mục</span>
                    <button
                      type="button"
                      className="repair-section-collapse-btn"
                      aria-expanded={!isReportSectionCollapsed}
                      aria-controls="repair-reports-content"
                      aria-label={isReportSectionCollapsed ? 'Mở rộng báo cáo' : 'Thu gọn báo cáo'}
                      title={isReportSectionCollapsed ? 'Mở rộng' : 'Thu gọn'}
                      onClick={() => setIsReportSectionCollapsed((current) => !current)}
                    >
                      <ChevronDown
                        className={isReportSectionCollapsed ? '' : 'is-expanded'}
                        size={15}
                      />
                    </button>
                  </div>
                </div>

                {!isReportSectionCollapsed &&
                  (!order.details?.length ? (
                    <div className="repair-empty-state">Chưa có hạng mục sửa chữa nào được cập nhật.</div>
                  ) : (
                    <div
                      className="repair-work-list"
                      id="repair-reports-content"
                    >
                      {order.details.map((detail, index) => {
                        const detailParts = partsByDetail[String(detail.repairDetailId)] || [];
                        const isActiveDetail =
                          activeDetail && detail.repairDetailId === activeDetail.repairDetailId;
                        const isLatestReport =
                          Number(detail.repairDetailId) === Number(latestDetailId);
                        const rejectedByOwner =
                          detail.status === 'REJECTED' ||
                          Boolean(inspectionRequestHistory.rejectionReasons[index]) ||
                          (isActiveDetail &&
                            order.status === 'INSPECTING' &&
                            String(order.notes || '').includes(
                              '[Owner từ chối báo cáo không thể sửa]',
                            ));
                        const alreadyInspected =
                          rejectedByOwner ||
                          detail.status === 'COMPLETED' ||
                          detail.status === 'PENDING_REVIEW' ||
                          (!isActiveDetail && detail.status === 'PENDING') ||
                          (isActiveDetail && order.status === 'PENDING_REVIEW') ||
                          (isLatestReport && order.status === 'UNREPAIRABLE');
                        const requestNote = getInspectionRequestForDetail(detail, index);
                        const materialsIssued =
                          detail.status === 'APPROVED' &&
                          (repairMaterials.some(
                            (material) =>
                              Number(material.repairDetailId) === Number(detail.repairDetailId),
                          ) ||
                            (isLatestReport &&
                              order.isMaterialsIssued &&
                              detailParts.some((part) => part.sparePartId != null)));
                        const reportStatus =
                          index > 0 && detail.status === 'APPROVED'
                            ? 'REPORT_SUBMITTED'
                            : detail.status;
                        const displayedDetailStatus = rejectedByOwner
                          ? 'Đã từ chối (Yêu cầu kiểm định lại)'
                          : alreadyInspected
                            ? 'Đã kiểm định'
                            : materialsIssued
                              ? 'Đã xuất LK'
                              : STATUS_LABELS[reportStatus] || reportStatus;
                        return (
                          <article
                            className={`repair-work-card ${isLatestReport ? 'is-latest' : 'is-historical'}`}
                            key={detail.repairDetailId}
                          >
                            <div className="repair-work-index">Đợt {index + 1}</div>
                            <div className="repair-work-content">
                              <div className="repair-work-header">
                                <div>
                                  <span
                                    style={
                                      detail.repairType?.toLowerCase().includes('không thể sửa')
                                        ? { color: '#dc2626', fontWeight: 'bold' }
                                        : {}
                                    }
                                  >
                                    {formatRepairType(detail.repairType)}
                                  </span>
                                  {rejectedByOwner ? (
                                    <span
                                      style={{
                                        fontSize: '11px',
                                        background: '#fee2e2',
                                        color: '#b91c1c',
                                        padding: '2px 8px',
                                        borderRadius: '4px',
                                        fontWeight: 'bold',
                                        marginLeft: 8,
                                      }}
                                    >
                                    Đã từ chối (Yêu cầu kiểm định lại)
                                  </span>
                                  ) : isLatestReport ? (
                                    <span
                                      style={{
                                        fontSize: '11px',
                                        background: '#dbeafe',
                                        color: '#1d4ed8',
                                        padding: '2px 8px',
                                        borderRadius: '4px',
                                        fontWeight: 'bold',
                                        marginLeft: 8,
                                      }}
                                    >
                                    Mới nhất
                                  </span>
                                  ) : (
                                    detailParts.length === 0 && (
                                      <span
                                        style={{
                                          fontSize: '11px',
                                          background: '#ecfdf5',
                                          color: '#047857',
                                          padding: '2px 8px',
                                          borderRadius: '4px',
                                          fontWeight: 'bold',
                                          marginLeft: 8,
                                        }}
                                      >
                                    ✓ Lần trước
                                  </span>
                                    )
                                  )}
                                  <div className="repair-work-report-time">
                                    <CalendarDays
                                      size={13}
                                      aria-hidden="true"
                                    />
                                    <span>Thời gian báo cáo: {formatDate(detail.createdAt || detail.updatedAt)}
                                    </span>
                                  </div>
                                </div>
                                <span
                                  className={`repair-work-status repair-work-status-${materialsIssued && !alreadyInspected ? 'issued' : reportStatus?.toLowerCase()}`}
                                >
                                  {displayedDetailStatus}
                                </span>
                              </div>
                              {requestNote && (
                                <div className="repair-report-message repair-report-message-owner">
                                  <strong>
                                    {index === 0
                                      ? 'Yêu cầu kiểm định ban đầu'
                                      : 'Yêu cầu sửa lại của Owner'}
                                  </strong>
                                  <p>{requestNote}</p>
                                </div>
                              )}
                              <div className="repair-report-message repair-report-message-technician">
                                <strong>Báo cáo của KTV</strong>
                                <p>{detail.description || 'Chưa có nội dung báo cáo.'}</p>
                              </div>
                              <div className="repair-work-parts">
                                <strong>
                                  <Package size={15} /> Phụ tùng sử dụng ({detailParts.length})</strong>
                                {detailParts.length ? (
                                  detailParts.map((part) => {
                                    const isHistoricalPart =
                                      activeDetail &&
                                      part.repairDetailId !== activeDetail.repairDetailId;
                                    const stockInfo = isHistoricalPart
                                      ? { isShortage: false, text: 'Đã cấp ở lần trước' }
                                      : getStockStatus(part);
                                    const matchingLines = displayedPartLines.filter(
                                      (l) => l.partId === part.repairPartId,
                                    );
                                    const partTotal =
                                      matchingLines.length > 0
                                        ? matchingLines.reduce(
                                            (s, l) => s + Number(l.totalCost || 0),
                                            0,
                                          )
                                        : Number(part.totalCost) || 0;
                                    let formulaText = '';
                                    if (matchingLines.length > 0) {
                                      formulaText = matchingLines
                                        .map(
                                          (l) =>
                                            `${Math.max(0, Number(l.quantity) || 0).toLocaleString('vi-VN')} × ${formatCurrency(l.unitCost)}`,
                                        )
                                        .join(' + ');
                                    } else {
                                      formulaText = `${Number(part.quantity).toLocaleString('vi-VN')} × ${formatCurrency(matchingLines[0]?.unitCost ?? part.unitCost)}`;
                                    }

                                    return (
                                      <div
                                        className="repair-inline-part"
                                        key={part.repairPartId}
                                      >
                                        <span>
                                          {part.partName}
                                          {isHistoricalPart ? (
                                            <span
                                              style={{
                                                fontSize: '0.85em',
                                                color: '#047857',
                                                marginLeft: 6,
                                              }}
                                            >
                                          (Đã cấp ở lần trước)
                                        </span>
                                          ) : stockInfo.isShortage ? (
                                            <span
                                              style={{
                                                fontSize: '0.85em',
                                                color: '#dc2626',
                                                fontWeight: 'bold',
                                                marginLeft: 6,
                                              }}
                                            >
                                          (Tồn: {stockInfo.stock} - Thiếu {stockInfo.deficit})
                                        </span>
                                          ) : (
                                            <span
                                              style={{
                                                fontSize: '0.85em',
                                                color: '#047857',
                                                marginLeft: 6,
                                              }}
                                            >
                                          (Tồn: {stockInfo.stock ?? '—'})
                                        </span>
                                          )}
                                        </span>
                                        <span>{formulaText}</span>
                                        <strong>{formatCurrency(partTotal)}</strong>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p>Không sử dụng phụ tùng thay thế.</p>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ))}
              </section>

              {/* ================= PHIẾU XUẤT KHO LINH KIỆN (PICKING SLIP) ================= */}
              {allPickingSlips.some((s) => s.items && s.items.length > 0) && (
                <details
                  className="repair-detail-section repair-picking-disclosure"
                  id="repair-picking"
                >
                  <summary>
                    <span className="repair-section-number">02</span>
                    <div>
                      <strong>Phiếu xuất &amp; lịch sử cấp linh kiện</strong>
                      <p>Xem thùng, vị trí lấy hàng và số lượng theo từng đợt.</p>
                    </div>
                    <span className="repair-disclosure-count">{allPickingSlips.length} phiếu</span>
                    <span
                      className="repair-disclosure-toggle"
                      aria-hidden="true"
                    >
                      <ChevronDown size={15} />
                    </span>
                  </summary>
                  {allPickingSlips.length > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        marginBottom: '14px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedRoundFilter('ALL')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: selectedRoundFilter === 'ALL' ? 'bold' : '500',
                          background: selectedRoundFilter === 'ALL' ? '#7c3aed' : '#f1f5f9',
                          color: selectedRoundFilter === 'ALL' ? '#ffffff' : '#334155',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        📋 Tất cả các đợt ({allPickingSlips.length})
                      </button>
                      {allPickingSlips.map((slip) => (
                        <button
                          key={slip.repairDetailId || slip.roundNumber}
                          type="button"
                          onClick={() => setSelectedRoundFilter(slip.repairDetailId)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight:
                              selectedRoundFilter === slip.repairDetailId ? 'bold' : '500',
                            background:
                              selectedRoundFilter === slip.repairDetailId ? '#7c3aed' : '#f1f5f9',
                            color:
                              selectedRoundFilter === slip.repairDetailId ? '#ffffff' : '#334155',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          📦 Đợt {slip.roundNumber} {slip.isCurrentActive ? '(Đợt hiện tại)' : ''} · {slip.totalQty} cái
                          {slip.totalReturned > 0 && ` (Hoàn ${slip.totalReturned})`}
                        </button>
                      ))}
                    </div>
                  )}

                  {visiblePickingSlips
                    .filter((s) => s.items && s.items.length > 0)
                    .map((slip) => (
                      <section
                        key={slip.repairDetailId || slip.roundNumber}
                        className="repair-picking-slip-card"
                        style={{ marginBottom: visiblePickingSlips.length > 1 ? '20px' : '0' }}
                      >
                        <div className="repair-picking-header">
                          <div className="repair-picking-title-area">
                            <div className="repair-picking-icon-box">
                              <Package size={24} />
                            </div>
                            <div>
                              <h3>Phiếu Xuất Kho Linh Kiện #{slip.slipCode}</h3>
                              <p>Chỉ dẫn lấy linh kiện sửa chữa cho đàn (Serial: <strong>
                                  {order.serialNumber ||
                                    order.inventoryNumber ||
                                    `#${order.instrumentId}`}
                                </strong>)</p>
                            </div>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              flexWrap: 'wrap',
                            }}
                          >
                            {slip.isCurrentActive && allPickingSlips.length > 1 && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  background: '#dbeafe',
                                  color: '#1d4ed8',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                }}
                              >
                              📌 Đợt hiện tại
                            </span>
                            )}
                            <span
                              className={`repair-picking-badge ${slip.isPicked ? 'repair-picking-badge-completed' : 'repair-picking-badge-pending'}`}
                            >
                              {slip.isPicked
                                ? '🟢 Đã lấy linh kiện'
                                : '🟡 Chờ kỹ thuật viên lấy hàng'}
                            </span>
                            {slip.totalReturned > 0 && (
                              <span
                                className="repair-picking-badge"
                                style={{
                                  background: '#ecfdf5',
                                  color: '#047857',
                                  border: '1px solid #a7f3d0',
                                }}
                              >
                              ↩ Đã hoàn trả {slip.totalReturned} linh kiện về kho
                            </span>
                            )}
                            <button
                              type="button"
                              onClick={() => window.print()}
                              className="repair-btn-secondary"
                              style={{
                                padding: '6px 12px',
                                fontSize: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Printer size={14} /> In phiếu
                          </button>
                          </div>
                        </div>

                        <div className="repair-picking-meta-row">
                          <div>
                            <span>Ngày tạo phiếu:</span> <strong>{formatDate(slip.createdAt)}</strong>
                          </div>
                          <div>
                            <span>Kỹ thuật viên phụ trách:</span> <strong>{order.technicianUsername || 'Chưa phân công'}</strong>
                          </div>
                          <div>
                            <span>Tổng số vị trí nhặt hàng:</span> <strong>{slip.items.length} thùng/kệ</strong>
                          </div>
                          {slip.totalReturned > 0 && (
                            <div>
                              <span>Linh kiện đã hoàn trả:</span> <strong style={{ color: '#047857' }}>{slip.totalReturned} cái</strong>
                            </div>
                          )}
                        </div>

                        <div className="repair-parts-table-wrap">
                          <table
                            className="repair-parts-table"
                            role="table"
                            aria-label="Linh kiện trên phiếu xuất"
                          >
                            <thead role="rowgroup">
                              <tr role="row">
                                <th style={{ width: '40px' }}>STT</th>
                                <th>Linh Kiện</th>
                                <th>Mã Phụ Tùng</th>
                                <th>Số Lượng Xuất</th>
                                <th>Thực Dùng</th>
                                <th>Hoàn Kho</th>
                                <th>Mã Thùng</th>
                                <th>Vị Trí Kệ Kho</th>
                                <th>Chỉ Dẫn &amp; Trạng Thái</th>
                              </tr>
                            </thead>
                            <tbody role="rowgroup">
                              {(() => {
                                const slipMaterials = repairMaterials.filter(
                                  (material) =>
                                    Number(material.repairDetailId) === Number(slip.repairDetailId),
                                );
                                const slipUsedAllocIds = new Set();
                                return (slip.items || []).map((item, idx) => {
                                  const mat = findMatchingMaterial(
                                    item,
                                    slipMaterials,
                                    slipUsedAllocIds,
                                  );
                                  const partCodeDisplay =
                                    item.partCode ||
                                    (sparePartsDb || []).find(
                                      (s) =>
                                        (item.sparePartId &&
                                          Number(s.sparePartId) === Number(item.sparePartId)) ||
                                        (s.partName &&
                                          item.partName &&
                                          s.partName.trim().toLowerCase() ===
                                            item.partName.trim().toLowerCase()),
                                    )?.partCode ||
                                    '—';
                                  const issuedQty = Number(item.pickedQty ?? item.quantity) || 0;
                                  const hasReport =
                                    mat?.usedQuantity != null || item.usedQuantity != null;
                                  const usedQty =
                                    mat?.usedQuantity != null
                                      ? Number(mat.usedQuantity)
                                      : item.usedQuantity;
                                  const returnedQty =
                                    mat?.returnedQuantity != null
                                      ? Number(mat.returnedQuantity)
                                      : item.returnedQuantity || 0;
                                  const locationLabel = formatPickingLocationLabel(
                                    item.locationCode,
                                    item.locationFull,
                                    item.locationName,
                                  );

                                  return (
                                    <tr
                                      role="row"
                                      key={idx}
                                    >
                                      <td
                                        role="cell"
                                        data-label="STT"
                                      >
                                        {idx + 1}
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Linh kiện"
                                      >
                                        <strong>{item.partName}</strong>
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Mã phụ tùng"
                                      >
                                        <strong
                                          style={{ color: '#475569', letterSpacing: '0.5px' }}
                                        >
                                          {partCodeDisplay}
                                        </strong>
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Số lượng xuất"
                                      >
                                        <strong style={{ color: '#334155' }}>
                                          {issuedQty} cái</strong>
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Thực dùng"
                                      >
                                        {hasReport ? (
                                          <strong
                                            style={{ color: usedQty > 0 ? '#1d4ed8' : '#64748b' }}
                                          >
                                            {usedQty} cái
                                        </strong>
                                        ) : (
                                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>Chưa chốt</span>
                                        )}
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Hoàn kho"
                                      >
                                        {returnedQty > 0 ? (
                                          <span
                                            style={{
                                              background: '#ecfdf5',
                                              color: '#047857',
                                              padding: '2px 8px',
                                              borderRadius: '6px',
                                              fontSize: '11.5px',
                                              fontWeight: 700,
                                              border: '1px solid #a7f3d0',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '3px',
                                            }}
                                          >
                                          ↩ {returnedQty} cái
                                        </span>
                                        ) : hasReport ? (
                                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>0</span>
                                        ) : (
                                          <span style={{ color: '#cbd5e1', fontSize: '12px' }}>—</span>
                                        )}
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Mã thùng"
                                      >
                                        <span className="repair-box-chip">
                                        📦 {item.containerName || 'Kệ chung'}
                                        </span>
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Vị trí kệ kho"
                                      >
                                        <strong>{locationLabel}</strong>
                                      </td>
                                      <td
                                        role="cell"
                                        data-label="Chỉ dẫn & trạng thái"
                                      >
                                        {returnedQty > 0 && usedQty === 0 ? (
                                          <span
                                            className="repair-deplete-badge"
                                            style={{
                                              background: '#ecfdf5',
                                              color: '#047857',
                                              border: '1px solid #a7f3d0',
                                            }}
                                          >
                                          ✓ Đã hoàn trả kho 100%
                                        </span>
                                        ) : returnedQty > 0 ? (
                                          <span
                                            className="repair-deplete-badge"
                                            style={{
                                              background: '#ecfdf5',
                                              color: '#047857',
                                              border: '1px solid #a7f3d0',
                                            }}
                                          >
                                          ✓ Hoàn {returnedQty} · Dùng {usedQty}
                                          </span>
                                        ) : item.isDepleted ? (
                                          <span className="repair-deplete-badge repair-deplete-badge-full">
                                          ✓ Dùng hết trọn thùng (100%)
                                        </span>
                                        ) : item.containerName &&
                                          item.containerName !== 'Kệ lưu trữ chung' ? (
                                          <span className="repair-deplete-badge repair-deplete-badge-partial">
                                            {item.note ||
                                              `Lấy ${issuedQty}/${item.boxTotalQty || issuedQty}`}
                                          </span>
                                        ) : (
                                          <span className="repair-deplete-badge repair-deplete-badge-rack">
                                            {item.note || 'Lấy từ kệ lưu trữ'}
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                });
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    ))}
                </details>
              )}

              <section
                className="repair-detail-section"
                id="repair-costs"
                aria-labelledby="repair-costs-title"
              >
                <div className="repair-section-heading">
                  <div>
                    <span className="repair-section-number">03</span>
                    <div>
                      <h2 id="repair-costs-title">Tổng hợp chi phí</h2>
                      <p>Đối chiếu giá nhập và chi phí linh kiện của đơn sửa chữa.</p>
                    </div>
                  </div>
                </div>
                <div className="repair-cost-summary">
                  <div>
                    <span>Giá nhập đàn</span>
                    <strong>{formatCurrency(cost?.purchasePrice)}</strong>
                  </div>
                  <div>
                    <span>Chi phí phụ tùng đơn này</span>
                    <strong>{formatCurrency(effectivePartsCost)}</strong>
                  </div>
                  <div className="repair-cost-total">
                    <span>
                      {order.status === 'COMPLETED'
                        ? 'Giá trị đàn sau sửa chữa'
                        : 'Giá dự kiến sau sửa chữa'}
                    </span>
                    <strong>{formatCurrency(displayedCostAfterRepair)}</strong>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* ================= MODAL CẢNH BÁO THIẾU TỒN KHO KHI DUYỆT ================= */}
          {showWarningModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card">
                <div className="repair-modal-header">
                  <h3 style={{ color: '#dc2626' }}>
                    <AlertTriangle
                      size={22}
                      color="#dc2626"
                    />
                    Cảnh Báo Thiếu Tồn Kho Phụ Tùng
                  </h3>
                  <button
                    type="button"
                    className="repair-modal-close-btn"
                    onClick={() => setShowWarningModal(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ marginTop: 0 }}>
                    Danh sách phụ tùng thay thế trong đơn này có <strong>{partsStockCheck.shortages.length}</strong> linh kiện vượt quá số lượng tồn kho hiện tại:
                  </p>
                  <div className="repair-shortage-table-list">
                    {partsStockCheck.shortages.map((item) => (
                      <div
                        key={item.partName}
                        className="repair-shortage-item"
                      >
                        <div>
                          <strong>{item.partName}</strong>
                          {item.partCode && (
                            <span style={{ marginLeft: 6, fontSize: 11, color: '#666' }}>({item.partCode})</span>
                          )}
                        </div>
                        <span>
                          Cần: {item.required} · Tồn kho: {item.stock} <b style={{ color: '#dc2626' }}>(Thiếu: {item.deficit})</b>
                        </span>
                      </div>
                    ))}
                  </div>
                  <p
                    style={{
                      marginBottom: 0,
                      color: '#b91c1c',
                      fontSize: '13px',
                      background: '#fff5f5',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #fed7d7',
                    }}
                  >
                    Lưu ý: Nếu vẫn duyệt báo cáo kiểm định, kỹ thuật viên có thể sẽ phải chờ nhập thêm linh kiện mới có thể hoàn tất việc sửa chữa. Bạn có chắc chắn muốn tiếp tục duyệt không?
                  </p>
                </div>
                <div className="repair-modal-footer">
                  <button
                    type="button"
                    className="repair-btn-secondary back-action-button"
                    onClick={() => setShowWarningModal(false)}
                    disabled={submitting}
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    className="repair-btn-primary"
                    style={{ background: '#d97706' }}
                    onClick={executeApproveInspection}
                    disabled={submitting}
                  >
                    {submitting ? 'Đang xử lý...' : 'Vẫn tiếp tục duyệt'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL XÁC NHẬN DUYỆT (KHI ĐỦ TỒN KHO) ================= */}
          {showApproveModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card">
                <div className="repair-modal-header">
                  <h3 style={{ color: '#059669' }}>
                    <CheckCircle
                      size={22}
                      color="#059669"
                    />
                    Xác Nhận Duyệt Kiểm Định
                  </h3>
                  <button
                    type="button"
                    className="repair-modal-close-btn"
                    onClick={() => setShowApproveModal(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ margin: 0 }}>
                    Xác nhận duyệt báo cáo kiểm định cho đơn sửa chữa #{order.repairOrderId}? Hệ thống sẽ chuyển trạng thái đơn sang <strong>ĐÃ DUYỆT</strong> để kỹ thuật viên bắt đầu tiến hành sửa chữa.
                  </p>
                </div>
                <div className="repair-modal-footer">
                  <button
                    type="button"
                    className="repair-btn-secondary"
                    onClick={() => setShowApproveModal(false)}
                    disabled={submitting}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    className="repair-btn-primary"
                    style={{ background: '#10b981' }}
                    onClick={executeApproveInspection}
                    disabled={submitting}
                  >
                    {submitting ? 'Đang duyệt...' : 'Xác nhận duyệt'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL CHỈ ĐỊNH VỊ TRÍ XUẤT KHO LINH KIỆN ================= */}
          {showLocationModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card repair-modal-wide">
                <div className="repair-modal-header">
                  <h3
                    style={{ color: '#047857', display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <Package
                      size={22}
                      color="#059669"
                    />
                    Duyệt Báo Cáo & Chỉ Định Vị Trí Xuất Kho Linh Kiện
                  </h3>
                  <button
                    type="button"
                    className="repair-modal-close-btn"
                    onClick={() => setShowLocationModal(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ marginTop: 0, fontSize: '13px', color: '#475569' }}>
                    Hệ thống tự động phân bổ theo nguyên tắc: <strong>Ưu tiên dùng hết từng thùng một (Deplete-Box First)</strong> để giải phóng thùng và tránh tồn dư phân tán. Bạn có thể kiểm tra hoặc điều chỉnh vị trí xuất kho trước khi tạo đơn xuất:
                  </p>

                  {hasStockShortage && (
                    <div
                      style={{
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        marginBottom: '14px',
                        fontSize: '13px',
                        color: '#b91c1c',
                      }}
                    >
                      <strong
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '14px',
                          marginBottom: '4px',
                        }}
                      >
                        <AlertTriangle size={17} /> Không thể duyệt: Thiếu linh kiện trong kho!
                      </strong>
                      Tồn kho hiện tại không đủ để đáp ứng toàn bộ linh kiện yêu cầu sửa chữa. Vui lòng nhập bổ sung linh kiện vào kho trước khi thực hiện duyệt đơn.
                    </div>
                  )}

                  {!hasStockShortage && hasIncompleteAllocation && (
                    <div
                      className="repair-allocation-warning"
                      role="alert"
                    >
                      <strong>
                        <AlertTriangle size={17} /> Chưa hoàn tất phân bổ linh kiện</strong>
                      Kho vẫn đủ hàng. Vui lòng điều chỉnh số lượng lấy từ các thùng để khớp đủ số lượng KTV đề xuất trước khi duyệt.
                    </div>
                  )}

                  <div className="repair-allocation-list">
                    {allocatedParts.map((partItem, pIdx) => {
                      const summary = getAllocationSummary(partItem);
                      const hasStockDeficit = summary.stockDeficit > 0;
                      const needsAllocation = summary.missing > 0 || summary.excess > 0;
                      return (
                        <div
                          key={partItem.partName}
                          className={`repair-alloc-part-card ${hasStockDeficit ? 'has-shortage' : needsAllocation ? 'needs-allocation' : ''}`}
                        >
                          <div className="repair-alloc-part-header">
                            <div className="repair-alloc-part-identity">
                              <span className="repair-alloc-part-icon">
                                <Package size={18} />
                              </span>
                              <div>
                                <h4>{partItem.partName}</h4>
                                {partItem.partCode && <code>{partItem.partCode}</code>}
                              </div>
                            </div>
                            <div className="repair-alloc-stats">
                              <span>
                                <small>KTV đề xuất</small>
                                <strong>{partItem.requiredQty}</strong>
                              </span>
                              <span>
                                <small>Đã phân bổ</small>
                                <strong>{summary.allocated}</strong>
                              </span>
                              <span>
                                <small>Tồn kho</small>
                                <strong>{partItem.stockQuantity}</strong>
                              </span>
                              <span
                                className={
                                  hasStockDeficit
                                    ? 'is-shortage'
                                    : needsAllocation
                                      ? 'is-unallocated'
                                      : 'is-enough'
                                }
                              >
                                <small>Trạng thái</small>
                                <strong>
                                  {hasStockDeficit
                                    ? `Thiếu tồn kho ${summary.stockDeficit}`
                                    : summary.missing > 0
                                      ? `Chưa phân bổ đủ ${summary.missing}`
                                      : summary.excess > 0
                                        ? `Phân bổ vượt ${summary.excess}`
                                        : 'Đã phân bổ đủ'}
                                </strong>
                              </span>
                            </div>
                          </div>

                          <div className="repair-alloc-table-wrap">
                            <table className="repair-alloc-sub-table">
                              <thead>
                                <tr>
                                  <th>Mã Thùng (Container)</th>
                                  <th>Vị Trí Kệ Kho</th>
                                  <th style={{ width: '90px' }}>Số Lượng</th>
                                  <th>Quy Cách Nhặt</th>
                                </tr>
                              </thead>
                              <tbody>
                                {partItem.allocations.map((alloc, aIdx) => {
                                  if (alloc.isShortage) {
                                    return (
                                      <tr
                                        key={alloc.allocationId || `shortage-${aIdx}`}
                                        style={{
                                          background: hasStockDeficit ? '#fef2f2' : '#fffbeb',
                                        }}
                                      >
                                        <td>
                                          <span className="repair-box-chip repair-box-chip-shortage">
                                            <AlertTriangle size={13} /> {hasStockDeficit ? 'Thiếu tồn kho' : 'Chưa phân bổ đủ'}
                                          </span>
                                        </td>
                                        <td>
                                          <span style={{ color: '#64748b', fontStyle: 'italic' }}>
                                            {hasStockDeficit
                                              ? 'Kho chưa đủ số lượng yêu cầu'
                                              : 'Chưa chọn đủ số lượng từ thùng'}
                                          </span>
                                        </td>
                                        <td>
                                          <span
                                            style={{
                                              color: hasStockDeficit ? '#dc2626' : '#92400e',
                                              fontWeight: 'bold',
                                              fontSize: '13px',
                                              display: 'inline-block',
                                              padding: '4px 6px',
                                            }}
                                          >
                                            {alloc.pickedQty}
                                          </span>
                                        </td>
                                        <td>
                                          <span className="repair-deplete-badge repair-deplete-badge-shortage">
                                            {hasStockDeficit
                                              ? `Còn thiếu tồn kho ${summary.stockDeficit} cái`
                                              : `Cần phân bổ thêm ${alloc.pickedQty} cái`}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  }

                                  const dropdownKey = `${pIdx}-${aIdx}`;
                                  const isDropdownOpen = openDropdownId === dropdownKey;

                                  return (
                                    <tr key={alloc.allocationId || aIdx}>
                                      <td>
                                        <div className="repair-box-picker-wrap">
                                          <button
                                            type="button"
                                            className="repair-box-chip repair-box-chip-clickable"
                                            onClick={(event) => {
                                              if (isDropdownOpen) {
                                                setOpenDropdownId(null);
                                                setBoxPopoverPosition(null);
                                                return;
                                              }
                                              const rect =
                                                event.currentTarget.getBoundingClientRect();
                                              const width = Math.min(380, window.innerWidth - 16);
                                              const estimatedHeight = 280;
                                              const openUpward =
                                                window.innerHeight - rect.bottom <
                                                  estimatedHeight && rect.top > estimatedHeight;
                                              setBoxPopoverPosition({
                                                left: Math.max(
                                                  8,
                                                  Math.min(
                                                    rect.left,
                                                    window.innerWidth - width - 8,
                                                  ),
                                                ),
                                                top: openUpward
                                                  ? Math.max(8, rect.top - estimatedHeight - 4)
                                                  : rect.bottom + 4,
                                                width,
                                              });
                                              setOpenDropdownId(dropdownKey);
                                            }}
                                            title="Nhấp để hiển thị danh sách thùng / vị trí kệ khác"
                                          >
                                        📦 {alloc.boxCode ||
                                              alloc.containerName ||
                                              'Chưa chọn thùng'}
                                            {alloc.boxTotalQty != null && (
                                              <span className="repair-box-stock">Tồn: {alloc.boxTotalQty}
                                              </span>
                                            )}
                                            <ChevronDown
                                              size={13}
                                              className="repair-box-chip-arrow"
                                            />
                                          </button>

                                          {isDropdownOpen &&
                                            boxPopoverPosition &&
                                            createPortal(
                                              <div
                                                className="repair-box-popover"
                                                style={boxPopoverPosition}
                                              >
                                                <div className="repair-box-popover-header">
                                                  <span>Chọn thùng / kệ xuất kho:</span>
                                                  <button
                                                    type="button"
                                                    className="repair-box-popover-close"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setOpenDropdownId(null);
                                                      setBoxPopoverPosition(null);
                                                    }}
                                                  >
                                                    <X size={12} />
                                                  </button>
                                                </div>
                                                <div className="repair-box-popover-list">
                                                  {(partItem.candidateOptions || []).map((opt) => {
                                                    const isCurrentSelected = opt.boxId
                                                      ? opt.boxId === alloc.boxId
                                                      : opt.containerName === alloc.containerName &&
                                                        opt.locationId === alloc.locationId;
                                                    const optCost = Number(opt.unitCost) || 0;
                                                    return (
                                                      <button
                                                        type="button"
                                                        key={
                                                          opt.boxId ||
                                                          `${opt.locationId}_${opt.containerName}`
                                                        }
                                                        className={`repair-box-popover-item ${isCurrentSelected ? 'active' : ''}`}
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleContainerChange(
                                                            pIdx,
                                                            aIdx,
                                                            opt.containerName,
                                                            opt.boxId,
                                                          );
                                                          setOpenDropdownId(null);
                                                          setBoxPopoverPosition(null);
                                                        }}
                                                      >
                                                        <div className="repair-box-popover-item-main">
                                                          <strong>📦 {opt.boxCode || opt.containerName}
                                                          </strong>
                                                          {isCurrentSelected && (
                                                            <span className="repair-badge-current">Đang chọn</span>
                                                          )}
                                                        </div>
                                                        <div className="repair-box-popover-item-sub">
                                                          <span>Kệ: <strong style={{ color: '#047857' }}>
                                                              {opt.locationCode || 'Chưa gán'}
                                                            </strong>
                                                          </span>
                                                          <span>Tồn: <strong>{opt.quantity}</strong> cái</span>
                                                          <span
                                                            style={{
                                                              color:
                                                                optCost === 0
                                                                  ? '#047857'
                                                                  : '#1e293b',
                                                              fontWeight: 600,
                                                            }}
                                                          >
                                                            {optCost === 0
                                                              ? '0 ₫ (Ngoài PO)'
                                                              : formatCurrency(optCost)}
                                                          </span>
                                                        </div>
                                                      </button>
                                                    );
                                                  })}
                                                  {(!partItem.candidateOptions ||
                                                    partItem.candidateOptions.length === 0) && (
                                                    <div className="repair-box-popover-empty">
                                                Không có thùng nào khả dụng trong kho.
                                              </div>
                                                  )}
                                                </div>
                                              </div>,
                                              document.body,
                                            )}
                                        </div>
                                      </td>
                                      <td>
                                        <div>
                                          <span style={{ fontWeight: 600, color: '#047857' }}>
                                            {getStorageLocationLabel(alloc)}
                                          </span>
                                        </div>
                                      </td>
                                      <td>
                                        <input
                                          type="number"
                                          min="1"
                                          max={alloc.boxTotalQty || undefined}
                                          value={alloc.pickedQty}
                                          onChange={(e) =>
                                            handlePickedQtyChange(pIdx, aIdx, e.target.value)
                                          }
                                          style={{
                                            width: '65px',
                                            padding: '4px 6px',
                                            borderRadius: '4px',
                                            border: '1px solid #cbd5e1',
                                            textAlign: 'center',
                                          }}
                                        />
                                      </td>
                                      <td>
                                        {alloc.isDepleted ? (
                                          <span className="repair-deplete-badge repair-deplete-badge-full">
                                        ✓ Dùng hết trọn thùng (100%)
                                      </span>
                                        ) : (
                                          <span className="repair-deplete-badge repair-deplete-badge-partial">
                                            {alloc.note ||
                                              `Lấy ${alloc.pickedQty}/${alloc.boxTotalQty || alloc.pickedQty}`}
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    style={{
                      marginTop: '16px',
                      background: '#ecfdf5',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: '1px solid #a7f3d0',
                      fontSize: '13px',
                      color: '#065f46',
                    }}
                  >
                    Hệ thống sẽ tự động tạo đơn xuất kho mã <strong>XK-LK-{order.repairOrderId}</strong> với các vị trí trên để kỹ thuật viên biết chính xác kệ và thùng cần lấy.
                  </div>
                </div>
                <div className="repair-modal-footer">
                  <button
                    type="button"
                    className="repair-btn-secondary"
                    onClick={() => setShowLocationModal(false)}
                    disabled={submitting}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    className="repair-btn-primary"
                    style={{
                      background:
                        hasStockShortage || hasIncompleteAllocation ? '#94a3b8' : '#059669',
                      borderColor:
                        hasStockShortage || hasIncompleteAllocation ? '#94a3b8' : '#059669',
                      color: '#ffffff',
                      cursor:
                        hasStockShortage || hasIncompleteAllocation ? 'not-allowed' : 'pointer',
                    }}
                    onClick={executeApproveInspectionWithLocations}
                    disabled={submitting || hasStockShortage || hasIncompleteAllocation}
                  >
                    {submitting
                      ? 'Đang tạo phiếu xuất kho...'
                      : hasStockShortage
                        ? 'Không thể duyệt (Thiếu linh kiện tồn kho)'
                        : hasIncompleteAllocation
                          ? 'Chưa phân bổ đúng số lượng'
                          : 'Xác nhận duyệt & Tạo phiếu xuất kho linh kiện'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {showHistory && canViewHistory && order && (
            <RepairHistoryModal
              repairOrderId={order.repairOrderId}
              onClose={() => setShowHistory(false)}
            />
          )}
        </div>
      </main>
    </div>
  );
}
