import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  PackageOpen,
  Search,
  Send,
  MapPin,
  Music,
  Calendar,
  X,
  FileText,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { businessGet } from '../../api/businessService';
import instrumentService from '../../api/instrumentService';
import outboundOrderService from '../../api/outboundOrderService';
import orderHandoverService from '../../api/orderHandoverService';
import userService from '../../api/userService';
import { notificationService } from '../../services/notificationService';
import {
  instrumentModelService,
  warehouseLocationService,
  warehouseService,
} from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authService';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { formatDate } from '../../utils/dateUtils';
import './OutboundOrderManagement.css';

export default function OutboundOrderCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getCurrentUser();
  const currentRole = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const userIsOwner = ['BUSINESS_OWNER', 'OWNER'].includes(currentRole);

  useEffect(() => {
    if (currentRole && !userIsOwner) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(currentRole)) {
        navigate('/personnel-management', { replace: true });
      } else if (['WAREHOUSE_STAFF', 'STAFF'].includes(currentRole)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (['REPAIR_TECHNICIAN'].includes(currentRole)) {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF'].includes(currentRole)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (['ACCOUNTANT'].includes(currentRole)) {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [currentRole, userIsOwner, navigate]);
  const [searchParams] = useSearchParams();
  const handoverId = searchParams.get('handoverId');
  const [handover, setHandover] = useState(null);
  const [pendingHandovers, setPendingHandovers] = useState([]);
  const [selectedHandoverId, setSelectedHandoverId] = useState(handoverId || '');
  const editOrder = location.state?.editOrder;
  const isEditMode = !!editOrder;

  const salesChannel = editOrder?.salesChannel || 'Retail';
  const [instruments, setInstruments] = useState([]);
  const [models, setModels] = useState([]);
  const [locations, setLocations] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedIds, setSelectedIds] = useState(
    isEditMode ? Array.from(new Set((editOrder.items || []).map((i) => i.instrumentId))) : [],
  );
  const [referenceDocument, setReferenceDocument] = useState(isEditMode ? editOrder.orderCode : '');
  const [staffId, setStaffId] = useState(isEditMode ? editOrder.assignedTo || '' : '');
  const [technicianId, setTechnicianId] = useState('');
  const [staffMembers, setStaffMembers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadInstruments = async () => {
      try {
        const [data, userData, modelData, locationData, warehouseData, handoversList] =
          await Promise.all([
            businessGet('business-inventory/instrument-groups').then((groups) => ({
              items: groups.flatMap((g) =>
                g.instruments.map((i) => ({
                  ...i,
                  condition: g.condition,
                  modelId: g.modelId,
                  receivedDate: i.receivedAt,
                })),
              ),
            })),
            userService.getEveryUser().catch(() => ({ items: [] })),
            instrumentModelService.getAll(),
            warehouseLocationService.getAll().catch(() => []),
            warehouseService.getAll().catch(() => []),
            orderHandoverService.getAll({ status: 'PENDING' }).catch(() => []),
          ]);
        if (Array.isArray(handoversList)) {
          setPendingHandovers(handoversList.filter((h) => h.status === 'PENDING'));
        }
        const isAllowedExportStatus = (item) => {
          const status = String(item?.status || '')
            .trim()
            .toLowerCase();

          // Loại trừ các trạng thái không còn trong kho hoặc đang bị khóa xuất / đang sửa chữa
          const excludedStatuses = [
            'sold',
            'đã bán',
            'scrapped',
            'đã thanh lý',
            'lost',
            'bị mất',
            'dispatching',
            'đang xuất',
            'under-repair',
            'under_repair',
            'đang sửa chữa',
            'in-repair',
            'in_repair',
          ];
          if (excludedStatuses.includes(status)) {
            return false;
          }

          // Trạng thái 'reserved' (Chờ xuất): nếu đang sửa phiếu xuất thì cho phép các đàn thuộc phiếu này
          if (['reserved', 'chờ xuất'].includes(status)) {
            if (
              isEditMode &&
              editOrder?.items?.some((oi) => oi.instrumentId === item.instrumentId)
            ) {
              return true;
            }
            return false;
          }

          // Hiển thị toàn bộ danh sách đàn trong kho:
          // 1. Đàn mới (New / Available)
          // 2. Đàn đã sửa chữa (Repaired / Đã sửa chữa)
          // 3. Đàn cũ chưa sửa chữa (Used / Out-for-repair, Chờ sửa chữa)
          // 4. Đàn chờ thanh lý (Unrepairable / PendingDisposal)
          return true;
        };

        let exportableInstruments = (data.items || []).filter(isAllowedExportStatus);
        let completeInstrumentListPromise;
        const findMissingInstruments = async (ids) => {
          if (!ids.length) {
            return [];
          }
          completeInstrumentListPromise ??= instrumentService
            .getAll({ page: 1, pageSize: 500 })
            .then((result) => (Array.isArray(result) ? result : result?.items || []))
            .catch(() => []);
          const idSet = new Set(ids.map(Number));
          return (await completeInstrumentListPromise).filter((item) =>
            idSet.has(Number(item.instrumentId)),
          );
        };

        let loadedHandover = null;
        if (handoverId) {
          try {
            loadedHandover = await orderHandoverService.getById(handoverId);
            setHandover(loadedHandover);
            if (!isEditMode) {
              setReferenceDocument(
                loadedHandover.handoverCode ? `PXK-${loadedHandover.handoverCode}` : '',
              );
              if (loadedHandover.items && loadedHandover.items.length > 0) {
                setSelectedIds(loadedHandover.items.map((i) => i.instrumentId));
              }
            }
          } catch (err) {
            console.error('Error fetching handover:', err);
          }
        }

        if (isEditMode && editOrder?.items?.length > 0) {
          const currentItemIds = editOrder.items.map((i) => i.instrumentId);
          const existingIds = new Set(exportableInstruments.map((i) => i.instrumentId));
          const missingIds = currentItemIds.filter((id) => !existingIds.has(id));
          if (missingIds.length > 0) {
            exportableInstruments = [
              ...exportableInstruments,
              ...(await findMissingInstruments(missingIds)),
            ];
          }
        }

        if (loadedHandover?.items?.length > 0) {
          const handoverItemIds = loadedHandover.items.map((i) => i.instrumentId);
          const existingIds = new Set(exportableInstruments.map((i) => i.instrumentId));
          const missingIds = handoverItemIds.filter((id) => !existingIds.has(id));
          if (missingIds.length > 0) {
            exportableInstruments = [
              ...exportableInstruments,
              ...(await findMissingInstruments(missingIds)),
            ];
          }
        }

        // Khử trùng lặp triệt để theo mã nhạc cụ (instrumentId)
        const seenInstrumentIds = new Set();
        exportableInstruments = exportableInstruments.filter((item) => {
          if (!item || !item.instrumentId || seenInstrumentIds.has(item.instrumentId)) {
            return false;
          }
          const st = String(item?.status || '')
            .trim()
            .toLowerCase();
          if (
            ['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(st)
          ) {
            return false;
          }
          seenInstrumentIds.add(item.instrumentId);
          return true;
        });

        setInstruments(exportableInstruments);
        setModels(Array.isArray(modelData) ? modelData : modelData?.items || []);
        setLocations(Array.isArray(locationData) ? locationData : locationData?.items || []);
        setWarehouses(Array.isArray(warehouseData) ? warehouseData : warehouseData?.items || []);
        const usersList = userData.items || [];
        setAllUsers(usersList);
        setStaffMembers(
          usersList.filter(
            (user) =>
              user.isActive !== false && ['WAREHOUSE_STAFF', 'STAFF'].includes(user.roleCode),
          ),
        );
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể tải danh sách nhạc cụ có thể xuất.'));
      } finally {
        setLoading(false);
      }
    };
    loadInstruments();
  }, [isEditMode, editOrder, handoverId]);

  const getLocationDisplay = (item) => {
    const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
    const locCode = loc?.locationCode || item.locationCode;
    const locName = loc?.locationName || item.locationName;
    if (!locCode && !locName) {
      return 'Chưa xếp vị trí';
    }
    const whId = loc?.warehouseId || item.warehouseId;
    const wh = warehouses.find((w) => Number(w.warehouseId) === Number(whId));
    const whName = wh?.warehouseName || wh?.warehouseCode;

    const locText = locCode ? `${locCode}${locName ? ` - ${locName}` : ''}` : locName;
    return whName ? `${whName} · ${locText}` : locText;
  };

  const statusTag = (item) => {
    const cond = String(item?.condition || '')
      .trim()
      .toLowerCase();
    const status = String(item?.status || '')
      .trim()
      .toLowerCase();
    if (['dispatching', 'đang xuất'].includes(status)) {
      return { label: 'Đang xuất', className: 'reserved' };
    }
    if (['reserved', 'chờ xuất'].includes(status)) {
      return { label: 'Chờ xuất', className: 'reserved' };
    }
    if (
      ['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(status)
    ) {
      return { label: 'Đang sửa chữa', className: 'under-repair' };
    }
    if (
      status === 'pendingdisposal' ||
      status === 'chờ thanh lý' ||
      status === 'chờ thanh lí' ||
      cond === 'unrepairable' ||
      cond === 'không thể sửa chữa'
    ) {
      return { label: 'Chờ thanh lý', className: 'disposal' };
    }
    const isRepaired =
      ['repaired', 'đã sửa chữa'].includes(cond) || ['repaired', 'đã sửa chữa'].includes(status);
    if (isRepaired) {
      return { label: 'Đã sửa chữa', className: 'repaired' };
    }
    const isUsed = ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond);
    if (isUsed) {
      return { label: 'Đàn cũ (Chưa sửa chữa)', className: 'unrepaired' };
    }
    return { label: 'Có sẵn (Mới)', className: 'new' };
  };

  const conditionTag = (condition) => {
    const normalized = String(condition || '')
      .trim()
      .toLowerCase();
    if (normalized === 'unrepairable' || normalized === 'không thể sửa chữa') {
      return { label: 'Không thể sửa chữa', className: 'unrepairable' };
    }
    if (['repaired', 'đã sửa chữa'].includes(normalized)) {
      return { label: 'Đã sửa chữa', className: 'repaired' };
    }
    const isUsed = ['used', 'old', 'đàn cũ', 'cũ'].includes(normalized);
    return { label: isUsed ? 'Đàn cũ' : 'Đàn mới', className: isUsed ? 'used' : 'new' };
  };

  const counts = useMemo(() => {
    let countAll = 0;
    let countNew = 0;
    let countRepaired = 0;
    let countUsed = 0;
    let countDisposal = 0;

    instruments.forEach((item) => {
      countAll += 1;
      const st = statusTag(item);
      if (st.className === 'new') {
        countNew += 1;
      } else if (st.className === 'repaired') {
        countRepaired += 1;
      } else if (st.className === 'unrepaired' || st.className === 'used') {
        countUsed += 1;
      } else if (st.className === 'disposal' || st.className === 'unrepairable') {
        countDisposal += 1;
      }
    });

    return {
      all: countAll,
      new: countNew,
      repaired: countRepaired,
      used: countUsed,
      disposal: countDisposal,
      selected: selectedIds.length,
    };
  }, [instruments, selectedIds]);

  const visibleInstruments = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return instruments.filter((item) => {
      const statusVal = String(item?.status || '')
        .trim()
        .toLowerCase();
      if (
        ['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(
          statusVal,
        )
      ) {
        return false;
      }

      if (conditionFilter === 'SELECTED') {
        if (!selectedIds.includes(item.instrumentId)) {
          return false;
        }
      } else if (conditionFilter !== 'ALL') {
        const st = statusTag(item);
        if (conditionFilter === 'NEW' && st.className !== 'new') {
          return false;
        }
        if (conditionFilter === 'REPAIRED' && st.className !== 'repaired') {
          return false;
        }
        if (
          conditionFilter === 'USED' &&
          st.className !== 'unrepaired' &&
          st.className !== 'used'
        ) {
          return false;
        }
        if (
          conditionFilter === 'DISPOSAL' &&
          st.className !== 'disposal' &&
          st.className !== 'unrepairable'
        ) {
          return false;
        }
      }

      if (!keyword) {
        return true;
      }
      const model = models.find((entry) => Number(entry.modelId) === Number(item.modelId));
      const loc = locations.find((entry) => Number(entry.locationId) === Number(item.locationId));
      const tag = conditionTag(item.condition);
      const st = statusTag(item);
      return [
        item.serialNumber,
        item.condition,
        tag.label,
        st.label,
        model?.modelName,
        loc?.locationCode,
        loc?.locationName,
        item.locationCode,
        item.locationName,
      ].some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(keyword),
      );
    });
  }, [instruments, models, locations, search, conditionFilter, selectedIds]);

  const handleSelectAllVisible = () => {
    const newIds = new Set(selectedIds);
    visibleInstruments.forEach((i) => newIds.add(i.instrumentId));
    setSelectedIds(Array.from(newIds));
  };

  const handleDeselectAll = () => {
    setSelectedIds([]);
  };

  const handleToggleGroup = (groupInstruments) => {
    const groupIds = groupInstruments.map((i) => i.instrumentId);
    const allSelected = groupIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(selectedIds.filter((id) => !groupIds.includes(id)));
    } else {
      const newIds = new Set(selectedIds);
      groupIds.forEach((id) => newIds.add(id));
      setSelectedIds(Array.from(newIds));
    }
  };

  const instrumentsByStatus = useMemo(() => {
    const groups = new Map();
    visibleInstruments.forEach((instrument) => {
      const status = statusTag(instrument);
      if (!groups.has(status.className)) {
        groups.set(status.className, { ...status, instruments: [], models: new Map() });
      }
      const statusGroup = groups.get(status.className);
      statusGroup.instruments.push(instrument);
      const model = models.find((item) => Number(item.modelId) === Number(instrument.modelId));
      const key = String(instrument.modelId || 'unknown');
      if (!statusGroup.models.has(key)) {
        statusGroup.models.set(key, {
          modelId: key,
          modelName: model?.modelName || `Model #${instrument.modelId || 'chưa xác định'}`,
          instruments: [],
        });
      }
      statusGroup.models.get(key).instruments.push(instrument);
    });

    return [...groups.values()].map((group) => ({
      ...group,
      models: [...group.models.values()],
    }));
  }, [visibleInstruments, models]);

  const selectedInstruments = useMemo(() => {
    return instruments.filter((i) => selectedIds.includes(i.instrumentId));
  }, [instruments, selectedIds]);

  const hasUsedUnrepaired = useMemo(() => {
    return selectedInstruments.some((item) => {
      const cond = String(item?.condition || '')
        .trim()
        .toLowerCase();
      const status = String(item?.status || '')
        .trim()
        .toLowerCase();
      const isUsed = ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond);
      const isRepaired =
        ['repaired', 'đã sửa chữa'].includes(cond) || ['repaired', 'đã sửa chữa'].includes(status);
      const isUnrepairable =
        cond === 'unrepairable' ||
        cond === 'không thể sửa chữa' ||
        ['pendingdisposal', 'chờ thanh lý', 'chờ thanh lí'].includes(status);
      return isUsed && !isRepaired && !isUnrepairable;
    });
  }, [selectedInstruments]);

  const eligibleStaffMembers = useMemo(() => {
    if (hasUsedUnrepaired) {
      // Đơn có đàn cũ chưa sửa chữa: Cần Kỹ thuật viên (Repair Technician) đảm nhận vai trò kiểm tra chất lượng và sửa chữa
      return allUsers.filter(
        (user) =>
          user.isActive !== false && ['REPAIR_TECHNICIAN', 'TECHNICIAN'].includes(user.roleCode),
      );
    }
    // Còn lại: Phiếu xuất thông thường do Warehouse Staff đảm nhận
    return allUsers.filter(
      (user) => user.isActive !== false && ['WAREHOUSE_STAFF', 'STAFF'].includes(user.roleCode),
    );
  }, [allUsers, hasUsedUnrepaired]);

  useEffect(() => {
    if (staffId && eligibleStaffMembers.length > 0) {
      const isValid = eligibleStaffMembers.some((u) => Number(u.userId) === Number(staffId));
      if (!isValid) {
        setStaffId('');
      }
    }
  }, [hasUsedUnrepaired, eligibleStaffMembers]);

  const handleSelectHandover = async (hoId) => {
    setSelectedHandoverId(hoId);
    if (!hoId) {
      setHandover(null);
      return;
    }
    try {
      const ho = await orderHandoverService.getById(hoId);
      setHandover(ho);
      setReferenceDocument(ho.handoverCode ? `PXK-${ho.handoverCode}` : '');
      if (ho.items && ho.items.length > 0) {
        setSelectedIds(ho.items.map((i) => i.instrumentId));
      }
    } catch (err) {
      console.error('Error selecting handover:', err);
    }
  };

  const toggleInstrument = (instrumentId) => {
    setSelectedIds((current) =>
      current.includes(instrumentId)
        ? current.filter((id) => id !== instrumentId)
        : [...current, instrumentId],
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }
    if (!staffId) {
      return setError(
        hasUsedUnrepaired
          ? 'Vui lòng chọn Kỹ thuật viên sửa chữa (Repair Technician) phụ trách kiểm tra chất lượng và sửa chữa.'
          : 'Vui lòng chọn Nhân viên kho (Warehouse Staff) phụ trách nhặt hàng.',
      );
    }
    if (!referenceDocument.trim()) {
      return setError('Vui lòng nhập số chứng từ xuất kho.');
    }
    if (selectedIds.length === 0) {
      return setError('Vui lòng chọn ít nhất một nhạc cụ.');
    }
    setSubmitting(true);
    setError('');
    try {
      const isLiquidation =
        selectedInstruments.length > 0 &&
        selectedInstruments.every((i) => {
          const cond = String(i.condition || '').toLowerCase();
          const status = String(i.status || '').toLowerCase();
          return (
            cond === 'unrepairable' ||
            cond === 'không thể sửa chữa' ||
            ['pendingdisposal', 'chờ thanh lý', 'chờ thanh lí'].includes(status)
          );
        });

      if (isEditMode) {
        const nextStatus = editOrder.status === 'PendingReview' ? 'Assigned' : editOrder.status;
        await outboundOrderService.update(editOrder.outboundOrderId, {
          orderCode: referenceDocument.trim(),
          outboundDate: editOrder.outboundDate,
          status: nextStatus,
          assignedTo: Number(staffId),
          instrumentIds: selectedIds,
        });
      } else {
        const effectiveSalesChannel = handover?.salesChannel || salesChannel;
        const payload = {
          salesChannel: effectiveSalesChannel,
          isLiquidation,
          instrumentIds: selectedIds,
          referenceDocument: referenceDocument.trim(),
          assignedTo: Number(staffId),
          handoverId:
            selectedHandoverId || handoverId ? Number(selectedHandoverId || handoverId) : undefined,
        };
        await outboundOrderService.create(payload);
      }

      // Gửi thông báo phân công và thông báo duyệt đơn
      try {
        const assignedStaff = allUsers.find((u) => Number(u.userId) === Number(staffId));
        const staffRole = (assignedStaff?.roleCode || assignedStaff?.role || '')
          .trim()
          .toUpperCase();
        const isTech = ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(staffRole);
        const orderCodeText = referenceDocument.trim();
        const itemCount = selectedIds.length;

        // 1. Thông báo cho nhân viên được phân công
        if (staffId) {
          notificationService.add({
            type: 'OUTBOUND_ORDER_ASSIGNED',
            role: isTech ? 'REPAIR_TECHNICIAN' : 'WAREHOUSE_STAFF',
            targetUserId: assignedStaff?.userId || Number(staffId),
            targetUsername: assignedStaff?.username || null,
            title: isTech ? 'Nhiệm vụ kiểm định & xuất đàn mới' : 'Nhiệm vụ soạn hàng xuất kho mới',
            desc: `Bạn được phân công phụ trách đơn xuất kho #${orderCodeText} (${itemCount} sản phẩm). Vui lòng kiểm tra và xử lý.`,
            time: 'Vừa xong',
            data: {
              orderCode: orderCodeText,
              assignedTo: Number(staffId),
              assignedStaffName: assignedStaff?.fullName || assignedStaff?.username,
              itemCount,
            },
          });
        }

        // 2. Thông báo cho Sale Staff nếu đơn tạo từ đơn bàn giao
        const activeHandover =
          handover ||
          pendingHandovers.find(
            (h) => Number(h.orderHandoverId) === Number(selectedHandoverId || handoverId),
          );
        if (activeHandover?.saleStaffId) {
          const saleUser = allUsers.find(
            (u) => Number(u.userId) === Number(activeHandover.saleStaffId),
          );
          notificationService.add({
            type: 'OUTBOUND_ORDER_APPROVED',
            role: 'SALE_STAFF',
            targetUserId: activeHandover.saleStaffId,
            targetUsername: saleUser?.username || activeHandover.saleStaffName || null,
            title: 'Đơn xuất kho đã được duyệt',
            desc: `Đơn xuất kho #${orderCodeText} (${itemCount} sản phẩm) cho đơn xuất hàng #${activeHandover.handoverCode} đã được Owner phê duyệt và phân công cho ${assignedStaff?.fullName || 'kỹ thuật viên phụ trách'}.`,
            time: 'Vừa xong',
            data: {
              orderCode: orderCodeText,
              handoverCode: activeHandover.handoverCode,
              saleStaffId: activeHandover.saleStaffId,
              saleStaffName: activeHandover.saleStaffName,
              assignedStaffName: assignedStaff?.fullName || assignedStaff?.username,
              itemCount,
            },
          });
        }
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo trong OutboundOrderCreate:', notifErr);
      }

      navigate(
        isEditMode
          ? `/outbound-orders/${editOrder.outboundOrderId}`
          : handoverId
            ? '/outbound-orders?tab=handovers'
            : '/outbound-orders',
      );
    } catch (cause) {
      setError(
        apiErrorMessage(
          cause,
          isEditMode ? 'Không thể cập nhật phiếu xuất kho.' : 'Không thể tạo phiếu xuất kho.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <form
          className="outbound-content"
          onSubmit={submit}
        >
          <button
            type="button"
            className="outbound-back back-action-button"
            onClick={() =>
              navigate(
                isEditMode ? `/outbound-orders/${editOrder.outboundOrderId}` : '/outbound-orders',
              )
            }
          >
            <ArrowLeft size={17} /> Quay lại
          </button>
          <header className="outbound-heading">
            <div>
              <span className="outbound-eyebrow">
                <PackageOpen size={16} />{' '}
                {isEditMode ? 'Chỉnh sửa phiếu xuất' : 'Phiếu xuất mới'}
              </span>
              <h1>{isEditMode ? 'Chỉnh sửa phiếu xuất hàng' : 'Tạo phiếu xuất hàng'}</h1>
              <p>
                {isEditMode
                  ? 'Điều chỉnh thông tin hoặc danh sách nhạc cụ của phiếu xuất.'
                  : 'Chọn các nhạc cụ đang có sẵn trong kho.'}
              </p>
            </div>
            <button
              type="submit"
              className="outbound-button primary"
              disabled={submitting || loading}
            >
              <Send size={17} />{' '}
              {submitting
                ? 'Đang lưu...'
                : isEditMode
                  ? 'Lưu thay đổi'
                  : 'Gửi yêu cầu đến nhân viên'}
            </button>
          </header>
          {error && (
            <div
              className="outbound-alert"
              role="alert"
            >
              {error}
            </div>
          )}
          {editOrder?.status === 'PendingReview' && (
            <div
              className="outbound-handover-banner"
              style={{ background: '#fffbeb', borderColor: '#fde68a' }}
            >
              <div className="handover-banner-icon">⚖️</div>
              <div className="handover-banner-info">
                <strong style={{ color: '#b45309' }}>Chỉnh sửa thông tin phiếu xuất kho</strong>
                <p style={{ color: '#92400e' }}>
                  Bạn có thể cập nhật thông tin chứng từ, ghi chú hoặc điều chỉnh danh sách nhạc cụ trước khi lưu.
                </p>
              </div>
            </div>
          )}
          {handover && (
            <div className="outbound-handover-banner">
              <div className="handover-banner-icon">📋</div>
              <div className="handover-banner-info">
                <strong>Đang tạo phiếu xuất từ Đơn xuất hàng #{handover.handoverCode}</strong>
                <p>
                  Sale phụ trách: <strong>{handover.saleStaffName}</strong> · Khách hàng: <strong>{handover.customerName}</strong> ({handover.customerPhone || 'Chưa có SĐT'})
                  {handover.deliveryAddress && ` · Giao đến: ${handover.deliveryAddress}`}
                </p>
              </div>
            </div>
          )}
          {/* Card 1: Thông tin phiếu xuất kho */}
          <section className="outbound-form-card">
            <header className="outbound-card-header">
              <div className="outbound-card-header-left">
                <div className="outbound-card-icon-wrap">
                  <FileText size={20} />
                </div>
                <div>
                  <h3>Thông tin chứng từ & Phân công</h3>
                  <p>Nhập số chứng từ, phân công nhân viên phụ trách và liên kết đơn bàn giao (nếu có)</p>
                </div>
              </div>
              <div className="outbound-card-header-right">
                <span className="outbound-card-badge">
                  {isEditMode ? 'Chế độ chỉnh sửa' : 'Tạo phiếu mới'}
                </span>
              </div>
            </header>

            <div
              className="outbound-fields"
              style={{ padding: '24px' }}
            >
              {!isEditMode && pendingHandovers.length > 0 && (
                <label style={{ gridColumn: 'span 2' }}>
                  <span>Liên kết Đơn xuất hàng từ Sale Staff (tùy chọn)</span>
                  <select
                    value={selectedHandoverId}
                    onChange={(e) => handleSelectHandover(e.target.value)}
                    style={{
                      borderColor: selectedHandoverId ? '#7c3aed' : '#d0d5dd',
                      backgroundColor: selectedHandoverId ? '#faf5ff' : '#fff',
                      fontWeight: selectedHandoverId ? 700 : 500,
                    }}
                  >
                    <option value="">-- Không liên kết đơn bàn giao (Tạo phiếu xuất độc lập) --</option>
                    {pendingHandovers.map((h) => (
                      <option
                        key={h.orderHandoverId}
                        value={h.orderHandoverId}
                      >
                        #{h.handoverCode} · Khách hàng: {h.customerName} ({h.itemCount} cây) · Sale: {h.saleStaffName}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                <span>Số chứng từ <b>*</b>
                </span>
                <input
                  value={referenceDocument}
                  onChange={(event) => setReferenceDocument(event.target.value)}
                  maxLength="100"
                  placeholder="Ví dụ: PXK-2026-001"
                />
              </label>

              <label>
                <span>
                  {hasUsedUnrepaired ? (
                    <span style={{ color: '#b45309', fontWeight: 700 }}>
                      Kỹ thuật viên kiểm tra & sửa chữa (Repair Technician) <b>*</b>
                    </span>
                  ) : (
                    <span>
                      Nhân viên nhặt hàng (Warehouse Staff) <b>*</b>
                    </span>
                  )}
                </span>
                <select
                  value={staffId}
                  onChange={(event) => setStaffId(event.target.value)}
                  style={
                    hasUsedUnrepaired ? { borderColor: '#f59e0b', backgroundColor: '#fffdf5' } : {}
                  }
                >
                  <option value="">
                    {hasUsedUnrepaired
                      ? '-- Chọn Kỹ thuật viên (Repair Technician) --'
                      : '-- Chọn Nhân viên kho (Warehouse Staff) --'}
                  </option>
                  {eligibleStaffMembers.map((staff) => (
                    <option
                      key={staff.userId}
                      value={staff.userId}
                    >
                      {staff.fullName || staff.username} ({staff.roleName ||
                        (hasUsedUnrepaired ? 'Repair Technician' : 'Warehouse Staff')})
                    </option>
                  ))}
                </select>
              </label>

              {hasUsedUnrepaired && (
                <div
                  style={{
                    gridColumn: 'span 2',
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    fontSize: '13px',
                    color: '#92400e',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <span style={{ fontSize: '20px', flexShrink: 0 }}>🔧</span>
                  <div>
                    <strong>Đơn có Đàn cũ chưa sửa chữa:</strong> Hệ thống sẽ tự động tạo <strong>Nhiệm vụ sửa chữa</strong> cho từng đàn cũ trong Quản lý sửa chữa. Bắt buộc phân công <strong>Kỹ thuật viên sửa chữa (Repair Technician)</strong> đảm nhận vai trò kiểm tra chất lượng và sửa chữa trước khi xuất kho.
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Card 2: Danh sách nhạc cụ xuất kho (Picker) */}
          <section className="outbound-picker-card">
            <header className="outbound-card-header">
              <div className="outbound-card-header-left">
                <div className="outbound-card-icon-wrap">
                  <Music size={20} />
                </div>
                <div>
                  <h3>Danh sách nhạc cụ xuất kho</h3>
                  <p>Chọn các nhạc cụ có sẵn trong kho để tạo đơn xuất</p>
                </div>
              </div>
              <div className="outbound-card-header-right">
                <span className="outbound-card-badge">{instruments.length} nhạc cụ khả dụng
                </span>
                <span
                  className={`outbound-card-badge ${selectedIds.length > 0 ? 'highlight' : ''}`}
                >
                  <CheckCircle2 size={14} /> Đã chọn {selectedIds.length} cây
                </span>
              </div>
            </header>

            {/* Toolbar lọc và tìm kiếm */}
            <div className="outbound-picker-toolbar">
              <div className="outbound-toolbar-row">
                <div className="outbound-search-input-wrap">
                  <Search
                    size={16}
                    className="search-icon"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tìm theo số serial, model đàn, mã vị trí kho..."
                  />
                  {search && (
                    <button
                      type="button"
                      className="outbound-search-clear"
                      onClick={() => setSearch('')}
                      title="Xóa tìm kiếm"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="outbound-toolbar-actions">
                  <button
                    type="button"
                    className="outbound-action-btn"
                    onClick={handleSelectAllVisible}
                    disabled={visibleInstruments.length === 0}
                    title="Chọn tất cả nhạc cụ đang hiển thị trên màn hình"
                  >
                    <Check size={14} /> Chọn tất cả ({visibleInstruments.length})
                  </button>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      className="outbound-action-btn"
                      onClick={handleDeselectAll}
                      title="Bỏ chọn toàn bộ nhạc cụ đã chọn"
                    >
                      <RotateCcw size={14} /> Bỏ chọn hết
                    </button>
                  )}
                </div>
              </div>

              {/* Pills phân loại trạng thái */}
              <div className="outbound-pills-row">
                <button
                  type="button"
                  className={`outbound-pill-btn ${conditionFilter === 'ALL' ? 'active' : ''}`}
                  onClick={() => setConditionFilter('ALL')}
                >
                  Tất cả đàn <span className="outbound-pill-badge">{counts.all}</span>
                </button>
                <button
                  type="button"
                  className={`outbound-pill-btn ${conditionFilter === 'NEW' ? 'active' : ''}`}
                  onClick={() => setConditionFilter('NEW')}
                >
                  Đàn mới <span className="outbound-pill-badge">{counts.new}</span>
                </button>
                <button
                  type="button"
                  className={`outbound-pill-btn ${conditionFilter === 'REPAIRED' ? 'active' : ''}`}
                  onClick={() => setConditionFilter('REPAIRED')}
                >
                  Đã sửa chữa <span className="outbound-pill-badge">{counts.repaired}</span>
                </button>
                <button
                  type="button"
                  className={`outbound-pill-btn ${conditionFilter === 'USED' ? 'active' : ''}`}
                  onClick={() => setConditionFilter('USED')}
                >
                  Đàn cũ (Chưa sửa) <span className="outbound-pill-badge">{counts.used}</span>
                </button>
                {counts.disposal > 0 && (
                  <button
                    type="button"
                    className={`outbound-pill-btn ${conditionFilter === 'DISPOSAL' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('DISPOSAL')}
                  >
                    Chờ thanh lý <span className="outbound-pill-badge">{counts.disposal}</span>
                  </button>
                )}
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    className={`outbound-pill-btn ${conditionFilter === 'SELECTED' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('SELECTED')}
                    style={{ marginLeft: 'auto' }}
                  >
                    <CheckCircle2 size={13} /> Đang chọn <span className="outbound-pill-badge">{selectedIds.length}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Thanh tóm tắt khi đã chọn đàn */}
            {selectedIds.length > 0 && (
              <div className="outbound-selected-summary-bar">
                <div className="outbound-summary-left">
                  <div className="outbound-summary-check-icon">
                    <CheckCircle2 size={18} />
                  </div>
                  <div>
                    <strong>Đã chọn {selectedIds.length} nhạc cụ xuất kho</strong>
                    <div style={{ fontSize: '12px', color: '#6d28d9', marginTop: '2px' }}>
                      Ưu tiên kiểm tra kỹ thuật và đối chiếu vị trí trước khi bàn giao
                    </div>
                  </div>
                </div>
                <div className="outbound-summary-actions">
                  {hasUsedUnrepaired && (
                    <span className="outbound-summary-warn-badge">
                      🔧 Có đàn cũ cần Repair Technician
                    </span>
                  )}
                  <button
                    type="button"
                    className="outbound-summary-clear-btn"
                    onClick={handleDeselectAll}
                  >
                    <RotateCcw size={13} /> Bỏ chọn ({selectedIds.length})
                  </button>
                </div>
              </div>
            )}

            {/* Danh sách phân nhóm đàn */}
            <div className="outbound-model-groups">
              {loading && (
                <div className="outbound-grid-empty">
                  <RotateCcw
                    size={24}
                    className="outbound-spin"
                    style={{ margin: '0 auto 8px' }}
                  />
                  Đang tải danh sách nhạc cụ trong kho...
                </div>
              )}
              {!loading && visibleInstruments.length === 0 && (
                <div className="outbound-grid-empty">
                  <Music
                    size={36}
                    style={{ color: '#cbd5e1', margin: '0 auto 10px', display: 'block' }}
                  />
                  <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#475569' }}>
                    Không có nhạc cụ phù hợp
                  </p>
                  <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                    {search
                      ? `Không tìm thấy cây đàn nào khớp với "${search}".`
                      : 'Không có đàn trong danh mục đã chọn.'}
                  </p>
                  {(search || conditionFilter !== 'ALL') && (
                    <button
                      type="button"
                      className="outbound-action-btn"
                      onClick={() => {
                        setSearch('');
                        setConditionFilter('ALL');
                      }}
                      style={{ margin: '14px auto 0' }}
                    >
                      <RotateCcw size={13} /> Xóa bộ lọc
                    </button>
                  )}
                </div>
              )}
              {!loading &&
                instrumentsByStatus.map((statusGroup) => {
                  const statusSelectedCount = statusGroup.instruments.filter((item) =>
                    selectedIds.includes(item.instrumentId),
                  ).length;
                  return (
                    <section
                      className="outbound-status-group"
                      key={statusGroup.className}
                      aria-label={`Nhạc cụ ${statusGroup.label}`}
                    >
                      <header className="outbound-status-group-heading">
                        <h3>
                          <span className={`outbound-condition-tag ${statusGroup.className}`}>
                            {statusGroup.label}
                          </span>
                          <small>{statusGroup.instruments.length} nhạc cụ</small>
                        </h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            className="outbound-action-btn"
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={() => handleToggleGroup(statusGroup.instruments)}
                          >
                            {statusSelectedCount === statusGroup.instruments.length
                              ? 'Bỏ chọn nhóm'
                              : 'Chọn nhóm'}
                          </button>
                          {statusSelectedCount > 0 && (
                            <strong style={{ fontSize: '12px' }}>
                              {statusSelectedCount} đã chọn
                          </strong>
                          )}
                        </div>
                      </header>

                      {statusGroup.models.map((group) => {
                        const selectedCount = group.instruments.filter((item) =>
                          selectedIds.includes(item.instrumentId),
                        ).length;
                        return (
                          <details
                            className="outbound-model-group"
                            key={`${statusGroup.className}-${group.modelId}`}
                            open={
                              Boolean(search.trim()) ||
                              conditionFilter !== 'ALL' ||
                              selectedCount > 0
                            }
                          >
                            <summary>
                              <span>
                                <strong>{group.modelName}</strong>
                                <small>{group.instruments.length} nhạc cụ</small>
                              </span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {selectedCount > 0 && <b>{selectedCount} đã chọn</b>}
                                <ChevronDown
                                  size={16}
                                  className="outbound-chevron"
                                />
                              </div>
                            </summary>

                            <div className="outbound-instrument-grid">
                              {group.instruments.map((item) => {
                                const selected = selectedIds.includes(item.instrumentId);
                                const st = statusTag(item);
                                return (
                                  <button
                                    type="button"
                                    key={item.instrumentId}
                                    className={`outbound-instrument ${selected ? 'selected' : ''}`}
                                    onClick={() => toggleInstrument(item.instrumentId)}
                                  >
                                    <div className="outbound-instrument-top">
                                      <div className="outbound-instrument-checkbox">
                                        <span className="outbound-check">
                                          {selected && <Check size={13} />}
                                        </span>
                                        <span className="outbound-serial-code">
                                          {item.serialNumber
                                            ? `Serial: ${item.serialNumber}`
                                            : 'Chưa có serial'}
                                        </span>
                                      </div>
                                      <b className={`outbound-condition-tag ${st.className}`}>
                                        {st.label}
                                      </b>
                                    </div>

                                    <div className="outbound-instrument-body">
                                      <div className="outbound-instrument-title">
                                        <Music
                                          size={13}
                                          className="outbound-music-icon"
                                        />
                                        <span>{group.modelName}</span>
                                      </div>

                                      <div className="outbound-instrument-meta">
                                        <span
                                          className="outbound-meta-item location"
                                          title={getLocationDisplay(item)}
                                        >
                                          <MapPin size={12} />
                                          <span>Vị trí: {getLocationDisplay(item)}</span>
                                        </span>
                                        <span className="outbound-meta-item date">
                                          <Calendar size={12} />
                                          <span>Nhập kho: {formatDate(
                                              item.receivedAt ||
                                                item.receivedDate ||
                                                item.createdAt,
                                            )}
                                          </span>
                                        </span>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </details>
                        );
                      })}
                    </section>
                  );
                })}
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
