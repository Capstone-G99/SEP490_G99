import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import RepairMaterialLedger from '../../components/repairs/RepairMaterialLedger';
import RepairMaterialPickList from '../../components/repairs/RepairMaterialPickList';
import { technicianWarrantyRequests, WarrantyTechnicianTasks } from '../../components/repairs/WarrantyWorkflow';
import Pagination from '../../components/common/Pagination';
import { onSiteRepairTasks } from '../../utils/onSiteRepairHistory';
import WarehouseLocationMapDialog from '../../components/admin/WarehouseLocationMapDialog';
import {
  Wrench,
  ShieldCheck,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Package,
  Plus,
  Trash2,
  FileText,
  X,
  User,
  Calendar,
  Layers,
  ArrowRight,
  Truck,
  Phone,
  MapPin,
  ExternalLink,
  RotateCcw,
  ClipboardCheck,
  ChevronDown,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import MobileSelect from '../../components/common/MobileSelect';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import repairService from '../../api/repairService';
import outboundOrderService from '../../api/outboundOrderService';
import instrumentService from '../../api/instrumentService';
import sparePartService from '../../api/sparePartService';
import sparePartPurchaseService from '../../api/sparePartPurchaseService';
import repairOutboundService from '../../api/repairOutboundService';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import {
  brandService,
  instrumentModelService,
  warehouseLocationService,
} from '../../api/masterDataService';
import { getCurrentUser } from '../../api/authService';
import {
  parsePickingSlip,
  autoAllocateContainers,
  serverPickingSlip,
  issueMaterialsPayload,
  findMatchingMaterial,
  formatLocationFull,
} from '../../utils/repairPickingHelper';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import { isRepairOverdue, useRepairClock } from '../../utils/repairDeadline';
import RepairDeadlinePanel from '../../components/repairs/RepairDeadlinePanel';
import { getRepairDisplayStatus, hasReworkRequest } from '../../utils/repairDisplayStatus';
import { isLiquidationStorageLocation, storageLocationLabel } from '../../utils/storageLocations';
import { attachedInstrumentIdFromAccessory } from '../../utils/dispatchAccessoryDisplay';
import {
  businessGet,
  businessPost,
  businessPut,
  businessError,
  conditionLabel,
} from '../../api/businessService';
import {
  IssueOnSitePartsModal,
  StaffReportRepairModal,
  OnSiteInstrumentReports,
  isAccessoryReturnLocation,
  ConfirmReturnSurplusPartsModal,
  ReturnInspectionReportModal,
} from '../business/DispatchOrders';
import './RepairTaskStaff.css';
import './RepairTaskMobile.css';

const MOBILE_TASK_FILTER_VIEWPORT = '(max-width: 768px)';

const onSiteFailureItems = (task) => {
  const repair = task?.parsedRepair || {};
  const failedIds = Array.isArray(repair.instrumentReports)
    ? repair.instrumentReports
        .filter((report) => report.repairResult === 'Unrepairable')
        .map((report) => String(report.instrumentId))
    : (repair.instrumentIds || task?.items?.map((item) => item.instrumentId) || []).map(String);
  return (task?.items || []).filter((item) => failedIds.includes(String(item.instrumentId)));
};

const onSiteFailureAccessories = (task) => {
  const failedIds = new Set(onSiteFailureItems(task).map((item) => String(item.instrumentId)));
  return (task?.accessories || []).filter(
    (accessory) =>
      failedIds.has(String(attachedInstrumentIdFromAccessory(accessory))) &&
      !accessory.returnedToStock &&
      Number(accessory.remainingReturnQuantity ?? accessory.quantity) > 0,
  );
};

const STATUS_FILTERS = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ kiểm định' },
  { value: 'NOT_FOUND', label: 'Không tìm thấy' },
  { value: 'INSPECTING', label: 'Đang kiểm định' },
  { value: 'REWORK_REQUESTED', label: 'Yêu cầu sửa lại' },
  { value: 'PENDING_REVIEW', label: 'Chờ xem xét' },
  { value: 'REPORT_SUBMITTED', label: 'Đã gửi báo cáo' },
  { value: 'APPROVED', label: 'Chờ lấy linh kiện' },
  { value: 'IN_PROGRESS', label: 'Đang sửa chữa' },
  { value: 'PENDING_QA', label: 'Chờ QC' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
  { value: 'UNREPAIRABLE', label: 'Không thể sửa chữa' },
  { value: 'RETURN_INSPECTION', label: 'Kiểm tra hàng hoàn' },
];

const formatRepairType = (repairType) => {
  const value = String(repairType || '').trim();
  if (!value) {
    return 'Báo cáo kiểm định';
  }
  if (value.toUpperCase() === 'INSPECTION_PASS') {
    return 'Không cần sửa chữa / tân trang';
  }
  if (value.toUpperCase() === 'REPAIRABLE') {
    return 'Báo cáo có thể sửa chữa';
  }
  if (value.toUpperCase() === 'MATERIAL_SUPPLEMENT') {
    return 'Đề xuất bổ sung linh kiện';
  }
  return value;
};

const formatInstrumentLocation = (location) => {
  if (!location) {
    return 'Chưa xác định vị trí';
  }
  const zone = String(location.zone || '').trim();
  const aisle = String(location.aisle || '').trim();
  const rack = String(location.rack || '').trim();
  const parts = [
    zone,
    aisle && (aisle.toLowerCase().startsWith('dãy') ? aisle : `Dãy ${aisle}`),
    rack && (rack.toLowerCase().startsWith('ô') ? rack : `Ô ${rack}`),
  ].filter(Boolean);
  return (
    parts.join(' - ') || location.locationName || location.locationCode || 'Chưa xác định vị trí'
  );
};

const orderStorageLocation = (order) => ({
  zone: order?.locationZone,
  aisle: order?.locationAisle,
  rack: order?.locationRack,
  locationName: order?.locationName,
  locationCode: order?.locationCode,
});

export default function RepairTaskStaff() {
  const [searchParams] = useSearchParams();
  const isReturnTab = searchParams.get('tab') === 'return_inspection';
  const initialCategory = searchParams.get('type') === 'onsite' ? 'ONSITE' : searchParams.get('type') === 'warranty' ? 'WARRANTY' : 'WORKSHOP';
  const initialOnSiteId =
    searchParams.get('id') && searchParams.get('type') === 'onsite'
      ? Number(searchParams.get('id'))
      : null;
  const initialRepairOrderId = searchParams.get('repairOrderId')
    ? Number(searchParams.get('repairOrderId'))
    : null;
  const initialReturnTaskId =
    isReturnTab || searchParams.get('returnId')
      ? Number(searchParams.get('id') || searchParams.get('returnId'))
      : null;

  const [taskCategory, setTaskCategory] = useState(initialCategory);
  useEffect(() => {
    if (searchParams.get('type') === 'warranty') setTaskCategory('WARRANTY');
    else if (searchParams.get('type') === 'onsite') setTaskCategory('ONSITE');
  }, [searchParams]);
  const [showMobileTaskList, setShowMobileTaskList] = useState(false);
  const [isMobileFilters, setIsMobileFilters] = useState(
    () => window.matchMedia(MOBILE_TASK_FILTER_VIEWPORT).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(MOBILE_TASK_FILTER_VIEWPORT);
    const update = () => setIsMobileFilters(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const workspaceRef = useRef(null);
  const openMobileWorkspace = () => {
    setShowMobileTaskList(false);
    if (window.matchMedia('(max-width: 1024px)').matches) {
      workspaceRef.current?.scrollIntoView({ block: 'start' });
    }
  };
  const [tasks, setTasks] = useState([]);
  const [onSiteTasks, setOnSiteTasks] = useState([]);
  const [warrantyCount, setWarrantyCount] = useState(0);
  const [returnInspectionTasks, setReturnInspectionTasks] = useState([]);
  const [selectedOnSiteId, setSelectedOnSiteId] = useState(initialOnSiteId);
  const [selectedReturnTaskId, setSelectedReturnTaskId] = useState(initialReturnTaskId);
  const [onSiteStatusFilter, setOnSiteStatusFilter] = useState('ALL');
  const [showIssuePartsModal, setShowIssuePartsModal] = useState(false);
  const [showOnSiteReportModal, setShowOnSiteReportModal] = useState(false);
  const [showReturnSurplusModal, setShowReturnSurplusModal] = useState(false);
  const [showInspectionReportModal, setShowInspectionReportModal] = useState(false);
  const [storageMapTarget, setStorageMapTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [taskPage, setTaskPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState(isReturnTab ? 'RETURN_INSPECTION' : 'ALL');
  const [selectedTaskId, setSelectedTaskId] = useState(isReturnTab ? null : initialRepairOrderId);
  const [submitting, setSubmitting] = useState(false);
  const [taskDetails, setTaskDetails] = useState({});
  const [taskParts, setTaskParts] = useState({});
  const [taskMaterials, setTaskMaterials] = useState({});
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [onSiteLiquidationLocation, setOnSiteLiquidationLocation] = useState('');
  const [onSiteAccessoryLocations, setOnSiteAccessoryLocations] = useState({});
  const [materialLocations, setMaterialLocations] = useState(null);

  // Report Modal states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState('REPAIRABLE'); // "REPAIRABLE" | "NO_REPAIR_NEEDED" | "UNREPAIRABLE"
  const [sparePartsDb, setSparePartsDb] = useState([]);
  const [reportNote, setReportNote] = useState('');
  const [reportParts, setReportParts] = useState([]);
  const [selectedRoundFilter, setSelectedRoundFilter] = useState('ALL');

  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.userId ?? currentUser?.id;
  const currentRole = (currentUser?.roleCode || currentUser?.roleName || currentUser?.role || '')
    .trim()
    .toUpperCase();
  const isRepairTechnician = ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(
    currentRole,
  );

  useEffect(() => {
    if (currentRole && !isRepairTechnician) {
      if (['BUSINESS_OWNER', 'OWNER'].includes(currentRole)) {
        navigate('/repair', { replace: true });
      } else if (currentRole === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(currentRole)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(currentRole)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (currentRole === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [currentRole, isRepairTechnician, navigate]);

  const isOwnerOrAdmin =
    ['BUSINESS_OWNER', 'ADMIN'].includes(currentRole) ||
    currentUser?.roleId === 1 ||
    currentUser?.roleId === 2 ||
    currentUser?.roleId === 3;
  const isAdmin = isOwnerOrAdmin;

  const loadTasks = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (!isAdmin) {
        params.technicianId = currentUser?.userId ?? currentUser?.id;
      }
      const [data, allRepairParts] = await Promise.all([
        repairService.getOrders(params),
        repairService.getParts().catch(() => []),
      ]);
      let enrichedTasks = Array.isArray(data) ? data : [];
      const orderIdsWithRequestedParts = new Set(
        (Array.isArray(allRepairParts) ? allRepairParts : [])
          .filter((part) => part.sparePartId != null && Number(part.quantity) > 0)
          .map((part) => Number(part.repairOrderId)),
      );
      enrichedTasks = enrichedTasks.map((task) => ({
        ...task,
        hasRequestedParts: orderIdsWithRequestedParts.has(Number(task.repairOrderId)),
      }));

      setTasks(enrichedTasks);
      window.dispatchEvent(new CustomEvent('repair-task-updated'));
      setSelectedTaskId((current) =>
        enrichedTasks.some((task) => task.repairOrderId === current)
          ? current
          : (enrichedTasks[0]?.repairOrderId ?? null),
      );
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tải danh sách nhiệm vụ.'));
    } finally {
      setLoading(false);
    }
  };

  const loadOnSiteTasks = async (dispatchData = null, notify = true) => {
    try {
      const data = dispatchData ?? (await businessGet('dispatch-orders'));
      if (Array.isArray(data)) {
        const list = data.flatMap(onSiteRepairTasks).filter((d) => {
          if (isAdmin) {
            return true;
          }
          return (
            currentUserId != null &&
            d.parsedRepair?.staffId != null &&
            String(d.parsedRepair.staffId) === String(currentUserId)
          );
        });
        setOnSiteTasks(list);
        if (notify) {
          window.dispatchEvent(new CustomEvent('repair-task-updated'));
        }
        if (list.length > 0 && !selectedOnSiteId) {
          setSelectedOnSiteId(list[0].onSiteTaskKey);
        }
      }
    } catch (err) {
      console.error('Không thể tải danh sách sửa chữa tận nơi:', err);
    }
  };

  const loadReturnInspectionTasks = async (dispatchData = null, notify = true) => {
    try {
      const data = dispatchData ?? (await businessGet('dispatch-orders'));
      if (Array.isArray(data)) {
        const list = data
          .map((d) => {
            let ret = null;
            if (d.directReturn) {
              try {
                ret =
                  typeof d.directReturn === 'string' ? JSON.parse(d.directReturn) : d.directReturn;
              } catch {}
            }
            return ret
              ? {
                  ...d,
                  parsedReturn: ret,
                  items: Array.isArray(ret.inspectionItemIds)
                    ? (d.items || []).filter((item) =>
                        ret.inspectionItemIds.some(
                          (id) => String(id) === String(item.instrumentId),
                        ),
                      )
                    : d.items,
                }
              : null;
          })
          .filter(Boolean)
          .filter((d) => {
            if (
              !['ArrivedAtWarehouse', 'InspectionAssigned', 'Completed', 'Rejected'].includes(
                d.parsedReturn?.status,
              )
            ) {
              return false;
            }
            if (isAdmin) {
              return true;
            }
            return (
              currentUserId != null &&
              d.parsedReturn?.technicianId != null &&
              String(d.parsedReturn.technicianId) === String(currentUserId)
            );
          });
        setReturnInspectionTasks(list);
        if (notify) {
          window.dispatchEvent(new CustomEvent('repair-task-updated'));
        }
        if (
          list.length > 0 &&
          !selectedReturnTaskId &&
          (isReturnTab || statusFilter === 'RETURN_INSPECTION')
        ) {
          setSelectedReturnTaskId(list[0].dispatchOrderId);
        }
      }
    } catch (err) {
      console.error('Không thể tải danh sách kiểm tra sản phẩm hoàn:', err);
    }
  };

  const loadDispatchTasks = async () => {
    try {
      const data = await businessGet('dispatch-orders');
      setWarrantyCount(technicianWarrantyRequests(data, currentUserId).length);
      await Promise.all([loadOnSiteTasks(data, false), loadReturnInspectionTasks(data, false)]);
      window.dispatchEvent(new CustomEvent('repair-task-updated'));
    } catch (err) {
      console.error('Không thể tải danh sách nhiệm vụ giao vận:', err);
    }
  };

  const handleInspectionReportSubmit = async (reportData) => {
    if (!selectedReturnTask) {
      return;
    }
    if (reportData.inspectionResults) {
      await businessPut(`dispatch-orders/${selectedReturnTask.dispatchOrderId}`, {
        revision: selectedReturnTask.revision,
        returnInspectionResults: reportData.inspectionResults,
      });
      await loadReturnInspectionTasks();
      return true;
    }
    setSubmitting(true);
    try {
      const isMatched = reportData.isProductMatched;
      const isRep = reportData.isRepairable;
      const updated = {
        ...selectedReturnTask.parsedReturn,
        status: isMatched ? 'Completed' : 'Rejected',
        isProductMatched: isMatched,
        isRepairable: isRep,
        returnLocationId: reportData.returnLocationId,
        notes: reportData.notes,
        priorRepairCost: reportData.priorRepairCost,
        newPurchasePrice: reportData.newPurchasePrice,
        inspectedAt: new Date().toISOString(),
        inspectedBy: currentUser?.fullName || currentUser?.username || 'Kỹ thuật viên',
      };

      await businessPut(`dispatch-orders/${selectedReturnTask.dispatchOrderId}`, {
        revision: selectedReturnTask.revision,
        status: 'Returned',
        returnLocationId: reportData.returnLocationId,
        returnCondition: isMatched && isRep ? 'Used' : 'Unrepairable',
        directReturn: JSON.stringify(updated),
      });

      const saleStaffId = selectedReturnTask.handoverInfo?.saleStaffId || null;
      const saleStaffName = selectedReturnTask.handoverInfo?.saleStaffName || null;
      const customerText = selectedReturnTask.handoverInfo?.customerName
        ? ` (${selectedReturnTask.handoverInfo.customerName})`
        : '';

      if (!isMatched) {
        if (saleStaffId) {
          notificationService.add({
            type: 'DISPATCH_RETURN_REJECTED',
            role: 'SALE_STAFF',
            targetUserId: saleStaffId,
            targetUsername: saleStaffName,
            title: `Từ chối hoàn hàng đơn #${selectedReturnTask.orderCode}`,
            desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} bị từ chối hoàn hàng do sản phẩm nhận về không đúng sản phẩm gửi đi ban đầu. Sản phẩm đã chuyển vào khu vực thanh lý.`,
            time: 'Vừa xong',
            data: {
              dispatchOrderId: selectedReturnTask.dispatchOrderId,
              orderCode: selectedReturnTask.orderCode,
            },
          });
        }
        notificationService.add({
          type: 'DISPATCH_RETURN_REJECTED',
          role: 'OWNER',
          title: 'Báo cáo hoàn hàng: Không đúng sản phẩm',
          desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} không đúng sản phẩm gửi đi ban đầu. Đã từ chối hoàn hàng và chuyển vào khu vực thanh lý.`,
          time: 'Vừa xong',
          data: {
            dispatchOrderId: selectedReturnTask.dispatchOrderId,
            orderCode: selectedReturnTask.orderCode,
          },
        });
      } else if (isRep) {
        const priceFormula = `${reportData.newPurchasePrice?.toLocaleString()} VNĐ`;
        if (saleStaffId) {
          notificationService.add({
            type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
            role: 'SALE_STAFF',
            targetUserId: saleStaffId,
            targetUsername: saleStaffName,
            title: `Xác nhận hoàn hàng thành công đơn #${selectedReturnTask.orderCode}`,
            desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm và có thể sửa chữa. Đàn đã cất kho với giá nhập mới: ${priceFormula}. Vui lòng xác nhận hoàn hàng với khách hàng.`,
            time: 'Vừa xong',
            data: {
              dispatchOrderId: selectedReturnTask.dispatchOrderId,
              orderCode: selectedReturnTask.orderCode,
            },
          });
        }
        notificationService.add({
          type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
          role: 'OWNER',
          title: 'Hoàn hàng thành công: Đàn có thể sửa',
          desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} đã được KTV kiểm tra và cất kho chờ sửa chữa với giá nhập mới: ${priceFormula}.`,
          time: 'Vừa xong',
          data: {
            dispatchOrderId: selectedReturnTask.dispatchOrderId,
            orderCode: selectedReturnTask.orderCode,
          },
        });
      } else {
        if (saleStaffId) {
          notificationService.add({
            type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
            role: 'SALE_STAFF',
            targetUserId: saleStaffId,
            targetUsername: saleStaffName,
            title: `Xác nhận hoàn hàng đơn #${selectedReturnTask.orderCode}`,
            desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm nhưng không thể sửa chữa. Đàn đã chuyển vào khu vực thanh lý.`,
            time: 'Vừa xong',
            data: {
              dispatchOrderId: selectedReturnTask.dispatchOrderId,
              orderCode: selectedReturnTask.orderCode,
            },
          });
        }
        notificationService.add({
          type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
          role: 'OWNER',
          title: 'Hoàn hàng: Đàn không thể sửa',
          desc: `Đơn hàng #${selectedReturnTask.orderCode}${customerText} không thể sửa chữa và đã chuyển vào khu vực thanh lý.`,
          time: 'Vừa xong',
          data: {
            dispatchOrderId: selectedReturnTask.dispatchOrderId,
            orderCode: selectedReturnTask.orderCode,
          },
        });
      }

      await modal.alert('Đã gửi báo cáo kiểm tra sản phẩm hoàn thành công!', 'Thành công', {
        variant: 'success',
      });
      setShowInspectionReportModal(false);
      await loadReturnInspectionTasks();
    } catch (err) {
      await modal.alert(
        businessError(err, 'Không thể gửi báo cáo kiểm tra sản phẩm hoàn.'),
        'Lỗi',
        { variant: 'danger' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueOnSitePartsSubmit = async ({ parts, noPartsNeeded }) => {
    if (!selectedOnSiteTask || selectedOnSiteTask.isHistorical || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const dispatchOrderId = selectedOnSiteTask.dispatchOrderId;
      const outboundOrderId = selectedOnSiteTask.outboundOrderId;
      const instrument = selectedOnSiteTask.items?.[0] || {};
      const staffId = selectedOnSiteTask.parsedRepair?.staffId || currentUserId;
      const staffName =
        selectedOnSiteTask.parsedRepair?.staffName || currentUser?.fullName || 'Kỹ thuật viên';

      const updatedRepair = {
        ...selectedOnSiteTask.parsedRepair,
        status: 'MaterialsIssued',
        pickingSlipCode: `XK-LK-DSP-${outboundOrderId}`,
        issuedAt: new Date().toISOString(),
        issuedBy: staffName,
        issuedParts: (noPartsNeeded ? [] : parts).map((p) => ({
          sparePartId: p.sparePartId,
          partName: p.partName,
          partCode: p.partCode || '',
          quantity: Number(p.quantity) || 1,
          unitCost: p.unitCost || 0,
          locationId: p.locationId ?? null,
          locationName: p.locationName || '',
          locationCode: p.locationCode || '',
          containerName: p.containerName || p.containerCode || '',
          allocations: Array.isArray(p.allocations) ? p.allocations : undefined,
          note: p.note || '',
        })),
        noPartsNeeded: Boolean(noPartsNeeded),
      };

      const updated = await businessPut(`dispatch-orders/${dispatchOrderId}`, {
        revision: selectedOnSiteTask.revision,
        issueOnSiteParts: true,
        onSiteRepair: JSON.stringify(updatedRepair),
      });
      const issuedRepair =
        typeof updated.onSiteRepair === 'string'
          ? JSON.parse(updated.onSiteRepair)
          : updated.onSiteRepair;
      if (!issuedRepair?.stockIssued) {
        throw new Error(
          'Backend chưa xác nhận trừ kho linh kiện. Vui lòng cập nhật backend và tải lại nhiệm vụ.',
        );
      }
      let slip = null;
      if (!noPartsNeeded) {
        slip = repairOutboundService.createDispatchRepairOutbound({
          dispatchOrderId,
          outboundOrderId,
          orderCode: selectedOnSiteTask.orderCode,
          instrument,
          staffId,
          staffName,
          approvedBy: 'Hệ thống (Tự động duyệt)',
          parts: issuedRepair.issuedParts,
          remarks: `Xuất kho linh kiện sửa chữa tận nơi cho đơn ${selectedOnSiteTask.orderCode || dispatchOrderId}`,
        });
      }

      await modal.alert(
        noPartsNeeded
          ? 'Đã xác nhận sửa chữa cơ học thuần túy (Không cần xuất linh kiện mang theo).'
          : `Đã tạo phiếu xuất kho linh kiện ${slip?.orderCode || ''} thành công! Phiếu xuất đã được hệ thống TỰ ĐỘNG PHÊ DUYỆT.`,
        'Thông báo',
        { variant: 'success' },
      );
      setShowIssuePartsModal(false);
      await loadOnSiteTasks();
      await refreshMaterialStock().catch(console.error);
    } catch (err) {
      await modal.alert(businessError(err, 'Không thể tạo phiếu xuất kho linh kiện.'), 'Lỗi', {
        variant: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportOnSiteSubmit = async (reportData) => {
    if (!selectedOnSiteTask || selectedOnSiteTask.isHistorical) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPut(`dispatch-orders/${selectedOnSiteTask.dispatchOrderId}`, {
        revision: selectedOnSiteTask.revision,
        returnLocationId: reportData.returnLocationId || null,
        onSiteRepair: JSON.stringify(reportData),
      });
      const needsStorage = reportData.repairResult === 'Unrepairable';
      await modal.alert(
        needsStorage
          ? 'Đã duyệt báo cáo. Vui lòng thực hiện bước cất đàn vào khu thanh lý.'
          : 'Đã lưu và duyệt kết quả sửa chữa tận nơi thành công (Mặc định tự động phê duyệt)!',
        'Thành công',
        { variant: 'success' },
      );
      setShowOnSiteReportModal(false);
      await loadOnSiteTasks();
      return true;
    } catch (err) {
      await modal.alert(businessError(err, 'Không thể gửi báo cáo sửa chữa tận nơi.'), 'Lỗi', {
        variant: 'danger',
      });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleStoreOnSiteFailure = async (event) => {
    event.preventDefault();
    if (
      !selectedOnSiteTask ||
      selectedOnSiteTask.isHistorical ||
      !onSiteLiquidationLocation ||
      submitting
    ) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(
        `dispatch-orders/${selectedOnSiteTask.dispatchOrderId}/onsite-liquidation`,
        {
          revision: selectedOnSiteTask.revision,
          locationId: Number(onSiteLiquidationLocation),
          accessories: [
            ...new Set(
              onSiteFailureAccessories(selectedOnSiteTask).map((item) => item.accessoryId),
            ),
          ].map((accessoryId) => ({
            orderHandoverItemId: accessoryId,
            locationId: Number(onSiteAccessoryLocations[accessoryId]),
          })),
        },
      );
      setOnSiteLiquidationLocation('');
      setOnSiteAccessoryLocations({});
      await loadOnSiteTasks();
      await modal.alert('Đã cất các đàn không thể sửa vào khu thanh lý.', 'Thành công', {
        variant: 'success',
      });
    } catch (err) {
      const message =
        err.response?.status === 404
          ? 'API chưa có chức năng cất đàn này. Vui lòng khởi động lại backend rồi thử lại.'
          : businessError(err) || 'Không thể cất đàn vào khu thanh lý. Vui lòng thử lại.';
      await modal.alert(message, 'Lỗi', { variant: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnSurplusPartsSubmit = async (returnData) => {
    if (!selectedOnSiteTask || selectedOnSiteTask.isHistorical) {
      return;
    }
    setSubmitting(true);
    try {
      const updatedRepair = {
        ...selectedOnSiteTask.parsedRepair,
        sparePartsReturned: true,
        partsReturnedAt: new Date().toISOString(),
        partsReturnedBy: currentUser?.fullName || 'Kỹ thuật viên',
        returnLocationId: returnData.returnLocationId,
        returnLocationName: returnData.returnLocationName,
        returnNotes: returnData.returnNotes,
      };

      await businessPut(`dispatch-orders/${selectedOnSiteTask.dispatchOrderId}`, {
        revision: selectedOnSiteTask.revision,
        onSiteRepair: JSON.stringify(updatedRepair),
      });

      await modal.alert(
        'Xác nhận đã hoàn trả đầy đủ linh kiện xuất thừa vào kho thành công!',
        'Thành công',
        { variant: 'success' },
      );
      setShowReturnSurplusModal(false);
      await loadOnSiteTasks();
      await sparePartService.getAll().then(setSparePartsDb).catch(console.error);
    } catch (err) {
      await modal.alert(businessError(err, 'Không thể xác nhận hoàn trả linh kiện thừa.'), 'Lỗi', {
        variant: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (currentRole && !isRepairTechnician) {
      return;
    }
    loadTasks();
    loadDispatchTasks();
    refreshMaterialStock().catch(console.error);
    warehouseLocationService
      .getOptions()
      .then((data) => setWarehouseLocations(Array.isArray(data) ? data : data?.items || []))
      .catch(console.error);
  }, [currentRole, isRepairTechnician]);

  useEffect(() => {
    if (initialOnSiteId) {
      setSelectedOnSiteId(initialOnSiteId);
      setTaskCategory('ONSITE');
    } else if (initialReturnTaskId) {
      setSelectedReturnTaskId(initialReturnTaskId);
      setTaskCategory('WORKSHOP');
      setStatusFilter('RETURN_INSPECTION');
    }
  }, [initialOnSiteId, initialReturnTaskId]);

  const loadTaskDetails = async (id, force = false) => {
    if (!force && taskDetails[id] && taskParts[id] && taskMaterials[id]) {
      return;
    }
    try {
      const [detail, parts, materials] = await Promise.all([
        repairService.getOrderById(id),
        repairService.getParts({ repairOrderId: id }).catch(() => null),
        businessGet('business-inventory/repair-materials', { repairOrderId: id }).catch(() => []),
      ]);
      const orderLocation = orderStorageLocation(detail);
      let enrichedDetail = { ...detail, storageLocation: orderLocation };
      try {
        const instrument = await instrumentService.getById(detail.instrumentId);
        const embeddedModel = instrument?.model;
        const embeddedLocation = instrument?.location;
        const [model, location] = await Promise.all([
          embeddedModel ||
            (instrument?.modelId
              ? instrumentModelService.getById(instrument.modelId).catch(() => null)
              : null),
          instrument?.locationId
            ? warehouseLocationService.getById(instrument.locationId).catch(() => embeddedLocation)
            : embeddedLocation,
        ]);
        const maker =
          model?.brand ||
          (model?.brandId ? await brandService.getById(model.brandId).catch(() => null) : null);
        enrichedDetail = {
          ...detail,
          modelName:
            detail.modelName ||
            instrument?.modelName ||
            embeddedModel?.modelName ||
            model?.modelName ||
            null,
          makerName:
            detail.makerName ||
            instrument?.makerName ||
            instrument?.brandName ||
            embeddedModel?.brand?.brandName ||
            maker?.brandName ||
            null,
          storageLocation: {
            ...(orderLocation.zone || orderLocation.aisle || orderLocation.rack
              ? orderLocation
              : location ||
                embeddedLocation || {
                  locationCode: instrument?.locationCode || orderLocation.locationCode,
                  locationName: instrument?.locationName || orderLocation.locationName,
                }),
            locationId: instrument?.locationId ?? location?.locationId,
          },
        };
      } catch (instrumentError) {
        console.warn('Không thể tải thông tin Model, Maker và vị trí nhạc cụ:', instrumentError);
      }
      setTaskDetails((prev) => ({ ...prev, [id]: enrichedDetail }));
      setTaskParts((prev) => ({ ...prev, [id]: Array.isArray(parts) ? parts : null }));
      setTaskMaterials((prev) => ({ ...prev, [id]: Array.isArray(materials) ? materials : [] }));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (selectedTaskId) {
      loadTaskDetails(selectedTaskId);
      setSelectedRoundFilter('ALL');
    }
  }, [selectedTaskId]);

  const selectedTask = tasks.find((t) => t.repairOrderId === selectedTaskId);
  const cachedDetail = taskDetails[selectedTaskId];
  const details = useMemo(
    () =>
      selectedTask &&
      (cachedDetail
        ? {
            ...cachedDetail,
            deadline: selectedTask.deadline,
            overdueReason: selectedTask.overdueReason,
            overdueRequestedAt: selectedTask.overdueRequestedAt,
            repairAssignmentId: selectedTask.repairAssignmentId,
          }
        : selectedTask),
    [cachedDetail, selectedTask],
  );
  const now = useRepairClock();
  const overdue = isRepairOverdue(details, now);
  useEffect(() => {
    if (!overdue || !selectedTaskId) {
      return;
    }
    let active = true;
    const timer = setInterval(async () => {
      try {
        const latest = await repairService.getOrderById(selectedTaskId);
        if (
          active &&
          (latest.deadline !== details.deadline ||
            latest.status !== details.status ||
            latest.overdueRequestedAt !== details.overdueRequestedAt)
        ) {
          await Promise.all([loadTasks(), loadTaskDetails(selectedTaskId, true)]);
        }
      } catch (cause) {
        if (active && [403, 404].includes(cause.response?.status)) {
          await loadTasks();
        }
      }
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [overdue, selectedTaskId, details?.deadline, details?.status, details?.overdueRequestedAt]);
  const canReportUnrepairable = !hasReworkRequest(details);
  const storageLocation = details?.storageLocation || orderStorageLocation(details);
  const currentStorageLocationLabel = formatInstrumentLocation(storageLocation);
  const currentTaskMaterials = taskMaterials[details?.repairOrderId] || [];

  // Báo cáo kiểm định của đợt hiện tại
  const activeDetail = useMemo(() => {
    if (!details?.details || details.details.length === 0) {
      return null;
    }
    const newestFirst = [...details.details].sort((a, b) => b.repairDetailId - a.repairDetailId);
    if (newestFirst[0].repairType === 'REPAIRABLE' || details.status === 'PENDING_REVIEW') {
      return newestFirst[0];
    }
    return newestFirst.find((d) => ['PENDING', 'INSPECTING'].includes(d.status)) || newestFirst[0];
  }, [details]);
  const canContinueSubmittedReport =
    details?.status === 'PENDING_REVIEW' &&
    activeDetail?.repairType === 'Báo cáo kiểm định' &&
    activeDetail.status === 'PENDING_REVIEW';

  const hasUnfinalizedMaterialUsage = currentTaskMaterials.some(
    (material) => material.usedQuantity == null,
  );

  // Phụ tùng thuộc về đợt kiểm định hiện tại
  const activeParts = useMemo(() => {
    const all = taskParts[details?.repairOrderId] || [];
    if (!activeDetail) {
      return all;
    }
    return all.filter((p) => p.repairDetailId === activeDetail.repairDetailId);
  }, [taskParts, details?.repairOrderId, activeDetail]);
  const isPreparingReportMaterials = Boolean(
    details && getRepairDisplayStatus(details) === 'REPORT_SUBMITTED' && !details.isMaterialsIssued,
  );
  const reportPartsReady =
    Array.isArray(taskParts[details?.repairOrderId]) && Boolean(activeDetail);
  const requestedStockParts = useMemo(
    () => activeParts.filter((part) => part.sparePartId != null && Number(part.quantity) > 0),
    [activeParts],
  );
  const needsMaterialSelection = isPreparingReportMaterials && requestedStockParts.length > 0;
  const pickingLocations = materialLocations || warehouseLocations;

  // Danh sách phiếu xuất kho đầy đủ theo tất cả các đợt kiểm định
  const allPickingSlips = useMemo(() => {
    if (!details) {
      return [];
    }

    const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
    const allMaterials = taskMaterials[details.repairOrderId] || [];

    if (
      unapprovedStatuses.includes(details.status) &&
      !details.isMaterialsIssued &&
      allMaterials.length === 0
    ) {
      return [];
    }

    // Danh sách các đợt kiểm định sắp xếp theo thứ tự thời gian
    const rawDetails =
      details.details && details.details.length > 0
        ? [...details.details].sort((a, b) => a.repairDetailId - b.repairDetailId)
        : [
            {
              repairDetailId: activeDetail?.repairDetailId || 1,
              roundNumber: 1,
              status: details.status,
            },
          ];

    const totalRounds = rawDetails.length;
    const allOutboundOrders = repairOutboundService.getAllByRepairOrderId(
      details.repairOrderId,
      details,
    );

    const slips = rawDetails.map((d, idx) => {
      const roundNum = idx + 1;
      const detailId = d.repairDetailId;
      const isCurrentActive =
        activeDetail && Number(detailId) === Number(activeDetail.repairDetailId);
      if (isCurrentActive && isPreparingReportMaterials) {
        return null;
      }
      const isDetailUnapproved = d.status && unapprovedStatuses.includes(d.status);
      const roundMats = allMaterials.filter((m) => Number(m.repairDetailId) === Number(detailId));

      if (isDetailUnapproved && roundMats.length === 0 && !details.isMaterialsIssued) {
        return null;
      }

      // Lấy items cho đợt này
      let slipItems = serverPickingSlip(details, pickingLocations, detailId)?.items || [];

      // Nếu serverPickingSlip không có, lấy từ materials của đợt này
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

      // Nếu vẫn chưa có, đọc từ repairOutboundService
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

      // Nếu là đợt hiện tại, chưa xuất kho và có autoAllocateContainers
      if (
        !slipItems.length &&
        isCurrentActive &&
        !details.isMaterialsIssued &&
        !isDetailUnapproved
      ) {
        if (details.status === 'APPROVED' && activeParts.length > 0) {
          const alloc = autoAllocateContainers(activeParts, sparePartsDb, pickingLocations);
          slipItems = alloc.flatMap((p) => p.allocations);
        } else {
          const parsed = parsePickingSlip(details);
          if (parsed?.items?.length) {
            slipItems = parsed.items;
          }
        }
      }

      if (!slipItems.length) {
        return null;
      }

      // Đồng bộ thông tin used / returned từ allMaterials vào slipItems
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

      // Trạng thái nhận hàng của đợt này
      const outRecord = allOutboundOrders.find(
        (o) => Number(o.repairDetailId) === Number(detailId),
      );
      const isPicked = !isCurrentActive
        ? true
        : details.isMaterialsIssued ||
          ['IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status) ||
          outRecord?.status === 'TECHNICIAN_PICKED';

      const slipCode =
        totalRounds > 1
          ? `XK-LK-${details.repairOrderId} (Đợt ${roundNum})`
          : `XK-LK-${details.repairOrderId}`;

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
        items: slipItems,
        totalQty,
        totalReturned,
        totalUsed,
      };
    });

    return slips.filter(Boolean);
  }, [
    details,
    activeDetail,
    activeParts,
    sparePartsDb,
    pickingLocations,
    taskMaterials,
    isPreparingReportMaterials,
  ]);

  const currentPickingSlip = useMemo(() => {
    if (!allPickingSlips.length) {
      return null;
    }
    return (
      allPickingSlips.find((s) => s.isCurrentActive) || allPickingSlips[allPickingSlips.length - 1]
    );
  }, [allPickingSlips]);

  const visiblePickingSlips = useMemo(() => {
    if (selectedRoundFilter === 'ALL') {
      return allPickingSlips;
    }
    return allPickingSlips.filter((s) => Number(s.repairDetailId) === Number(selectedRoundFilter));
  }, [allPickingSlips, selectedRoundFilter]);

  const refreshMaterialStock = async () => {
    const [parts, locations, lots] = await Promise.all([
      sparePartService.getAll(),
      warehouseLocationService.getAll({ locationType: 'SPARE_PART' }),
      sparePartPurchaseService.getLots().catch(() => []),
    ]);
    const partList = Array.isArray(parts) ? parts : parts?.items || [];
    const lotList = Array.isArray(lots) ? lots : lots?.items || [];
    setSparePartsDb(
      partList.map((part) => ({
        ...part,
        lots: lotList.filter((lot) => String(lot.sparePartId) === String(part.sparePartId)),
      })),
    );
    setMaterialLocations(Array.isArray(locations) ? locations : locations?.items || []);
  };

  const handleUpdateStatus = async (newStatus, picks, overrideReason) => {
    if (!selectedTaskId || submitting) {
      return;
    }
    if (
      newStatus === 'IN_PROGRESS' &&
      isPreparingReportMaterials &&
      (!reportPartsReady || (needsMaterialSelection && !picks?.length))
    ) {
      return;
    }
    setSubmitting(true);
    try {
      if (newStatus === 'IN_PROGRESS') {
        if (canContinueSubmittedReport) {
          await repairService.submitRepairableReport(selectedTaskId, null);
        }
        const activeSlip =
          activeDetail &&
          Number(currentPickingSlip?.repairDetailId) !== Number(activeDetail.repairDetailId)
            ? null
            : currentPickingSlip;
        if (!details?.isMaterialsIssued) {
          await businessPost(
            `business-inventory/repairs/${selectedTaskId}/issue-materials`,
            picks ? { picks, overrideReason } : issueMaterialsPayload(activeSlip),
          );
        }
        repairOutboundService.markTechnicianPicked(selectedTaskId, activeDetail?.repairDetailId);
      }

      if (newStatus === 'PENDING_QA') {
        // Đảm bảo vật tư đã được xuất kho / bàn giao cho KTV nếu chưa bàn giao
        if (!details?.isMaterialsIssued && currentPickingSlip?.items?.length > 0) {
          try {
            await businessPost(
              `business-inventory/repairs/${selectedTaskId}/issue-materials`,
              issueMaterialsPayload(currentPickingSlip),
            );
            repairOutboundService.markTechnicianPicked(
              selectedTaskId,
              activeDetail?.repairDetailId,
            );
          } catch (issueErr) {
            console.warn('Could not auto-issue materials before QA report', issueErr);
          }
        }

        const mats = await businessGet('business-inventory/repair-materials', {
          repairOrderId: selectedTaskId,
        });
        const pendingUsage =
          Array.isArray(mats) && mats.some((material) => material.usedQuantity == null);
        if (pendingUsage) {
          await modal.alert(
            'Vui lòng nhập và chốt số lượng thực dùng cho tất cả linh kiện trước khi gửi báo cáo QC.',
            'Chưa chốt linh kiện thực dùng',
            { variant: 'warning' },
          );
          return;
        }
      }

      try {
        const currentUser = getCurrentUser();
        const staffDisplayName = currentUser?.fullName || currentUser?.username || 'Kỹ thuật viên';
        const instSerial =
          details.serialNumber || details.inventoryNumber || `#${details.instrumentId}`;
        const instName =
          [details.brandName, details.modelName].filter(Boolean).join(' ') || 'Đàn piano';
        if (newStatus === 'INSPECTING') {
          notificationService.add({
            type: 'REPAIR_ORDER_INSPECTING',
            role: 'OWNER',
            title: 'Bắt đầu kiểm định đơn sửa chữa',
            desc: `Kỹ thuật viên ${staffDisplayName} đã bắt đầu kiểm định cho đơn sửa chữa #${selectedTaskId} (${instName} - Serial: ${instSerial}).`,
            time: 'Vừa xong',
            data: {
              repairOrderId: selectedTaskId,
              instrumentId: details.instrumentId,
              serialNumber: instSerial,
            },
          });
        } else if (newStatus === 'COMPLETED') {
          notificationService.add({
            type: 'REPAIR_ORDER_SUBMITTED',
            role: 'OWNER',
            title: 'Đơn sửa chữa hoàn thành chờ nghiệm thu',
            desc: `Kỹ thuật viên ${staffDisplayName} đã hoàn tất sửa chữa cho đơn #${selectedTaskId} (${instName} - Serial: ${instSerial}). Vui lòng nghiệm thu chất lượng.`,
            time: 'Vừa xong',
            data: {
              repairOrderId: selectedTaskId,
              instrumentId: details.instrumentId,
              serialNumber: instSerial,
            },
          });
        }
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo trạng thái sửa chữa:', notifErr);
      }

      if (newStatus === 'COMPLETED') {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: 'PENDING_REVIEW',
          notes: details.notes,
        });
      } else {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: newStatus,
          notes: details.notes,
        });
      }

      await loadTasks();
      await loadTaskDetails(selectedTaskId, true);
      await refreshMaterialStock();
    } catch (err) {
      if (newStatus === 'IN_PROGRESS') {
        await Promise.allSettled([
          loadTasks(),
          loadTaskDetails(selectedTaskId, true),
          refreshMaterialStock(),
        ]);
      }
      await modal.alert(apiErrorMessage(err, 'Không thể cập nhật trạng thái.'), 'Lỗi', {
        variant: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportNoRepairNeeded = async (task) => {
    if (
      !task?.repairOrderId ||
      task.status !== 'PENDING' ||
      task.isSourceCancelled ||
      submitting ||
      !['repaired', 'đã sửa chữa'].includes(
        String(task.instrumentCondition || '')
          .trim()
          .toLowerCase(),
      )
    ) {
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Báo cáo không cần sửa chữa lại',
      message: `Xác nhận đàn ${task.serialNumber || task.inventoryNumber || `#${task.instrumentId}`} đã sửa chữa và không cần sửa chữa lại? Báo cáo sẽ được gửi Owner xem xét.`,
      variant: 'primary',
      confirmText: 'Gửi báo cáo',
    });
    if (!confirmed) {
      return;
    }

    setSubmitting(true);
    try {
      const reportText = 'Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.';
      const currentOrder = await repairService.getOrderById(task.repairOrderId);
      const alreadyReported = (currentOrder?.details || []).some(
        (detail) => String(detail.repairType || '').toUpperCase() === 'INSPECTION_PASS',
      );
      if (!alreadyReported) {
        await repairService.createDetail({
          repairOrderId: task.repairOrderId,
          repairType: 'INSPECTION_PASS',
          description: reportText,
          notes: 'Báo cáo kiểm định chuẩn bị xuất kho: Không cần sửa chữa lại.',
        });
      }
      const updated = await repairService.updateOrder(task.repairOrderId, {
        technicianId: task.technicianId,
        status: 'PENDING_REVIEW',
        notes: `${task.notes ? `${task.notes}\n\n` : ''}[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA LẠI]\n${reportText}`,
      });
      notificationService.add({
        dedupKey: `repair_no_repeat_needed_${task.repairOrderId}_${updated?.updatedAt || Date.now()}`,
        type: 'REPAIR_ORDER_SUBMITTED',
        role: 'OWNER',
        title: 'Báo cáo đàn không cần sửa chữa lại',
        desc: `Kỹ thuật viên xác nhận đàn ${task.serialNumber || task.inventoryNumber || `#${task.instrumentId}`} đã sửa chữa và đạt kiểm định cho đơn xuất ${task.sourceHandoverCode || task.sourceOutboundOrderCode || ''}.`,
        time: 'Vừa xong',
        data: { repairOrderId: task.repairOrderId, outboundOrderId: task.sourceOutboundOrderId },
      });
      await loadTasks();
      if (selectedTaskId === task.repairOrderId) {
        await loadTaskDetails(task.repairOrderId, true);
      }
      await modal.alert('Đã gửi báo cáo không cần sửa chữa lại lên Owner.', 'Thành công', {
        variant: 'success',
      });
    } catch (err) {
      await modal.alert(
        apiErrorMessage(err, 'Không thể gửi báo cáo không cần sửa chữa lại.'),
        'Lỗi',
        { variant: 'danger' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReportPart = () => {
    setReportParts([
      ...reportParts,
      { sparePartId: '', quantity: 1, partName: '', unitCost: 0, stockQuantity: 0 },
    ]);
  };

  const reportLimits = reportParts.map((row, index) => {
    if (!row.sparePartId) return {};
    const part = sparePartsDb.find(sp => String(sp.sparePartId) === String(row.sparePartId));
    const stock = Number(part?.availableForRepair ?? part?.stockQuantity ?? 0);
    const other = reportParts.reduce((sum, part, i) =>
      i !== index && part.sparePartId === row.sparePartId ? sum + (Number(part.quantity) || 0) : sum, 0);
    const max = Math.max(0, stock - other);
    const quantity = Number(row.quantity);
    let error = '';
    if (max === 0 || quantity > max || row.exceeded) {
      error = `Khả dụng: ${stock}. ${other ? `Đã chọn ở dòng khác: ${other}. ` : ''}Dòng này được lấy tối đa ${max}.`;
    } else if (!Number.isInteger(quantity) || quantity < 1) {
      error = 'Vui lòng nhập số nguyên từ 1 trở lên.';
    }
    return { max, error };
  });
  const invalidReport = reportType === 'REPAIRABLE' && reportLimits.some(row => row.error);

  const handleReportPartChange = (index, field, value) => {
    const newParts = [...reportParts];
    if (field === 'sparePartId') {
      const dbPart = sparePartsDb.find((p) => p.sparePartId.toString() === value.toString());
      if (dbPart) {
        newParts[index] = {
          ...newParts[index],
          sparePartId: value,
          exceeded: false,
          quantity: 1,
          partName: dbPart.partName,
          unitCost: dbPart.unitPrice,
          stockQuantity: dbPart.stockQuantity,
        };
      } else {
        newParts[index] = { ...newParts[index], sparePartId: value, exceeded: false, quantity: 1 };
      }
    } else {
      const exceeded = Number(value) > reportLimits[index].max;
      newParts[index] = { ...newParts[index], quantity: exceeded ? '' : value, exceeded };
    }
    setReportParts(newParts);
  };

  const isUnrepairableTask = useMemo(() => {
    if (!details) {
      return false;
    }
    const hasUnrepairableDetail = details.details?.some(
      (d) =>
        (d.repairType && d.repairType.toLowerCase().includes('không thể sửa')) ||
        (d.description && d.description.toLowerCase().includes('không thể sửa')),
    );
    const hasUnrepairableNote =
      details.notes?.includes('KHÔNG THỂ SỬA CHỮA') ||
      details.notes?.toLowerCase().includes('không thể sửa chữa');
    return Boolean(hasUnrepairableDetail || hasUnrepairableNote);
  }, [details]);

  // Làm sạch ghi chú, loại bỏ các khối phiếu xuất kho hoặc JSON kỹ thuật tự sinh
  const cleanStaffNotes = useMemo(() => {
    if (!details?.notes) {
      return '';
    }
    return details.notes
      .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:[\s\S]*?-->|$)/gi, '')
      .replace(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/gi, '')
      .replace(/\[REPAIR_(?:SOURCE_CANCELLED|CONTINUE_AFTER_CANCELLATION)\]/g, '')
      .trim();
  }, [details?.notes]);

  const inspectionRequestHistory = useMemo(() => {
    const notes = cleanStaffNotes || '';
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
    const firstSystemMarker = notes.search(
      /\[(?:KẾT LUẬN KIỂM ĐỊNH|Owner từ chối|Owner đã duyệt|Yêu cầu sửa lại|Lý do hủy đơn|Hủy khi|Hủy đơn)/i,
    );
    const initialRequest = (
      firstSystemMarker >= 0 ? notes.slice(0, firstSystemMarker) : notes
    ).trim();
    return { initialRequest, rejectionReasons, followUpRequests };
  }, [cleanStaffNotes]);

  const currentInspectionRequest =
    inspectionRequestHistory.followUpRequests.at(-1) || inspectionRequestHistory.initialRequest;

  const getInspectionRequestForDetail = (detail, index) => {
    const requestFromHistory =
      index === 0
        ? inspectionRequestHistory.initialRequest
        : inspectionRequestHistory.followUpRequests[index - 1];
    if (requestFromHistory) {
      return requestFromHistory;
    }

    const storedNote = String(detail?.notes || '').trim();
    if (storedNote) {
      // Older records appended the Owner's request for the next inspection to
      // the previous report. Only the content before that marker belongs to
      // the current report round.
      const ownRoundNote = storedNote
        .split(
          /\s*\[Owner từ chối(?: báo cáo không thể sửa)?(?:\s*-\s*Yêu cầu kiểm định lại)?\]\s*:/i,
        )[0]
        .trim();
      if (ownRoundNote) {
        return ownRoundNote;
      }
    }

    return '';
  };

  const submitReport = async () => {
    if (submitting || invalidReport) {
      return;
    }
    if (reportType === 'UNREPAIRABLE' && !canReportUnrepairable) {
      await modal.alert(
        "Không thể chọn kết luận 'Không thể sửa chữa' cho đơn đã được yêu cầu sửa lại.",
        'Thông báo',
        { variant: 'warning' },
      );
      return;
    }
    if (!reportNote.trim()) {
      await modal.alert(
        reportType === 'UNREPAIRABLE'
          ? 'Vui lòng nhập lý do đàn không thể sửa chữa.'
          : 'Vui lòng nhập nội dung báo cáo.',
        'Thông báo',
        { variant: 'warning' },
      );
      return;
    }
    setSubmitting(true);
    try {
      let submittedOrder = null;
      if (reportType === 'UNREPAIRABLE') {
        await repairService.createDetail({
          repairOrderId: selectedTaskId,
          repairType: 'Báo cáo không thể sửa chữa',
          description: reportNote.trim(),
          notes: currentInspectionRequest ? currentInspectionRequest.slice(0, 1000) : null,
        });

        try {
          await businessPost('business-inventory/assessments', {
            instrumentId: details.instrumentId,
            repairOrderId: selectedTaskId,
            isUnrepairable: true,
            estimatedCost: 0,
            reason: reportNote.trim(),
          });
        } catch (err) {
          console.warn('Lỗi đồng bộ assessment:', err);
        }

        const noteHeader = '[KẾT LUẬN KIỂM ĐỊNH: KHÔNG THỂ SỬA CHỮA]';
        const baseNotes = (details.notes || '')
          .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:.*?-->|$)/gi, '')
          .replace(/<!--PICKING_SLIP_JSON:.*?-->/gi, '')
          .trim();
        const pickingMatch = (details.notes || '').match(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/i);
        const pickingTag = pickingMatch ? `\n\n${pickingMatch[0]}` : '';
        const userNote = `${noteHeader}\nLý do: ${reportNote.trim()}`;
        const newNotes = (baseNotes ? `${baseNotes}\n\n${userNote}` : userNote) + pickingTag;

        submittedOrder = await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: 'PENDING_REVIEW',
          notes: newNotes,
        });

        await modal.alert(
          'Đã gửi báo cáo không thể sửa chữa lên Owner xem xét thành công!',
          'Thành công',
          { variant: 'success' },
        );
      } else if (reportType === 'NO_REPAIR_NEEDED') {
        await repairService.createDetail({
          repairOrderId: selectedTaskId,
          repairType: 'INSPECTION_PASS',
          description: reportNote.trim(),
          notes: 'Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.',
        });

        const conclusion = `[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n${reportNote.trim()}`;
        submittedOrder = await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: 'PENDING_REVIEW',
          notes: details.notes ? `${details.notes}\n\n${conclusion}` : conclusion,
        });

        await modal.alert(
          'Đã gửi kết luận không cần sửa chữa hoặc tân trang lên Owner xem xét!',
          'Thành công',
          { variant: 'success' },
        );
      } else {
        submittedOrder = await repairService.submitRepairableReport(selectedTaskId, {
          description: reportNote.trim(),
          notes: currentInspectionRequest ? currentInspectionRequest.slice(0, 1000) : null,
          items: reportParts
            .filter((p) => p.sparePartId)
            .map((p) => ({
              sparePartId: Number(p.sparePartId),
              quantity: Number(p.quantity),
            })),
        });

        await modal.alert('Đã lưu báo cáo và chuyển đơn sang bước sửa chữa.', 'Thành công', {
          variant: 'success',
        });
      }

      try {
        const currentUser = getCurrentUser();
        const staffDisplayName = currentUser?.fullName || currentUser?.username || 'Kỹ thuật viên';
        const instSerial =
          details.serialNumber || details.inventoryNumber || `#${details.instrumentId}`;
        const instName =
          [details.brandName, details.modelName].filter(Boolean).join(' ') || 'Đàn piano';
        notificationService.add({
          dedupKey: `repair_order_submitted_${selectedTaskId}_${submittedOrder?.updatedAt || new Date().toISOString()}`,
          type: 'REPAIR_ORDER_SUBMITTED',
          role: 'OWNER',
          title: 'Báo cáo kiểm định đơn sửa chữa mới',
          desc: `Kỹ thuật viên ${staffDisplayName} đã gửi báo cáo kiểm định cho đơn #${selectedTaskId} (${instName} - Serial: ${instSerial}). ${reportType === 'REPAIRABLE' ? 'Báo cáo đã được ghi nhận để theo dõi tiến độ.' : 'Vui lòng xem xét duyệt.'}`,
          time: 'Vừa xong',
          data: {
            repairOrderId: selectedTaskId,
            instrumentId: details.instrumentId,
            serialNumber: instSerial,
          },
        });
      } catch (e) {
        console.warn('Lỗi gửi thông báo báo cáo kiểm định:', e);
      }

      setShowReportModal(false);
      setReportNote('');
      setReportParts([]);
      setReportType('REPAIRABLE');

      await loadTasks();
      await loadTaskDetails(selectedTaskId, true);
      if (reportType === 'REPAIRABLE') {
        await refreshMaterialStock().catch(console.error);
      }
    } catch (err) {
      if (reportType === 'REPAIRABLE') await refreshMaterialStock().catch(console.error);
      await modal.alert(apiErrorMessage(err, 'Không thể gửi báo cáo.'), 'Lỗi', {
        variant: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveUnrepairable = async () => {
    const confirmed = await modal.confirm({
      title: 'Xác nhận kết luận không thể sửa chữa',
      message:
        "Xác nhận duyệt báo cáo không thể sửa chữa?\nĐàn này sẽ được chuyển Condition sang 'Không thể sửa chữa' và Status sang 'Chờ thanh lý'.",
      variant: 'warning',
      confirmText: 'Xác nhận duyệt',
    });
    if (!confirmed) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(`business-inventory/repair-orders/${selectedTaskId}/review-unrepairable`, {
        approve: true,
        notes: 'Owner đã duyệt kết luận không thể sửa chữa.',
      });
      await modal.alert(
        "Đã duyệt báo cáo thành công! Nhạc cụ đã được chuyển Condition 'Không thể sửa chữa' và Status 'Chờ thanh lý'.",
        'Thành công',
        { variant: 'success' },
      );
      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails((prev) => ({ ...prev, [selectedTaskId]: updated }));
    } catch (err) {
      await modal.alert(businessError(err), 'Lỗi', { variant: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectUnrepairable = async () => {
    const reason = await modal.prompt({
      title: 'Yêu cầu kiểm định lại',
      message: 'Nhập lý do từ chối (yêu cầu KTV kiểm định lại):',
      placeholder: 'Lý do từ chối...',
      required: true,
      variant: 'warning',
      confirmText: 'Gửi yêu cầu',
    });
    if (reason === null) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(`business-inventory/repair-orders/${selectedTaskId}/review-unrepairable`, {
        approve: false,
        notes: reason.trim() || 'Yêu cầu kỹ thuật viên kiểm định lại.',
      });
      await modal.alert('Đã gửi yêu cầu kiểm định lại tới kỹ thuật viên.', 'Thành công', {
        variant: 'success',
      });
      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails((prev) => ({ ...prev, [selectedTaskId]: updated }));
    } catch (err) {
      await modal.alert(businessError(err), 'Lỗi', { variant: 'danger' });
    } finally {
      setSubmitting(false);
    }
  };

  const onSitePendingCount = useMemo(() => {
    return onSiteTasks.filter((t) => t.parsedRepair?.status === 'Assigned').length;
  }, [onSiteTasks]);

  const filteredOnSiteTasks = useMemo(() => {
    const term = search.toLowerCase().trim();
    return onSiteTasks.filter((t) => {
      const matchSearch =
        !term ||
        String(t.dispatchCode || '')
          .toLowerCase()
          .includes(term) ||
        String(t.orderCode || '')
          .toLowerCase()
          .includes(term) ||
        String(t.handoverInfo?.customerName || '')
          .toLowerCase()
          .includes(term) ||
        String(t.handoverInfo?.customerPhone || '')
          .toLowerCase()
          .includes(term) ||
        t.items?.some((i) =>
          `${i.serialNumber || ''} ${i.modelName || ''}`.toLowerCase().includes(term),
        );

      const repairStatus = t.parsedRepair?.status || 'Assigned';
      const matchStatus = onSiteStatusFilter === 'ALL' || repairStatus === onSiteStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [onSiteTasks, search, onSiteStatusFilter]);

  const selectedOnSiteTask = useMemo(() => {
    if (!onSiteTasks.length) {
      return null;
    }
    return (
      onSiteTasks.find((t) => t.onSiteTaskKey === selectedOnSiteId) ||
      onSiteTasks.find((t) => t.dispatchOrderId === selectedOnSiteId && !t.isHistorical) ||
      onSiteTasks[0]
    );
  }, [onSiteTasks, selectedOnSiteId]);

  useEffect(() => {
    setOnSiteLiquidationLocation('');
    setOnSiteAccessoryLocations({});
  }, [selectedOnSiteTask?.onSiteTaskKey]);

  const selectedReturnTask = useMemo(() => {
    if (!returnInspectionTasks.length) {
      return null;
    }
    return (
      returnInspectionTasks.find((t) => t.dispatchOrderId === selectedReturnTaskId) ||
      returnInspectionTasks[0]
    );
  }, [returnInspectionTasks, selectedReturnTaskId]);

  const filteredReturnInspectionTasks = useMemo(() => {
    const term = search.toLowerCase().trim();
    return returnInspectionTasks.filter((t) => {
      const matchSearch =
        !term ||
        String(t.orderCode || '')
          .toLowerCase()
          .includes(term) ||
        String(t.handoverInfo?.customerName || '')
          .toLowerCase()
          .includes(term) ||
        String(t.handoverInfo?.customerPhone || '')
          .toLowerCase()
          .includes(term) ||
        String(t.dispatchOrderId).includes(term) ||
        t.items?.some((i) =>
          `${i.serialNumber || ''} ${i.modelName || ''} ${i.brandName || ''}`
            .toLowerCase()
            .includes(term),
        );
      return matchSearch;
    });
  }, [returnInspectionTasks, search]);

  const pendingReturnCount = useMemo(
    () =>
      returnInspectionTasks.filter((t) => t.parsedReturn?.status === 'InspectionAssigned').length,
    [returnInspectionTasks],
  );

  const filteredTasks = tasks.filter((t) => {
    const term = search.trim().toLowerCase().replace(/^#/, '');
    const matchSearch = [
      t.serialNumber,
      t.inventoryNumber,
      t.repairOrderId,
      t.repairAssignmentId ? `SC-${t.repairAssignmentId}` : '',
      t.sourceHandoverCode,
      t.sourceOutboundOrderCode,
      t.sourceOutboundOrderId,
    ].some((value) =>
      String(value ?? '')
        .toLowerCase()
        .includes(term),
    );
    const matchStatus = statusFilter === 'ALL' || getRepairDisplayStatus(t) === statusFilter;
    return matchSearch && matchStatus;
  });

  const groupedWorkshopTasks = useMemo(() => {
    const groups = new Map();
    filteredTasks.forEach((task) => {
      const sourceId = task.sourceOutboundOrderId;
      const key = task.repairAssignmentId
        ? `assignment-${task.repairAssignmentId}`
        : sourceId
          ? `outbound-${sourceId}`
          : `repair-${task.repairOrderId}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          assignmentId: task.repairAssignmentId,
          sourceOutboundOrderId: sourceId || null,
          sourceOutboundOrderCode: task.sourceOutboundOrderCode || null,
          sourceHandoverCode: task.sourceHandoverCode || null,
          tasks: [],
        });
      }
      groups.get(key).tasks.push(task);
    });
    return [...groups.values()];
  }, [filteredTasks]);

  const eligibleReturns = ['ALL', 'RETURN_INSPECTION'].includes(statusFilter)
    ? filteredReturnInspectionTasks
    : [];
  const eligibleGroups = statusFilter !== 'RETURN_INSPECTION' ? groupedWorkshopTasks : [];
  const listCount =
    taskCategory === 'ONSITE'
      ? filteredOnSiteTasks.length
      : eligibleReturns.length + eligibleGroups.length;
  const pageSize = 10;
  const listPages = Math.max(1, Math.ceil(listCount / pageSize));
  const activePage = Math.min(taskPage, listPages);
  const pageStart = (activePage - 1) * pageSize;
  const pageReturns = eligibleReturns.slice(pageStart, pageStart + pageSize);
  const pageGroups = eligibleGroups.slice(
    Math.max(0, pageStart - eligibleReturns.length),
    Math.max(0, pageStart + pageSize - eligibleReturns.length),
  );
  const pageOnSite = filteredOnSiteTasks.slice(pageStart, pageStart + pageSize);
  useEffect(() => {
    setTaskPage(1);
  }, [search, statusFilter, onSiteStatusFilter, taskCategory]);

  const getTaskStatusBadge = (task) => {
    const displayStatus = getRepairDisplayStatus(task);
    const showContinuation =
      task.isSourceCancelled &&
      task.canContinueAfterCancellation &&
      !['COMPLETED', 'UNREPAIRABLE', 'REWORK_REQUESTED'].includes(displayStatus);
    return (
      <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
        {(task.isSourceCancelled || task.status === 'CANCELLED') && getStatusBadge('CANCELLED')}
        {showContinuation
          ? <span className="repair-status-badge in_progress"><Wrench size={12} /> Tiếp tục sửa</span>
          : task.status !== 'CANCELLED' && getStatusBadge(displayStatus)}
      </span>
    );
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="repair-status-badge pending"><Clock3 size={12} /> Chờ kiểm định</span>
        );
      case 'NOT_FOUND':
        return (
          <span className="repair-status-badge rejected"><AlertTriangle size={12} /> Không tìm thấy</span>
        );
      case 'INSPECTING':
        return (
          <span className="repair-status-badge inspecting"><Search size={12} /> Đang kiểm định</span>
        );
      case 'REWORK_REQUESTED':
        return (
          <span className="repair-status-badge inspecting"><RotateCcw size={12} /> Yêu cầu sửa lại</span>
        );
      case 'PENDING_REVIEW':
        return (
          <span className="repair-status-badge pending_review"><AlertTriangle size={12} /> Chờ xem xét</span>
        );
      case 'REPORT_SUBMITTED':
        return (
          <span className="repair-status-badge approved"><FileText size={12} /> Đã gửi báo cáo</span>
        );
      case 'REJECTED':
        return (
          <span className="repair-status-badge rejected"><X size={12} /> Từ chối</span>
        );
      case 'APPROVED':
        return (
          <span className="repair-status-badge approved"><Package size={12} /> Đã duyệt (Chờ LK)</span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="repair-status-badge in_progress"><Wrench size={12} /> Đang sửa chữa</span>
        );
      case 'PENDING_QA':
        return (
          <span className="repair-status-badge pending_qa"><CheckCircle2 size={12} /> Chờ QC</span>
        );
      case 'COMPLETED':
        return (
          <span className="repair-status-badge completed"><CheckCircle2 size={12} /> Hoàn thành</span>
        );
      case 'UNREPAIRABLE':
        return (
          <span className="repair-status-badge rejected"><X size={12} /> Không thể sửa chữa</span>
        );
      case 'CANCELLED':
        return (
          <span className="repair-status-badge cancelled"><X size={12} /> Đã hủy</span>
        );
      default:
        return (
          <span className="repair-status-badge">{status}</span>
        );
    }
  };

  const renderReturnInspectionWorkspace = () => {
    if (!selectedReturnTask) {
      return null;
    }
    const task = selectedReturnTask;
    const ret = task.parsedReturn || {};
    const item = task.items?.[0] || {};
    const inspectionLocation = warehouseLocations.find(
      (location) => String(location.locationId) === String(ret.inspectionLocationId),
    );
    const inspectionLocationLabel = inspectionLocation
      ? formatInstrumentLocation(inspectionLocation)
      : ret.inspectionLocationName ||
        (ret.inspectionLocationId ? `Vị trí #${ret.inspectionLocationId}` : 'Chưa xác định vị trí');
    const purchasePrice = Number(item.purchasePrice || 0);
    const priorRepairCost = Number(item.priorRepairCost || 0);

    return (
      <div className="repair-task-detail-workspace">
        <div className="repair-task-workspace-header">
          <div>
            <h2>Kiểm tra sản phẩm hoàn - Đơn {task.orderCode || `DSP-${task.dispatchOrderId}`}</h2>
            <div className="repair-task-header-meta">
              <span>Mã điều vận: <strong>DSP-{task.dispatchOrderId}</strong></span>
              <span>Khách hàng: <strong>{task.handoverInfo?.customerName || 'Khách hàng'}</strong></span>
              {task.handoverInfo?.customerPhone && <span>SĐT: <strong>{task.handoverInfo.customerPhone}</strong></span>}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                Trạng thái: 
                {ret.status === 'InspectionAssigned' && (
                  <span className="repair-status-badge inspecting" style={{ background: '#faf5ff', color: '#7e22ce', border: '1px solid #e9d5ff' }}>
                    <Clock3 size={12} /> Chờ KTV kiểm tra & Báo cáo
                  </span>
                )}
                {ret.status === 'Completed' && (
                  <span className="repair-status-badge completed">
                    <CheckCircle2 size={12} /> {ret.inspectionResults ? 'Đã kiểm tra và xếp kho' : ret.isRepairable ? 'Đã kiểm tra (Đàn có thể sửa)' : 'Đã kiểm tra (Chuyển thanh lý)'}
                  </span>
                )}
                {ret.status === 'Rejected' && (
                  <span className="repair-status-badge rejected">
                    <X size={12} /> Từ chối hoàn (Không đúng sản phẩm)
                  </span>
                )}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            {ret.status === 'InspectionAssigned' && (
              <button
                type="button"
                className="repair-task-btn primary"
                style={{ fontSize: '13px', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#2563eb', color: '#fff' }}
                onClick={() => setShowInspectionReportModal(true)}
                disabled={submitting}
              >
                <ClipboardCheck size={16} /> Kiểm tra sản phẩm hoàn & Báo cáo
              </button>
            )}
          </div>
        </div>

        <div className="repair-workspace-scrollable" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {(ret.inspectionLocationId || ret.inspectionItemIds?.length > 0) && (
            <div style={{ background: '#f5f3ff', borderRadius: 10, padding: 16, border: '1px solid #ddd6fe' }}>
              <h4 style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 8, color: '#6d28d9' }}>
                <MapPin size={17} /> Vị trí chờ kiểm tra
              </h4>
              <strong>{inspectionLocationLabel}</strong>
            </div>
          )}
          {/* Box 1: Thông tin hoàn trả từ khách hàng */}
          {ret.inspectionItemIds?.length > 0 && <div>
            <h4>Đàn mới nhận hoàn cần kiểm tra (đã chuyển đàn cũ)</h4>
            <ul>{task.items.filter(instrument => ret.inspectionItemIds.includes(instrument.instrumentId)).map(instrument =>
              <li key={instrument.instrumentId}>{instrument.brandName} {instrument.modelName} — Serial: {instrument.serialNumber}</li>)}</ul>
            {ret.inspectionResults?.map(result => <p key={result.instrumentId}>Serial {result.serialNumber}: <strong>{result.decision === 'Resale' ? 'Đàn cũ — Nhập kho bán lại' : 'Chờ thanh lý'}</strong> — {result.locationName}. {result.notes}</p>)}
          </div>}
          <div style={{ background: '#eff6ff', borderRadius: '10px', padding: '16px', border: '1px solid #bfdbfe' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#1e40af', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <RotateCcw size={16} /> Thông tin hoàn trả từ khách hàng
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px', fontSize: '13px' }}>
              <div>Lý do khách hàng hoàn: <strong style={{ color: '#0f172a' }}>"{ret.reason || 'Khách không ưng ý / lỗi kỹ thuật'}"</strong></div>
              <div>Hàng về xưởng lúc: <strong>{formatDateTime(ret.arrivedAt)}</strong></div>
              <div>Người nhận hoàn tại kho: <strong>{ret.arrivedBy || 'Nhân viên kho'}</strong></div>
            </div>
            {ret.instructions && (
              <div style={{ marginTop: '10px', padding: '10px 14px', background: '#fff', borderRadius: '8px', border: '1px solid #dbeafe', fontSize: '13px', color: '#1e40af' }}>
                <strong>Chỉ dẫn từ Quản lý/Owner:</strong> {ret.instructions}
              </div>
            )}
          </div>

          {/* Box 2: Thông tin đàn xuất đi ban đầu để đối chiếu */}
          <div style={{ background: '#ffffff', borderRadius: '10px', padding: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Package size={16} /> Nhạc cụ xuất đi ban đầu (Cần đối soát tại xưởng)
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px', fontSize: '13px' }}>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Số Serial ban đầu</span>
                <strong style={{ fontSize: '15px', color: '#0f172a' }}>{item.serialNumber || 'Chưa có serial'}</strong>
              </div>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Thương hiệu & Model</span>
                <strong style={{ fontSize: '14px', color: '#0f172a' }}>{item.brandName} - {item.modelName}</strong>
              </div>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Giá nhập ban đầu</span>
                <strong style={{ fontSize: '14px', color: '#0f172a' }}>{purchasePrice.toLocaleString()} VNĐ</strong>
              </div>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Chi phí sửa trước đó</span>
                <strong style={{ fontSize: '14px', color: '#0f172a' }}>{priorRepairCost.toLocaleString()} VNĐ</strong>
              </div>
            </div>
          </div>

          {/* Box 3: Kết quả kiểm tra nếu đã hoàn tất */}
          {ret.status === 'Completed' && !ret.inspectionResults && (
            <div style={{ background: '#f0fdf4', borderRadius: '10px', padding: '16px', border: '1px solid #bbf7d0' }}>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#166534', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} /> Kết quả kiểm tra sản phẩm hoàn
              </h4>
              <div style={{ fontSize: '13px', color: '#166534', lineHeight: '1.6' }}>
                <div>Đối soát sản phẩm: <strong>Đúng sản phẩm gửi đi ban đầu</strong></div>
                <div>Khả năng sửa chữa: <strong>{ret.isRepairable ? 'Đàn có thể sửa chữa' : 'Không thể sửa chữa (Chuyển thanh lý)'}</strong></div>
                {ret.isRepairable && (
                  <div style={{ marginTop: '8px', padding: '10px 14px', background: '#fff', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>Giá nhập mới ghi nhận vào kho:</span>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#15803d', marginTop: '2px' }}>
                      {purchasePrice.toLocaleString()} VNĐ (Giá nhập) + {priorRepairCost.toLocaleString()} VNĐ (Giá sửa trước) = {Number(ret.newPurchasePrice || (purchasePrice + priorRepairCost)).toLocaleString()} VNĐ
                    </div>
                  </div>
                )}
                {ret.notes && <div style={{ marginTop: '8px' }}>Ghi chú KTV: <em>{ret.notes}</em></div>}
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '8px' }}>
                  Kiểm tra bởi: <strong>{ret.inspectedBy || 'Kỹ thuật viên'}</strong> lúc {formatDateTime(ret.inspectedAt)}
                </div>
              </div>
            </div>
          )}

          {ret.status === 'Rejected' && (
            <div style={{ background: '#fef2f2', borderRadius: '10px', padding: '16px', border: '1px solid #fecaca' }}>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} /> Từ chối hoàn hàng
              </h4>
              <div style={{ fontSize: '13px', color: '#991b1b', lineHeight: '1.6' }}>
                <div>Kết quả đối soát: <strong>Không đúng sản phẩm gửi đi ban đầu (Sai số serial hoặc sai đàn)</strong></div>
                <div>Xử lý: Đàn đã được phân loại vào <strong>Khu vực thanh lý</strong>.</div>
                {ret.notes && <div style={{ marginTop: '8px' }}>Ghi chú KTV: <em>{ret.notes}</em></div>}
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '8px' }}>
                  Kiểm tra bởi: <strong>{ret.inspectedBy || 'Kỹ thuật viên'}</strong> lúc {formatDateTime(ret.inspectedAt)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const ON_SITE_STATUS_FILTERS = [
    { value: 'ALL', label: 'Tất cả' },
    { value: 'Assigned', label: 'Chờ xuất LK' },
    { value: 'MaterialsIssued', label: 'Đã xuất LK' },
    { value: 'Approved', label: 'Đã duyệt kết quả' },
  ];

  const chooseWorkshopStatus = (value) => {
    setStatusFilter(value);
    if (
      value === 'RETURN_INSPECTION' &&
      returnInspectionTasks.length > 0 &&
      !selectedReturnTaskId
    ) {
      setSelectedReturnTaskId(returnInspectionTasks[0].dispatchOrderId);
      setSelectedTaskId(null);
    }
  };
  const mobileStatusOptions =
    taskCategory === 'WORKSHOP'
      ? STATUS_FILTERS.map((filter) => {
          const count =
            filter.value === 'ALL'
              ? tasks.length + returnInspectionTasks.length
              : filter.value === 'RETURN_INSPECTION'
                ? returnInspectionTasks.length
                : tasks.filter((task) => getRepairDisplayStatus(task) === filter.value).length;
          return { value: filter.value, label: `${filter.label} (${count})` };
        })
      : ON_SITE_STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: `${filter.label} (${
            filter.value === 'ALL'
              ? onSiteTasks.length
              : onSiteTasks.filter(
                  (task) => (task.parsedRepair?.status || 'Assigned') === filter.value,
                ).length
          })`,
        }));

  if (currentRole && !isRepairTechnician) {
    return null;
  }

  return (
    <div className="personnel-layout technician-repair-page">
      <Sidebar />
      <main className="personnel-main repair-task-page">
        <Header />
        <div className="repair-task-container">
          
          {/* Header */}
          <div className="repair-task-header">
            <div>
              <span className="repair-task-eyebrow"><Wrench size={15} /> Công việc kỹ thuật</span>
              <h1>Nhiệm Vụ Kiểm Định & Sửa Chữa</h1>
            </div>
          </div>

          {isMobileFilters ? <div className="repair-task-mobile-filters">
            <div className="repair-task-mobile-filter-field">
              <label htmlFor="repair-task-category-filter">Loại nhiệm vụ</label>
              <MobileSelect id="repair-task-category-filter" label="Loại nhiệm vụ" value={taskCategory}
                onChange={value => { setTaskCategory(value); setSearch(''); }} options={[
                  { value: 'WORKSHOP', label: `Tại xưởng (${tasks.length + returnInspectionTasks.length})${pendingReturnCount > 0 ? ` · ${pendingReturnCount} chờ kiểm tra hoàn` : ''}` },
                  { value: 'ONSITE', label: `Tận nơi (${onSiteTasks.length})${onSitePendingCount > 0 ? ` · ${onSitePendingCount} chờ xuất linh kiện` : ''}` },
                  { value: 'WARRANTY', label: `Bảo hành đàn (${warrantyCount})` },
                ]} />
            </div>
            {taskCategory !== 'WARRANTY' && <div className="repair-task-mobile-filter-field">
              <label htmlFor="repair-task-status-filter">Trạng thái nhiệm vụ</label>
              <MobileSelect id="repair-task-status-filter" label="Trạng thái nhiệm vụ"
                value={taskCategory === 'WORKSHOP' ? statusFilter : onSiteStatusFilter} options={mobileStatusOptions}
                onChange={taskCategory === 'WORKSHOP' ? chooseWorkshopStatus : setOnSiteStatusFilter} />
            </div>}
          </div> : <>
          {/* Category Tabs: Sửa chữa tại kho vs Sửa chữa tận nơi */}
          <div className="repair-task-category-tabs" aria-label="Loại nhiệm vụ">
            <button
              type="button"
              className={`repair-cat-btn ${taskCategory === 'WORKSHOP' ? 'active' : ''}`}
              aria-pressed={taskCategory === 'WORKSHOP'}
              onClick={() => { setTaskCategory('WORKSHOP'); setSearch(''); }}
            >
              <Wrench size={15} aria-hidden="true" />
              <span className="repair-category-label"><span className="repair-category-desktop-prefix">Nhiệm vụ </span>Tại xưởng</span>
              <span className="repair-category-total">{tasks.length + returnInspectionTasks.length}</span>
              {pendingReturnCount > 0 && (
                <span style={{
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '10px'
                }}>
                  {pendingReturnCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`repair-cat-btn ${taskCategory === 'ONSITE' ? 'active' : ''}`}
              aria-pressed={taskCategory === 'ONSITE'}
              onClick={() => { setTaskCategory('ONSITE'); setSearch(''); }}
            >
              <Truck size={15} aria-hidden="true" />
              <span className="repair-category-label"><span className="repair-category-desktop-prefix">Sửa chữa </span>Tận nơi</span>
              <span className="repair-category-total">{onSiteTasks.length}</span>
              {onSitePendingCount > 0 && (
                <span style={{
                  background: taskCategory === 'ONSITE' ? '#fff' : '#ef4444',
                  color: taskCategory === 'ONSITE' ? '#2563eb' : '#fff',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '10px'
                }}>
                  {onSitePendingCount}
                </span>
              )}
            </button>
            <button type="button" className={`repair-cat-btn warranty-category ${taskCategory === 'WARRANTY' ? 'active' : ''}`}
              aria-pressed={taskCategory === 'WARRANTY'} onClick={() => { setTaskCategory('WARRANTY'); setSearch(''); }}>
              <ShieldCheck size={15} aria-hidden="true" /> <span className="repair-category-label">Bảo hành đàn</span>
              <span className="repair-category-total">{warrantyCount}</span>
            </button>
          </div>

          {/* Filter Pills */}
          {taskCategory !== 'WARRANTY' && <div className="repair-task-filter-pills">
            {taskCategory === 'WORKSHOP' ? (
              STATUS_FILTERS.map(f => {
                let count = 0;
                if (f.value === "ALL") {
                  count = tasks.length + returnInspectionTasks.length;
                } else if (f.value === "RETURN_INSPECTION") {
                  count = returnInspectionTasks.length;
                } else {
                  count = tasks.filter(t => getRepairDisplayStatus(t) === f.value).length;
                }
                return (
                  <button
                    type="button"
                    key={f.value}
                    className={`repair-pill-btn ${statusFilter === f.value ? 'active' : ''}`}
                    aria-pressed={statusFilter === f.value}
                    onClick={() => chooseWorkshopStatus(f.value)}
                  >
                    {f.label}
                    <span
                      className="repair-pill-badge"
                      style={f.value === 'RETURN_INSPECTION' && pendingReturnCount > 0 ? { background: '#ef4444', color: '#fff' } : {}}
                    >
                      {count}
                    </span>
                  </button>
                );
              })
            ) : (
              ON_SITE_STATUS_FILTERS.map(f => {
                const count = f.value === "ALL"
                  ? onSiteTasks.length
                  : onSiteTasks.filter(t => (t.parsedRepair?.status || 'Assigned') === f.value).length;
                return (
                  <button
                    type="button"
                    key={f.value}
                    className={`repair-pill-btn ${onSiteStatusFilter === f.value ? 'active' : ''}`}
                    aria-pressed={onSiteStatusFilter === f.value}
                    onClick={() => setOnSiteStatusFilter(f.value)}
                  >
                    {f.label}
                    <span className="repair-pill-badge">{count}</span>
                  </button>
                );
              })
            )}
          </div>}
          </>}

          {/* Main 2-Column Split View */}
          {taskCategory === 'WARRANTY' ? <WarrantyTechnicianTasks currentUserId={currentUserId} onCountChange={setWarrantyCount} /> : <div className="repair-task-split-view">
            
            {/* Left Column: Task List */}
            <aside className={`repair-task-sidebar-card ${showMobileTaskList ? 'mobile-expanded' : ''}`}>
              <div className="repair-task-list-heading"><strong>Danh sách nhiệm vụ</strong><span>{listCount} {taskCategory === 'ONSITE' ? 'nhiệm vụ' : 'đơn/nhóm'}</span></div>
              <button type="button" className="repair-mobile-task-toggle"
                aria-expanded={showMobileTaskList} aria-controls="technician-task-list"
                onClick={() => setShowMobileTaskList(previous => !previous)}>
                <span className="repair-mobile-toggle-icon"><Layers size={18} /></span>
                <span className="repair-mobile-toggle-copy"><strong>Danh sách nhiệm vụ</strong><small>{taskCategory === 'ONSITE' ? filteredOnSiteTasks.length : filteredTasks.length + (['ALL', 'RETURN_INSPECTION'].includes(statusFilter) ? filteredReturnInspectionTasks.length : 0)} nhiệm vụ phù hợp</small></span>
                <ChevronDown className={`repair-mobile-toggle-chevron${showMobileTaskList ? ' is-open' : ''}`} size={18} aria-hidden="true" />
              </button>
              <div className="repair-task-search-bar">
                <Search size={16} color="#64748b" />
                <input
                  type="text"
                  aria-label={taskCategory === 'WORKSHOP' ? 'Tìm mã sửa chữa, đơn xuất hoặc serial' : 'Tìm mã đơn, tên khách hoặc số điện thoại'}
                  placeholder={taskCategory === 'WORKSHOP' ? "Tìm mã sửa chữa, đơn xuất, serial..." : "Tìm mã đơn, tên khách, số điện thoại..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="repair-task-list-container" id="technician-task-list"
                onClick={event => {
                  const card = event.target.closest('.repair-task-item-card');
                  if (card && card.getAttribute('aria-disabled') !== 'true' && !event.target.closest('button')) { openMobileWorkspace(); }
                }}>
                {taskCategory === 'WORKSHOP' ? (
                  <>
                    {loading && <UnifiedLoading compact message="Đang tải danh sách nhiệm vụ..." />}
                    {!loading && filteredTasks.length === 0 && (statusFilter !== 'RETURN_INSPECTION' && filteredReturnInspectionTasks.length === 0) && (
                      <div style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8", fontSize: "13px" }}>
                        <Package size={32} style={{ margin: "0 auto 8px", opacity: 0.5 }} />
                        Không có nhiệm vụ nào phù hợp.
                      </div>
                    )}

                    {/* Danh sách nhiệm vụ kiểm tra sản phẩm hoàn tại xưởng */}
                    {pageReturns.map((task) => {
                      const isSelected = selectedReturnTaskId === task.dispatchOrderId;
                      const ret = task.parsedReturn || {};
                      const item = task.items?.[0] || {};
                      return (
                        <div
                          key={`return-${task.dispatchOrderId}`}
                          className={`repair-task-item-card ${isSelected ? 'selected' : ''}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setSelectedReturnTaskId(task.dispatchOrderId);
                              setSelectedTaskId(null);
                              openMobileWorkspace();
                            }
                          }}
                          style={{ borderLeft: isSelected ? '4px solid #2563eb' : '4px solid #7e22ce' }}
                          onClick={() => {
                            setSelectedReturnTaskId(task.dispatchOrderId);
                            setSelectedTaskId(null);
                          }}
                        >
                          <div className="repair-task-item-header">
                            <span className="repair-task-item-code">{task.orderCode || `DSP-${task.dispatchOrderId}`}</span>
                            {ret.status === 'InspectionAssigned' ? (
                              <span className="repair-status-badge inspecting" style={{ background: '#faf5ff', color: '#7e22ce', border: '1px solid #e9d5ff' }}>
                                <Clock3 size={12} /> Chờ kiểm tra hoàn
                              </span>
                            ) : ret.status === 'Completed' ? (
                              <span className="repair-status-badge completed">
                                <CheckCircle2 size={12} /> {ret.isRepairable ? 'Đã nhận hoàn (Cất kho)' : 'Đã duyệt (Thanh lý)'}
                              </span>
                            ) : (
                              <span className="repair-status-badge rejected">
                                <X size={12} /> Từ chối hoàn
                              </span>
                            )}
                          </div>

                          <div className="repair-task-item-sub">
                            <strong style={{ color: '#0f172a' }}>{item.brandName} {item.modelName || 'Nhạc cụ'}</strong>
                            {item.serialNumber && (
                              <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '6px' }}>
                                SN: {item.serialNumber}
                              </span>
                            )}
                          </div>

                          <div style={{ fontSize: '12px', color: '#1e40af', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <RotateCcw size={12} /> Khách: {task.handoverInfo?.customerName || 'Khách hàng'}
                          </div>

                          <div className="repair-task-item-meta" style={{ marginTop: '6px' }}>
                            <span><Clock3 size={13} /> {formatDateTime(ret.arrivedAt, 'Vừa về xưởng')}</span>
                            <span style={{ color: '#7e22ce', fontWeight: 600 }}>📦 Hàng hoàn tại xưởng</span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Danh sách nhiệm vụ sửa chữa xưởng thông thường */}
                    {pageGroups.map((group) => {
                      const isHandoverGroup = Boolean(group.assignmentId || group.sourceOutboundOrderId);
                      return (
                        <div key={group.key} className={`repair-task-group ${isHandoverGroup ? 'handover' : 'single'}`}>
                          {isHandoverGroup && (
                            <div className="repair-task-group-header">
                              <div>
                                <span>{group.assignmentId ? 'Đơn sửa chữa' : 'Đơn xuất hàng'}</span>
                                <strong>{group.assignmentId ? `SC-${group.assignmentId}` : group.sourceHandoverCode || group.sourceOutboundOrderCode || `#${group.sourceOutboundOrderId}`}</strong>
                              </div>
                              <span className="repair-task-group-count">{group.tasks.length} đàn</span>
                            </div>
                          )}
                          <div className="repair-task-group-items">
                            {group.tasks.map((task) => {
                              const isSelected = selectedTaskId === task.repairOrderId && !selectedReturnTaskId;
                              const disabled = task.status === 'CANCELLED';
                              const hasSlip = task.hasRequestedParts === true;
                              const normalizedCondition = String(task.instrumentCondition || '').trim().toLowerCase();
                              const isRepairedInstrument = ['repaired', 'đã sửa chữa'].includes(normalizedCondition);
                              const conditionLabel = isRepairedInstrument ? 'Đàn đã sửa chữa' : 'Đàn cũ';
                              return (
                                <div
                                  key={task.repairOrderId}
                                  className={`repair-task-item-card ${isSelected ? 'selected' : ''}`}
                                  aria-disabled={disabled}
                                  style={disabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                                  role="button"
                                  tabIndex={disabled ? -1 : 0}
                                  onClick={() => {
                                    if (disabled) { return; }
                                    setSelectedTaskId(task.repairOrderId);
                                    setSelectedReturnTaskId(null);
                                  }}
                                  onKeyDown={(event) => {
                                    if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
                                      event.preventDefault();
                                      setSelectedTaskId(task.repairOrderId);
                                      setSelectedReturnTaskId(null);
                                      openMobileWorkspace();
                                    }
                                  }}
                                >
                                  <div className="repair-task-item-header">
                                    <span className="repair-task-item-code">#{task.repairOrderId}</span>
                                    {getTaskStatusBadge(task)}
                                  </div>
                                  <div className="repair-task-item-sub">
                                    <strong style={{ color: '#0f172a' }}>{task.serialNumber || task.inventoryNumber || `Đàn #${task.instrumentId}`}</strong>
                                    <span className={`repair-instrument-condition-tag ${isRepairedInstrument ? 'repaired' : 'used'}`}>{conditionLabel}</span>
                                    {hasSlip && <span className="repair-task-parts-tag">
                                      📦 {getRepairDisplayStatus(task) === 'REPORT_SUBMITTED' && !task.isMaterialsIssued ? 'Chưa lấy linh kiện' : 'Có phiếu LK'}
                                    </span>}
                                  </div>
                                  <div className="repair-task-item-meta">
                                    <span><Clock3 size={13} /> {formatDateTime(task.createdAt)}</span>
                                    {isAdmin && <span><User size={13} /> {task.technicianUsername || 'Chưa phân công'}</span>}
                                  </div>
                                  {isRepairedInstrument && task.status === 'PENDING' && !task.isSourceCancelled && (
                                    <button type="button" className="repair-task-btn repair-task-skip-btn" disabled={submitting}
                                      onKeyDown={event => event.stopPropagation()}
                                      onClick={event => { event.stopPropagation(); handleReportNoRepairNeeded(task); }}>
                                      <CheckCircle2 size={12} /> Bỏ qua kiểm tra
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {filteredOnSiteTasks.length === 0 && (
                      <div style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8", fontSize: "13px" }}>
                        <Truck size={32} style={{ margin: "0 auto 8px", opacity: 0.5 }} />
                        Không có nhiệm vụ sửa chữa tận nơi nào.
                      </div>
                    )}
                    {pageOnSite.map((task) => {
                      const isSelected = selectedOnSiteTask?.onSiteTaskKey === task.onSiteTaskKey;
                      const repair = task.parsedRepair || {};
                      return (
                        <div
                          key={task.onSiteTaskKey}
                          className={`repair-task-item-card onsite-task-list-card ${isSelected ? 'selected' : ''}`}
                          role="button"
                          tabIndex={0}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setSelectedOnSiteId(task.onSiteTaskKey);
                              openMobileWorkspace();
                            }
                          }}
                          onClick={() => setSelectedOnSiteId(task.onSiteTaskKey)}
                        >
                          <div className="repair-task-item-header">
                            <span className="repair-task-item-code">{task.orderCode || `DSP-${task.dispatchOrderId}`}</span>
                            {(!repair.status || repair.status === 'Assigned') && (
                              <span className="repair-status-badge inspecting"><Clock3 size={12} /> Chờ xuất LK</span>
                            )}
                            {repair.status === 'MaterialsIssued' && (
                              <span className="repair-status-badge in_progress"><Package size={12} /> Đã xuất LK</span>
                            )}
                            {repair.status === 'Reported' && (
                              <span className="repair-status-badge pending_review"><AlertTriangle size={12} /> Đã báo cáo</span>
                            )}
                            {repair.status === 'Approved' && (
                              <span className={`repair-status-badge ${repair.repairResult === 'Repaired' ? 'completed' : 'rejected'}`}>
                                <CheckCircle2 size={12} /> {repair.instrumentReports?.length > 1
                                  ? `Đã sửa ${repair.instrumentReports.filter(report => report.repairResult === 'Repaired').length}/${repair.instrumentReports.length} đàn`
                                  : repair.repairResult === 'Repaired' ? 'Đã sửa' : 'Không sửa được'}
                              </span>
                            )}
                          </div>

                          <div className="repair-task-item-sub">
                            <span>Tên khách: </span>
                            <strong style={{ color: '#0f172a' }}>{task.handoverInfo?.customerName || 'Khách hàng'}</strong>
                          </div>

                          <div className="repair-task-item-sub">
                            <span>Số điện thoại: </span>
                            <span style={{ color: '#0f172a' }}>{task.handoverInfo?.customerPhone || 'Chưa có thông tin'}</span>
                          </div>

                          <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                            <span>Tên đàn: </span>
                            {task.items?.map(i => [i.brandName, i.modelName].filter(Boolean).join(' ')).filter(Boolean).join(', ') || 'Chưa có thông tin'}
                          </div>

                          {repair.notes?.trim() && (
                            <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                              <span>Ghi chú: </span>{repair.notes}
                            </div>
                          )}

                          <div className="repair-task-item-meta" style={{ marginTop: '6px' }}>
                            <span><Calendar size={13} /> Hạn: {repair.deadline || '—'}</span>
                            {repair.parts?.length > 0 && (
                              <span style={{ color: '#059669', fontWeight: 600 }}>🛠️ {repair.parts.length} LK</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
              {listCount > 0 && <div className="repair-task-pagination">
                <span>Hiển thị {Math.min(pageSize, listCount - pageStart)} / {listCount} {taskCategory === 'ONSITE' ? 'nhiệm vụ' : 'đơn/nhóm'}</span>
                <Pagination page={activePage} totalPages={listPages} onChange={setTaskPage} label="Phân trang nhiệm vụ" />
              </div>}
            </aside>

            {/* Right Column: Task Detail Workspace */}
            <section className="repair-task-workspace-card" ref={workspaceRef} aria-label="Chi tiết công việc kỹ thuật">
              {taskCategory === 'WORKSHOP' ? (
                selectedReturnTaskId && selectedReturnTask ? (
                  renderReturnInspectionWorkspace()
                ) : (
                <>
                  {selectedTask ? (
                <>
                  <div className="repair-task-workspace-header repair-workshop-header">
                    <div>
                      <div className="repair-workshop-heading">
                        <h2>{details.repairAssignmentId ? `Đơn sửa chữa SC-${details.repairAssignmentId}` : `Đơn sửa chữa #${details.repairOrderId}`}</h2>
                        {getTaskStatusBadge(details)}
                      </div>
                      <dl className="repair-workshop-meta">
                        <div><dt>Serial / Mã nhạc cụ</dt><dd>{details.serialNumber || details.inventoryNumber || details.instrumentId}</dd></div>
                        <div><dt>Model · Thương hiệu</dt><dd>{[details.modelName, details.makerName].filter(Boolean).join(' · ') || 'Chưa có thông tin'}</dd></div>
                        <div className="repair-workshop-location">
                          <dt>Vị trí lưu trữ</dt>
                          <dd>{storageLocation.locationId || storageLocation.locationCode ? (
                            <button type="button" className="repair-storage-map-link" aria-haspopup="dialog"
                              onClick={() => setStorageMapTarget({ id: storageLocation.locationId, code: storageLocation.locationCode, label: currentStorageLocationLabel })}>
                              <MapPin size={15} />{currentStorageLocationLabel}
                            </button>
                          ) : <><MapPin size={14} />{currentStorageLocationLabel}</>}</dd>
                        </div>
                      </dl>
                      <div className="repair-workshop-dates">
                        <span><Calendar size={13} /> Ngày nhận: {formatDateTime(details.createdAt)}</span>
                        {details.completionDate && (
                          <span><CheckCircle2 size={13} /> Hoàn thành: {formatDateTime(details.completionDate)}</span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <fieldset disabled={overdue} className="repair-deadline-actions">
                      {details.status === "PENDING" && (
                        <>
                          {!details.isSourceCancelled && ['repaired', 'đã sửa chữa'].includes(String(details.instrumentCondition || '').trim().toLowerCase()) && (
                            <button type="button" className="repair-task-btn secondary" disabled={submitting}
                              onClick={() => handleReportNoRepairNeeded(details)}>
                              <CheckCircle2 size={15} /> Bỏ qua kiểm tra
                            </button>
                          )}
                          <button
                            type="button"
                            className="repair-task-btn info"
                            onClick={() => handleUpdateStatus("INSPECTING")}
                            disabled={submitting}
                          >
                            <Search size={15} /> Bắt đầu kiểm định
                          </button>
                        </>
                      )}
                      {details.status === "INSPECTING" && (
                        <button
                          type="button"
                          className="repair-task-btn primary"
                          onClick={() => {
                            setReportType("REPAIRABLE");
                            refreshMaterialStock().catch(console.error);
                            setShowReportModal(true);
                          }}
                          disabled={submitting}
                        >
                          <FileText size={15} /> Tạo báo cáo kiểm định
                        </button>
                      )}
                      {details.status === "PENDING_REVIEW" && !canContinueSubmittedReport && (
                        isUnrepairableTask ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              background: '#fee2e2',
                              color: '#991b1b',
                              border: '1px solid #fecaca',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 'bold',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}>
                              <AlertTriangle size={14} color="#dc2626" /> Báo cáo không thể sửa chữa - Chờ Owner duyệt
                            </span>
                            {isOwnerOrAdmin && (
                              <>
                                <button
                                  type="button"
                                  className="repair-task-btn danger"
                                  onClick={handleApproveUnrepairable}
                                  disabled={submitting}
                                  style={{ background: '#dc2626', color: '#fff', border: '1px solid #b91c1c' }}
                                >
                                  <CheckCircle2 size={15} /> Duyệt không thể sửa (Chờ thanh lý)
                                </button>
                                <button
                                  type="button"
                                  className="repair-task-btn warning"
                                  onClick={handleRejectUnrepairable}
                                  disabled={submitting}
                                >
                                  <X size={15} /> Yêu cầu kiểm định lại
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              background: '#fef3c7',
                              color: '#92400e',
                              border: '1px solid #fde68a',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 'bold'
                            }}>
                              Đang chờ Owner xem xét duyệt
                            </span>
                          </div>
                        )
                      )}
                      {(details.status === "APPROVED" || canContinueSubmittedReport)
                        && (!isPreparingReportMaterials || (reportPartsReady && !needsMaterialSelection)) && (
                        <button
                          type="button"
                          className="repair-task-btn success"
                          onClick={() => handleUpdateStatus("IN_PROGRESS")}
                          disabled={submitting}
                        >
                          <CheckCircle2 size={15} /> {activeParts.length ? 'Đã nhận linh kiện & Bắt đầu sửa' : 'Bắt đầu sửa'}
                        </button>
                      )}
                      {details.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          className="repair-task-btn warning"
                          onClick={async () => {
                            const confirmed = await modal.confirm({
                              title: "Gửi báo cáo chất lượng",
                              message: "Bạn có chắc chắn muốn gửi báo cáo chất lượng lên Owner?",
                              variant: "primary",
                              confirmText: "Gửi báo cáo",
                            });
                            if (confirmed) {
                              handleUpdateStatus("PENDING_QA");
                            }
                          }}
                          disabled={submitting || hasUnfinalizedMaterialUsage}
                          title={hasUnfinalizedMaterialUsage ? "Phải chốt thực dùng cho tất cả linh kiện trước khi gửi báo cáo QC" : undefined}
                        >
                          <FileText size={15} /> Gửi báo cáo QC
                        </button>
                      )}
                    </fieldset>
                  </div>

                  <div className="repair-task-workspace-body">
                    <RepairDeadlinePanel key={details.repairAssignmentId} order={details} now={now}
                      onChanged={() => Promise.all([loadTasks(), loadTaskDetails(selectedTaskId, true)])} />
                    {isPreparingReportMaterials && !reportPartsReady && <div className="repair-picking-box">
                      <p>Đang chờ dữ liệu linh kiện của báo cáo.</p>
                      <button type="button" className="repair-task-btn secondary"
                        onClick={() => loadTaskDetails(selectedTaskId, true)}>Tải lại linh kiện</button>
                    </div>}
                    {needsMaterialSelection && materialLocations === null && <div className="repair-picking-box">
                      <p>Đang chờ dữ liệu thùng và vị trí tồn kho.</p>
                      <button type="button" className="repair-task-btn secondary"
                        onClick={() => refreshMaterialStock().catch(cause => modal.alert(apiErrorMessage(cause), "Lỗi", { variant: "danger" }))}>
                        Tải lại tồn kho
                      </button>
                    </div>}
                    {!overdue && needsMaterialSelection && materialLocations !== null && <RepairMaterialPickList
                      key={activeDetail.repairDetailId}
                      parts={requestedStockParts}
                      stock={sparePartsDb}
                      locations={materialLocations}
                      busy={submitting}
                      onConfirm={(picks, reason) => handleUpdateStatus("IN_PROGRESS", picks, reason)}
                      onViewLocation={setStorageMapTarget}
                    />}
                    
                    {/* Phiếu xuất kho linh kiện chỉ dẫn vị trí thùng và kệ kho theo tất cả các đợt */}
                    {(['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status)
                      || (details.status === 'PENDING_REVIEW' && activeDetail?.repairType === 'MATERIAL_SUPPLEMENT')) && (
                      <div className="repair-picking-box">
                        <div className="repair-picking-box-header">
                          <h3 className="repair-picking-box-title">
                            <Package size={20} color="#059669" />
                            Linh kiện sửa chữa
                          </h3>
                          <div className="repair-material-header-actions">
                            <span className="repair-picking-reference">{allPickingSlips.length > 1 ? `${allPickingSlips.length} đợt cấp linh kiện` : allPickingSlips[0]?.slipCode || `XK-LK-${details.repairOrderId}`}</span>
                          </div>
                        </div>

                        <RepairMaterialLedger
                          order={details}
                          embedded
                          selectedRepairDetailId={selectedRoundFilter}
                          onSaved={async () => {
                            await loadTaskDetails(selectedTaskId, true);
                            await refreshMaterialStock();
                          }}
                        />

                        {/* Thanh điều hướng tab chọn đợt xuất kho nếu có nhiều đợt */}
                        {allPickingSlips.length > 1 && (
                          <div style={{ display: 'flex', gap: '8px', margin: '8px 0 16px', flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedRoundFilter('ALL')}
                              style={{
                                padding: '6px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: selectedRoundFilter === 'ALL' ? 'bold' : '500',
                                background: selectedRoundFilter === 'ALL' ? '#059669' : '#f1f5f9',
                                color: selectedRoundFilter === 'ALL' ? '#ffffff' : '#334155',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              📋 Tất cả các đợt ({allPickingSlips.length})
                            </button>
                            {allPickingSlips.map(slip => (
                              <button
                                key={slip.repairDetailId || slip.roundNumber}
                                type="button"
                                onClick={() => setSelectedRoundFilter(slip.repairDetailId)}
                                style={{
                                  padding: '6px 14px',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  fontWeight: selectedRoundFilter === slip.repairDetailId ? 'bold' : '500',
                                  background: selectedRoundFilter === slip.repairDetailId ? '#059669' : '#f1f5f9',
                                  color: selectedRoundFilter === slip.repairDetailId ? '#ffffff' : '#334155',
                                  border: 'none',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                📦 Đợt {slip.roundNumber} {slip.isCurrentActive ? '(Đợt hiện tại)' : ''} · {slip.totalQty} cái
                                {slip.totalReturned > 0 && ` (Hoàn ${slip.totalReturned})`}
                              </button>
                            ))}
                          </div>
                        )}

                        <details className="repair-picking-history" key={`picking-history-${details.repairOrderId}`} open={visiblePickingSlips.some(slip => !slip.isPicked)}>
                          <summary><Package size={16} /><span>Phiếu cấp &amp; lịch sử nhận linh kiện</span><span className="repair-picking-history-count">{visiblePickingSlips.length} phiếu</span></summary>
                        {visiblePickingSlips.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {visiblePickingSlips.map(slip => (
                              <div
                                key={slip.repairDetailId || slip.roundNumber}
                                style={{
                                  padding: allPickingSlips.length > 1 ? '16px' : '0',
                                  borderRadius: '8px',
                                  border: allPickingSlips.length > 1
                                    ? (slip.isCurrentActive ? '1.5px solid #60a5fa' : '1px solid #e2e8f0')
                                    : 'none',
                                  background: allPickingSlips.length > 1
                                    ? (slip.isCurrentActive ? '#ffffff' : '#f8fafc')
                                    : 'transparent',
                                  boxShadow: allPickingSlips.length > 1 ? '0 1px 3px rgba(0,0,0,0.04)' : 'none'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <strong style={{ fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <Package size={17} color="#059669" />
                                      {allPickingSlips.length > 1 ? slip.slipCode : `Phiếu Xuất Kho Linh Kiện #${slip.slipCode}`}
                                    </strong>
                                    {slip.isCurrentActive && allPickingSlips.length > 1 && (
                                      <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1d4ed8', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                                        📌 Đợt hiện tại
                                      </span>
                                    )}
                                    {slip.totalReturned > 0 && (
                                      <span style={{ fontSize: '11px', background: '#ecfdf5', color: '#047857', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                                        ↩ Đã hoàn: {slip.totalReturned} cái
                                      </span>
                                    )}
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{
                                      fontSize: '12px',
                                      fontWeight: 'bold',
                                      background: slip.isPicked ? '#d1fae5' : '#fef3c7',
                                      color: slip.isPicked ? '#065f46' : '#92400e',
                                      padding: '4px 10px',
                                      borderRadius: '12px',
                                      border: slip.isPicked ? '1px solid #a7f3d0' : '1px solid #fde68a'
                                    }}>
                                      {slip.isPicked ? '🟢 KTV đã nhận linh kiện' : '🟡 Chờ lấy linh kiện'}
                                    </span>
                                  </div>
                                </div>

                                {!slip.isPicked && (
                                  <p className="repair-picking-box-sub" style={{ margin: '0 0 10px' }}>
                                    {`Đơn đã được duyệt xuất kho ${allPickingSlips.length > 1 ? `đợt ${slip.roundNumber}` : ''}. Kỹ thuật viên vui lòng đến đúng các thùng và kệ kho bên dưới để lấy linh kiện:`}
                                  </p>
                                )}

                                {slip.items && slip.items.length > 0 ? (
                                  <div className="repair-picking-history-table-wrap" role="region" aria-label={`Chi tiết phiếu ${slip.slipCode}`} tabIndex={0}>
                                    <table className="repair-picking-table repair-picking-history-table">
                                      <thead>
                                        <tr>
                                          <th>Linh kiện</th>
                                          <th style={{ textAlign: 'center' }}>Đã nhận</th>
                                          <th style={{ textAlign: 'center' }}>Thực Dùng</th>
                                          <th style={{ textAlign: 'center' }}>Hoàn Trả Kho</th>
                                          <th>Thùng &amp; vị trí kho</th>
                                          <th>Chỉ Dẫn &amp; Trạng Thái</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {slip.items.map((item, idx) => {
                                          const partCodeDisplay = item.partCode || (sparePartsDb || []).find(s =>
                                            (item.sparePartId && Number(s.sparePartId) === Number(item.sparePartId)) ||
                                            s.partName?.trim().toLowerCase() === item.partName?.trim().toLowerCase()
                                          )?.partCode || '—';
                                          const issuedQty = Number(item.pickedQty ?? item.quantity) || 0;
                                          const hasUsage = item.usedQuantity != null;
                                          const usedQty = hasUsage ? Number(item.usedQuantity) : issuedQty;
                                          const returnedQty = item.returnedQuantity != null ? Number(item.returnedQuantity) : 0;

                                          return (
                                            <tr key={idx}>
                                              <td data-label="Linh kiện">
                                                <div className="repair-history-part"><strong>{item.partName}</strong><code>{partCodeDisplay}</code></div>
                                              </td>
                                              <td data-label="Đã nhận" style={{ textAlign: 'center' }}>
                                                <strong style={{ color: '#334155' }}>{issuedQty} cái</strong>
                                              </td>
                                              <td data-label="Thực Dùng" style={{ textAlign: 'center' }}>
                                                {hasUsage ? (
                                                  <strong style={{ color: usedQty > 0 ? '#1d4ed8' : '#64748b' }}>
                                                    {usedQty} cái
                                                  </strong>
                                                ) : (
                                                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>Chưa chốt</span>
                                                )}
                                              </td>
                                              <td data-label="Hoàn Trả Kho" style={{ textAlign: 'center' }}>
                                                {returnedQty > 0 ? (
                                                  <span style={{
                                                    background: '#ecfdf5',
                                                    color: '#047857',
                                                    padding: '3px 8px',
                                                    borderRadius: '6px',
                                                    fontSize: '11.5px',
                                                    fontWeight: 700,
                                                    border: '1px solid #a7f3d0',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '3px'
                                                  }}>
                                                    ↩ {returnedQty} cái
                                                  </span>
                                                ) : hasUsage ? (
                                                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>0</span>
                                                ) : (
                                                  <span style={{ color: '#cbd5e1', fontSize: '12px' }}>—</span>
                                                )}
                                              </td>
                                              <td data-label="Thùng & vị trí kho">
                                                <span className="repair-box-badge">
                                                  📦 {item.containerName || 'Kệ chung'}
                                                </span>
                                                <div className="repair-location-tag">
                                                  <strong>{item.locationCode || 'Chưa gán kệ'}</strong>
                                                  {item.locationFull && <small>{item.locationFull}</small>}
                                                </div>
                                              </td>
                                              <td data-label="Chỉ Dẫn & Trạng Thái">
                                                {returnedQty > 0 && usedQty === 0 ? (
                                                  <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Đã hoàn trả kho 100%
                                                  </span>
                                                ) : returnedQty > 0 ? (
                                                  <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Hoàn {returnedQty} · Dùng {usedQty}
                                                  </span>
                                                ) : item.isDepleted ? (
                                                  <span style={{ background: '#ecfdf5', color: '#065f46', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Dùng hết trọn thùng (100%)
                                                  </span>
                                                ) : item.containerName && item.containerName !== 'Kệ lưu trữ chung' ? (
                                                  <span style={{ background: '#eff6ff', color: '#1e40af', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #bfdbfe' }}>
                                                    ✓ Đủ hàng · Lấy {issuedQty}/{Number(item.boxTotalQty) || issuedQty}
                                                    {Number(item.boxTotalQty) > 0 && ` · Còn ${Math.max(0, Number(item.boxTotalQty) - issuedQty)}`}
                                                  </span>
                                                ) : (
                                                  <span style={{ background: '#f8fafc', color: '#475569', padding: '3px 8px', borderRadius: '4px', fontSize: '11px' }}>
                                                    {item.note || 'Lấy từ kệ lưu trữ'}
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                ) : (
                                  <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '8px 0' }}>
                                    Đợt này không yêu cầu phụ tùng thay thế.
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ fontSize: '13px', color: '#047857', fontStyle: 'italic' }}>
                            Không yêu cầu phụ tùng thay thế.
                          </div>
                        )}
                        </details>
                      </div>
                    )}

                    {/* Hạng mục công việc & Lịch sử kiểm định */}
                    <div className="repair-section-box">
                      <h3 className="repair-section-title">
                        <Layers size={17} color="#7c3aed" /> Hạng mục công việc & Báo cáo kỹ thuật
                      </h3>

                      {details.details && details.details.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {details.details.map((d, i) => {
                            const isUnrepairableDetail = d.repairType?.toLowerCase().includes("không thể sửa");
                            const isCurrentActive = activeDetail && d.repairDetailId === activeDetail.repairDetailId;
                            const detailParts = (taskParts[details.repairOrderId] || []).filter(p => p.repairDetailId === d.repairDetailId);
                            const wasRejectedForReinspection = d.status === 'REJECTED'
                              || (isCurrentActive
                                && details.status === 'INSPECTING'
                                && String(details.notes || '').includes('[Owner từ chối báo cáo không thể sửa]'));
                            const wasInspected = d.status === 'PENDING_REVIEW'
                              || d.status === 'COMPLETED'
                              || (isCurrentActive && details.status === 'PENDING_REVIEW')
                              || (isCurrentActive && details.status === 'UNREPAIRABLE');
                            const inspectionRequest = getInspectionRequestForDetail(d, i);

                            return (
                              <div
                                key={d.repairDetailId}
                                style={{
                                  padding: '14px 16px',
                                  border: isUnrepairableDetail ? '1px solid #fecaca' : isCurrentActive ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                                  borderRadius: '8px',
                                  background: isUnrepairableDetail ? '#fff5f5' : isCurrentActive ? '#eff6ff' : '#f8fafc'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                  <strong style={{
                                    color: isUnrepairableDetail ? '#dc2626' : '#0f172a',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}>
                                    {isUnrepairableDetail && <AlertTriangle size={16} color="#dc2626" />}
                                    {i + 1}. {formatRepairType(d.repairType)}
                                  </strong>
                                  {wasRejectedForReinspection ? (
                                    <span style={{ fontSize: '11px', color: '#b91c1c', background: '#fee2e2', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      Đã từ chối (Yêu cầu kiểm định lại)
                                    </span>
                                  ) : wasInspected ? (
                                    <span style={{ fontSize: '11px', color: '#7c2d12', background: '#ffedd5', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      Đã kiểm định
                                    </span>
                                  ) : isCurrentActive ? (
                                    <span style={{ fontSize: '11px', color: '#1d4ed8', background: '#dbeafe', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      📌 Đợt hiện tại
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: '11px', color: '#047857', background: '#d1fae5', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      {detailParts.length > 0 ? '✓ Lần trước (Đã nhận LK)' : '✓ Lần trước'}
                                    </span>
                                  )}
                                </div>
                                {inspectionRequest && (
                                  <div style={{ marginBottom: '8px', padding: '8px 10px', borderRadius: '6px', background: '#fffbeb', border: '1px solid #fde68a', color: '#475569', fontSize: '12px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                                    <strong style={{ color: '#92400e' }}>
                                      {i === 0 ? 'Yêu cầu kiểm định ban đầu:' : 'Yêu cầu sửa lại của Owner:'}
                                    </strong>{' '}
                                    {inspectionRequest}
                                  </div>
                                )}
                                <div style={{ color: '#475569', fontSize: '13px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                                  <strong style={{ color: '#334155' }}>Báo cáo kỹ thuật:</strong>{' '}
                                  {d.description}
                                </div>

                                {detailParts.length > 0 && (
                                  <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                                      Linh kiện:
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {detailParts.map(p => {
                                        const pMats = (taskMaterials[details.repairOrderId] || []).filter(m =>
                                          Number(m.repairDetailId) === Number(d.repairDetailId) && (
                                            (p.repairPartId && Number(m.repairPartId) === Number(p.repairPartId)) ||
                                            m.partName?.trim().toLowerCase() === p.partName?.trim().toLowerCase()
                                          )
                                        );
                                        const hasReport = pMats.some(m => m.usedQuantity != null);
                                        const totalUsed = hasReport ? pMats.reduce((s, m) => s + (m.usedQuantity ?? 0), 0) : Number(p.quantity);
                                        const totalReturned = pMats.reduce((s, m) => s + (m.returnedQuantity || 0), 0);
                                        const totalAllocated = pMats.reduce((s, m) => s + (m.quantity || 0), 0) || Number(p.quantity);

                                        return (
                                          <span
                                            key={p.repairPartId || p.partName}
                                            style={{
                                              fontSize: '12px',
                                              padding: '3px 8px',
                                              borderRadius: '4px',
                                              background: '#fff',
                                              border: '1px solid #cbd5e1',
                                              color: '#1e293b'
                                            }}
                                          >
                                            <strong>{p.partName}</strong>:{" "}
                                            {hasReport ? (
                                              totalUsed === 0 ? (
                                                <span style={{ color: '#64748b', fontWeight: 'bold' }}>
                                                  0 cái (Đã hoàn dư {totalReturned || totalAllocated} cái)
                                                </span>
                                              ) : (
                                                <span style={{ color: '#047857', fontWeight: 'bold' }}>
                                                  {totalUsed} cái {totalReturned > 0 ? `(Hoàn ${totalReturned})` : ''}
                                                </span>
                                              )
                                            ) : pMats.length > 0 ? (
                                              <span style={{ color: '#047857', fontWeight: 'bold' }}>{p.quantity} cái</span>
                                            ) : (
                                              <span style={{ color: '#b45309', fontWeight: 'bold' }}>
                                                Yêu cầu {p.quantity} cái · Chưa lấy
                                              </span>
                                            )}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '13px' }}>
                          Chưa có hạng mục công việc hoặc báo cáo nào được ghi nhận.
                        </div>
                      )}
                    </div>

                  </div>
                </>
              ) : (
                <div className="repair-task-empty-state">
                  <Package size={52} />
                  <h3 style={{ margin: '0 0 6px', color: '#475569' }}>Chưa chọn nhiệm vụ</h3>
                  <p style={{ margin: 0, fontSize: '13px' }}>Chọn một nhiệm vụ ở danh sách bên trái để bắt đầu kiểm định hoặc xem chi tiết.</p>
                </div>
              )}
                </>
                )
              ) : (
                /* ON-SITE WORKSPACE */
                selectedOnSiteTask ? (() => {
                  const repair = selectedOnSiteTask.parsedRepair || {};
                  const hasIssuedSlip = !['Requested', 'Assigned'].includes(repair.status)
                    && Boolean(repair.status === 'MaterialsIssued' || repair.status === 'Approved' || repair.issuedParts?.length > 0 || repair.pickingSlipCode || repair.noPartsNeeded);
                  const isReported = Boolean(repair.status === 'Approved' || repair.reportedAt);
                  const surplusPartsList = (() => {
                    if (!repair.parts) {
                      if (repair.issuedParts && repair.repairResult === 'Unrepairable') {
                        return repair.issuedParts.map((p) => ({ ...p, surplusQuantity: p.quantity }));
                      }
                      return [];
                    }
                    return repair.parts.filter((p) => (Number(p.surplusQuantity) || 0) > 0);
                  })();
                  const hasSurplusParts = surplusPartsList.length > 0;
                  const isSurplusReturned = Boolean(repair.sparePartsReturned);
                  const onSiteMaterialRows = (repair.issuedParts || []).map(issuedPart => {
                    const usage = (repair.parts || []).find(part =>
                      String(part.sparePartId) === String(issuedPart.sparePartId));
                    const issuedQuantity = Number(usage?.issuedQuantity ?? issuedPart.quantity) || 0;
                    const usedQuantity = usage?.usedQuantity == null ? null : Number(usage.usedQuantity) || 0;
                    const surplusQuantity = usage?.surplusQuantity == null
                      ? (usedQuantity == null ? null : Math.max(0, issuedQuantity - usedQuantity))
                      : Number(usage.surplusQuantity) || 0;
                    const dbPart = (sparePartsDb || []).find(sp => String(sp.sparePartId) === String(issuedPart.sparePartId));
                    const firstAlloc = Array.isArray(issuedPart.allocations) ? issuedPart.allocations[0] : null;
                    const dbLots = Array.isArray(dbPart?.lots) ? dbPart.lots : [];
                    const lotMatch = (firstAlloc?.lotId != null
                      ? dbLots.find(l => String(l.sparePartLotId ?? l.lotId) === String(firstAlloc.lotId))
                      : null) || dbLots[0] || null;
                    const locId = firstAlloc?.locationId ?? lotMatch?.locationId ?? dbPart?.locationId;
                    const locObj = locId != null ? (pickingLocations || []).find(l => String(l.locationId) === String(locId)) : null;
                    const allocationLocations = Array.isArray(issuedPart.allocations)
                      ? [...new Set(issuedPart.allocations.map(allocation => {
                        const allocationLoc = allocation.locationId != null
                          ? (pickingLocations || []).find(location => String(location.locationId) === String(allocation.locationId))
                          : null;
                        return allocation.locationName || allocation.locationCode || formatLocationFull(allocationLoc);
                      }).filter(Boolean))]
                      : [];
                    const resolvedLocationName = issuedPart.locationName
                      || firstAlloc?.locationName
                      || allocationLocations.join(' · ')
                      || formatLocationFull(locObj)
                      || dbPart?.locationName
                      || '';
                    const resolvedLocationCode = issuedPart.locationCode
                      || firstAlloc?.locationCode
                      || locObj?.locationCode
                      || dbPart?.locationCode
                      || '';
                    return {
                      ...issuedPart,
                      containerName: issuedPart.containerName || issuedPart.containerCode || firstAlloc?.containerName || lotMatch?.containerName || dbPart?.containerName || '',
                      locationName: resolvedLocationName,
                      locationCode: resolvedLocationCode,
                      containerRemainingQuantity: issuedPart.containerRemainingQuantity ?? lotMatch?.remainingQuantity ?? null,
                      issuedQuantity,
                      usedQuantity,
                      surplusQuantity,
                      returnedQuantity: isSurplusReturned && surplusQuantity != null ? surplusQuantity : 0,
                    };
                  });

                  return (
                    <div className="onsite-workspace" style={{ padding: '4px' }}>
                      <div className="repair-task-workspace-header">
                        <div>
                          <h2>Sửa chữa tận nơi - {selectedOnSiteTask.orderCode}</h2>
                          <div className="repair-task-header-meta">
                            <span>Mã điều vận: <strong>DSP-{selectedOnSiteTask.dispatchOrderId}</strong></span>
                            <span>Khách hàng: <strong>{selectedOnSiteTask.handoverInfo?.customerName || '—'}</strong></span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              Trạng thái: 
                              {!hasIssuedSlip && (
                                <span className="repair-status-badge inspecting"><Clock3 size={12} /> Chờ xuất linh kiện mang theo</span>
                              )}
                              {hasIssuedSlip && !isReported && (
                                <span className="repair-status-badge in_progress"><Package size={12} /> Đã xuất LK (Đang sửa tận nơi)</span>
                              )}
                              {isReported && (
                                <span className={`repair-status-badge ${repair.repairResult === 'Repaired' ? 'completed' : 'rejected'}`}>
                                  <CheckCircle2 size={12} /> {repair.instrumentReports?.length > 1
                                    ? `Đã sửa ${repair.instrumentReports.filter(report => report.repairResult === 'Repaired').length}/${repair.instrumentReports.length} đàn (Đã duyệt)`
                                    : repair.repairResult === 'Repaired' ? 'Đã sửa xong (Tự động duyệt)' : 'Không thể sửa (Tự động duyệt)'}
                                </span>
                              )}
                            </span>
                            {repair.deadline && (
                              <span>Hạn xử lý: <strong>{repair.deadline}</strong></span>
                            )}
                          </div>
                        </div>

                        {/* Action buttons on header */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                          {!selectedOnSiteTask.isHistorical && (!hasIssuedSlip || (repair.status === 'MaterialsIssued' && !repair.stockIssued)) && (
                            <button
                              type="button"
                              className="repair-task-btn primary"
                              style={{ fontSize: '13px', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              onClick={() => setShowIssuePartsModal(true)}
                            >
                              <Package size={16} /> {hasIssuedSlip ? 'Ghi nhận xuất kho linh kiện' : 'Tạo phiếu xuất linh kiện'}
                            </button>
                          )}
                          {!selectedOnSiteTask.isHistorical && hasIssuedSlip && !isReported && (repair.stockIssued || repair.noPartsNeeded) && (
                            <button
                              type="button"
                              className="repair-task-btn success"
                              style={{ fontSize: '13px', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#059669', color: '#fff', border: '1px solid #047857' }}
                              onClick={() => setShowOnSiteReportModal(true)}
                            >
                              <FileText size={16} /> Báo cáo kết quả sửa chữa
                            </button>
                          )}
                          {!selectedOnSiteTask.isHistorical && isReported && hasSurplusParts && !isSurplusReturned && (
                            <button
                              type="button"
                              className="repair-task-btn warning"
                              style={{ fontSize: '13px', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#d97706', color: '#fff', border: '1px solid #b45309' }}
                              onClick={() => setShowReturnSurplusModal(true)}
                            >
                              <RotateCcw size={16} /> Xác nhận hoàn trả LK thừa vào kho
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 3-Step Modern Workflow Stepper */}
                      <div className="onsite-stepper-container" style={{
                        display: 'grid',
                        gap: '12px',
                        margin: '16px 0 20px',
                        padding: '14px',
                        background: '#f8fafc',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0'
                      }}>
                        {/* Step 1 */}
                        <div style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: hasIssuedSlip ? '#ecfdf5' : '#eff6ff',
                          border: hasIssuedSlip ? '1px solid #a7f3d0' : '1px solid #bfdbfe'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              background: hasIssuedSlip ? '#10b981' : '#2563eb',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 700
                            }}>
                              {hasIssuedSlip ? '✓' : '1'}
                            </span>
                            <strong style={{ fontSize: '13px', color: hasIssuedSlip ? '#065f46' : '#1e40af' }}>
                              1. Xuất linh kiện mang theo
                            </strong>
                          </div>
                          <div style={{ fontSize: '11px', color: hasIssuedSlip ? '#047857' : '#3b82f6', marginLeft: '30px' }}>
                            {hasIssuedSlip ? `Đã xuất kho (${repair.pickingSlipCode || 'Tự động duyệt'})` : 'Mặc định được đồng ý khi tạo'}
                          </div>
                        </div>

                        {/* Step 2 */}
                        <div style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: isReported ? '#ecfdf5' : hasIssuedSlip ? '#eff6ff' : '#f1f5f9',
                          border: isReported ? '1px solid #a7f3d0' : hasIssuedSlip ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                          opacity: hasIssuedSlip ? 1 : 0.6
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              background: isReported ? '#10b981' : hasIssuedSlip ? '#2563eb' : '#94a3b8',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 700
                            }}>
                              {isReported ? '✓' : '2'}
                            </span>
                            <strong style={{ fontSize: '13px', color: isReported ? '#065f46' : hasIssuedSlip ? '#1e40af' : '#64748b' }}>
                              2. Báo cáo kết quả sửa chữa
                            </strong>
                          </div>
                          <div style={{ fontSize: '11px', color: isReported ? '#047857' : hasIssuedSlip ? '#3b82f6' : '#64748b', marginLeft: '30px' }}>
                            {isReported ? (repair.instrumentReports?.length > 1 ? 'Đã duyệt kết quả từng đàn' : repair.repairResult === 'Repaired' ? 'Đã sửa xong (Tự động duyệt)' : 'Không sửa được (Đã duyệt)') : 'Tự động duyệt khi gửi'}
                          </div>
                        </div>

                        {/* Step 3 */}
                        <div style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: !hasSurplusParts ? '#f8fafc' : isSurplusReturned ? '#ecfdf5' : '#fffbeb',
                          border: !hasSurplusParts ? '1px solid #e2e8f0' : isSurplusReturned ? '1px solid #a7f3d0' : '1px solid #fde68a',
                          opacity: isReported ? 1 : 0.6
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              background: !hasSurplusParts ? '#64748b' : isSurplusReturned ? '#10b981' : '#f59e0b',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 700
                            }}>
                              {!hasSurplusParts ? '—' : isSurplusReturned ? '✓' : '3'}
                            </span>
                            <strong style={{ fontSize: '13px', color: !hasSurplusParts ? '#64748b' : isSurplusReturned ? '#065f46' : '#92400e' }}>
                              3. Hoàn trả linh kiện thừa
                            </strong>
                          </div>
                          <div style={{ fontSize: '11px', color: !hasSurplusParts ? '#64748b' : isSurplusReturned ? '#047857' : '#b45309', marginLeft: '30px' }}>
                            {!hasSurplusParts ? 'Không có linh kiện thừa' : isSurplusReturned ? 'Đã hoàn trả vào kho' : 'Cần hoàn trả vào kho'}
                          </div>
                        </div>
                      </div>

                      {/* Phiếu xuất kho linh kiện được đặt cuối phần chi tiết công việc. */}
                      {false && hasIssuedSlip && (
                        <section className="onsite-material-ledger" aria-label="Phiếu xuất kho và đối soát linh kiện sửa chữa tận nơi">
                          <header className="onsite-material-ledger-header">
                            <div className="onsite-material-ledger-title">
                              <span><Package size={17} /></span>
                              <div>
                                <h3>Phiếu xuất kho linh kiện</h3>
                                <p>Đối soát số lượng mang theo, thực dùng và hoàn lại kho.</p>
                              </div>
                            </div>
                            <div className="onsite-material-slip-meta">
                              <strong>{repair.pickingSlipCode || `XK-LK-DSP-${selectedOnSiteTask.outboundOrderId}`}</strong>
                              {repair.issuedAt && <span>Xuất lúc {formatDateTime(repair.issuedAt)}</span>}
                            </div>
                          </header>

                          {repair.noPartsNeeded ? (
                            <div className="onsite-material-empty">
                              <Wrench size={18} /> Sửa chữa cơ học/cân chỉnh, không xuất linh kiện mang theo.
                            </div>
                          ) : onSiteMaterialRows.length > 0 ? (
                            <div className="onsite-material-table-wrap">
                              <table className="onsite-material-table">
                                <thead>
                                  <tr>
                                    <th>STT</th>
                                    <th>Linh kiện</th>
                                    <th>Thùng &amp; vị trí kho</th>
                                    <th>Đã nhận</th>
                                    <th>Thực dùng</th>
                                    <th>Hoàn dư</th>
                                    <th>Đối chiếu</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {onSiteMaterialRows.map((part, index) => (
                                    <tr key={part.sparePartId}>
                                      <td data-label="STT" className="onsite-material-index">{index + 1}</td>
                                      <td data-label="Linh kiện">
                                        <strong>{part.partName}</strong>
                                        <span className="onsite-material-part-code">📦 {part.partCode || 'Chưa có mã'}</span>
                                        {Number(part.unitCost) > 0 && (
                                          <span className="onsite-material-unit-cost">PO · {Number(part.unitCost).toLocaleString('vi-VN')} đ</span>
                                        )}
                                      </td>
                                      <td data-label="Thùng & vị trí kho">
                                        <span className="onsite-material-container">📦 {part.containerName || part.containerCode || 'Chưa xác định thùng'}</span>
                                        <span className="onsite-material-location">⌖ {part.locationName || part.locationCode || 'Chưa xác định vị trí'}</span>
                                        {part.containerRemainingQuantity != null && (
                                          <small>Tồn trong thùng: <b>{part.containerRemainingQuantity} cái</b></small>
                                        )}
                                      </td>
                                      <td data-label="Đã nhận"><span className="onsite-qty-badge received">{part.issuedQuantity} cái</span></td>
                                      <td data-label="Thực dùng">{part.usedQuantity == null
                                        ? <span className="onsite-material-pending">Chưa báo cáo</span>
                                        : <span className="onsite-qty-badge used">✓ {part.usedQuantity} cái</span>}</td>
                                      <td data-label="Hoàn dư">
                                        <span className={`onsite-qty-badge returned ${!isSurplusReturned && Number(part.surplusQuantity) > 0 ? 'pending' : ''}`}>
                                          ↩ {part.returnedQuantity} cái
                                        </span>
                                      </td>
                                      <td data-label="Đối chiếu" className="onsite-material-reconcile">
                                        {part.usedQuantity == null || !Number(part.unitCost)
                                          ? '—'
                                          : `${(Number(part.usedQuantity) * Number(part.unitCost)).toLocaleString('vi-VN')} đ`}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="onsite-material-empty">Chưa có chi tiết linh kiện trong phiếu xuất kho.</div>
                          )}
                        </section>
                      )}

                      {/* Customer & Task Details Grid */}
                      <div className="onsite-customer-details">
                        <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <User size={15} color="#475467" /> Thông tin khách hàng
                          </h4>
                          <p style={{ margin: '4px 0', fontSize: '13px' }}><strong>Tên khách:</strong> {selectedOnSiteTask.handoverInfo?.customerName || '—'}</p>
                          <p style={{ margin: '4px 0', fontSize: '13px' }}><strong>Số điện thoại:</strong> {selectedOnSiteTask.handoverInfo?.customerPhone || '—'}</p>
                          <p style={{ margin: '4px 0', fontSize: '13px' }}><strong>Địa chỉ:</strong> {selectedOnSiteTask.handoverInfo?.deliveryAddress || '—'}</p>
                        </div>

                        <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Wrench size={15} color="#475467" /> Yêu cầu kiểm tra & sửa chữa
                          </h4>
                          <p style={{ margin: '4px 0', fontSize: '13px' }}><strong>Sự cố khách phản ánh:</strong></p>
                          <p style={{ margin: '4px 0', fontSize: '13px', background: '#fff', padding: '8px', borderRadius: '6px', border: '1px solid #e2e8f0', color: '#b45309' }}>
                            "{repair.issueDescription || 'Khách yêu cầu kiểm tra xử lý sự cố'}"
                          </p>
                          {repair.notes && (
                            <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#64748b' }}>
                              <strong>Ghi chú điều phối:</strong> {repair.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Danh sách nhạc cụ */}
                      {isReported && <OnSiteInstrumentReports reports={repair.instrumentReports} />}
                      {!selectedOnSiteTask.isHistorical && isReported && repair.repairResult === 'Unrepairable' && !repair.liquidationStoredAt && (
                        <form onSubmit={handleStoreOnSiteFailure} className="onsite-liquidation">
                          <div className="onsite-liquidation__heading">
                            <span className="onsite-liquidation__icon"><Package size={20} aria-hidden="true" /></span>
                            <div><h3>Cất đàn vào khu thanh lý</h3>
                              <p>Chọn vị trí lưu kho cho đàn và phụ kiện đi kèm.</p></div>
                          </div>
                          {onSiteFailureItems(selectedOnSiteTask).map(item => {
                            const accessories = onSiteFailureAccessories(selectedOnSiteTask)
                              .filter(accessory => String(attachedInstrumentIdFromAccessory(accessory)) === String(item.instrumentId));
                            return <div key={item.instrumentId} className="onsite-liquidation__field" style={{ marginBottom: 12 }}>
                              <strong>{[item.brandName, item.modelName].filter(Boolean).join(' ') || 'Đàn'} · Serial: {item.serialNumber || '—'}</strong>
                              {accessories.length === 0 ? <p>Không có phụ kiện đi kèm cần nhập kho.</p> : accessories.map((accessory, index) =>
                                <div key={`${accessory.accessoryId}-${index}`} style={{ marginTop: 8 }}>
                                  <label htmlFor={`onsite-accessory-${item.instrumentId}-${index}`}>
                                    {accessory.accessoryName} · {accessory.remainingReturnQuantity ?? accessory.quantity} {accessory.unit || 'Cái'} <span aria-hidden="true">*</span>
                                  </label>
                                  <select id={`onsite-accessory-${item.instrumentId}-${index}`} required value={onSiteAccessoryLocations[accessory.accessoryId] || ''}
                                    onChange={event => setOnSiteAccessoryLocations(previous => ({ ...previous, [accessory.accessoryId]: event.target.value }))}>
                                    <option value="">Chọn vị trí cất phụ kiện</option>
                                    {warehouseLocations.filter(isAccessoryReturnLocation).map(location =>
                                      <option key={location.locationId} value={location.locationId}>{storageLocationLabel(location)}</option>)}
                                  </select>
                                </div>)}
                            </div>;
                          })}
                          <div className="onsite-liquidation__actions">
                            <div className="onsite-liquidation__field">
                              <label htmlFor="onsite-liquidation-location">Vị trí thanh lý <span aria-hidden="true">*</span></label>
                              <select id="onsite-liquidation-location" required value={onSiteLiquidationLocation} onChange={e => setOnSiteLiquidationLocation(e.target.value)}>
                                <option value="">Chọn vị trí thanh lý</option>
                                {warehouseLocations.filter(location => location.isActive !== false && isLiquidationStorageLocation(location)).map(location =>
                                  <option key={location.locationId} value={location.locationId}>{storageLocationLabel(location)}</option>)}
                              </select>
                            </div>
                            <button type="submit" className="repair-task-btn primary onsite-liquidation__submit" disabled={submitting || !onSiteLiquidationLocation}>
                              <CheckCircle2 size={16} aria-hidden="true" /> {submitting ? 'Đang xác nhận...' : 'Xác nhận cất hàng'}
                            </button>
                          </div>
                        </form>
                      )}
                      {isReported && repair.liquidationStoredAt && (
                        <div className="onsite-liquidation-complete" role="status">
                          <span className="onsite-liquidation-complete__icon"><CheckCircle2 size={20} aria-hidden="true" /></span>
                          <div><strong>Đã cất vào khu thanh lý</strong>
                            <p>Đàn không thể sửa chữa đã được nhận lại và cất vào kho.</p></div>
                        </div>
                      )}
                      {!(isReported && repair.instrumentReports?.length) && <div style={{ marginBottom: '20px' }}>
                        <h4 style={{ fontSize: '14px', margin: '0 0 8px', color: '#0f172a' }}>Nhạc cụ cần kiểm tra trong đơn ({selectedOnSiteTask.items?.length || 0})</h4>
                        <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                          <table className="repair-onsite-instruments-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                            <thead>
                              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                                <th style={{ padding: '8px 12px' }}>STT</th>
                                <th style={{ padding: '8px 12px' }}>Mã đàn / Serial</th>
                                <th style={{ padding: '8px 12px' }}>Thương hiệu & Model</th>
                                <th style={{ padding: '8px 12px' }}>Tình trạng</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedOnSiteTask.items?.map((item, idx) => {
                                const condition = isReported && selectedOnSiteTask.items?.length === 1 && repair.repairResult
                                  ? repair.repairResult : item.currentCondition || item.condition;
                                const tone = condition === 'Unrepairable' ? 'unrepairable' : condition === 'Repaired' ? 'repaired' : 'neutral';
                                return (
                                <tr key={item.outboundOrderItemId || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td data-label="STT" style={{ padding: '8px 12px' }}><strong>{idx + 1}</strong></td>
                                  <td data-label="Mã đàn / Serial" style={{ padding: '8px 12px' }}><span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{item.serialNumber || `ID #${item.instrumentId}`}</span></td>
                                  <td data-label="Thương hiệu & Model" style={{ padding: '8px 12px' }}><strong>{item.brandName}</strong> {item.modelName}</td>
                                  <td data-label="Tình trạng" style={{ padding: '8px 12px' }}>
                                    <span className={`repair-onsite-condition ${String(item.condition || '').trim().toLowerCase() === 'repaired' ? 'repaired' : ''}`}>
                                      {String(item.condition || '').trim().toLowerCase() === 'repaired'
                                        ? 'Đã sửa chữa'
                                        : item.condition || 'Đàn đang giao'}
                                    </span>
                                  </td>
                                </tr>
                              ); })}
                            </tbody>
                          </table>
                        </div>
                      </div>}

                      {hasIssuedSlip && (
                        <section className="onsite-material-ledger" aria-label="Phiếu xuất kho và đối soát linh kiện sửa chữa tận nơi">
                          <header className="onsite-material-ledger-header">
                            <div className="onsite-material-ledger-title">
                              <span><Package size={17} /></span>
                              <div>
                                <h3>Phiếu xuất kho linh kiện</h3>
                                <p>Đối soát số lượng mang theo, thực dùng và hoàn lại kho.</p>
                              </div>
                            </div>
                            <div className="onsite-material-slip-meta">
                              <strong>{repair.pickingSlipCode || `XK-LK-DSP-${selectedOnSiteTask.outboundOrderId}`}</strong>
                              {repair.issuedAt && <span>Xuất lúc {formatDateTime(repair.issuedAt)}</span>}
                            </div>
                          </header>

                          {repair.noPartsNeeded ? (
                            <div className="onsite-material-empty">
                              <Wrench size={18} /> Sửa chữa cơ học/cân chỉnh, không xuất linh kiện mang theo.
                            </div>
                          ) : onSiteMaterialRows.length > 0 ? (
                            <div className="onsite-material-table-wrap">
                              <table className="onsite-material-table">
                                <thead>
                                  <tr>
                                    <th>STT</th>
                                    <th>Linh kiện</th>
                                    <th>Thùng &amp; vị trí kho</th>
                                    <th>Đã nhận</th>
                                    <th>Thực dùng</th>
                                    <th>Hoàn dư</th>
                                    <th>Đối chiếu</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {onSiteMaterialRows.map((part, index) => (
                                    <tr key={part.sparePartId}>
                                      <td data-label="STT" className="onsite-material-index">{index + 1}</td>
                                      <td data-label="Linh kiện">
                                        <strong>{part.partName}</strong>
                                        <span className="onsite-material-part-code">📦 {part.partCode || 'Chưa có mã'}</span>
                                        {Number(part.unitCost) > 0 && <span className="onsite-material-unit-cost">PO · {Number(part.unitCost).toLocaleString('vi-VN')} đ</span>}
                                      </td>
                                      <td data-label="Thùng & vị trí kho">
                                        <span className="onsite-material-container">📦 {part.containerName || part.containerCode || 'Chưa xác định thùng'}</span>
                                        <span className="onsite-material-location">⌖ {part.locationName || part.locationCode || 'Chưa xác định vị trí'}</span>
                                        {part.containerRemainingQuantity != null && <small>Tồn trong thùng: <b>{part.containerRemainingQuantity} cái</b></small>}
                                      </td>
                                      <td data-label="Đã nhận"><span className="onsite-qty-badge received">{part.issuedQuantity} cái</span></td>
                                      <td data-label="Thực dùng">{part.usedQuantity == null ? <span className="onsite-material-pending">Chưa báo cáo</span> : <span className="onsite-qty-badge used">✓ {part.usedQuantity} cái</span>}</td>
                                      <td data-label="Hoàn dư"><span className={`onsite-qty-badge returned ${!isSurplusReturned && Number(part.surplusQuantity) > 0 ? 'pending' : ''}`}>↩ {part.returnedQuantity} cái</span></td>
                                      <td data-label="Đối chiếu" className="onsite-material-reconcile">
                                        {part.usedQuantity == null || !Number(part.unitCost) ? '—' : `${(Number(part.usedQuantity) * Number(part.unitCost)).toLocaleString('vi-VN')} đ`}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="onsite-material-empty">Chưa có chi tiết linh kiện trong phiếu xuất kho.</div>
                          )}
                        </section>
                      )}

                    </div>
                  );
                })() : (
                  <div className="repair-task-empty-state">
                    <Truck size={48} style={{ opacity: 0.4 }} />
                    <h3 style={{ margin: '0 0 6px', color: '#475569' }}>Chưa chọn nhiệm vụ sửa chữa tận nơi</h3>
                    <p style={{ margin: 0, fontSize: '13px' }}>Chọn một nhiệm vụ ở danh sách bên trái để xem thông tin và thực hiện quy trình.</p>
                  </div>
                )
              )}
            </section>
          </div>}

          {/* Modal Tạo phiếu xuất kho linh kiện mang theo */}
          {showIssuePartsModal && selectedOnSiteTask && (
            <IssueOnSitePartsModal
              isOpen={showIssuePartsModal}
              onClose={() => setShowIssuePartsModal(false)}
              onSubmit={handleIssueOnSitePartsSubmit}
              spareParts={sparePartsDb}
              onSiteRepair={selectedOnSiteTask.parsedRepair}
              order={selectedOnSiteTask}
            />
          )}

          {/* Modal Báo cáo kết quả sửa chữa tận nơi */}
          {showOnSiteReportModal && selectedOnSiteTask && (
            <StaffReportRepairModal
              isOpen={showOnSiteReportModal}
              onClose={() => setShowOnSiteReportModal(false)}
              onSubmit={handleReportOnSiteSubmit}
              onSiteRepair={selectedOnSiteTask.parsedRepair}
              spareParts={sparePartsDb}
              locations={warehouseLocations}
              order={selectedOnSiteTask}
            />
          )}

          {/* Modal Xác nhận hoàn trả linh kiện thừa vào lại kho */}
          {showReturnSurplusModal && selectedOnSiteTask && (
            <ConfirmReturnSurplusPartsModal
              isOpen={showReturnSurplusModal}
              onClose={() => setShowReturnSurplusModal(false)}
              onSubmit={handleReturnSurplusPartsSubmit}
              onSiteRepair={selectedOnSiteTask.parsedRepair}
              locations={warehouseLocations}
            />
          )}

          {/* Modal Kỹ thuật viên kiểm tra sản phẩm hoàn & Báo cáo */}
          {showInspectionReportModal && selectedReturnTask && (
            <ReturnInspectionReportModal
              isOpen={showInspectionReportModal}
              onClose={() => setShowInspectionReportModal(false)}
              onSubmit={handleInspectionReportSubmit}
              order={selectedReturnTask}
              locations={warehouseLocations}
              directReturn={selectedReturnTask.parsedReturn}
            />
          )}

          {/* Modal Tạo Báo Cáo Kiểm Định */}
          {showReportModal && (
            <div className="repair-task-modal-backdrop" onMouseDown={() => setShowReportModal(false)}>
              <div className="repair-task-modal" role="dialog" aria-modal="true" aria-labelledby="technician-report-title" onMouseDown={(e) => e.stopPropagation()}>
                <div className="repair-task-modal-header">
                  <h3 id="technician-report-title">
                    {reportType === 'SUPPLEMENT' ? 'Đề xuất bổ sung linh kiện' : 'Tạo báo cáo kiểm định'} · Đơn #{selectedTaskId}
                    {details?.serialNumber && (
                      <span style={{ display: 'block', marginTop: '4px', fontSize: '13px', fontWeight: 600, color: '#64748b' }}>
                        Serial: {details.serialNumber}
                      </span>
                    )}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    style={{ border: 0, background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="repair-task-modal-body">
                  {/* Lựa chọn kết luận kiểm định */}
                  <div className="repair-task-form-group">
                    <label style={{ marginBottom: '8px', display: 'block', fontWeight: 'bold' }}>
                      Kết luận kiểm định <span style={{ color: 'red' }}>*</span>
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: reportType === 'REPAIRABLE' ? '2px solid #10b981' : '1px solid #cbd5e1',
                        background: reportType === 'REPAIRABLE' ? '#f0fdf4' : '#fff',
                        cursor: 'pointer'
                      }}>
                        <input
                          type="radio"
                          name="reportType"
                          value="REPAIRABLE"
                          checked={reportType === 'REPAIRABLE'}
                          onChange={() => setReportType('REPAIRABLE')}
                        />
                        <div>
                          <strong style={{ color: '#047857', display: 'block', fontSize: '13px' }}>Có thể sửa chữa</strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>Cần linh kiện hoặc căn chỉnh kỹ thuật</span>
                        </div>
                      </label>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: reportType === 'NO_REPAIR_NEEDED' ? '2px solid #3b82f6' : '1px solid #cbd5e1',
                        background: reportType === 'NO_REPAIR_NEEDED' ? '#eff6ff' : '#fff',
                        cursor: 'pointer'
                      }}>
                        <input
                          type="radio"
                          name="reportType"
                          value="NO_REPAIR_NEEDED"
                          checked={reportType === 'NO_REPAIR_NEEDED'}
                          onChange={() => {
                            setReportType('NO_REPAIR_NEEDED');
                            setReportParts([]);
                          }}
                        />
                        <div>
                          <strong style={{ color: '#1d4ed8', display: 'block', fontSize: '13px' }}>Không cần sửa chữa (Đã sửa chữa)</strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>Đàn cũ hoặc đàn đã sửa vẫn ổn định, không phát hiện hỏng hóc</span>
                        </div>
                      </label>
                      {canReportUnrepairable && (
                        <label style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: reportType === 'UNREPAIRABLE' ? '2px solid #ef4444' : '1px solid #cbd5e1',
                          background: reportType === 'UNREPAIRABLE' ? '#fef2f2' : '#fff',
                          cursor: 'pointer'
                        }}>
                          <input
                            type="radio"
                            name="reportType"
                            value="UNREPAIRABLE"
                            checked={reportType === 'UNREPAIRABLE'}
                            onChange={() => setReportType('UNREPAIRABLE')}
                          />
                          <div>
                            <strong style={{ color: '#b91c1c', display: 'block', fontSize: '13px' }}>Không thể sửa chữa</strong>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>Hư hỏng nặng, đề xuất thanh lý</span>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="repair-task-form-group">
                    <label>
                      {reportType === 'UNREPAIRABLE' ? 'Chi tiết lý do không thể sửa chữa' : 'Nội dung báo cáo chi tiết'} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <textarea
                      rows="4"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder={reportType === 'UNREPAIRABLE'
                        ? "Mô tả chi tiết nguyên nhân không thể khắc phục (nứt gãy khung gang, soundboard vỡ vụn, biến dạng kết cấu thùng đàn...)"
                        : reportType === 'NO_REPAIR_NEEDED'
                          ? "Mô tả các hạng mục đã kiểm tra và căn cứ kết luận đàn ổn định, không cần sửa chữa hoặc tân trang..."
                          : "Mô tả cụ thể tình trạng phím đàn, âm thanh, búa đàn, vết trầy xước và các lỗi phát hiện..."}
                    />
                  </div>

                  {reportType === 'REPAIRABLE' && (
                    <div className="repair-task-form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Linh kiện cần thay thế (nếu có)</label>
                        <button
                          type="button"
                          onClick={handleAddReportPart}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: 0,
                            background: 'transparent',
                            color: '#7c3aed',
                            fontWeight: '700',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          <Plus size={15} /> Thêm linh kiện
                        </button>
                      </div>

                      {reportParts.length === 0 ? (
                        <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', padding: '10px 0' }}>
                          Không yêu cầu linh kiện thay thế (chỉ cần căn chỉnh hoặc xử lý kỹ thuật).
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                          {reportParts.map((p, idx) => (
                            <div key={idx}>
                            <div className="repair-report-part-row" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <select
                                style={{ flex: 1 }}
                                value={p.sparePartId}
                                onChange={(e) => handleReportPartChange(idx, "sparePartId", e.target.value)}
                              >
                                <option value="">-- Chọn linh kiện thay thế --</option>
                                {sparePartsDb.map(sp => (
                                  <option key={sp.sparePartId} value={sp.sparePartId}>
                                    {sp.partName} (Khả dụng: {sp.availableForRepair ?? sp.stockQuantity})
                                  </option>
                                ))}
                              </select>
                              <input
                                aria-label={reportType === 'SUPPLEMENT' ? 'Số lượng cấp thêm' : 'Số lượng đề xuất'}
                                disabled={!p.sparePartId}
                                max={reportLimits[idx].max}
                                aria-invalid={!!reportLimits[idx].error}
                                aria-describedby={reportLimits[idx].error ? `part-error-${idx}` : undefined}
                                type="number" inputMode="numeric"
                                min="1"
                                step="1"
                                value={p.quantity}
                                onChange={(e) => handleReportPartChange(idx, "quantity", e.target.value)}
                                style={{ width: '80px' }}
                                placeholder="Số lượng"
                              />
                              <button
                                type="button"
                                onClick={() => setReportParts(reportParts.filter((_, i) => i !== idx))}
                                style={{ border: 0, background: 'transparent', color: '#ef4444', cursor: 'pointer', padding: '6px' }}
                                title="Xóa"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                            {reportLimits[idx].error && (
                              <div id={`part-error-${idx}`} role="alert" style={{ color: '#b91c1c', fontSize: 13, marginTop: 4 }}>
                                {reportLimits[idx].error}
                              </div>
                            )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="repair-task-modal-footer">
                  <button
                    type="button"
                    className="repair-task-btn secondary"
                    onClick={() => setShowReportModal(false)}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    className={`repair-task-btn ${reportType === 'UNREPAIRABLE' ? 'danger' : 'primary'}`}
                    onClick={submitReport}
                    disabled={submitting || invalidReport}
                    style={reportType === 'UNREPAIRABLE' ? { background: '#dc2626', borderColor: '#b91c1c', color: '#fff' } : {}}
                  >
                    {submitting
                      ? 'Đang gửi báo cáo...'
                      : reportType === 'UNREPAIRABLE'
                        ? 'Gửi Báo Cáo Không Thể Sửa Chữa'
                        : reportType === 'NO_REPAIR_NEEDED'
                          ? 'Gửi Kết Luận Không Cần Sửa Chữa'
                          : 'Gửi Báo Cáo Kiểm Định'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
        {storageMapTarget && <WarehouseLocationMapDialog target={storageMapTarget} onClose={() => setStorageMapTarget(null)} />}
      </main>
    </div>
  );
}
