import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit2,
  Eye,
  Filter,
  MapPin,
  Package,
  PlusCircle,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { receivingService, discrepancyService } from '../../api/supplyService';
import { getCurrentUser } from '../../api/authService';
import {
  instrumentModelService,
  instrumentTypeService,
  warehouseLocationService,
} from '../../api/masterDataService';
import { isEmptyInstrumentLocation } from '../../utils/storageLocations';
import { apiErrorMessage } from '../../api/apiError';
import sparePartService from '../../api/sparePartService';
import userService from '../../api/userService';
import ReceivingReceiptExportButton from '../../components/admin/ReceivingReceiptExportButton';
import { notificationService } from '../../services/notificationService';
import { formatReceivingLocation } from '../../services/receivingSnapshot';
import modal from '../../services/modalService';
import { formatDateTime } from '../../utils/dateUtils';
import './PersonnelManagement.css';
import './SupplierBatchManagement.css';

const normalize = (value) =>
  String(value || '')
    .trim()
    .toLocaleLowerCase('vi');

export const receivingStatusLabels = {
  Draft: 'Bản nháp',
  Inspecting: 'Đang kiểm hàng',
  Inspected: 'Đã kiểm hàng',
  AwaitingManager: 'Chờ chủ doanh nghiệp duyệt',
  PendingManager: 'Chờ chủ doanh nghiệp duyệt',
  InTransitToWarehouse: 'Đang chuyển vào kho',
  AwaitingWarehouseConfirmation: 'Chờ xác nhận nhập kho',
  PendingPlacement: 'Chờ xếp kho',
  Discrepancy: 'Có sai lệch',
  DiscrepancyReported: 'Đã báo cáo sai lệch',
  Completed: 'Hoàn tất',
  Cancelled: 'Đã hủy',
  Pending: 'Chờ xử lý',
  PartiallyReceived: 'Đã nhận một phần',
  AwaitingDelivery: 'Chờ giao hàng',
  AwaitingReceiving: 'Chờ nhập kho',
  WaitingSupplemental: 'Chờ PO bổ sung',
  PendingSupplementalPO: 'Chờ PO bổ sung',
};

export const formatReceivingStatus = (status) => {
  if (!status) {
    return '—';
  }
  return receivingStatusLabels[status] || receivingStatusLabels[String(status).trim()] || status;
};

export const getReceivingStatusBadgeClass = (status) => {
  switch (status) {
    case 'Completed':
      return 'sbm-badge-green';
    case 'InTransitToWarehouse':
      return 'sbm-badge-blue';
    case 'PendingPlacement':
      return 'sbm-badge-purple';
    case 'AwaitingWarehouseConfirmation':
      return 'sbm-badge-orange';
    case 'Inspecting':
    case 'WaitingSupplemental':
    case 'PendingSupplementalPO':
      return 'sbm-badge-purple';
    case 'Discrepancy':
    case 'DiscrepancyReported':
      return 'sbm-badge-orange';
    case 'Cancelled':
      return 'sbm-badge-red';
    default:
      return 'sbm-badge-gray';
  }
};

const currentLocalDateTime = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function ReceivingAutocompleteField({
  label,
  value,
  options,
  placeholder,
  onInput,
  onSelect,
  required = false,
  disabled = false,
  style,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const query = normalize(value);
  const exact = options.some((opt) => normalize(opt.label) === query);

  const matches = [...options]
    .filter((opt) => !query || normalize(opt.label).includes(query))
    .sort((a, b) => {
      const aStarts = normalize(a.label).startsWith(query) ? 0 : 1;
      const bStarts = normalize(b.label).startsWith(query) ? 0 : 1;
      return aStarts - bStarts || String(a.label).localeCompare(String(b.label), 'vi');
    })
    .slice(0, 8);

  return (
    <div
      className={`sbm-autocomplete-field ${className}`.trim()}
      style={style}
    >
      <span className="sbm-field-label">{label}</span>
      <div className="sbm-autocomplete-wrapper">
        <input
          className="sbm-input"
          value={value || ''}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete="off"
          onFocus={() => !disabled && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            onInput(e.target.value);
            setOpen(true);
          }}
        />
        {open && !disabled && (
          <div className="sbm-autocomplete-dropdown">
            {matches.map((opt) => (
              <button
                type="button"
                key={opt.id || opt.label}
                className="sbm-autocomplete-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(opt);
                  setOpen(false);
                }}
              >
                <span className="sbm-autocomplete-text">{opt.label}</span>
                {opt.meta && <small className="sbm-autocomplete-meta">{opt.meta}</small>}
              </button>
            ))}
            {query && !exact && (
              <div className="sbm-autocomplete-new">
                <PlusCircle size={13} /> Sẽ nhập mới: <b>{value.trim()}</b>
              </div>
            )}
            {!matches.length && !query && (
              <div className="sbm-autocomplete-empty">Gõ để tìm kiếm gợi ý...</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReceivingRecordDetail() {
  const { receivingRecordId } = useParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const currentRole = String(currentUser?.role || currentUser?.roleName || '')
    .trim()
    .toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(currentRole);
  const isWarehouseStaff = ['WAREHOUSE_STAFF', 'STAFF'].includes(currentRole);
  const isAllowedUser = isOwner || isWarehouseStaff;
  const canApproveDiscrepancy = isOwner;

  useEffect(() => {
    if (currentRole && !isAllowedUser) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(currentRole)) {
        navigate('/personnel-management', { replace: true });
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
  }, [currentRole, isAllowedUser, navigate]);
  const [discrepancyReport, setDiscrepancyReport] = useState(null);
  const [detail, setDetail] = useState(null);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [dbSerialErrors, setDbSerialErrors] = useState({});
  const [checkingSerials, setCheckingSerials] = useState({});
  const [containerAddMode, setContainerAddMode] = useState('po');
  const [containerUnexpectedForm, setContainerUnexpectedForm] = useState({
    isSparePart: false,
    sparePartId: '',
    partName: '',
    instrumentTypeId: '',
    instrumentTypeName: '',
    modelId: '',
    modelName: '',
    instrumentName: '',
    condition: 'New',
    quantity: 1,
    boxCount: 1,
    boxCode: '',
    unitsPerBox: 1,
    locationId: '',
  });

  const isUsedItem = (item) => {
    if (!item) {
      return false;
    }
    const cond = String(item.condition || '')
      .trim()
      .toLowerCase();
    if (
      cond === 'used' ||
      cond === 'cũ' ||
      cond === 'old' ||
      cond === 'unrepairable' ||
      cond === 'không thể sửa chữa'
    ) {
      return true;
    }
    if (item.batchItemId) {
      const bi = (detail?.batchItems || []).find(
        (b) => Number(b.batchItemId) === Number(item.batchItemId),
      );
      const biCond = String(bi?.condition || '')
        .trim()
        .toLowerCase();
      if (
        biCond === 'used' ||
        biCond === 'cũ' ||
        biCond === 'old' ||
        biCond === 'unrepairable' ||
        biCond === 'không thể sửa chữa'
      ) {
        return true;
      }
    }
    return false;
  };

  const checkSerialInDb = async (rawSerial, currentEntryId = null) => {
    const trimmed = String(rawSerial || '').trim();
    if (!trimmed) {
      return;
    }
    setCheckingSerials((prev) => ({ ...prev, [trimmed]: true }));
    try {
      const valRes = await receivingService.validateSerials(receivingRecordId, {
        serialNumbers: [trimmed],
        currentEntryId: currentEntryId || null,
      });
      if (!valRes.isValid) {
        const msg =
          valRes.errors && valRes.errors.length > 0
            ? valRes.errors[0]
            : valRes.existingSerialsInDb?.some((s) => s.toLowerCase() === trimmed.toLowerCase())
              ? `Số serial "${trimmed}" đã tồn tại trong database`
              : `Số serial "${trimmed}" không hợp lệ`;
        setDbSerialErrors((prev) => ({ ...prev, [trimmed]: msg }));
      } else {
        setDbSerialErrors((prev) => {
          const next = { ...prev };
          delete next[trimmed];
          return next;
        });
      }
    } catch {
      // ignore
    } finally {
      setCheckingSerials((prev) => {
        const next = { ...prev };
        delete next[trimmed];
        return next;
      });
    }
  };
  const [expandedContainers, setExpandedContainers] = useState({});
  const [editingContainerName, setEditingContainerName] = useState(null);
  const [newContainerNameInput, setNewContainerNameInput] = useState('');
  const [containerPage, setContainerPage] = useState(1);
  const [expandedItems, setExpandedItems] = useState({});
  const [openFormItems, setOpenFormItems] = useState({});
  const [entryPages, setEntryPages] = useState({});
  const entryPageSize = 10;
  const [quantityDrafts, setQuantityDrafts] = useState({});
  const [sortDirections, setSortDirections] = useState({});
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editingForm, setEditingForm] = useState({
    containerName: '',
    quantity: '',
    locationId: '',
    notes: '',
  });
  const [showDiscrepancy, setShowDiscrepancy] = useState(false);
  const [discrepancyNotes, setDiscrepancyNotes] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showCreateContainer, setShowCreateContainer] = useState(false);
  const [showPoComparison, setShowPoComparison] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState(null);
  const [containerProductId, setContainerProductId] = useState('');
  const [containerProductSearch, setContainerProductSearch] = useState('');
  const [showContainerProductOptions, setShowContainerProductOptions] = useState(false);
  const [draftPage, setDraftPage] = useState(1);
  const [addQty, setAddQty] = useState(1);
  const [addBoxCount, setAddBoxCount] = useState(1);
  const [addUnitsPerBox, setAddUnitsPerBox] = useState(1);
  const [addBoxCode, setAddBoxCode] = useState('');
  const DRAFT_PAGE_SIZE = 10;
  const [containerDraft, setContainerDraft] = useState({
    containerName: '',
    receivedAt: currentLocalDateTime(),
    notes: '',
    items: [],
  });
  const [editingEntryModal, setEditingEntryModal] = useState(null);

  const instrumentLocations = useMemo(() => {
    return (warehouseLocations || []).filter(isEmptyInstrumentLocation);
  }, [warehouseLocations]);

  const sparePartLocations = useMemo(() => {
    return (warehouseLocations || []).filter(
      (loc) => loc.locationType && String(loc.locationType).toUpperCase() === 'SPARE_PART',
    );
  }, [warehouseLocations]);

  const savedContainers = useMemo(() => {
    return [
      ...new Set((detail?.quantityEntries || []).map((e) => e.containerName).filter(Boolean)),
    ];
  }, [detail]);

  const toggleSort = (key) =>
    setSortDirections((prev) => ({
      ...prev,
      [key]: (prev[key] || 'desc') === 'desc' ? 'asc' : 'desc',
    }));

  const isOutsidePoEntry = (e) =>
    Boolean(!e?.batchItemId || (e?.notes && e.notes.toLowerCase().includes('ngoài po')));

  const getEntryInstruments = (entry, product, containerName) => {
    if (!entry || !product) {
      return [];
    }
    const isEntryOutside = isOutsidePoEntry(entry);

    const matching = (detail?.instruments || []).filter((inst) => {
      if (Number(inst.modelId) !== Number(entry.modelId || product.modelId)) {
        return false;
      }
      if (inst.notes && !inst.notes.includes(`Container: ${containerName}`)) {
        return false;
      }
      const isInstOutside = Boolean(inst.notes && inst.notes.toLowerCase().includes('ngoài po'));
      return isEntryOutside ? isInstOutside : !isInstOutside;
    });

    const peerEntries = (detail?.quantityEntries || []).filter((e) => {
      if (e.containerName !== containerName) {
        return false;
      }
      if (isOutsidePoEntry(e) !== isEntryOutside) {
        return false;
      }
      if (entry.batchItemId) {
        return Number(e.batchItemId) === Number(entry.batchItemId);
      }
      return (
        Number(e.modelId) === Number(entry.modelId) && e.instrumentName === entry.instrumentName
      );
    });

    let offset = 0;
    for (const pe of peerEntries) {
      if (pe.receivingQuantityEntryId === entry.receivingQuantityEntryId) {
        break;
      }
      offset += Number(pe.quantity || 0);
    }

    const result = matching.slice(offset, offset + Number(entry.quantity || 0));
    if (result.length > 0) {
      return result;
    }
    return matching.slice(0, Number(entry.quantity || 0));
  };

  const handleStartEditProduct = ({ product, entry, containerName }) => {
    const isPart = isSparePartItemFn(product) || isSparePartItemFn(entry);
    const batchItem = (detail?.batchItems || []).find(
      (b) => Number(b.batchItemId) === Number(product.batchItemId),
    );
    const sparePartId = product.sparePartId || batchItem?.sparePartId;
    const sparePart = isPart
      ? spareParts.find((sp) => Number(sp.sparePartId) === Number(sparePartId)) ||
        spareParts.find((sp) => normalize(sp.partName) === normalize(product.instrumentName)) ||
        spareParts.find((sp) => normalize(sp.partName) === normalize(entry.instrumentName)) ||
        spareParts.find((sp) => sp.partCode === (product.sparePartCode || batchItem?.sparePartCode))
      : null;

    let totalOrdered = 0;
    if (product.batchItemId) {
      const comp = (detail?.quantityComparisons || []).find(
        (c) => Number(c.batchItemId) === Number(product.batchItemId),
      );
      const bi = (detail?.batchItems || []).find(
        (b) => Number(b.batchItemId) === Number(product.batchItemId),
      );
      totalOrdered = Number(
        comp?.orderedQuantity ??
          comp?.expectedQuantity ??
          bi?.quantity ??
          product.orderedQuantity ??
          0,
      );
    }

    // Chỉ tính các đợt nhận THUỘC PO khác tiêu hao hạn mức PO (loại trừ đợt nhận ngoài PO)
    const otherEntriesQty = (detail?.quantityEntries || [])
      .filter((e) => {
        if (e.receivingQuantityEntryId === entry.receivingQuantityEntryId) {
          return false;
        }
        if (isOutsidePoEntry(e)) {
          return false;
        } // Không tính dòng ngoài PO vào hạn mức PO

        if (product.batchItemId) {
          return Number(e.batchItemId) === Number(product.batchItemId);
        }
        return (
          Number(e.modelId) === Number(product.modelId) &&
          e.instrumentName === product.instrumentName
        );
      })
      .reduce((sum, e) => sum + Number(e.quantity || 0), 0);

    const isAlreadyUnexpected = isOutsidePoEntry(entry);
    const maxQuotaForThisEntry = isAlreadyUnexpected
      ? 0
      : Math.max(0, totalOrdered - otherEntriesQty);

    if (isPart) {
      setEditingEntryModal({
        entry,
        product,
        containerName,
        isSparePart: true,
        sparePart,
        totalOrdered,
        maxQuotaForThisEntry,
        isAlreadyUnexpected,
        quantity: entry.quantity || 1,
        locationId:
          entry.locationId || sparePart?.locationId || (sparePartLocations[0]?.locationId ?? ''),
        notes: entry.notes || '',
      });
    } else {
      const isUsed = isUsedItem(product) || isUsedItem(entry);
      const currentInstruments = getEntryInstruments(entry, product, containerName);
      // Cây đàn chưa có vị trí (Owner chưa chọn ô) phải giữ ô trống — KHÔNG
      // tự động điền vị trí của dòng nhập/ô đầu tiên, nếu không nhiều cây sẽ
      // dùng chung một ô và phiếu không thể gửi yêu cầu xếp kho.
      const items = currentInstruments.map((inst) => ({
        receivingInstrumentId: inst.receivingInstrumentId,
        serialNumber: inst.serialNumber || '',
        year: inst.year || '',
        origin: inst.origin || '',
        locationId: inst.locationId || '',
        condition:
          inst.condition || entry.condition || product.condition || (isUsed ? 'Used' : 'New'),
        isRepairable:
          inst.isRepairable !== undefined && inst.isRepairable !== null
            ? Boolean(inst.isRepairable)
            : true,
      }));

      while (items.length < (entry.quantity || 1)) {
        items.push({
          serialNumber: '',
          year: '',
          origin: '',
          locationId: '',
          condition: isUsed ? 'Used' : 'New',
          isRepairable: true,
        });
      }

      setEditingEntryModal({
        entry,
        product,
        containerName,
        isSparePart: false,
        isUsedPiano: isUsed || items.some((it) => isUsedItem(it)),
        totalOrdered,
        maxQuotaForThisEntry,
        isAlreadyUnexpected,
        notes: entry.notes || '',
        items,
        // Ở trạng thái "Chờ xếp kho" chỉ cho phép đổi vị trí lưu kho cho từng cây đàn.
        locationOnly: isPendingPlacement,
      });
    }
  };

  const updateModalItem = (index, field, value) => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) {
        return current;
      }
      const nextItems = current.items.map((it, idx) =>
        idx === index ? { ...it, [field]: value } : it,
      );
      return { ...current, items: nextItems };
    });
  };

  const removeModalItem = (index) => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) {
        return current;
      }
      if (current.items.length <= 1) {
        modal.alert(
          'Mỗi đợt nhận cần có ít nhất 1 sản phẩm. Để xóa toàn bộ đợt nhận này, vui lòng dùng nút Xóa ngoài danh sách.',
          'Thông báo',
          { variant: 'warning' },
        );
        return current;
      }
      const nextItems = current.items.filter((_, idx) => idx !== index);
      return { ...current, items: nextItems };
    });
  };

  const addModalItem = () => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) {
        return current;
      }
      const defaultLoc = '';
      const nextItems = [
        ...current.items,
        {
          serialNumber: '',
          year: '',
          origin: '',
          locationId: defaultLoc,
          condition: current.isUsedPiano ? 'Used' : 'New',
          isRepairable: true,
        },
      ];
      return { ...current, items: nextItems };
    });
  };

  const handleSaveEditingModal = async () => {
    if (!editingEntryModal) {
      return;
    }
    const {
      entry,
      product,
      containerName,
      isSparePart,
      maxQuotaForThisEntry,
      isAlreadyUnexpected,
    } = editingEntryModal;

    if (isSparePart) {
      const qty = Number(editingEntryModal.quantity);
      if (qty <= 0) {
        return setError('Số lượng linh kiện phải lớn hơn 0.');
      }
      if (!editingEntryModal.locationId) {
        return setError('Vui lòng chọn vị trí lưu kho cho linh kiện.');
      }

      setLoading(true);
      setError('');
      setSuccessMessage('');
      try {
        const batchItem = (detail?.batchItems || []).find(
          (b) => Number(b.batchItemId) === Number(product.batchItemId),
        );
        const sparePartId =
          product.sparePartId || batchItem?.sparePartId || editingEntryModal.sparePart?.sparePartId;

        const locId =
          editingEntryModal.locationId && Number(editingEntryModal.locationId) > 0
            ? Number(editingEntryModal.locationId)
            : null;

        if (isAlreadyUnexpected || qty <= maxQuotaForThisEntry) {
          const updated = await receivingService.updateQuantityEntry(
            receivingRecordId,
            entry.receivingQuantityEntryId,
            {
              containerName,
              quantity: qty,
              locationId: locId,
              notes: editingEntryModal.notes?.trim() || null,
              isSparePart: true,
            },
          );
          setDetail(updated);
        } else {
          const inPoQty = maxQuotaForThisEntry;
          const excessQty = qty - maxQuotaForThisEntry;

          if (inPoQty === 0) {
            const updated = await receivingService.updateQuantityEntry(
              receivingRecordId,
              entry.receivingQuantityEntryId,
              {
                containerName,
                quantity: qty,
                locationId: locId,
                notes: ['Sản phẩm ngoài PO', editingEntryModal.notes?.trim()]
                  .filter(Boolean)
                  .join('; '),
                isSparePart: true,
              },
            );
            setDetail(updated);
          } else {
            await receivingService.updateQuantityEntry(
              receivingRecordId,
              entry.receivingQuantityEntryId,
              {
                containerName,
                quantity: inPoQty,
                locationId: locId,
                notes: editingEntryModal.notes?.trim() || null,
                isSparePart: true,
              },
            );

            const updated = await receivingService.addQuantityEntry(receivingRecordId, {
              batchItemId: null,
              isSparePart: true,
              sparePartId: sparePartId && Number(sparePartId) > 0 ? Number(sparePartId) : null,
              partName:
                product.instrumentName ||
                product.modelName ||
                editingEntryModal.sparePart?.partName ||
                null,
              containerName,
              quantity: excessQty,
              locationId: locId,
              notes: ['Sản phẩm ngoài PO', 'Linh kiện', editingEntryModal.notes?.trim()]
                .filter(Boolean)
                .join('; '),
            });
            setDetail(updated);
          }
        }
        setEditingEntryModal(null);
        setSuccessMessage('Đã cập nhật linh kiện thành công.');
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể cập nhật linh kiện.'));
      } finally {
        setLoading(false);
      }
    } else {
      const items = editingEntryModal.items || [];
      if (items.length === 0) {
        return setError('Vui lòng giữ ít nhất 1 cây đàn.');
      }
      const missingLoc = items.some((it) => !it.locationId);
      if (missingLoc) {
        return setError('Vui lòng chọn vị trí lưu kho cho tất cả các cây đàn.');
      }

      // Bắt buộc phải nhập Serial Number cho tất cả các cây đàn
      const missingSerial = items.some((it) => !it.serialNumber?.trim());
      if (missingSerial) {
        return setError(
          'Số Serial Number là bắt buộc cho tất cả các cây đàn. Vui lòng nhập đầy đủ.',
        );
      }

      // Kiểm tra lỗi database đã phát hiện tức thì
      const hasDbSerialErr = items.some((it) => {
        const s = it.serialNumber?.trim();
        return s && dbSerialErrors[s];
      });
      if (hasDbSerialErr) {
        return setError(
          'Vui lòng xử lý các số serial bị trùng hoặc đã tồn tại trong database trước khi lưu.',
        );
      }

      const serialList = items.map((it) => it.serialNumber?.trim()).filter(Boolean);

      // 1. Kiểm tra trùng lặp số serial trong danh sách nhạc cụ đang sửa
      const lowerSerials = serialList.map((s) => s.toLowerCase());
      const duplicatesInModal = serialList.filter(
        (s, idx) => lowerSerials.indexOf(s.toLowerCase()) !== idx,
      );
      if (duplicatesInModal.length > 0) {
        return setError(
          `Số serial "${[...new Set(duplicatesInModal)].join(', ')}" bị trùng lặp trong danh sách nhạc cụ.`,
        );
      }

      setLoading(true);
      setError('');
      setSuccessMessage('');
      try {
        // 2. Kiểm tra trùng lặp với DB & các đợt khác (loại trừ đợt nhận hiện tại)
        if (serialList.length > 0) {
          const valRes = await receivingService.validateSerials(receivingRecordId, {
            serialNumbers: serialList,
            currentEntryId: entry.receivingQuantityEntryId,
          });
          if (!valRes.isValid) {
            const msg =
              valRes.errors && valRes.errors.length > 0
                ? valRes.errors.join('. ')
                : `Số serial đã tồn tại trong database: ${(valRes.existingSerialsInDb || []).join(', ')}`;
            setLoading(false);
            return setError(msg);
          }
        }

        const payloadItems = items.map((it) => ({
          serialNumber: it.serialNumber?.trim() || null,
          year: it.year && !isNaN(Number(it.year)) ? Math.floor(Number(it.year)) : null,
          origin: it.origin?.trim() || null,
          locationId: it.locationId && Number(it.locationId) > 0 ? Number(it.locationId) : null,
          condition: it.condition || (editingEntryModal.isUsedPiano ? 'Used' : 'New'),
          isRepairable:
            editingEntryModal.isUsedPiano || isUsedItem(it) ? it.isRepairable !== false : null,
        }));

        const primaryLocId =
          payloadItems[0]?.locationId ||
          (entry.locationId && Number(entry.locationId) > 0 ? Number(entry.locationId) : null);

        if (isAlreadyUnexpected || items.length <= maxQuotaForThisEntry) {
          const updated = await receivingService.updateQuantityEntry(
            receivingRecordId,
            entry.receivingQuantityEntryId,
            {
              containerName,
              quantity: items.length,
              locationId: primaryLocId,
              notes: editingEntryModal.notes?.trim() || null,
              isSparePart: false,
              condition: editingEntryModal.isUsedPiano ? 'Used' : 'New',
              items: payloadItems,
            },
          );
          setDetail(updated);
        } else {
          const inPoQty = maxQuotaForThisEntry;
          const excessQty = items.length - maxQuotaForThisEntry;

          if (inPoQty === 0) {
            const updated = await receivingService.updateQuantityEntry(
              receivingRecordId,
              entry.receivingQuantityEntryId,
              {
                containerName,
                quantity: items.length,
                locationId: primaryLocId,
                notes: ['Sản phẩm ngoài PO', editingEntryModal.notes?.trim()]
                  .filter(Boolean)
                  .join('; '),
                isSparePart: false,
                condition: editingEntryModal.isUsedPiano ? 'Used' : 'New',
                items: payloadItems,
              },
            );
            setDetail(updated);
          } else {
            const inPoItems = payloadItems.slice(0, inPoQty);
            const excessItems = payloadItems.slice(inPoQty);
            const inPoLocId = inPoItems[0]?.locationId || primaryLocId;
            const excessLocId = excessItems[0]?.locationId || primaryLocId;

            await receivingService.updateQuantityEntry(
              receivingRecordId,
              entry.receivingQuantityEntryId,
              {
                containerName,
                quantity: inPoQty,
                locationId: inPoLocId,
                notes: editingEntryModal.notes?.trim() || null,
                isSparePart: false,
                condition: editingEntryModal.isUsedPiano ? 'Used' : 'New',
                items: inPoItems,
              },
            );

            const typeId = Number(entry.instrumentTypeId || product.instrumentTypeId || 0) || null;
            const modelId = Number(entry.modelId || product.modelId || 0) || null;

            const updated = await receivingService.addQuantityEntry(receivingRecordId, {
              batchItemId: null,
              isSparePart: false,
              instrumentTypeId: typeId,
              instrumentTypeName: product.instrumentTypeName || 'Piano',
              modelId: modelId,
              modelName: product.modelName || 'Standard',
              instrumentName: product.instrumentName || product.modelName || 'Piano',
              containerName,
              quantity: excessQty,
              locationId: excessLocId,
              condition: editingEntryModal.isUsedPiano ? 'Used' : 'New',
              items: excessItems,
              notes: 'Sản phẩm ngoài PO',
            });
            setDetail(updated);
          }
        }
        setEditingEntryModal(null);
        setSuccessMessage('Đã cập nhật danh sách nhạc cụ thành công.');
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể cập nhật danh sách nhạc cụ.'));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleStartEditEntry = (entry) => {
    setEditingEntryId(entry.receivingQuantityEntryId);
    setEditingForm({
      containerName: entry.containerName || '',
      quantity: entry.quantity || 1,
      locationId: entry.locationId || '',
      notes: entry.notes || '',
    });
  };

  const handleCancelEditEntry = () => {
    setEditingEntryId(null);
    setEditingForm({ containerName: '', quantity: '', locationId: '', notes: '' });
  };

  const handleSaveEditEntry = async (entry) => {
    if (!editingForm.containerName?.trim() || Number(editingForm.quantity) <= 0) {
      return setError('Vui lòng nhập tên container và số lượng thực nhận lớn hơn 0.');
    }
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      const updated = await receivingService.updateQuantityEntry(
        receivingRecordId,
        entry.receivingQuantityEntryId,
        {
          containerName: editingForm.containerName.trim(),
          quantity: Number(editingForm.quantity),
          locationId: Number(editingForm.locationId) || null,
          notes: editingForm.notes?.trim() || null,
        },
      );
      setDetail(updated);
      setEditingEntryId(null);
      setSuccessMessage('Đã cập nhật thông tin đợt nhận hàng.');
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể cập nhật đợt nhận hàng.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEntry = async (entry) => {
    const confirmed = await modal.confirm({
      title: 'Xóa đợt nhận',
      message: `Bạn có chắc chắn muốn xóa đợt nhận "${entry.containerName}" (${entry.quantity} cây)?`,
      variant: 'danger',
      confirmText: 'Xóa đợt nhận',
    });
    if (!confirmed) {
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      const updated = await receivingService.deleteQuantityEntry(
        receivingRecordId,
        entry.receivingQuantityEntryId,
      );
      setDetail(updated);
      setSuccessMessage('Đã xóa đợt nhận hàng khỏi danh sách.');
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể xóa đợt nhận hàng.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRenameContainer = async (oldName, newName) => {
    const trimmed = newName?.trim();
    if (!trimmed) {
      return setError('Vui lòng nhập tên container mới.');
    }
    if (trimmed === oldName) {
      setEditingContainerName(null);
      return;
    }

    const entriesToUpdate = (detail?.quantityEntries || []).filter(
      (e) => e.containerName === oldName,
    );
    if (entriesToUpdate.length === 0) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      let updatedRecord = null;
      for (const entry of entriesToUpdate) {
        updatedRecord = await receivingService.updateQuantityEntry(
          receivingRecordId,
          entry.receivingQuantityEntryId,
          {
            containerName: trimmed,
            quantity: entry.quantity,
            notes: entry.notes,
          },
        );
      }
      if (updatedRecord) {
        setDetail(updatedRecord);
      }
      setEditingContainerName(null);
      setSuccessMessage(`Đã đổi tên container từ "${oldName}" thành "${trimmed}".`);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể đổi tên container.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContainer = async (containerName) => {
    const entriesToDelete = (detail?.quantityEntries || []).filter(
      (e) => e.containerName === containerName,
    );
    if (entriesToDelete.length === 0) {
      return;
    }

    const totalQty = entriesToDelete.reduce((sum, e) => sum + Number(e.quantity || 0), 0);
    const confirmed = await modal.confirm({
      title: 'Xóa Container',
      message: `Bạn có chắc chắn muốn xóa toàn bộ Container "${containerName}" (gồm ${entriesToDelete.length} đợt nhận, tổng ${totalQty} cây)?`,
      variant: 'danger',
      confirmText: 'Xóa toàn bộ',
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      let updatedRecord = null;
      for (const entry of entriesToDelete) {
        updatedRecord = await receivingService.deleteQuantityEntry(
          receivingRecordId,
          entry.receivingQuantityEntryId,
        );
      }
      if (updatedRecord) {
        setDetail(updatedRecord);
      }
      setSuccessMessage(`Đã xóa thành công container "${containerName}".`);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể xóa container.'));
    } finally {
      setLoading(false);
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [record, typeData, modelData, sparePartData, usersData, discData] = await Promise.all([
        receivingService.getById(receivingRecordId),
        instrumentTypeService.getAll(),
        instrumentModelService.getAll(),
        sparePartService.getAll().catch(() => []),
        userService.getEveryUser().catch(() => ({ items: [] })),
        discrepancyService.getAll().catch(() => []),
      ]);
      setDetail(record);
      setTypes(typeData);
      setModels(modelData);
      setSpareParts(sparePartData || []);
      const userList = usersData?.items || (Array.isArray(usersData) ? usersData : []);
      const techs = userList.filter(
        (u) =>
          u.roleId === 5 ||
          String(u.roleName || u.role?.roleName || '')
            .toLowerCase()
            .includes('repair') ||
          String(u.roleCode || '').toUpperCase() === 'REPAIR_TECHNICIAN',
      );
      setTechnicians(techs);

      const discList = Array.isArray(discData) ? discData : discData?.items || [];
      const matchedReports = discList.filter(
        (d) => Number(d.receivingRecordId) === Number(receivingRecordId),
      );
      matchedReports.sort((a, b) => Number(b.discrepancyReportId) - Number(a.discrepancyReportId));
      setDiscrepancyReport(matchedReports[0] || null);

      // F-5 fix: Lấy locations kèm số lượng Instrument, sort tăng dần
      // (vị trí trống nhiều lên đầu). Dùng cho dropdown chọn vị trí nhập hàng.
      const locationOptions = await warehouseLocationService.getOptions(record.warehouseId);
      setWarehouseLocations(locationOptions || []);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải chi tiết phiếu nhập kho.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverInvoiceDeduction = async () => {
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      await receivingService.recoverInvoiceDeduction(receivingRecordId);
      await load();
      setSuccessMessage('Đã chốt phiếu nhập kho theo khoản khấu trừ đã lưu.');
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể chốt lại phiếu nhập kho.'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [receivingRecordId]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const toggleExpand = (key) => setExpandedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleForm = (key, defaultContainer = '') =>
    setOpenFormItems((prev) => {
      const next = !prev[key];
      if (next) {
        setExpandedItems((exp) => ({ ...exp, [key]: true }));
        if (defaultContainer && defaultContainer !== 'Sản phẩm PO chưa nhập kho') {
          setQuantityDrafts((drafts) => ({
            ...drafts,
            [key]: { containerName: defaultContainer, ...drafts[key] },
          }));
        }
      }
      return { ...prev, [key]: next };
    });

  const formatDate = (value) => formatDateTime(value);
  // "Chờ xếp kho" (PendingPlacement): Owner đã xác nhận đủ số lượng thực tế nhưng đàn
  // chưa vào kho. Owner vẫn được chỉnh vị trí lưu kho thủ công cho từng cây đàn
  // trước khi gửi yêu cầu xếp kho.
  const isPendingPlacement = detail?.status === 'PendingPlacement';
  const canRecoverInvoiceDeduction = isOwner && detail?.canRecoverInvoiceDeduction;
  const isEditable =
    !isWarehouseStaff &&
    !canRecoverInvoiceDeduction &&
    ['Draft', 'Inspecting'].includes(detail?.status);
  // Ở "Chờ xếp kho" chỉ cho phép sửa vị trí (không thêm/xoá container, không đổi số lượng).
  const canEditLocations = !isWarehouseStaff && isPendingPlacement;
  const allMatched =
    Boolean(detail?.quantityComparisons?.length) &&
    detail.quantityComparisons.every((item) => item.status === 'Matched');

  // F-5: Helper phân biệt đàn/lk với fallback batchItems (cho data cũ)
  const isSparePartItemFn = useMemo(() => {
    const map = new Map();
    (detail?.batchItems || []).forEach((bi) => {
      if (bi.batchItemId) {
        map.set(
          bi.batchItemId,
          bi.isSparePart === true ||
            Number(bi.sparePartId) > 0 ||
            Boolean(bi.partCode) ||
            Boolean(bi.sparePartCode) ||
            Boolean(bi.partCategory) ||
            Boolean(bi.sparePartCategory),
        );
      }
    });

    const sparePartNames = new Set(spareParts.map((sp) => normalize(sp.partName)).filter(Boolean));
    const sparePartCodes = new Set(spareParts.map((sp) => normalize(sp.partCode)).filter(Boolean));

    return (item) => {
      if (!item) {
        return false;
      }
      if (item.isSparePart === true) {
        return true;
      }
      if (Number(item.sparePartId) > 0) {
        return true;
      }
      if (Boolean(item.partCode) || Boolean(item.sparePartCode)) {
        return true;
      }
      if (Boolean(item.partCategory) || Boolean(item.sparePartCategory)) {
        return true;
      }
      if (item.batchItemId && map.get(item.batchItemId) === true) {
        return true;
      }

      const name = normalize(item.partName || item.instrumentName || '');
      if (name && (sparePartNames.has(name) || sparePartCodes.has(name))) {
        return true;
      }

      const notes = (item.notes || '').toLowerCase();
      if (
        notes.includes('linh kiện') ||
        notes.includes('linh kien') ||
        notes.includes('spare part')
      ) {
        return true;
      }

      if (
        Array.isArray(item.containerEntries) &&
        item.containerEntries.some((e) => {
          if (e.isSparePart === true) {
            return true;
          }
          const eNotes = (e.notes || '').toLowerCase();
          const eName = normalize(e.instrumentName || '');
          return (
            eNotes.includes('linh kiện') ||
            eNotes.includes('linh kien') ||
            eNotes.includes('spare part') ||
            (eName && (sparePartNames.has(eName) || sparePartCodes.has(eName)))
          );
        })
      ) {
        return true;
      }

      return false;
    };
  }, [detail, spareParts]);

  const hasReceivedInstruments = Boolean(detail?.instruments?.length);
  const canCompleteStandaloneReceipt =
    isEditable &&
    !detail?.invoiceNo &&
    (hasReceivedInstruments ||
      (Boolean(detail?.batchId) && (detail?.quantityComparisons || []).some(isSparePartItemFn)));

  const hasUsedPiano = useMemo(() => {
    if (!detail) {
      return false;
    }
    const inBatches = (detail.batchItems || []).some(
      (bi) =>
        !isSparePartItemFn(bi) &&
        (bi.condition === 'Used' ||
          bi.condition === 'Cũ' ||
          String(bi.condition || '').toLowerCase() === 'used'),
    );
    const inInstruments = (detail.instruments || []).some(
      (inst) =>
        inst.condition === 'Used' ||
        inst.condition === 'Cũ' ||
        String(inst.condition || '').toLowerCase() === 'used',
    );
    return inBatches || inInstruments;
  }, [detail, isSparePartItemFn]);

  // Kiểm tra xem có thiếu sản phẩm so với PO hay không
  const hasShortage = useMemo(() => {
    return (detail?.quantityComparisons || []).some(
      (item) => item.batchItemId && (Number(item.difference || 0) < 0 || item.status === 'Short'),
    );
  }, [detail]);

  const hasPackagingDiscrepancy = useMemo(() => {
    return (containerDraft.items || []).some((it) => Boolean(it.isPackagingDiscrepancy));
  }, [containerDraft.items]);

  const selectedPoItem = useMemo(() => {
    if (!containerProductId) {
      return null;
    }
    return (detail?.quantityComparisons || []).find(
      (c) => Number(c.batchItemId) === Number(containerProductId),
    );
  }, [containerProductId, detail]);

  const selectedPoBatchItem = useMemo(() => {
    if (!containerProductId) {
      return null;
    }
    return (detail?.batchItems || []).find(
      (b) => Number(b.batchItemId) === Number(containerProductId),
    );
  }, [containerProductId, detail]);

  const selectedPoIsSparePart = useMemo(() => {
    if (!selectedPoItem) {
      return false;
    }
    return isSparePartItemFn(selectedPoItem);
  }, [selectedPoItem, isSparePartItemFn]);

  const poUnitsPerBox = useMemo(() => {
    if (!selectedPoIsSparePart) {
      return null;
    }
    return selectedPoBatchItem?.quantityPerPackage || selectedPoItem?.quantityPerPackage || null;
  }, [selectedPoIsSparePart, selectedPoBatchItem, selectedPoItem]);

  const selectedPoPartUnit = useMemo(() => {
    if (!selectedPoIsSparePart) {
      return 'cái';
    }
    const spId = selectedPoItem?.sparePartId || selectedPoBatchItem?.sparePartId;
    const sp =
      spareParts.find((p) => Number(p.sparePartId) === Number(spId)) ||
      spareParts.find(
        (p) =>
          normalize(p.partName) ===
          normalize(selectedPoItem?.instrumentName || selectedPoItem?.modelName),
      );
    return (
      sp?.unit ||
      selectedPoItem?.sparePartUnit ||
      selectedPoBatchItem?.partUnit ||
      selectedPoItem?.unit ||
      'cái'
    );
  }, [selectedPoIsSparePart, selectedPoItem, selectedPoBatchItem, spareParts]);

  // Nút Hoàn tất nhập kho được bật khi:
  // - Không thiếu sản phẩm trong PO (thừa hoặc đủ đều được hoàn tất)
  // - Đã có sản phẩm thực nhận trong container
  const canConfirm = !hasShortage && Boolean((detail?.quantityEntries || []).length > 0);

  const knownNames = useMemo(
    () => [
      ...new Set(
        (detail?.quantityComparisons || []).map((item) => item.instrumentName).filter(Boolean),
      ),
    ],
    [detail],
  );

  const comparisonKey = (item) => {
    if (!item) {
      return 'item-unknown';
    }
    if (item.batchItemId) {
      return `batchItem-${item.batchItemId}`;
    }
    const isPart = isSparePartItemFn(item);
    return isPart
      ? `unexpected-part-${normalize(item.instrumentName || item.partName || '')}`
      : `unexpected-inst-${item.instrumentTypeId || 0}-${item.modelId || 0}-${normalize(item.instrumentName || '')}`;
  };

  const getEntryKey = (entry) => {
    if (!entry) {
      return 'entry-unknown';
    }
    if (entry.batchItemId) {
      return `batchItem-${entry.batchItemId}`;
    }
    const isPart = isSparePartItemFn(entry);
    return isPart
      ? `unexpected-part-${normalize(entry.instrumentName || '')}`
      : `unexpected-inst-${entry.instrumentTypeId || 0}-${entry.modelId || 0}-${normalize(entry.instrumentName || '')}`;
  };

  const entriesFor = (item) => {
    const targetKey = comparisonKey(item);
    return (detail?.quantityEntries || []).filter((entry) => getEntryKey(entry) === targetKey);
  };

  // F-5: Build map batchItemId -> isSparePart từ detail.batchItems (source of truth)
  // vì quantityComparisons có thể thiếu 2 field này (data cũ chưa migrate)
  const sparePartMap = useMemo(() => {
    const map = new Map();
    (detail?.batchItems || []).forEach((bi) => {
      if (bi.batchItemId) {
        map.set(bi.batchItemId, {
          isSparePart:
            bi.isSparePart === true ||
            Number(bi.sparePartId) > 0 ||
            Boolean(bi.partCode) ||
            Boolean(bi.sparePartCode) ||
            Boolean(bi.partCategory) ||
            Boolean(bi.sparePartCategory),
          sparePartId: bi.sparePartId,
        });
      }
    });
    return map;
  }, [detail]);

  const draftContainsOnlySpareParts =
    containerDraft.items.length > 0 && containerDraft.items.every(isSparePartItemFn);
  const draftInstrumentItems = containerDraft.items.filter((item) => !isSparePartItemFn(item));
  const draftSparePartItems = containerDraft.items.filter(isSparePartItemFn);

  // Nhóm danh sách sản phẩm theo Container
  const containerGroups = useMemo(() => {
    if (!detail) {
      return [];
    }

    const allEntries = detail.quantityEntries || [];
    const allComparisons = detail.quantityComparisons || [];

    const getCompKey = (c) => comparisonKey(c);

    // Lấy các container name độc nhất từ entries
    const existingContainers = [...new Set(allEntries.map((e) => e.containerName).filter(Boolean))];

    const groups = [];

    existingContainers.forEach((containerName) => {
      const containerEntries = allEntries.filter((e) => e.containerName === containerName);

      const prodKeys = [...new Set(containerEntries.map((e) => getEntryKey(e)))];

      const productsInContainer = prodKeys.map((pKey) => {
        const matchingComp = allComparisons.find((c) => getCompKey(c) === pKey);

        const prodEntries = containerEntries.filter((e) => getEntryKey(e) === pKey);

        const containerQty = prodEntries.reduce((sum, e) => sum + Number(e.quantity || 0), 0);

        if (matchingComp) {
          const isPart =
            matchingComp.isSparePart ||
            isSparePartItemFn(matchingComp) ||
            prodEntries.some(isSparePartItemFn);
          return {
            ...matchingComp,
            isSparePart: isPart,
            containerActualQuantity: containerQty,
            containerEntries: prodEntries,
          };
        } else {
          const sample = prodEntries[0];
          const isPart = isSparePartItemFn(sample) || prodEntries.some(isSparePartItemFn);
          return {
            batchItemId: sample?.batchItemId || null,
            instrumentTypeId: sample?.instrumentTypeId || null,
            instrumentTypeName: sample?.instrumentTypeName || '—',
            modelId: sample?.modelId || null,
            modelName: sample?.modelName || '—',
            instrumentName: sample?.instrumentName || sample?.modelName || '—',
            orderedQuantity: 0,
            actualQuantity: containerQty,
            containerActualQuantity: containerQty,
            difference: containerQty,
            status: 'Excess',
            isSparePart: isPart,
            containerEntries: prodEntries,
          };
        }
      });

      const totalQty = containerEntries.reduce((sum, e) => sum + Number(e.quantity || 0), 0);

      groups.push({
        containerName,
        totalQuantity: totalQty,
        productCount: productsInContainer.length,
        products: productsInContainer,
        isPendingGroup: false,
      });
    });

    return groups;
  }, [detail]);

  const filteredContainerGroups = useMemo(() => {
    return containerGroups;
  }, [containerGroups]);

  const totalMatchingProducts = useMemo(() => {
    return filteredContainerGroups.reduce((sum, g) => sum + g.products.length, 0);
  }, [filteredContainerGroups]);

  const CONTAINER_PAGE_SIZE = 10;

  const totalContainerPages = Math.ceil(filteredContainerGroups.length / CONTAINER_PAGE_SIZE) || 1;
  const paginatedContainerGroups = useMemo(() => {
    return filteredContainerGroups.slice(
      (containerPage - 1) * CONTAINER_PAGE_SIZE,
      containerPage * CONTAINER_PAGE_SIZE,
    );
  }, [filteredContainerGroups, containerPage]);

  const hasActiveProductFilter = false;

  const clearProductFilters = () => {};

  const openCreateContainer = () => {
    setContainerDraft({
      containerName: '',
      receivedAt: currentLocalDateTime(),
      notes: '',
      items: [],
    });
    setContainerProductId('');
    setContainerProductSearch('');
    setShowContainerProductOptions(false);
    setContainerAddMode('po');
    setAddQty(1);
    setAddBoxCount(1);
    setAddUnitsPerBox(1);
    setAddBoxCode('');
    setContainerUnexpectedForm({
      isSparePart: false,
      sparePartId: '',
      partName: '',
      instrumentTypeId: '',
      instrumentTypeName: '',
      modelId: '',
      modelName: '',
      instrumentName: '',
      condition: 'New',
      quantity: 1,
      boxCount: 1,
      boxCode: '',
      unitsPerBox: 1,
      locationId: '',
    });
    setShowCreateContainer(true);
  };

  const addContainerProduct = () => {
    if (!containerProductId) {
      return;
    }
    const source = (detail?.quantityComparisons || []).find(
      (item) => Number(item.batchItemId) === Number(containerProductId),
    );
    if (!source) {
      return;
    }

    const isSparePart = isSparePartItemFn(source);

    if (isSparePart) {
      const bCount = Math.max(1, Number(addBoxCount) || 1);
      const uBox = Math.max(1, Number(addUnitsPerBox) || 1);
      const batchItem = (detail?.batchItems || []).find(
        (b) => Number(b.batchItemId) === Number(source.batchItemId),
      );
      const poUnits =
        Number(source.quantityPerPackage || batchItem?.quantityPerPackage || 0) || null;
      const isPackagingDiscrepancy = Boolean(poUnits && Number(uBox) !== Number(poUnits));

      // Tính tổng số thùng đặt trong PO
      const totalOrderedUnits = Number(
        source.orderedQuantity ?? source.expectedQuantity ?? batchItem?.quantity ?? 0,
      );
      const totalOrderedBoxes =
        Number(source.packageQuantity || batchItem?.packageQuantity) ||
        (poUnits && poUnits > 0
          ? Math.ceil(totalOrderedUnits / poUnits)
          : uBox > 0
            ? Math.ceil(totalOrderedUnits / uBox)
            : 1);

      // Số thùng thuộc PO đã nhận ở các container trước đó
      const alreadyReceivedInPoBoxes = (detail?.quantityEntries || []).filter(
        (e) => Number(e.batchItemId) === Number(source.batchItemId) && !isOutsidePoEntry(e),
      ).length;

      // Tìm vị trí mặc định nếu có của linh kiện này
      const defaultLoc =
        source.locationId ||
        sparePartMap.get(source.batchItemId)?.locationId ||
        spareParts.find((p) => Number(p.sparePartId) === Number(source.sparePartId))?.locationId ||
        '';

      setContainerDraft((current) => {
        const updatedItems = [...current.items];

        // Số thùng trong PO đã có trong draft container hiện tại
        const draftedInPoBoxes = updatedItems.filter(
          (item) =>
            item.isSparePart &&
            !item.isUnexpected &&
            Number(item.batchItemId) === Number(source.batchItemId),
        ).length;

        // Hạn mức số thùng trong PO còn lại
        const remainingPoBoxes = Math.max(
          0,
          totalOrderedBoxes - alreadyReceivedInPoBoxes - draftedInPoBoxes,
        );

        const inPoBoxCount = Math.min(bCount, remainingPoBoxes);
        const excessBoxCount = bCount - inPoBoxCount;

        const existingBoxesCount = updatedItems.filter(
          (item) =>
            item.isSparePart &&
            (Number(item.batchItemId) === Number(source.batchItemId) ||
              Number(item.originalBatchItemId) === Number(source.batchItemId)),
        ).length;

        // 1. Thêm các thùng thuộc PO (trong hạn mức)
        for (let i = 0; i < inPoBoxCount; i++) {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_po_sp_${i}`,
            batchItemId: source.batchItemId,
            originalBatchItemId: source.batchItemId,
            instrumentName: source.instrumentName || source.modelName,
            instrumentTypeName: source.instrumentTypeName || 'Linh kiện',
            modelName: source.modelName,
            instrumentTypeId: source.instrumentTypeId,
            modelId: source.modelId,
            orderedQuantity: Number(source.orderedQuantity || 0),
            actualQuantity: Number(source.actualQuantity || 0),
            isSparePart: true,
            sparePartId:
              source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null,
            packageQuantity: 1,
            quantityPerPackage: uBox,
            poQuantityPerPackage: poUnits,
            boxCode: '',
            quantity: uBox,
            isPackagingDiscrepancy,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: defaultLoc ? String(defaultLoc) : '',
            isUnexpected: false,
            boxIndex: existingBoxesCount + i + 1,
            notes: '',
          });
        }

        // 2. Thêm các thùng thừa ngoài PO (vượt quá số lượng thùng trong PO)
        for (let i = 0; i < excessBoxCount; i++) {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_excess_sp_${i}`,
            batchItemId: null,
            originalBatchItemId: source.batchItemId,
            instrumentName: source.instrumentName || source.modelName,
            partName: source.instrumentName || source.modelName,
            instrumentTypeName: 'Linh kiện',
            modelName: source.modelName,
            instrumentTypeId: source.instrumentTypeId || null,
            modelId: source.modelId || null,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: true,
            sparePartId:
              source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null,
            packageQuantity: 1,
            quantityPerPackage: uBox,
            poQuantityPerPackage: poUnits,
            boxCode: '',
            quantity: uBox,
            isPackagingDiscrepancy,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: defaultLoc ? String(defaultLoc) : '',
            isUnexpected: true,
            boxIndex: existingBoxesCount + inPoBoxCount + i + 1,
            notes: 'Sản phẩm ngoài PO (Vượt quá số lượng PO)',
          });
        }

        return { ...current, items: updatedItems };
      });

      setContainerProductId('');
      setContainerProductSearch('');
      setShowContainerProductOptions(false);
      setAddBoxCount(1);
      setAddUnitsPerBox(1);
      setAddBoxCode('');
      setAddQty(1);
      setDraftPage(Math.ceil((containerDraft.items.length + bCount) / DRAFT_PAGE_SIZE) || 1);
      return;
    }

    if (addQty < 1) {
      return;
    }
    const draftedQty = containerDraft.items
      .filter(
        (item) => !item.isUnexpected && Number(item.batchItemId) === Number(source.batchItemId),
      )
      .reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    const totalOrdered = Number(source.orderedQuantity ?? source.expectedQuantity ?? 0);
    const alreadyReceived = Number(source.actualQuantity || 0);
    const pendingQty = Math.max(0, totalOrdered - alreadyReceived - draftedQty);

    let containerAddQty = addQty;
    let unexpectedAddQty = 0;

    if (addQty > pendingQty) {
      containerAddQty = pendingQty;
      unexpectedAddQty = addQty - pendingQty;
    }

    setContainerDraft((current) => {
      let updatedItems = [...current.items];

      if (containerAddQty > 0) {
        const batchItem = (detail?.batchItems || []).find(
          (b) => Number(b.batchItemId) === Number(source.batchItemId),
        );
        const itemCond = source.condition || batchItem?.condition || 'New';
        const isUsed =
          itemCond === 'Used' || itemCond === 'Cũ' || String(itemCond).toLowerCase() === 'used';

        for (let i = 0; i < containerAddQty; i++) {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_po_${i}`,
            batchItemId: source.batchItemId,
            instrumentName: source.instrumentName || source.modelName,
            instrumentTypeName: source.instrumentTypeName,
            modelName: source.modelName,
            instrumentTypeId: source.instrumentTypeId,
            modelId: source.modelId,
            condition: itemCond,
            isRepairable: isUsed ? true : null,
            orderedQuantity: Number(source.orderedQuantity || 0),
            actualQuantity: Number(source.actualQuantity || 0),
            isSparePart: false,
            sparePartId: null,
            quantity: 1,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: '',
            isUnexpected: false,
          });
        }
      }

      if (unexpectedAddQty > 0) {
        const batchItem = (detail?.batchItems || []).find(
          (b) => Number(b.batchItemId) === Number(source.batchItemId),
        );
        const itemCond = source.condition || batchItem?.condition || 'New';
        const isUsed =
          itemCond === 'Used' || itemCond === 'Cũ' || String(itemCond).toLowerCase() === 'used';

        for (let i = 0; i < unexpectedAddQty; i++) {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_unexp_${i}`,
            batchItemId: null,
            originalBatchItemId: source.batchItemId,
            instrumentName: source.instrumentName || source.modelName,
            instrumentTypeName: source.instrumentTypeName,
            modelName: source.modelName,
            instrumentTypeId: source.instrumentTypeId || null,
            modelId: source.modelId || null,
            condition: itemCond,
            isRepairable: isUsed ? true : null,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: false,
            sparePartId: null,
            quantity: 1,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: '',
            isUnexpected: true,
            notes: 'Vượt quá số lượng PO',
          });
        }
      }

      return { ...current, items: updatedItems };
    });

    setContainerProductId('');
    setContainerProductSearch('');
    setShowContainerProductOptions(false);
    setAddQty(1);

    setDraftPage(Math.ceil((containerDraft.items.length + addQty) / DRAFT_PAGE_SIZE) || 1);
  };

  const handleAddUnexpectedToContainer = () => {
    const isPart = Boolean(containerUnexpectedForm.isSparePart);

    if (isPart) {
      const partName = containerUnexpectedForm.partName?.trim();
      if (!partName) {
        setError('Vui lòng nhập hoặc chọn tên linh kiện ngoài PO.');
        return;
      }
      const bCount = Math.max(1, Number(containerUnexpectedForm.boxCount) || 1);
      const uBox = Math.max(1, Number(containerUnexpectedForm.unitsPerBox) || 1);

      setContainerDraft((current) => {
        const updatedItems = [...current.items];
        const existingBoxesCount = updatedItems.filter(
          (item) =>
            item.isSparePart &&
            item.isUnexpected &&
            (item.partName === partName || item.instrumentName === partName),
        ).length;

        for (let i = 0; i < bCount; i++) {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_unexp_sp_${i}`,
            batchItemId: null,
            originalBatchItemId: null,
            instrumentName: partName,
            partName: partName,
            instrumentTypeName: 'Linh kiện',
            modelName: partName,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: true,
            sparePartId: containerUnexpectedForm.sparePartId || null,
            packageQuantity: 1,
            quantityPerPackage: uBox,
            boxCode: '',
            quantity: uBox,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: '',
            isUnexpected: true,
            boxIndex: existingBoxesCount + i + 1,
            notes: 'Linh kiện ngoài PO',
          });
        }
        return { ...current, items: updatedItems };
      });

      setContainerUnexpectedForm((prev) => ({
        ...prev,
        partName: '',
        sparePartId: '',
        boxCount: 1,
        boxCode: '',
        unitsPerBox: 1,
        quantity: 1,
      }));
      setError('');
    } else {
      const typeName = containerUnexpectedForm.instrumentTypeName?.trim();
      const modelName = containerUnexpectedForm.modelName?.trim();
      const instName = `${typeName} · Model ${modelName}`;
      const cond = containerUnexpectedForm.condition || 'New';
      const isUsed = cond === 'Used' || cond === 'Cũ' || cond === 'used';

      if (!typeName) {
        setError('Vui lòng chọn hoặc nhập loại đàn cho sản phẩm ngoài PO.');
        return;
      }
      if (!modelName) {
        setError('Vui lòng chọn hoặc nhập model cho sản phẩm ngoài PO.');
        return;
      }

      const unexpCount = Math.max(1, Number(containerUnexpectedForm.quantity) || 1);

      setContainerDraft((current) => {
        const newItems = [...current.items];
        for (let i = 0; i < unexpCount; i++) {
          newItems.push({
            localId: `${Date.now()}-${Math.random()}_unexp_${i}`,
            batchItemId: null,
            originalBatchItemId: null,
            instrumentName: instName,
            instrumentTypeName: typeName,
            modelName: modelName,
            instrumentTypeId: containerUnexpectedForm.instrumentTypeId || null,
            modelId: containerUnexpectedForm.modelId || null,
            condition: cond,
            isRepairable: isUsed ? true : null,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: false,
            sparePartId: null,
            quantity: 1,
            serialNumber: '',
            year: '',
            origin: '',
            locationId: '',
            isUnexpected: true,
            notes: 'Sản phẩm ngoài PO',
          });
        }
        return { ...current, items: newItems };
      });

      setContainerUnexpectedForm((prev) => ({
        ...prev,
        instrumentName: '',
        modelName: '',
        modelId: '',
        quantity: 1,
        condition: 'New',
      }));
      setError('');
    }
  };

  const removeContainerItem = (localId) => {
    setContainerDraft((current) => {
      const newItems = current.items.filter((item) => item.localId !== localId);
      const newTotalPages = Math.ceil(newItems.length / DRAFT_PAGE_SIZE) || 1;
      if (draftPage > newTotalPages) {
        setDraftPage(newTotalPages);
      }
      return { ...current, items: newItems };
    });
  };

  const patchContainerItem = (localId, field, value) => {
    setContainerDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const patchContainerItemMulti = (localId, updates) => {
    setContainerDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.localId === localId ? { ...item, ...updates } : item,
      ),
    }));
  };

  const sanitizeInt = (val) => {
    if (val === null || val === undefined) {
      return null;
    }
    const str = String(val).trim();
    if (!str) {
      return null;
    }
    const num = parseInt(str, 10);
    return isNaN(num) || num <= 0 ? null : num;
  };

  const sanitizeYear = (val) => {
    if (val === null || val === undefined) {
      return null;
    }
    const str = String(val).trim();
    if (!str) {
      return null;
    }
    const num = parseInt(str, 10);
    return isNaN(num) || num < 1700 || num > 2100 ? null : num;
  };

  const sanitizeDate = (val) => {
    if (!val) {
      return null;
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  };

  const saveContainer = async (event) => {
    event.preventDefault();
    const containerName = containerDraft.containerName.trim();
    const selectedItems = containerDraft.items;

    if (!containerName) {
      return setError('Vui lòng nhập mã hoặc tên container.');
    }
    if (selectedItems.some((item) => !item.locationId)) {
      return setError(
        'Vui lòng chọn vị trí lưu kho cho tất cả sản phẩm và linh kiện trong container.',
      );
    }

    for (const item of selectedItems) {
      const loc = warehouseLocations.find((l) => Number(l.locationId) === Number(item.locationId));
      const isPart = isSparePartItemFn(item);
      if (isPart && loc && loc.locationType && loc.locationType.toUpperCase() === 'INSTRUMENT') {
        return setError(
          `Linh kiện "${item.instrumentName || item.partName}" chỉ được xếp vào vị trí lưu kho linh kiện (kệ), không được chọn vị trí nhạc cụ.`,
        );
      }
      if (!isPart && loc && loc.locationType && loc.locationType.toUpperCase() === 'SPARE_PART') {
        return setError(
          `Nhạc cụ "${item.instrumentName || item.modelName}" chỉ được xếp vào vị trí lưu kho nhạc cụ (zone), không được chọn vị trí linh kiện.`,
        );
      }
    }

    // Validate Serial Numbers for instruments
    const instItems = selectedItems.filter((item) => !isSparePartItemFn(item));

    // Bắt buộc phải nhập Serial Number cho tất cả các cây đàn
    const missingSerial = instItems.some((item) => !item.serialNumber?.trim());
    if (missingSerial) {
      return setError(
        'Số Serial Number là bắt buộc cho tất cả các cây đàn. Vui lòng nhập đầy đủ trước khi lưu container.',
      );
    }

    // Bắt buộc phải nhập Mã thùng cho tất cả linh kiện
    const partItems = selectedItems.filter((item) => isSparePartItemFn(item));
    const missingBoxCode = partItems.some((item) => !item.boxCode?.trim());
    if (missingBoxCode) {
      return setError(
        'Mã thùng là trường bắt buộc cho tất cả linh kiện. Vui lòng nhập đầy đủ mã thùng trước khi lưu container.',
      );
    }
    const boxCodes = partItems.map((p) => p.boxCode?.trim().toLowerCase()).filter(Boolean);
    const dupBoxCodes = boxCodes.filter((c, idx) => boxCodes.indexOf(c) !== idx);
    if (dupBoxCodes.length > 0) {
      return setError(
        `Mã thùng "${[...new Set(dupBoxCodes)].join(', ')}" bị trùng lặp trong container.`,
      );
    }

    const serialList = instItems.map((item) => item.serialNumber?.trim()).filter(Boolean);

    // 0. Kiểm tra lỗi database đã phát hiện tức thì
    const hasAnyDbError = instItems.some(
      (item) => item.serialNumber?.trim() && dbSerialErrors[item.serialNumber.trim()],
    );
    if (hasAnyDbError) {
      return setError(
        'Vui lòng xử lý các số serial bị trùng hoặc đã tồn tại trong database trước khi lưu container.',
      );
    }

    // 1. Kiểm tra trùng lặp trong chính container
    const lowerSerials = serialList.map((s) => s.toLowerCase());
    const duplicatesInDraft = serialList.filter(
      (s, idx) => lowerSerials.indexOf(s.toLowerCase()) !== idx,
    );
    if (duplicatesInDraft.length > 0) {
      return setError(
        `Số serial "${[...new Set(duplicatesInDraft)].join(', ')}" bị trùng lặp trong container.`,
      );
    }

    // 2. Kiểm tra trùng lặp với các sản phẩm đã có trong phiếu nhập kho này
    const existingInRecord = (detail?.instruments || [])
      .map((i) => i.serialNumber?.trim())
      .filter(Boolean);
    const conflictsWithExisting = serialList.filter((s) =>
      existingInRecord.some((exist) => exist.toLowerCase() === s.toLowerCase()),
    );
    if (conflictsWithExisting.length > 0) {
      return setError(
        `Số serial "${[...new Set(conflictsWithExisting)].join(', ')}" đã tồn tại trong container khác của phiếu nhập này.`,
      );
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      // 3. Kiểm tra với database (bảng Instruments và các ReceivingRecords khác)
      if (serialList.length > 0) {
        const valRes = await receivingService.validateSerials(receivingRecordId, {
          serialNumbers: serialList,
        });
        if (!valRes.isValid) {
          const msg =
            valRes.errors && valRes.errors.length > 0
              ? valRes.errors.join('. ')
              : `Số serial đã tồn tại trong hệ thống: ${(valRes.existingSerialsInDb || []).join(', ')}`;
          setLoading(false);
          return setError(msg);
        }
      }

      // 1. Lưu các sản phẩm thuộc PO (có batchItemId)
      const poItems = selectedItems.filter((item) => !item.isUnexpected && item.batchItemId);
      const poGrouped = poItems.reduce((acc, item) => {
        const key = item.batchItemId;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(item);
        return acc;
      }, {});

      for (const batchItemId of Object.keys(poGrouped)) {
        const groupItems = poGrouped[batchItemId];
        const isSparePart = Boolean(isSparePartItemFn(groupItems[0]));
        const bId = sanitizeInt(batchItemId);
        if (!bId) {
          continue;
        }

        if (isSparePart) {
          const bi = (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(bId));
          const comp = (detail?.quantityComparisons || []).find(
            (c) => Number(c.batchItemId) === Number(bId),
          );
          const poUnits = Number(
            bi?.quantityPerPackage ||
              comp?.quantityPerPackage ||
              groupItems[0]?.quantityPerPackage ||
              1,
          );
          const totalOrderedBoxes =
            Number(bi?.packageQuantity || comp?.packageQuantity) ||
            (poUnits > 0
              ? Math.ceil(Number(comp?.orderedQuantity ?? bi?.quantity ?? 0) / poUnits)
              : 0);

          const alreadyReceivedInPoBoxes = (detail?.quantityEntries || []).filter(
            (e) => Number(e.batchItemId) === Number(bId) && !isOutsidePoEntry(e),
          ).length;

          const remainingPoBoxesQuota = Math.max(0, totalOrderedBoxes - alreadyReceivedInPoBoxes);
          const inPoBoxes = groupItems.slice(0, remainingPoBoxesQuota);
          const excessBoxes = groupItems.slice(remainingPoBoxesQuota);

          // 1. Lưu các thùng thuộc PO (trong quota)
          for (const boxItem of inPoBoxes) {
            const boxNotes = [];
            if (boxItem.boxCode?.trim()) {
              boxNotes.push(`Mã thùng: ${boxItem.boxCode.trim()}`);
            }
            const boxSpUnit =
              boxItem.unit ||
              boxItem.partUnit ||
              spareParts.find((sp) => Number(sp.sparePartId) === Number(boxItem.sparePartId))
                ?.unit ||
              (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(bId))
                ?.partUnit ||
              'cái';
            boxNotes.push(
              `Quy cách: 1 thùng × ${boxItem.quantityPerPackage || boxItem.quantity} ${boxSpUnit}`,
            );
            if (
              boxItem.poQuantityPerPackage &&
              Number(boxItem.quantityPerPackage || boxItem.quantity) !==
                Number(boxItem.poQuantityPerPackage)
            ) {
              boxNotes.push(`[Sai lệch SL/thùng: PO là ${boxItem.poQuantityPerPackage}]`);
            }
            if (containerDraft.notes?.trim()) {
              boxNotes.push(containerDraft.notes.trim());
            }

            const boxPayload = {
              batchItemId: bId,
              isSparePart: true,
              sparePartId: boxItem.sparePartId ? sanitizeInt(boxItem.sparePartId) : null,
              instrumentTypeId: null,
              modelId: null,
              instrumentName: null,
              containerName,
              quantity: Math.max(1, Number(boxItem.quantity || boxItem.quantityPerPackage || 1)),
              items: [],
              receivedAt: sanitizeDate(containerDraft.receivedAt),
              notes: boxNotes.filter(Boolean).join('; ') || null,
              locationId: sanitizeInt(boxItem.locationId) || null,
            };
            console.log('saveContainer PO spare part box payload:', boxPayload);
            await receivingService.addQuantityEntry(receivingRecordId, boxPayload);
          }

          // 2. Lưu các thùng vượt quá quota PO thành Ngoài PO
          for (const boxItem of excessBoxes) {
            const unexpNotes = ['Sản phẩm ngoài PO', 'Linh kiện (Vượt PO)'];
            if (boxItem.boxCode?.trim()) {
              unexpNotes.push(`Mã thùng: ${boxItem.boxCode.trim()}`);
            }
            const boxSpUnit =
              boxItem.unit ||
              boxItem.partUnit ||
              spareParts.find((sp) => Number(sp.sparePartId) === Number(boxItem.sparePartId))
                ?.unit ||
              (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(bId))
                ?.partUnit ||
              'cái';
            unexpNotes.push(
              `Quy cách: 1 thùng × ${boxItem.quantityPerPackage || boxItem.quantity} ${boxSpUnit}`,
            );
            if (containerDraft.notes?.trim()) {
              unexpNotes.push(containerDraft.notes.trim());
            }

            const partName =
              boxItem.instrumentName?.trim() || boxItem.partName?.trim() || 'Linh kiện ngoài PO';
            const boxPayload = {
              batchItemId: null,
              isSparePart: true,
              sparePartId: boxItem.sparePartId ? sanitizeInt(boxItem.sparePartId) : null,
              partName,
              condition: 'New',
              instrumentTypeId: null,
              instrumentTypeName: null,
              modelId: null,
              modelName: null,
              instrumentName: partName,
              containerName,
              quantity: Math.max(1, Number(boxItem.quantity || boxItem.quantityPerPackage || 1)),
              items: [],
              receivedAt: sanitizeDate(containerDraft.receivedAt),
              notes: unexpNotes.filter(Boolean).join('; ') || null,
              locationId: sanitizeInt(boxItem.locationId) || null,
            };
            console.log('saveContainer excess spare part box payload:', boxPayload);
            await receivingService.addQuantityEntry(receivingRecordId, boxPayload);
          }
        } else {
          const rootLocationId =
            sanitizeInt(groupItems[0]?.locationId) ||
            sanitizeInt(groupItems.find((i) => sanitizeInt(i.locationId))?.locationId);

          const payloadItems = groupItems.map((item) => ({
            serialNumber: item.serialNumber?.trim() || null,
            year: sanitizeYear(item.year),
            origin: item.origin?.trim() || null,
            locationId: sanitizeInt(item.locationId) || rootLocationId || null,
            isRepairable: isUsedItem(item) ? item.isRepairable !== false : null,
          }));

          const notesParts = [];
          if (containerDraft.notes?.trim()) {
            notesParts.push(containerDraft.notes.trim());
          }

          const payload = {
            batchItemId: bId,
            isSparePart: false,
            sparePartId: null,
            instrumentTypeId: null,
            modelId: null,
            instrumentName: null,
            containerName,
            quantity: groupItems.length,
            items: payloadItems,
            receivedAt: sanitizeDate(containerDraft.receivedAt),
            notes: notesParts.filter(Boolean).join('; ') || null,
            locationId: rootLocationId,
          };
          console.log('saveContainer PO instrument payload:', payload);
          await receivingService.addQuantityEntry(receivingRecordId, payload);
        }
      }

      // 2. Lưu các sản phẩm ngoài PO (vượt quá PO hoặc thêm ngoài PO)
      const unexpectedItems = selectedItems.filter(
        (item) => item.isUnexpected || !item.batchItemId,
      );
      const unexpGrouped = unexpectedItems.reduce((acc, item) => {
        const isPart = Boolean(isSparePartItemFn(item));
        const key = isPart
          ? `part_${item.sparePartId || item.instrumentName || item.partName || 'unnamed'}`
          : `inst_${item.instrumentTypeId || item.instrumentTypeName || ''}_${item.modelId || item.modelName || ''}_${item.instrumentName || item.modelName || ''}`;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(item);
        return acc;
      }, {});

      for (const key of Object.keys(unexpGrouped)) {
        const groupItems = unexpGrouped[key];
        const first = groupItems[0];
        const isPart = Boolean(isSparePartItemFn(first));

        if (isPart) {
          // Lưu từng thùng linh kiện ngoài PO thành một entry riêng biệt
          for (const boxItem of groupItems) {
            const unexpNotes = ['Sản phẩm ngoài PO', 'Linh kiện'];
            if (boxItem.boxCode?.trim()) {
              unexpNotes.push(`Mã thùng: ${boxItem.boxCode.trim()}`);
            }
            const unexpSpUnit =
              boxItem.unit ||
              boxItem.partUnit ||
              spareParts.find(
                (sp) =>
                  Number(sp.sparePartId) === Number(boxItem.sparePartId) ||
                  normalize(sp.partName) === normalize(boxItem.instrumentName || boxItem.partName),
              )?.unit ||
              'cái';
            unexpNotes.push(
              `Quy cách: 1 thùng × ${boxItem.quantityPerPackage || boxItem.quantity} ${unexpSpUnit}`,
            );
            if (containerDraft.notes?.trim()) {
              unexpNotes.push(containerDraft.notes.trim());
            }

            const partName =
              boxItem.instrumentName?.trim() || boxItem.partName?.trim() || 'Linh kiện ngoài PO';
            const boxPayload = {
              batchItemId: null,
              isSparePart: true,
              sparePartId: boxItem.sparePartId ? sanitizeInt(boxItem.sparePartId) : null,
              partName,
              condition: 'New',
              instrumentTypeId: null,
              instrumentTypeName: null,
              modelId: null,
              modelName: null,
              instrumentName: partName,
              containerName,
              quantity: Math.max(1, Number(boxItem.quantity || boxItem.quantityPerPackage || 1)),
              items: [],
              receivedAt: sanitizeDate(containerDraft.receivedAt),
              notes: unexpNotes.filter(Boolean).join('; ') || null,
              locationId: sanitizeInt(boxItem.locationId) || null,
            };
            console.log('saveContainer unexpected spare part box payload:', boxPayload);
            await receivingService.addQuantityEntry(receivingRecordId, boxPayload);
          }
        } else {
          const rootLocationId =
            sanitizeInt(first?.locationId) ||
            sanitizeInt(groupItems.find((i) => sanitizeInt(i.locationId))?.locationId);

          const payloadItems = groupItems.map((item) => ({
            serialNumber: item.serialNumber?.trim() || null,
            year: sanitizeYear(item.year),
            origin: item.origin?.trim() || null,
            locationId: sanitizeInt(item.locationId) || rootLocationId || null,
            isRepairable: isUsedItem(item) ? item.isRepairable !== false : null,
          }));

          const typeId = sanitizeInt(first.instrumentTypeId);
          let typeName = first.instrumentTypeName?.trim() || null;
          const modelId = sanitizeInt(first.modelId);
          let modelName = first.modelName?.trim() || null;

          if (!typeId && !typeName) {
            typeName = 'Piano';
          }
          if (!modelId && !modelName) {
            modelName = first.instrumentName?.trim() || 'Standard';
          }

          const instName =
            first.instrumentName?.trim() || modelName || typeName || 'Nhạc cụ ngoài PO';

          const unexpNotes = ['Sản phẩm ngoài PO'];
          if (containerDraft.notes?.trim()) {
            unexpNotes.push(containerDraft.notes.trim());
          }

          const payload = {
            batchItemId: null,
            isSparePart: false,
            sparePartId: null,
            partName: null,
            condition: first.condition || 'New',
            instrumentTypeId: typeId,
            instrumentTypeName: typeName,
            modelId,
            modelName,
            instrumentName: instName,
            containerName,
            quantity: groupItems.length,
            items: payloadItems,
            receivedAt: sanitizeDate(containerDraft.receivedAt),
            notes: unexpNotes.filter(Boolean).join('; ') || null,
            locationId: rootLocationId,
          };
          console.log('saveContainer unexpected payload:', payload);
          await receivingService.addQuantityEntry(receivingRecordId, payload);
        }
      }

      const updated = await receivingService.getById(receivingRecordId);
      setDetail(updated);
      setShowCreateContainer(false);
      setContainerDraft({
        containerName: '',
        receivedAt: currentLocalDateTime(),
        notes: '',
        items: [],
      });
      setSuccessMessage(`Đã lưu container ${containerName} thành công.`);
    } catch (cause) {
      const apiMsg =
        cause.response?.data?.error?.message || apiErrorMessage(cause, 'Không thể lưu container.');
      setError(`[Lưu container thất bại] ${apiMsg}`);
      console.error('saveContainer failed:', cause.response?.data || cause);
      if (cause.response?.data?.errors) {
        console.error('saveContainer validation errors:', cause.response.data.errors);
      }
    } finally {
      setLoading(false);
    }
  };

  const addQuantityEntry = async (item, groupContainerName = '') => {
    const key = `${comparisonKey(item)}__${groupContainerName}`;
    const draft = quantityDrafts[key] || {};
    const containerName = (
      draft.containerName ||
      (groupContainerName !== 'Sản phẩm PO chưa nhập kho' ? groupContainerName : '')
    ).trim();
    if (!containerName || Number(draft.quantity) <= 0) {
      return setError('Vui lòng nhập container và số lượng thực nhận lớn hơn 0.');
    }
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      const updated = await receivingService.addQuantityEntry(receivingRecordId, {
        batchItemId: item.batchItemId || null,
        instrumentTypeId: item.batchItemId ? null : item.instrumentTypeId,
        modelId: item.batchItemId ? null : item.modelId,
        instrumentName: item.batchItemId ? null : item.instrumentName,
        containerName: containerName,
        quantity: Number(draft.quantity),
        notes: draft.notes?.trim() || null,
      });
      setDetail(updated);
      setQuantityDrafts((current) => ({ ...current, [key]: {} }));
      setOpenFormItems((prev) => ({ ...prev, [key]: false }));
      setSuccessMessage(`Đã ghi nhận ${draft.quantity} cây từ ${containerName}.`);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể thêm đợt thực nhận.'));
    } finally {
      setLoading(false);
    }
  };

  const completeReceipt = async () => {
    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      if (hasReceivedInstruments) {
        await receivingService.complete(receivingRecordId);
      } else {
        await receivingService.confirmSpareParts(receivingRecordId);
      }
      await load();
      setSuccessMessage('Đã hoàn tất phiếu nhập kho.');
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể hoàn tất phiếu nhập kho.'));
    } finally {
      setLoading(false);
    }
  };

  const reportDiscrepancy = async (event) => {
    event.preventDefault();
    if (!hasShortage) {
      setError('Chỉ có thể gửi báo cáo sai lệch khi phiếu nhập thiếu sản phẩm trong PO.');
      setShowDiscrepancy(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await receivingService.reportQuantityDiscrepancy(receivingRecordId, discrepancyNotes);
      setShowDiscrepancy(false);
      setDiscrepancyNotes('');
      setSuccessMessage('Đã gửi báo cáo sai lệch đến Manager.');
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể gửi báo cáo sai lệch.'));
    } finally {
      setLoading(false);
    }
  };

  const decideDiscrepancy = async (decision) => {
    if (!discrepancyReport) {
      return;
    }
    const isAccept = decision === 'AcceptActual';
    const confirmPrompt = isAccept
      ? 'Bạn có chắc chắn muốn chấp nhận số lượng thực tế và nhập kho?'
      : 'Bạn có chắc chắn muốn yêu cầu nhà cung cấp giao bổ sung và tạo PO bổ sung?';
    const confirmed = await modal.confirm({
      title: 'Xác nhận nhập kho',
      message: confirmPrompt,
      variant: 'primary',
      confirmText: 'Xác nhận',
    });
    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      const result = await discrepancyService.decide(
        discrepancyReport.discrepancyReportId,
        decision,
        isAccept ? 'Chấp nhận số lượng thực tế.' : 'Yêu cầu giao bổ sung số lượng thiếu.',
      );
      setSuccessMessage(
        isAccept
          ? 'Đã chấp nhận sai lệch và cộng số lượng thực tế vào kho.'
          : `Đã xử lý sai lệch và tạo PO bổ sung ${result?.supplementalBatchCode || ''}.`,
      );

      // Gửi thông báo đến nhân viên kho
      try {
        notificationService.add({
          type: 'RECEIVING_DISCREPANCY_DECIDED',
          role: 'WAREHOUSE_STAFF',
          title: 'Báo cáo sai lệch nhận hàng đã được duyệt',
          desc: `Báo cáo sai lệch cho phiếu nhận hàng #${detail?.receivingCode || detail?.receivingRecordId} đã được Owner phê duyệt: ${isAccept ? 'Chấp nhận số lượng thực tế và nhập kho.' : `Yêu cầu giao bổ sung (Đã tạo PO bổ sung ${result?.supplementalBatchCode || ''}).`}`,
          time: 'Vừa xong',
          data: {
            receivingRecordId: detail?.receivingRecordId,
            receivingCode: detail?.receivingCode,
            decision,
            supplementalBatchCode: result?.supplementalBatchCode || null,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi gửi thông báo duyệt sai lệch:', notifErr);
      }

      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể xử lý báo cáo sai lệch.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        {/* Floating Toast Notifications */}
        {(successMessage || error) && (
          <div
            style={{
              position: 'fixed',
              top: '24px',
              right: '24px',
              zIndex: 9999,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              maxWidth: '420px',
              width: 'calc(100% - 48px)',
              pointerEvents: 'none',
            }}
          >
            {successMessage && (
              <div
                style={{
                  pointerEvents: 'auto',
                  background: '#ffffff',
                  border: '1px solid #bbf7d0',
                  borderLeft: '5px solid #16a34a',
                  color: '#166534',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justify: 'space-between',
                  gap: '12px',
                  fontSize: '14px',
                  fontWeight: '600',
                  boxShadow:
                    '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
                  animation: 'fadeInDown 0.3s ease-out',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Check
                    className="sbm-input-icon left"
                    size={20}
                    style={{
                      color: '#16a34a',
                      flexShrink: 0,
                      position: 'static',
                      transform: 'none',
                    }}
                  />
                  <span style={{ lineHeight: '1.4' }}>{successMessage}</span>
                </div>
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                  onClick={() => setSuccessMessage('')}
                >
                  <X size={18} />
                </button>
              </div>
            )}

            {error && (
              <div
                style={{
                  pointerEvents: 'auto',
                  background: '#ffffff',
                  border: '1px solid #fecaca',
                  borderLeft: '5px solid #dc2626',
                  color: '#991b1b',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justify: 'space-between',
                  gap: '12px',
                  fontSize: '14px',
                  fontWeight: '600',
                  boxShadow:
                    '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
                  animation: 'fadeInDown 0.3s ease-out',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <X
                    size={20}
                    style={{ color: '#dc2626', flexShrink: 0 }}
                  />
                  <span style={{ lineHeight: '1.4' }}>{error}</span>
                </div>
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                  onClick={() => setError('')}
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="sbm-container sbm-detail-page sbm-receiving-page">
          <div className="sbm-detail-page-header">
            <div>
              <button
                type="button"
                className="sbm-back-link back-action-button"
                onClick={() => navigate('/supplier-batch-management?tab=receiving')}
              >
                <ArrowLeft size={17} /> Quay lại</button>
              <div className="sbm-detail-page-title">
                <ShieldCheck size={28} />
                <div>
                  <h1>Chi tiết phiếu nhập kho</h1>
                  <p>
                    {detail
                      ? `${detail.receivingCode} · ${detail.invoiceNo ? `Invoice ${detail.invoiceNo}` : `PO ${detail.batchCode}`}`
                      : 'Receiving Record'}
                  </p>
                </div>
              </div>
            </div>
            <div
              className="sbm-receiving-header-actions"
              style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}
            >
              <ReceivingReceiptExportButton
                receipt={detail}
                onError={setError}
              />
              {canRecoverInvoiceDeduction && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary"
                  onClick={handleRecoverInvoiceDeduction}
                  disabled={loading}
                >
                  <CheckCircle2 size={17} /> Chốt phiếu đã khấu trừ
                </button>
              )}
              {canApproveDiscrepancy &&
                discrepancyReport &&
                discrepancyReport.status === 'PendingManager' && (
                  <>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-primary"
                      disabled={loading}
                      onClick={() => decideDiscrepancy('AcceptActual')}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <CheckCircle2 size={17} /> Chấp nhận thực tế
                  </button>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline"
                      disabled={loading || !hasShortage}
                      onClick={() => decideDiscrepancy('RequestSupplement')}
                      title={!hasShortage ? 'Không có sản phẩm thiếu để tạo PO bổ sung' : undefined}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <RotateCcw size={17} /> Tạo PO bổ sung
                  </button>
                  </>
                )}
              {isEditable && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary"
                  onClick={openCreateContainer}
                >
                  <Package size={17} /> Tạo container
                </button>
              )}
            </div>
          </div>
          {loading && !detail ? (
            <div className="sbm-page-loading">Đang tải phiếu nhập...</div>
          ) : (
            detail && (
              <>
                <section className="sbm-detail-section">
                  <div className="sbm-detail-grid">
                    <div className="sbm-detail-field">
                      <span>Trạng thái</span>
                      <strong>
                        <span
                          className={`sbm-badge ${getReceivingStatusBadgeClass(detail.status)}`}
                        >
                          {formatReceivingStatus(detail.status)}
                        </span>
                      </strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Ngày nhận</span>
                      <strong>{formatDate(detail.receivedDate)}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Nhà cung cấp</span>
                      <strong>{detail.supplierName || '—'}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Kho nhập</span>
                      <strong>
                        {detail.warehouseName && detail.warehouseName !== 'Main Piano Warehouse'
                          ? detail.warehouseName
                          : 'PianoBeauty'}
                      </strong>
                    </div>
                    {hasUsedPiano && (
                      <div className="sbm-detail-field">
                        <span>Kỹ thuật viên kiểm tra</span>
                        {isEditable ? (
                          <select
                            className="sbm-input"
                            style={{
                              height: '32px',
                              fontSize: '12px',
                              marginTop: '3px',
                              fontWeight: '600',
                              padding: '2px 8px',
                            }}
                            value={detail.assignedTechnicianId || ''}
                            onChange={async (e) => {
                              const newTechId = e.target.value ? Number(e.target.value) : null;
                              try {
                                await receivingService.assignTechnician(
                                  receivingRecordId,
                                  newTechId,
                                );
                                const selectedTech = technicians.find(
                                  (t) => Number(t.userId) === Number(newTechId),
                                );
                                setDetail((curr) => ({
                                  ...curr,
                                  assignedTechnicianId: newTechId,
                                  assignedTechnicianName:
                                    selectedTech?.fullName ||
                                    selectedTech?.name ||
                                    selectedTech?.username ||
                                    null,
                                  assignedTechnicianUsername: selectedTech?.username || null,
                                }));
                                setSuccessMessage(
                                  newTechId
                                    ? `Đã phân công Kỹ thuật viên ${selectedTech?.fullName || selectedTech?.username}.`
                                    : 'Đã hủy phân công Kỹ thuật viên.',
                                );
                              } catch (err) {
                                setError(
                                  apiErrorMessage(
                                    err,
                                    'Không thể cập nhật Kỹ thuật viên phụ trách.',
                                  ),
                                );
                              }
                            }}
                          >
                            <option value="">-- Chọn Kỹ thuật viên --</option>
                            {technicians.map((tech) => (
                              <option
                                key={tech.userId}
                                value={tech.userId}
                              >
                                {tech.fullName || tech.name || tech.username} ({tech.username})
                    </option>
                            ))}
                          </select>
                        ) : (
                          <strong
                            style={{ color: detail.assignedTechnicianName ? '#4338ca' : '#64748b' }}
                          >
                            {detail.assignedTechnicianName ||
                              detail.assignedTechnicianUsername ||
                              'Chưa phân công'}
                          </strong>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {discrepancyReport &&
                  (() => {
                    const isPending =
                      discrepancyReport.status === 'PendingManager' ||
                      discrepancyReport.status === 'Pending';
                    const isSupplement =
                      discrepancyReport.status === 'SupplementRequired' ||
                      discrepancyReport.status === 'RequestSupplement';
                    const isAcceptedActual =
                      discrepancyReport.status === 'AcceptedActual' ||
                      discrepancyReport.status === 'AcceptActual';

                    const bg = isPending ? '#fffbeb' : isSupplement ? '#f0fdf4' : '#fef2f2';
                    const border = isPending ? '#fde68a' : isSupplement ? '#bbf7d0' : '#fecaca';
                    const borderLeft = isPending ? '#d97706' : isSupplement ? '#16a34a' : '#dc2626';
                    const titleColor = isPending ? '#92400e' : isSupplement ? '#166534' : '#991b1b';
                    const iconColor = isPending ? '#d97706' : isSupplement ? '#16a34a' : '#dc2626';

                    return (
                      <section
                        className="sbm-detail-section"
                        style={{
                          background: bg,
                          border: `1px solid ${border}`,
                          borderLeft: `5px solid ${borderLeft}`,
                          padding: '16px 20px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            flexWrap: 'wrap',
                            gap: '16px',
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                marginBottom: '6px',
                              }}
                            >
                              <ShieldCheck
                                size={22}
                                color={iconColor}
                              />
                              <h2
                                style={{
                                  margin: 0,
                                  fontSize: '16px',
                                  fontWeight: '700',
                                  color: titleColor,
                                }}
                              >
                                {isPending
                                  ? 'Báo cáo sai lệch đang chờ Chủ doanh nghiệp duyệt'
                                  : isSupplement
                                    ? 'Báo cáo sai lệch đã duyệt (Tạo PO bổ sung)'
                                    : 'Báo cáo sai lệch không duyệt (Chấp nhận số lượng thực tế)'}
                              </h2>
                              <span
                                className={`sbm-badge ${isSupplement ? 'sbm-badge-green' : isAcceptedActual ? 'sbm-badge-red' : 'sbm-badge-yellow'}`}
                              >
                                {formatReceivingStatus(discrepancyReport.status)}
                              </span>
                            </div>
                            <div style={{ fontSize: '13px', color: '#334155', marginTop: '6px' }}>
                              <strong>Ghi chú sai lệch: </strong>
                              <span style={{ fontStyle: 'italic' }}>
                                {discrepancyReport.notes || 'Không có ghi chú'}
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                Người báo cáo: <b>{discrepancyReport.createdByUsername || 'Nhân viên kiểm kho'}</b>
                              {discrepancyReport.createdAt &&
                                ` · Ngày báo cáo: ${formatDate(discrepancyReport.createdAt)}`}
                              {discrepancyReport.reviewedByUsername &&
                                ` · Người duyệt: ${discrepancyReport.reviewedByUsername}`}
                              {discrepancyReport.supplementalBatchCode && (
                                <span
                                  style={{
                                    marginLeft: '10px',
                                    color: '#4f46e5',
                                    fontWeight: '600',
                                    cursor: discrepancyReport.supplementalBatchId
                                      ? 'pointer'
                                      : 'default',
                                    textDecoration: discrepancyReport.supplementalBatchId
                                      ? 'underline'
                                      : 'none',
                                  }}
                                  onClick={() => {
                                    if (discrepancyReport.supplementalBatchId) {
                                      navigate(
                                        `/supplier-batch-management/orders/${discrepancyReport.supplementalBatchId}`,
                                      );
                                    }
                                  }}
                                >
                    → PO bổ sung: {discrepancyReport.supplementalBatchCode}
                                </span>
                              )}
                            </div>
                          </div>

                          {canApproveDiscrepancy &&
                            discrepancyReport.status === 'PendingManager' && (
                              <div
                                style={{
                                  display: 'flex',
                                  gap: '10px',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                }}
                              >
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-primary"
                                  disabled={loading}
                                  onClick={() => decideDiscrepancy('AcceptActual')}
                                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                                >
                                  <CheckCircle2 size={16} /> Chấp nhận thực tế
                </button>
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-outline"
                                  disabled={loading || !hasShortage}
                                  onClick={() => decideDiscrepancy('RequestSupplement')}
                                  title={
                                    !hasShortage
                                      ? 'Không có sản phẩm thiếu để tạo PO bổ sung'
                                      : undefined
                                  }
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    borderColor: '#f59e0b',
                                    color: '#b45309',
                                    background: '#fffbeb',
                                  }}
                                >
                                  <RotateCcw size={16} /> Tạo PO bổ sung
                </button>
                              </div>
                            )}
                        </div>
                      </section>
                    );
                  })()}

                {Array.isArray(detail.items) ? (
                  <section className="sbm-detail-section sbm-receiving-products">
                    <div className="sbm-detail-section-heading">
                      <h2 className="sbm-section-title">Danh sách sản phẩm thực nhận</h2>
                    </div>
                    <div className="sbm-detail-grid">
                      <div className="sbm-detail-field">
                        <span>Đàn thực nhận</span>
                        <strong>
                          {detail.items
                            .filter((item) => item.category === 'PIANO')
                            .reduce((total, item) => total + item.quantity, 0)} cây</strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Phụ kiện thực nhận</span>
                        <strong>
                          {detail.items
                            .filter((item) => item.category === 'ACCESSORY')
                            .reduce((total, item) => total + item.quantity, 0)}
                        </strong>
                      </div>
                    </div>
                    <div className="sbm-detail-table-wrapper sbm-received-items-table-wrapper">
                      <table className="sbm-table sbm-detail-table">
                        <thead>
                          <tr>
                            <th>Loại hàng</th>
                            <th>Sản phẩm</th>
                            <th>Serial</th>
                            <th>Số lượng</th>
                            <th>Vị trí lúc nhập</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.items.map((item, index) => (
                            <tr key={index}>
                              <td data-label="Loại hàng">
                                {item.category === 'PIANO'
                                  ? 'Đàn'
                                  : item.category === 'ACCESSORY'
                                    ? 'Phụ kiện'
                                    : 'Linh kiện'}
                              </td>
                              <td data-label="Sản phẩm">
                                {[item.usedInstrument, item.maker, item.modelNo]
                                  .filter(Boolean)
                                  .join(' · ')}
                                {item.isExtra && (
                                  <>
                                    {' '}
                                    <span className="sbm-badge sbm-badge-blue">Ngoài Invoice</span>
                                  </>
                                )}
                              </td>
                              <td data-label="Serial">{item.serialNo || '—'}</td>
                              <td data-label="Số lượng">{item.quantity}</td>
                              <td data-label="Vị trí lúc nhập">
                                {item.locationLabelAtReceiving
                                  ? formatReceivingLocation(item)
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : (
                  <section className="sbm-detail-section sbm-receiving-products">
                    <div
                      className="sbm-detail-section-heading"
                      style={{ marginBottom: '16px' }}
                    >
                      <div>
                        <h2
                          className="sbm-section-title"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span>Danh sách container đã nhận</span>
                          <span className="sbm-badge sbm-badge-purple">
                            {containerGroups.length} container · {totalMatchingProducts} sản phẩm
              </span>
                        </h2>
                      </div>
                    </div>

                    {isEditable && hasShortage && (
                      <div
                        style={{
                          background: '#fffaf9',
                          border: '1px solid #fecaca',
                          borderLeft: '5px solid #dc2626',
                          borderRadius: '10px',
                          padding: '14px 18px',
                          marginBottom: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <AlertTriangle
                            size={22}
                            color="#dc2626"
                            style={{ flexShrink: 0 }}
                          />
                          <div>
                            <strong
                              style={{ color: '#991b1b', fontSize: '14px', display: 'block' }}
                            >
                  Phát hiện thiếu sản phẩm so với PO!
                </strong>
                            <span style={{ fontSize: '13px', color: '#7f1d1d' }}>
                  Phiếu nhập kho chưa nhận đủ số lượng sản phẩm theo PO. Bạn có thể tạo <b>Báo cáo sai lệch</b> để Quản lý phê duyệt hoặc tiếp tục nhập đủ số lượng vào container.
                </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-danger"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            whiteSpace: 'nowrap',
                          }}
                          onClick={() => setShowDiscrepancy(true)}
                        >
                          <AlertTriangle size={16} /> Báo cáo sai lệch ngay
            </button>
                      </div>
                    )}

                    <div className="sbm-receiving-overview">
                      <button
                        type="button"
                        className="sbm-receiving-overview-head"
                        onClick={() => setShowPoComparison((current) => !current)}
                        aria-expanded={showPoComparison}
                      >
                        <div>
                          <strong>Đối chiếu tổng theo PO</strong>
                          <span>
                            {showPoComparison
                              ? 'Bấm để thu gọn danh sách.'
                              : 'Bấm để xem danh sách sản phẩm và phân bổ theo container.'}
                          </span>
                        </div>
                        <div className="sbm-overview-head-right">
                          <div className="sbm-overview-totals">
                            <span>PO: <b>
                                {(detail.quantityComparisons || []).reduce(
                                  (sum, item) => sum + Number(item.orderedQuantity || 0),
                                  0,
                                )}
                              </b>
                            </span>
                            <span>Thực nhận: <b>
                                {(detail.quantityEntries || []).reduce(
                                  (sum, entry) => sum + Number(entry.quantity || 0),
                                  0,
                                )}
                              </b>
                            </span>
                          </div>
                          <ChevronDown
                            className={`sbm-overview-chevron ${showPoComparison ? 'is-open' : ''}`}
                            size={20}
                          />
                        </div>
                      </button>
                      {showPoComparison && (
                        <div className="sbm-overview-table">
                          <div className="sbm-overview-row sbm-overview-row-head">
                            <span>Sản phẩm</span>
                            <span>Phân bổ theo container</span>
                            <span>PO</span>
                            <span>Đã nhận</span>
                            <span>Kết quả</span>
                          </div>
                          {(detail.quantityComparisons || []).map((item) => {
                            const itemEntries = entriesFor(item);
                            const byContainer = itemEntries.reduce((groups, entry) => {
                              groups[entry.containerName] =
                                (groups[entry.containerName] || 0) + Number(entry.quantity || 0);
                              return groups;
                            }, {});
                            const isUnexpected = !item.batchItemId;
                            const isPart = isSparePartItemFn(item);
                            return (
                              <div
                                className={`sbm-overview-row status-${item.status?.toLowerCase()}`}
                                key={comparisonKey(item)}
                              >
                                <div className="sbm-overview-product">
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <strong>
                                      {isPart
                                        ? item.instrumentName || item.modelName
                                        : item.instrumentTypeName
                                          ? `${item.instrumentTypeName} · Model ${item.modelName || item.instrumentName}`
                                          : item.modelName || item.instrumentName}
                                    </strong>
                                    {isUnexpected ? (
                                      <span
                                        className="sbm-badge sbm-badge-red"
                                        style={{ fontSize: '10px', padding: '1px 6px' }}
                                      >
                          Ngoài PO
                        </span>
                                    ) : (
                                      <span
                                        className="sbm-badge sbm-badge-green"
                                        style={{ fontSize: '10px', padding: '1px 6px' }}
                                      >
                          Trong PO
                        </span>
                                    )}
                                    {isPart && (
                                      <span
                                        className="sbm-badge"
                                        style={{
                                          background: '#fef3c7',
                                          color: '#92400e',
                                          fontSize: '10px',
                                          padding: '1px 6px',
                                          border: '1px solid #fde68a',
                                        }}
                                      >
                          Linh kiện
                        </span>
                                    )}
                                  </div>
                                  {isPart &&
                                    (() => {
                                      const spObj =
                                        spareParts.find(
                                          (sp) =>
                                            Number(sp.sparePartId) === Number(item.sparePartId),
                                        ) ||
                                        spareParts.find(
                                          (sp) =>
                                            normalize(sp.partName) ===
                                            normalize(item.instrumentName || item.modelName),
                                        );
                                      const u =
                                        spObj?.unit ||
                                        item.partUnit ||
                                        item.sparePartUnit ||
                                        item.unit ||
                                        'cái';
                                      return (
                                        <small>
                                          {item.sparePartCategory || spObj?.category || 'Linh kiện'}
                                          {item.packageQuantity && item.quantityPerPackage
                                            ? ` · ${item.packageQuantity} thùng × ${item.quantityPerPackage} ${u}`
                                            : ''}
                                        </small>
                                      );
                                    })()}
                                </div>
                                <div
                                  className="sbm-container-distribution"
                                  data-label="Phân bổ theo container"
                                >
                                  {Object.keys(byContainer).length === 0 ? (
                                    <span className="sbm-no-container-chip">Chưa có container</span>
                                  ) : (
                                    Object.entries(byContainer).map(([name, quantity]) => (
                                      <span
                                        className="sbm-container-chip"
                                        key={name}
                                      >
                                        {name}: <b>{quantity}</b>
                                      </span>
                                    ))
                                  )}
                                </div>
                                <strong data-label="Theo PO">{item.orderedQuantity}</strong>
                                <strong data-label="Đã nhận">{item.actualQuantity}</strong>
                                <span
                                  data-label="Kết quả"
                                  className={`sbm-comparison sbm-comparison-${item.status?.toLowerCase()}`}
                                >
                                  {item.status === 'Matched'
                                    ? 'Đủ'
                                    : item.status === 'Short'
                                      ? `Thiếu ${Math.abs(item.difference)}`
                                      : `Dư ${item.difference}`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Container Groups */}
                    <div className="sbm-container-groups-list">
                      {showCreateContainer ? (
                        <section className="sbm-detail-section sbm-create-container-section sbm-create-container-inline">
                          <form onSubmit={saveContainer}>
                            <div className="sbm-create-container-heading">
                              <div>
                                <span className="sbm-create-container-eyebrow">GHI NHẬN HÀNG ĐẾN</span>
                                <h2 className="sbm-section-title">
                                  <Package size={20} /> Tạo container mới</h2>
                                <p className="sbm-section-help">Nhập số lượng từng sản phẩm thực tế nằm trong container này.</p>
                              </div>
                              <button
                                type="button"
                                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                onClick={() => setShowCreateContainer(false)}
                              >
                                <X size={15} /> Đóng</button>
                            </div>

                            <div className="sbm-create-container-meta">
                              <label className="sbm-form-group">
                                <span className="sbm-field-label">Mã / tên container *</span>
                                <input
                                  className="sbm-input"
                                  required
                                  placeholder="VD: Container A, CONT-001..."
                                  value={containerDraft.containerName}
                                  onChange={(event) =>
                                    setContainerDraft((current) => ({
                                      ...current,
                                      containerName: event.target.value,
                                    }))
                                  }
                                />
                              </label>
                              <label className="sbm-form-group">
                                <span className="sbm-field-label">Thời điểm nhận *</span>
                                <input
                                  className="sbm-input"
                                  type="datetime-local"
                                  required
                                  value={containerDraft.receivedAt}
                                  onChange={(event) =>
                                    setContainerDraft((current) => ({
                                      ...current,
                                      receivedAt: event.target.value,
                                    }))
                                  }
                                />
                              </label>
                              <label className="sbm-form-group sbm-create-container-note">
                                <span className="sbm-field-label">Ghi chú chung</span>
                                <input
                                  className="sbm-input"
                                  placeholder="Tình trạng niêm phong, vị trí dỡ hàng..."
                                  value={containerDraft.notes}
                                  onChange={(event) =>
                                    setContainerDraft((current) => ({
                                      ...current,
                                      notes: event.target.value,
                                    }))
                                  }
                                />
                              </label>
                            </div>

                            {/* Chế độ thêm sản phẩm vào container */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                marginBottom: '16px',
                                borderBottom: '1px solid #e2e8f0',
                                paddingBottom: '12px',
                              }}
                            >
                              <button
                                type="button"
                                className={`sbm-btn ${containerAddMode === 'po' ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                                style={{ fontSize: '13px', height: '36px', padding: '0 16px' }}
                                onClick={() => {
                                  setContainerAddMode('po');
                                  setError('');
                                }}
                              >
                                <Package size={15} /> Thêm sản phẩm trong PO
                  </button>
                              <button
                                type="button"
                                className={`sbm-btn ${containerAddMode === 'unexpected' ? 'sbm-btn-danger' : 'sbm-btn-outline'}`}
                                style={{ fontSize: '13px', height: '36px', padding: '0 16px' }}
                                onClick={() => {
                                  setContainerAddMode('unexpected');
                                  setError('');
                                }}
                              >
                                <PlusCircle size={15} /> Thêm sản phẩm ngoài PO
                  </button>
                            </div>

                            {containerAddMode === 'po' ? (
                              <div className="sbm-container-product-picker">
                                <label className="sbm-form-group">
                                  <span className="sbm-field-label">Chọn sản phẩm trong PO</span>
                                  <div className="sbm-searchable-product-select">
                                    <Search size={17} />
                                    <input
                                      className="sbm-input"
                                      placeholder="Tìm theo mã, tên đàn hoặc linh kiện..."
                                      value={containerProductSearch}
                                      onFocus={() => setShowContainerProductOptions(true)}
                                      onChange={(event) => {
                                        setContainerProductSearch(event.target.value);
                                        setContainerProductId('');
                                        setShowContainerProductOptions(true);
                                      }}
                                    />
                                    {containerProductSearch && (
                                      <button
                                        type="button"
                                        className="sbm-searchable-product-clear"
                                        title="Xóa tiêu chí tìm kiếm"
                                        aria-label="Xóa tiêu chí tìm kiếm"
                                        onClick={() => {
                                          setContainerProductSearch('');
                                          setContainerProductId('');
                                          setShowContainerProductOptions(true);
                                        }}
                                      >
                                        <X size={16} />
                                      </button>
                                    )}
                                    {showContainerProductOptions && (
                                      <div className="sbm-searchable-product-options">
                                        {(() => {
                                          const availableOptions = (
                                            detail.quantityComparisons || []
                                          )
                                            .map((item) => {
                                              const draftedQty = containerDraft.items
                                                .filter(
                                                  (selected) =>
                                                    Number(selected.batchItemId) ===
                                                    Number(item.batchItemId),
                                                )
                                                .reduce(
                                                  (sum, selected) =>
                                                    sum + Number(selected.quantity || 1),
                                                  0,
                                                );
                                              const totalOrdered = Number(
                                                item.orderedQuantity ?? item.expectedQuantity ?? 0,
                                              );
                                              const remaining = Math.max(
                                                0,
                                                totalOrdered -
                                                  Number(item.actualQuantity || 0) -
                                                  draftedQty,
                                              );
                                              const batchItem = (detail.batchItems || []).find(
                                                (entry) =>
                                                  Number(entry.batchItemId) ===
                                                  Number(item.batchItemId),
                                              );
                                              const isSparePart = isSparePartItemFn(item);
                                              const sparePartId =
                                                item.sparePartId || batchItem?.sparePartId;
                                              const sparePart = spareParts.find(
                                                (part) =>
                                                  Number(part.sparePartId) === Number(sparePartId),
                                              );
                                              const partCode =
                                                item.sparePartCode ||
                                                batchItem?.sparePartCode ||
                                                sparePart?.partCode ||
                                                batchItem?.partCode;
                                              const displayName = isSparePart
                                                ? sparePart?.partName ||
                                                  item.instrumentName ||
                                                  item.modelName ||
                                                  'Chưa có tên'
                                                : item.instrumentTypeName
                                                  ? `${item.instrumentTypeName} · Model ${item.modelName || item.instrumentName}`
                                                  : item.modelName ||
                                                    item.instrumentName ||
                                                    'Chưa có tên';
                                              const selectedLabel = isSparePart
                                                ? `${partCode || 'Chưa có mã'} — ${displayName}`
                                                : displayName;
                                              return {
                                                item,
                                                remaining,
                                                isSparePart,
                                                partCode,
                                                displayName,
                                                selectedLabel,
                                              };
                                            })
                                            .filter(
                                              ({ item, remaining, partCode, displayName }) => {
                                                if (!item.batchItemId || remaining <= 0) {
                                                  return false;
                                                }
                                                const searchText = normalize(
                                                  `${partCode || ''} ${displayName} ${item.instrumentTypeName || ''} ${item.modelName || ''}`,
                                                );
                                                return searchText.includes(
                                                  normalize(containerProductSearch),
                                                );
                                              },
                                            );

                                          if (availableOptions.length === 0) {
                                            return (
                                              <div
                                                style={{
                                                  padding: '10px 14px',
                                                  color: 'var(--text-muted, #6c757d)',
                                                  fontSize: '13px',
                                                }}
                                              >
                                  Không có sản phẩm nào khả dụng trong PO
                                </div>
                                            );
                                          }

                                          return availableOptions.map(
                                            ({
                                              item,
                                              remaining,
                                              isSparePart,
                                              partCode,
                                              displayName,
                                              selectedLabel,
                                            }) => (
                                              <button
                                                type="button"
                                                key={item.batchItemId}
                                                onClick={() => {
                                                  setContainerProductId(String(item.batchItemId));
                                                  setContainerProductSearch(selectedLabel);
                                                  setShowContainerProductOptions(false);
                                                  if (isSparePart) {
                                                    const bi = (detail?.batchItems || []).find(
                                                      (b) =>
                                                        Number(b.batchItemId) ===
                                                        Number(item.batchItemId),
                                                    );
                                                    const poUnits = Number(
                                                      bi?.quantityPerPackage ||
                                                        item.quantityPerPackage ||
                                                        1,
                                                    );
                                                    const poBoxes =
                                                      Number(bi?.packageQuantity) ||
                                                      (poUnits > 0
                                                        ? Math.ceil(remaining / poUnits)
                                                        : 1);
                                                    setAddBoxCount(poBoxes || 1);
                                                    setAddUnitsPerBox(poUnits || 1);
                                                    setAddBoxCode(bi?.boxCode || '');
                                                  } else {
                                                    setAddQty(Math.min(remaining, 1));
                                                  }
                                                }}
                                              >
                                                <strong>
                                                  {isSparePart
                                                    ? `${partCode || 'Chưa có mã'} · ${displayName}`
                                                    : displayName}
                                                </strong>
                                                <span>
                                                  {isSparePart
                                                    ? `Linh kiện · Còn thiếu ${remaining}`
                                                    : `Còn thiếu ${remaining}`}
                                                </span>
                                              </button>
                                            ),
                                          );
                                        })()}
                                      </div>
                                    )}
                                  </div>
                                </label>
                                {selectedPoIsSparePart ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: '12px',
                                      alignItems: 'flex-end',
                                      flexWrap: 'wrap',
                                      marginTop: '12px',
                                      background: '#f8fafc',
                                      padding: '12px 14px',
                                      borderRadius: '8px',
                                      border: '1px solid #e2e8f0',
                                    }}
                                  >
                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">Số thùng *</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="1000"
                                        className="sbm-input"
                                        style={{ width: '90px', textAlign: 'center' }}
                                        value={addBoxCount}
                                        onChange={(e) =>
                                          setAddBoxCount(Math.max(1, Number(e.target.value) || 1))
                                        }
                                        title="Số thùng linh kiện nhận về"
                                      />
                                    </div>

                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">
                            SL / Thùng *
                            {poUnitsPerBox ? (
                                          <span
                                            style={{
                                              fontSize: '11px',
                                              color: '#64748b',
                                              fontWeight: 'normal',
                                            }}
                                          > (PO: {poUnitsPerBox})</span>
                                        ) : null}
                                      </span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="10000"
                                        className="sbm-input"
                                        style={{
                                          width: '100px',
                                          textAlign: 'center',
                                          ...(poUnitsPerBox &&
                                          Number(addUnitsPerBox) !== Number(poUnitsPerBox)
                                            ? {
                                                borderColor: '#ef4444',
                                                background: '#fef2f2',
                                                color: '#b91c1c',
                                                fontWeight: 'bold',
                                              }
                                            : {}),
                                        }}
                                        value={addUnitsPerBox}
                                        onChange={(e) =>
                                          setAddUnitsPerBox(
                                            Math.max(1, Number(e.target.value) || 1),
                                          )
                                        }
                                        title="Số lượng linh kiện trong 1 thùng (mặc định lấy từ PO, có thể sửa)"
                                      />
                                    </div>

                                    <div
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'center',
                                        minWidth: '110px',
                                      }}
                                    >
                                      <span
                                        className="sbm-field-label"
                                        style={{ marginBottom: '2px' }}
                                      >Tổng linh kiện</span>
                                      <span
                                        style={{
                                          fontWeight: '700',
                                          color: '#0e7c66',
                                          fontSize: '14px',
                                        }}
                                      >
                                        {Math.max(1, Number(addBoxCount) || 1) *
                                          Math.max(1, Number(addUnitsPerBox) || 1)} {selectedPoPartUnit}
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-primary"
                                      disabled={!containerProductId}
                                      onClick={addContainerProduct}
                                      style={{ height: '38px', whiteSpace: 'nowrap' }}
                                    >
                                      <PlusCircle size={16} /> Thêm vào container
                        </button>

                                    {poUnitsPerBox &&
                                      Number(addUnitsPerBox) !== Number(poUnitsPerBox) && (
                                        <div
                                          style={{
                                            width: '100%',
                                            fontSize: '12px',
                                            color: '#dc2626',
                                            fontWeight: '600',
                                            marginTop: '4px',
                                          }}
                                        >
                            ⚠️ Quy cách ({addUnitsPerBox} {selectedPoPartUnit}/thùng) khác PO ({poUnitsPerBox} {selectedPoPartUnit}/thùng) — Bắt buộc phải tạo Báo cáo sai lệch và Quản lý phê duyệt!
                          </div>
                                      )}
                                  </div>
                                ) : (
                                  <div
                                    style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
                                  >
                                    <input
                                      type="number"
                                      min="1"
                                      max="100"
                                      className="sbm-input"
                                      style={{
                                        width: '60px',
                                        padding: '0 8px',
                                        textAlign: 'center',
                                      }}
                                      value={addQty}
                                      onChange={(e) => setAddQty(Number(e.target.value) || 1)}
                                      title="Số lượng muốn thêm"
                                    />
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-outline"
                                      disabled={!containerProductId}
                                      onClick={addContainerProduct}
                                    >
                                      <PlusCircle size={16} /> Thêm
                        </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div
                                className="sbm-unexpected-picker-card"
                                style={{
                                  background: '#fffaf9',
                                  border: '1px dashed #f87171',
                                  borderRadius: '10px',
                                  padding: '16px 18px',
                                  marginBottom: '16px',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '14px',
                                    flexWrap: 'wrap',
                                    gap: '10px',
                                  }}
                                >
                                  <div
                                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                  >
                                    <span
                                      className="sbm-badge sbm-badge-red"
                                      style={{
                                        fontWeight: '700',
                                        padding: '4px 10px',
                                        fontSize: '12px',
                                      }}
                                    >
                          Sản phẩm ngoài PO
                        </span>
                                    <span style={{ fontSize: '13px', color: '#64748b' }}>
                          Thêm trực tiếp sản phẩm ngoài PO vào container này.
                        </span>
                                  </div>
                                  <div
                                    style={{ display: 'flex', alignItems: 'center', gap: '16px' }}
                                  >
                                    <span
                                      style={{
                                        fontSize: '13px',
                                        fontWeight: '600',
                                        color: '#334155',
                                      }}
                                    >Phân loại:</span>
                                    <label
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                        fontSize: '13px',
                                        fontWeight: '600',
                                        color: !containerUnexpectedForm.isSparePart
                                          ? '#dc2626'
                                          : '#475569',
                                      }}
                                    >
                                      <input
                                        type="radio"
                                        name="container_unexp_type"
                                        checked={!containerUnexpectedForm.isSparePart}
                                        onChange={() =>
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            isSparePart: false,
                                          }))
                                        }
                                      />
                          Nhạc cụ
                        </label>
                                    <label
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                        fontSize: '13px',
                                        fontWeight: '600',
                                        color: containerUnexpectedForm.isSparePart
                                          ? '#dc2626'
                                          : '#475569',
                                      }}
                                    >
                                      <input
                                        type="radio"
                                        name="container_unexp_type"
                                        checked={containerUnexpectedForm.isSparePart}
                                        onChange={() =>
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            isSparePart: true,
                                          }))
                                        }
                                      />
                          Linh kiện
                        </label>
                                  </div>
                                </div>

                                {!containerUnexpectedForm.isSparePart ? (
                                  <div
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns:
                                        'repeat(auto-fit, minmax(160px, 1fr)) 100px auto',
                                      gap: '12px',
                                      alignItems: 'flex-end',
                                    }}
                                  >
                                    <ReceivingAutocompleteField
                                      label="Loại đàn *"
                                      value={containerUnexpectedForm.instrumentTypeName || ''}
                                      options={types.map((t) => ({
                                        id: t.instrumentTypeId,
                                        label: t.typeName,
                                        value: t,
                                      }))}
                                      placeholder="Chọn / gõ loại đàn..."
                                      onInput={(val) => {
                                        const exact = types.find(
                                          (t) => normalize(t.typeName) === normalize(val),
                                        );
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          instrumentTypeName: val,
                                          instrumentTypeId: exact?.instrumentTypeId || '',
                                          modelName: '',
                                          modelId: '',
                                        }));
                                      }}
                                      onSelect={(opt) => {
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          instrumentTypeName: opt.label,
                                          instrumentTypeId: opt.id,
                                          modelName: '',
                                          modelId: '',
                                        }));
                                      }}
                                    />

                                    <ReceivingAutocompleteField
                                      label="Model *"
                                      value={containerUnexpectedForm.modelName || ''}
                                      options={models
                                        .filter(
                                          (m) =>
                                            !containerUnexpectedForm.instrumentTypeId ||
                                            Number(m.instrumentTypeId) ===
                                              Number(containerUnexpectedForm.instrumentTypeId),
                                        )
                                        .map((m) => ({
                                          id: m.modelId,
                                          label: m.modelName,
                                          meta: m.brand?.brandName,
                                          value: m,
                                        }))}
                                      placeholder="Chọn / gõ model..."
                                      onInput={(val) => {
                                        const availableModels = models.filter(
                                          (m) =>
                                            !containerUnexpectedForm.instrumentTypeId ||
                                            Number(m.instrumentTypeId) ===
                                              Number(containerUnexpectedForm.instrumentTypeId),
                                        );
                                        const exact = availableModels.find(
                                          (m) => normalize(m.modelName) === normalize(val),
                                        );
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          modelName: val,
                                          modelId: exact?.modelId || '',
                                        }));
                                      }}
                                      onSelect={(opt) => {
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          modelName: opt.label,
                                          modelId: opt.id,
                                        }));
                                      }}
                                    />

                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">Tình trạng</span>
                                      <select
                                        className="sbm-input"
                                        style={{ height: '40px', fontSize: '13px' }}
                                        value={containerUnexpectedForm.condition || 'New'}
                                        onChange={(e) =>
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            condition: e.target.value,
                                          }))
                                        }
                                      >
                                        <option value="New">Mới</option>
                                        <option value="Used">Cũ</option>
                                      </select>
                                    </div>

                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">Số lượng *</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        className="sbm-input"
                                        value={containerUnexpectedForm.quantity}
                                        onChange={(e) =>
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            quantity: Math.max(1, Number(e.target.value) || 1),
                                          }))
                                        }
                                        style={{ textAlign: 'center' }}
                                      />
                                    </div>

                                    <div style={{ marginBottom: 0 }}>
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-danger"
                                        style={{ height: '40px', whiteSpace: 'nowrap' }}
                                        onClick={handleAddUnexpectedToContainer}
                                      >
                                        <PlusCircle size={16} /> Thêm vào container
                          </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns:
                                        'minmax(220px, 2fr) 100px 110px 90px auto',
                                      gap: '10px',
                                      alignItems: 'flex-end',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <ReceivingAutocompleteField
                                      label="Tên linh kiện *"
                                      value={containerUnexpectedForm.partName || ''}
                                      options={spareParts.map((sp) => ({
                                        id: sp.sparePartId,
                                        label: sp.partName,
                                        value: sp,
                                      }))}
                                      placeholder="Chọn hoặc gõ tên linh kiện..."
                                      onInput={(val) => {
                                        const exact = spareParts.find(
                                          (sp) => normalize(sp.partName) === normalize(val),
                                        );
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          partName: val,
                                          sparePartId: exact?.sparePartId || '',
                                        }));
                                      }}
                                      onSelect={(opt) => {
                                        setContainerUnexpectedForm((prev) => ({
                                          ...prev,
                                          partName: opt.label,
                                          sparePartId: opt.id,
                                        }));
                                      }}
                                    />

                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">Số thùng *</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="1000"
                                        className="sbm-input"
                                        value={containerUnexpectedForm.boxCount || 1}
                                        onChange={(e) => {
                                          const bc = Math.max(1, Number(e.target.value) || 1);
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            boxCount: bc,
                                            quantity: bc * (prev.unitsPerBox || 1),
                                          }));
                                        }}
                                        style={{ textAlign: 'center' }}
                                        title="Số lượng thùng"
                                      />
                                    </div>

                                    <div
                                      className="sbm-form-group"
                                      style={{ marginBottom: 0 }}
                                    >
                                      <span className="sbm-field-label">SL / Thùng *</span>
                                      <input
                                        type="number"
                                        min="1"
                                        max="10000"
                                        className="sbm-input"
                                        value={containerUnexpectedForm.unitsPerBox || 1}
                                        onChange={(e) => {
                                          const upb = Math.max(1, Number(e.target.value) || 1);
                                          setContainerUnexpectedForm((prev) => ({
                                            ...prev,
                                            unitsPerBox: upb,
                                            quantity: (prev.boxCount || 1) * upb,
                                          }));
                                        }}
                                        style={{ textAlign: 'center' }}
                                        title="Số linh kiện trong 1 thùng"
                                      />
                                    </div>

                                    <div
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'center',
                                      }}
                                    >
                                      <span
                                        className="sbm-field-label"
                                        style={{ marginBottom: '2px' }}
                                      >Tổng SL</span>
                                      <strong style={{ color: '#0e7c66', fontSize: '14px' }}>
                                        {(() => {
                                          const foundSp = spareParts.find(
                                            (sp) =>
                                              Number(sp.sparePartId) ===
                                                Number(containerUnexpectedForm.sparePartId) ||
                                              normalize(sp.partName) ===
                                                normalize(containerUnexpectedForm.partName),
                                          );
                                          const u = foundSp?.unit || 'cái';
                                          return `${(containerUnexpectedForm.boxCount || 1) * (containerUnexpectedForm.unitsPerBox || 1)} ${u}`;
                                        })()}
                                      </strong>
                                    </div>

                                    <div style={{ marginBottom: 0 }}>
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-danger"
                                        style={{ height: '40px', whiteSpace: 'nowrap' }}
                                        onClick={handleAddUnexpectedToContainer}
                                      >
                                        <PlusCircle size={16} /> Thêm vào container
                          </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {containerDraft.items.length === 0 && (
                              <div className="sbm-container-picker-empty">Chưa chọn sản phẩm nào cho container.</div>
                            )}

                            {draftInstrumentItems.length > 0 &&
                              (() => {
                                const hasAnyUsedInDraft = draftInstrumentItems.some(isUsedItem);
                                const gridCols = hasAnyUsedInDraft
                                  ? 'minmax(160px, 1.2fr) minmax(140px, 1.1fr) minmax(130px, 1fr) minmax(75px, 0.6fr) minmax(90px, 0.8fr) minmax(140px, 1.1fr) 60px'
                                  : 'minmax(170px, 1.3fr) minmax(140px, 1.1fr) minmax(75px, 0.6fr) minmax(90px, 0.8fr) minmax(150px, 1.2fr) 60px';
                                const minWidth = hasAnyUsedInDraft ? '940px' : '840px';

                                return (
                                  <div
                                    className="sbm-container-item-editor"
                                    style={{ overflowX: 'auto' }}
                                  >
                                    <div className="sbm-detail-section-heading">
                                      <h3 className="sbm-section-title">Danh sách sản phẩm</h3>
                                      <span className="sbm-badge sbm-badge-purple">
                                        {draftInstrumentItems.length} sản phẩm</span>
                                    </div>
                                    <div
                                      className="sbm-container-item-row sbm-container-item-head"
                                      style={{ gridTemplateColumns: gridCols, minWidth }}
                                    >
                                      <span>Sản phẩm</span>
                                      <span>Serial Number <strong style={{ color: '#dc2626' }}>*</strong>
                                      </span>
                                      {hasAnyUsedInDraft && <span>Khả năng sửa chữa</span>}
                                      <span>Năm SX</span>
                                      <span>Xuất xứ</span>
                                      <span>Vị trí lưu kho</span>
                                      <span style={{ textAlign: 'center' }}></span>
                                    </div>
                                    {draftInstrumentItems.map((item) => {
                                      const trimmedSerial = item.serialNumber
                                        ?.trim()
                                        ?.toLowerCase();
                                      const isDupInDraft = Boolean(
                                        trimmedSerial &&
                                        draftInstrumentItems.filter(
                                          (o) =>
                                            o.serialNumber?.trim()?.toLowerCase() === trimmedSerial,
                                        ).length > 1,
                                      );
                                      const isDupInDetail = Boolean(
                                        trimmedSerial &&
                                        (detail?.instruments || []).some(
                                          (i) =>
                                            i.serialNumber?.trim()?.toLowerCase() === trimmedSerial,
                                        ),
                                      );
                                      const dbErr = item.serialNumber?.trim()
                                        ? dbSerialErrors[item.serialNumber.trim()]
                                        : null;
                                      const isChecking = item.serialNumber?.trim()
                                        ? checkingSerials[item.serialNumber.trim()]
                                        : false;
                                      const isEmptySerial = !item.serialNumber?.trim();
                                      const hasSerialConflict =
                                        isDupInDraft || isDupInDetail || Boolean(dbErr);
                                      const isUsed = isUsedItem(item);

                                      return (
                                        <div
                                          className={`sbm-container-item-row has-value ${item.isUnexpected ? 'is-unexpected' : ''}`}
                                          key={item.localId}
                                          style={{ gridTemplateColumns: gridCols, minWidth }}
                                        >
                                          <div className="sbm-container-item-name">
                                            <div
                                              style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                flexWrap: 'wrap',
                                              }}
                                            >
                                              <strong>
                                                {item.instrumentTypeName
                                                  ? `${item.instrumentTypeName} · Model ${item.modelName || item.instrumentName}`
                                                  : item.modelName || item.instrumentName}
                                              </strong>
                                              {item.isUnexpected ? (
                                                <span
                                                  className="sbm-badge sbm-badge-red"
                                                  style={{
                                                    fontSize: '11px',
                                                    padding: '2px 8px',
                                                    fontWeight: '600',
                                                  }}
                                                >
                                    Ngoài PO
                                  </span>
                                              ) : (
                                                <span
                                                  className="sbm-badge sbm-badge-green"
                                                  style={{
                                                    fontSize: '11px',
                                                    padding: '2px 8px',
                                                    fontWeight: '600',
                                                  }}
                                                >
                                    Trong PO
                                  </span>
                                              )}
                                              {isUsed && (
                                                <span
                                                  className="sbm-badge sbm-badge-purple"
                                                  style={{ fontSize: '10px', padding: '1px 6px' }}
                                                >
                                    Đàn cũ
                                  </span>
                                              )}
                                            </div>
                                          </div>
                                          <div style={{ position: 'relative', width: '100%' }}>
                                            <input
                                              className="sbm-input"
                                              type="text"
                                              required
                                              placeholder="Serial Number *"
                                              value={item.serialNumber || ''}
                                              style={
                                                hasSerialConflict
                                                  ? {
                                                      borderColor: '#ef4444',
                                                      background: '#fef2f2',
                                                    }
                                                  : undefined
                                              }
                                              title={
                                                isDupInDraft
                                                  ? 'Số serial bị trùng trong container này'
                                                  : isDupInDetail
                                                    ? 'Số serial đã tồn tại trong container khác của phiếu'
                                                    : dbErr || undefined
                                              }
                                              onChange={(event) => {
                                                const oldS = item.serialNumber?.trim();
                                                const newS = event.target.value;
                                                patchContainerItem(
                                                  item.localId,
                                                  'serialNumber',
                                                  newS,
                                                );
                                                if (
                                                  oldS &&
                                                  oldS !== newS.trim() &&
                                                  dbSerialErrors[oldS]
                                                ) {
                                                  setDbSerialErrors((prev) => {
                                                    const next = { ...prev };
                                                    delete next[oldS];
                                                    return next;
                                                  });
                                                }
                                              }}
                                              onBlur={() => {
                                                const s = item.serialNumber?.trim();
                                                if (s) {
                                                  checkSerialInDb(s);
                                                }
                                              }}
                                            />
                                            {isChecking && (
                                              <span
                                                style={{
                                                  color: '#6366f1',
                                                  fontSize: '10px',
                                                  fontWeight: '600',
                                                  display: 'block',
                                                  marginTop: '2px',
                                                }}
                                              >
                                  Đang kiểm tra database...
                                </span>
                                            )}
                                            {!isChecking && hasSerialConflict && (
                                              <span
                                                style={{
                                                  color: '#ef4444',
                                                  fontSize: '10px',
                                                  fontWeight: '600',
                                                  display: 'block',
                                                  marginTop: '2px',
                                                }}
                                              >
                                                {isDupInDraft
                                                  ? 'Trùng trong container'
                                                  : isDupInDetail
                                                    ? 'Đã có trong phiếu'
                                                    : dbErr}
                                              </span>
                                            )}
                                          </div>
                                          {hasAnyUsedInDraft && (
                                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                              {isUsed ? (
                                                <select
                                                  className="sbm-input"
                                                  style={{
                                                    height: '36px',
                                                    fontSize: '12px',
                                                    borderColor:
                                                      item.isRepairable === false
                                                        ? '#fca5a5'
                                                        : '#93c5fd',
                                                    background:
                                                      item.isRepairable === false
                                                        ? '#fef2f2'
                                                        : '#f0fdf4',
                                                    color:
                                                      item.isRepairable === false
                                                        ? '#b91c1c'
                                                        : '#15803d',
                                                    fontWeight: '600',
                                                    padding: '4px 8px',
                                                  }}
                                                  value={
                                                    item.isRepairable === false ? 'false' : 'true'
                                                  }
                                                  onChange={(event) =>
                                                    patchContainerItem(
                                                      item.localId,
                                                      'isRepairable',
                                                      event.target.value === 'true',
                                                    )
                                                  }
                                                >
                                                  <option value="true">Có thể sửa chữa</option>
                                                  <option value="false">Không thể sửa chữa</option>
                                                </select>
                                              ) : (
                                                <span
                                                  style={{
                                                    fontSize: '12px',
                                                    color: '#64748b',
                                                    padding: '6px',
                                                  }}
                                                >— (Đàn mới)</span>
                                              )}
                                            </div>
                                          )}
                                          <input
                                            className="sbm-input"
                                            type="number"
                                            placeholder="Năm"
                                            value={item.year || ''}
                                            onChange={(event) =>
                                              patchContainerItem(
                                                item.localId,
                                                'year',
                                                event.target.value,
                                              )
                                            }
                                          />
                                          <input
                                            className="sbm-input"
                                            type="text"
                                            placeholder="Xuất xứ"
                                            value={item.origin || ''}
                                            onChange={(event) =>
                                              patchContainerItem(
                                                item.localId,
                                                'origin',
                                                event.target.value,
                                              )
                                            }
                                          />
                                          <select
                                            className="sbm-input sbm-product-location-select"
                                            required
                                            value={item.locationId || ''}
                                            onChange={(event) =>
                                              patchContainerItem(
                                                item.localId,
                                                'locationId',
                                                event.target.value,
                                              )
                                            }
                                            aria-label="Vị trí lưu kho"
                                          >
                                            <option value="">Chọn vị trí đàn</option>
                                            {instrumentLocations
                                              .filter(
                                                (location) =>
                                                  !containerDraft.items.some(
                                                    (other) =>
                                                      other !== item &&
                                                      String(other.locationId) ===
                                                        String(location.locationId),
                                                  ),
                                              )
                                              .map((location) => (
                                                <option
                                                  key={location.locationId}
                                                  value={location.locationId}
                                                >
                                                  {location.locationCode}
                                                  {location.locationName
                                                    ? ` — ${location.locationName}`
                                                    : ''}
                                                </option>
                                              ))}
                                          </select>
                                          <div
                                            style={{
                                              display: 'flex',
                                              justifyContent: 'center',
                                              alignItems: 'center',
                                              width: '100%',
                                            }}
                                          >
                                            <button
                                              type="button"
                                              className="sbm-icon-button sbm-icon-button-danger"
                                              onClick={() => removeContainerItem(item.localId)}
                                              title="Bỏ sản phẩm khỏi container"
                                            >
                                              <X size={16} />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()}

                            {draftSparePartItems.length > 0 && (
                              <div
                                className="sbm-container-item-editor"
                                style={{ overflowX: 'auto' }}
                              >
                                <div className="sbm-detail-section-heading">
                                  <h3
                                    className="sbm-section-title"
                                    style={{ color: '#0e7c66' }}
                                  >Danh sách linh kiện</h3>
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      background: '#dcfce7',
                                      color: '#0e7c66',
                                      border: '1px solid #bbf7d0',
                                    }}
                                  >
                                    {draftSparePartItems.length} thùng · {draftSparePartItems.reduce(
                                      (sum, item) => sum + Number(item.quantity || 0),
                                      0,
                                    )} linh kiện
                    </span>
                                </div>
                                <div
                                  className="sbm-container-item-row sbm-container-item-head"
                                  style={{
                                    gridTemplateColumns:
                                      'minmax(105px, .8fr) minmax(170px, 1.3fr) minmax(95px, .7fr) minmax(105px, .8fr) minmax(130px, 1fr) minmax(190px, 1.4fr) 50px',
                                    minWidth: '880px',
                                  }}
                                >
                                  <span>Mã LK</span>
                                  <span>Tên linh kiện</span>
                                  <span>Thùng</span>
                                  <span>SL / Thùng</span>
                                  <span>Mã thùng <span style={{ color: '#ef4444' }}>*</span>
                                  </span>
                                  <span>Vị trí lưu kho (kệ) <span style={{ color: '#ef4444' }}>*</span>
                                  </span>
                                  <span style={{ textAlign: 'center' }}></span>
                                </div>
                                {draftSparePartItems.map((item, itemIdx) => {
                                  const batchItem = (detail.batchItems || []).find(
                                    (entry) =>
                                      Number(entry.batchItemId) === Number(item.batchItemId),
                                  );
                                  const sparePartId = item.sparePartId || batchItem?.sparePartId;
                                  const sparePart =
                                    spareParts.find(
                                      (part) => Number(part.sparePartId) === Number(sparePartId),
                                    ) ||
                                    spareParts.find(
                                      (part) =>
                                        normalize(part.partName) === normalize(item.instrumentName),
                                    );
                                  const poUnits =
                                    item.poQuantityPerPackage ||
                                    batchItem?.quantityPerPackage ||
                                    null;
                                  const isDiffPo = Boolean(
                                    poUnits &&
                                    Number(item.quantityPerPackage || item.quantity) !==
                                      Number(poUnits),
                                  );

                                  return (
                                    <div
                                      className={`sbm-container-item-row has-value ${item.isUnexpected ? 'is-unexpected' : ''}`}
                                      key={item.localId}
                                      style={{
                                        gridTemplateColumns:
                                          'minmax(105px, .8fr) minmax(170px, 1.3fr) minmax(95px, .7fr) minmax(105px, .8fr) minmax(130px, 1fr) minmax(190px, 1.4fr) 50px',
                                        minWidth: '880px',
                                      }}
                                    >
                                      <strong className="sbm-id-badge">
                                        {batchItem?.sparePartCode || sparePart?.partCode || '—'}
                                      </strong>
                                      <div className="sbm-container-item-name">
                                        <div
                                          style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            flexWrap: 'wrap',
                                          }}
                                        >
                                          <strong>
                                            {sparePart?.partName || item.instrumentName}
                                          </strong>
                                          {item.isUnexpected ? (
                                            <span
                                              className="sbm-badge sbm-badge-red"
                                              style={{
                                                fontSize: '11px',
                                                padding: '2px 8px',
                                                fontWeight: '600',
                                              }}
                                            >
                                Ngoài PO
                              </span>
                                          ) : (
                                            <span
                                              className="sbm-badge sbm-badge-green"
                                              style={{
                                                fontSize: '11px',
                                                padding: '2px 8px',
                                                fontWeight: '600',
                                              }}
                                            >
                                Trong PO
                              </span>
                                          )}
                                        </div>
                                        <small>{sparePart?.category || 'Linh kiện'}</small>
                                      </div>
                                      <div>
                                        <span
                                          className="sbm-badge sbm-badge-purple"
                                          style={{
                                            fontSize: '12px',
                                            fontWeight: '600',
                                            padding: '3px 8px',
                                          }}
                                        >
                            Thùng #{item.boxIndex || itemIdx + 1}
                                        </span>
                                      </div>
                                      <div>
                                        <input
                                          type="number"
                                          min="1"
                                          max="10000"
                                          className="sbm-input"
                                          style={{
                                            textAlign: 'center',
                                            ...(isDiffPo
                                              ? {
                                                  borderColor: '#ef4444',
                                                  background: '#fef2f2',
                                                  color: '#b91c1c',
                                                  fontWeight: 'bold',
                                                }
                                              : {}),
                                          }}
                                          value={item.quantityPerPackage || item.quantity || 1}
                                          onChange={(e) => {
                                            const upb = Math.max(1, Number(e.target.value) || 1);
                                            const isDisc = Boolean(
                                              poUnits && Number(upb) !== Number(poUnits),
                                            );
                                            patchContainerItemMulti(item.localId, {
                                              quantityPerPackage: upb,
                                              quantity: upb,
                                              isPackagingDiscrepancy: isDisc,
                                            });
                                          }}
                                          title="Số lượng linh kiện trong thùng này"
                                        />
                                        {isDiffPo && (
                                          <span
                                            style={{
                                              fontSize: '10px',
                                              color: '#dc2626',
                                              fontWeight: '600',
                                              display: 'block',
                                              marginTop: '2px',
                                            }}
                                          >
                              ⚠️ PO: {poUnits}
                                          </span>
                                        )}
                                      </div>
                                      <input
                                        type="text"
                                        className="sbm-input"
                                        placeholder="Mã thùng (*)..."
                                        value={item.boxCode || ''}
                                        style={
                                          !item.boxCode?.trim()
                                            ? { borderColor: '#ef4444', backgroundColor: '#fff5f5' }
                                            : {}
                                        }
                                        onChange={(e) =>
                                          patchContainerItem(
                                            item.localId,
                                            'boxCode',
                                            e.target.value,
                                          )
                                        }
                                      />
                                      <select
                                        className="sbm-input sbm-product-location-select"
                                        required
                                        value={item.locationId || ''}
                                        style={
                                          !item.locationId
                                            ? { borderColor: '#ef4444', backgroundColor: '#fff5f5' }
                                            : {}
                                        }
                                        onChange={(event) =>
                                          patchContainerItem(
                                            item.localId,
                                            'locationId',
                                            event.target.value,
                                          )
                                        }
                                        aria-label="Vị trí lưu kho linh kiện"
                                      >
                                        <option value="">Chọn kệ linh kiện *</option>
                                        {sparePartLocations.map((location) => (
                                          <option
                                            key={location.locationId}
                                            value={location.locationId}
                                          >
                                            {location.locationCode}
                                            {location.locationName
                                              ? ` — ${location.locationName}`
                                              : ''} ({location.boxCount ?? 0} thùng)
                            </option>
                                        ))}
                                      </select>
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'center',
                                          alignItems: 'center',
                                          width: '100%',
                                        }}
                                      >
                                        <button
                                          type="button"
                                          className="sbm-icon-button sbm-icon-button-danger"
                                          onClick={() => removeContainerItem(item.localId)}
                                          title="Bỏ thùng này khỏi container"
                                        >
                                          <X size={16} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="sbm-create-container-footer">
                              <div>
                                <span>Tổng sản phẩm trong container</span>
                                <strong>
                                  {draftInstrumentItems.length +
                                    draftSparePartItems.reduce(
                                      (sum, item) => sum + Number(item.quantity || 0),
                                      0,
                                    )} sản phẩm</strong>
                              </div>
                              <div className="sbm-create-container-actions">
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-outline"
                                  onClick={() => setShowCreateContainer(false)}
                                >Hủy</button>
                                <button
                                  type="submit"
                                  className="sbm-btn sbm-btn-primary"
                                  disabled={loading}
                                >
                                  <Save size={16} /> {loading ? 'Đang lưu...' : 'Lưu container'}
                                </button>
                              </div>
                            </div>
                          </form>
                        </section>
                      ) : null}
                      {filteredContainerGroups.length === 0
                        ? !showCreateContainer && (
                            <div
                              style={{
                                textAlign: 'center',
                                padding: '40px 20px',
                                background: '#ffffff',
                                borderRadius: '12px',
                                border: '1px dashed #cbd5e1',
                                color: '#64748b',
                              }}
                            >
                              <p
                                style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: '500' }}
                              >
                Chưa có container nào được ghi nhận.
              </p>
                              {isEditable && (
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-primary sbm-btn-sm"
                                  onClick={openCreateContainer}
                                >
                                  <PlusCircle size={15} /> Thêm container
                </button>
                              )}
                            </div>
                          )
                        : paginatedContainerGroups.map((group) => {
                            const isContainerOpen = Boolean(
                              expandedContainers[group.containerName],
                            );
                            const isEditingThisContainer =
                              editingContainerName === group.containerName;

                            return (
                              <div
                                key={group.containerName}
                                className="sbm-container-group-card"
                                style={{
                                  marginBottom: '24px',
                                  background: '#ffffff',
                                  borderRadius: '14px',
                                  border: group.isPendingGroup
                                    ? '1px dashed #eab308'
                                    : '1px solid #e2e8f0',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                                  overflow: 'hidden',
                                }}
                              >
                                {/* Container Header */}
                                <div
                                  className="sbm-container-header"
                                  onClick={() =>
                                    !isEditingThisContainer &&
                                    setExpandedContainers((prev) => ({
                                      ...prev,
                                      [group.containerName]: !isContainerOpen,
                                    }))
                                  }
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '14px 20px',
                                    background: group.isPendingGroup ? '#fefce8' : '#f8fafc',
                                    borderBottom: isContainerOpen ? '1px solid #e2e8f0' : 'none',
                                    cursor: isEditingThisContainer ? 'default' : 'pointer',
                                    userSelect: 'none',
                                  }}
                                >
                                  {isEditingThisContainer ? (
                                    <div
                                      className="sbm-container-header-edit"
                                      onClick={(e) => e.stopPropagation()}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        flex: 1,
                                        paddingRight: '16px',
                                      }}
                                    >
                                      <Package
                                        size={20}
                                        color="#4f46e5"
                                      />
                                      <input
                                        className="sbm-input"
                                        style={{
                                          height: '36px',
                                          maxWidth: '260px',
                                          fontSize: '14px',
                                          fontWeight: '600',
                                        }}
                                        value={newContainerNameInput}
                                        onChange={(e) => setNewContainerNameInput(e.target.value)}
                                        autoFocus
                                        placeholder="Nhập tên container mới..."
                                      />
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-primary sbm-btn-sm"
                                        disabled={loading}
                                        onClick={() =>
                                          handleRenameContainer(
                                            group.containerName,
                                            newContainerNameInput,
                                          )
                                        }
                                        title="Lưu tên mới"
                                      >
                                        <Check size={14} /> Lưu
                        </button>
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                        onClick={() => setEditingContainerName(null)}
                                        title="Hủy"
                                      >
                                        <X size={14} />
                                      </button>
                                    </div>
                                  ) : (
                                    <div
                                      style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
                                    >
                                      <div
                                        style={{
                                          width: '36px',
                                          height: '36px',
                                          borderRadius: '10px',
                                          background: group.isPendingGroup ? '#fef08a' : '#e0e7ff',
                                          color: group.isPendingGroup ? '#ca8a04' : '#4f46e5',
                                          display: 'grid',
                                          placeItems: 'center',
                                        }}
                                      >
                                        <Package size={20} />
                                      </div>
                                      <div>
                                        <strong
                                          style={{
                                            fontSize: '15px',
                                            color: '#0f172a',
                                            display: 'block',
                                          }}
                                        >
                                          {group.containerName}
                                        </strong>
                                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                                          {group.isPendingGroup
                                            ? 'Chưa ghi nhận đợt nhập thực tế'
                                            : `${group.products.length} loại sản phẩm · Tổng ${group.totalQuantity} thực nhận`}
                                        </span>
                                      </div>
                                    </div>
                                  )}

                                  <div
                                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {!group.isPendingGroup && (
                                      <span
                                        className="sbm-badge sbm-badge-purple"
                                        style={{
                                          fontSize: '12px',
                                          padding: '4px 12px',
                                          marginRight: '4px',
                                        }}
                                      >
                                        {group.totalQuantity} thực nhận
                        </span>
                                    )}

                                    {isEditable &&
                                      !group.isPendingGroup &&
                                      !isEditingThisContainer && (
                                        <>
                                          <button
                                            type="button"
                                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                            style={{
                                              padding: '4px 10px',
                                              fontSize: '12px',
                                              color: '#475569',
                                            }}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingContainerName(group.containerName);
                                              setNewContainerNameInput(group.containerName);
                                            }}
                                            title="Đổi tên Container"
                                          >
                                            <Edit2 size={13} /> Sửa tên
                          </button>
                                          <button
                                            type="button"
                                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                            style={{
                                              padding: '4px 10px',
                                              fontSize: '12px',
                                              color: '#dc2626',
                                              borderColor: '#fecaca',
                                            }}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDeleteContainer(group.containerName);
                                            }}
                                            title="Xóa Container"
                                          >
                                            <Trash2 size={13} /> Xóa container
                          </button>
                                        </>
                                      )}

                                    <button
                                      type="button"
                                      className="sbm-btn-icon"
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        padding: '4px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        color: '#64748b',
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedContainers((prev) => ({
                                          ...prev,
                                          [group.containerName]: !isContainerOpen,
                                        }));
                                      }}
                                      title={isContainerOpen ? 'Thu gọn container' : 'Mở container'}
                                      aria-label={
                                        isContainerOpen ? 'Thu gọn container' : 'Mở container'
                                      }
                                    >
                                      <ChevronDown
                                        size={20}
                                        className={`sbm-chevron-icon ${isContainerOpen ? 'expanded' : ''}`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                {/* Danh sách sản phẩm thực nhận trong container */}
                                {isContainerOpen &&
                                  (() => {
                                    const rows = group.products.flatMap((product) =>
                                      (product.containerEntries || []).map((entry) => ({
                                        product,
                                        entry,
                                      })),
                                    );
                                    const instrumentRows = rows.filter(
                                      ({ product, entry }) =>
                                        !isSparePartItemFn(product) && !isSparePartItemFn(entry),
                                    );
                                    const sparePartRows = rows.filter(
                                      ({ product, entry }) =>
                                        isSparePartItemFn(product) || isSparePartItemFn(entry),
                                    );

                                    const renderSubTable = (title, rowList, isSparePartTable) => (
                                      <div
                                        className="sbm-container-subtable-block"
                                        style={{
                                          marginBottom:
                                            !isSparePartTable && sparePartRows.length > 0
                                              ? '20px'
                                              : '0',
                                          overflowX: 'auto',
                                        }}
                                      >
                                        <div
                                          style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginBottom: '8px',
                                            padding: '0 2px',
                                          }}
                                        >
                                          <span
                                            style={{
                                              fontSize: '13px',
                                              fontWeight: '700',
                                              color: isSparePartTable ? '#0e7c66' : '#4f46e5',
                                              display: 'flex',
                                              alignItems: 'center',
                                              gap: '6px',
                                            }}
                                          >
                                            <span
                                              style={{
                                                display: 'inline-block',
                                                width: '8px',
                                                height: '8px',
                                                borderRadius: '50%',
                                                background: isSparePartTable
                                                  ? '#0e7c66'
                                                  : '#4f46e5',
                                              }}
                                            ></span>
                                            {title} ({rowList.length})
                          </span>
                                        </div>
                                        <div className="sbm-container-product-table">
                                          <div
                                            className="sbm-container-product-table-row sbm-container-product-table-head"
                                            style={
                                              !isSparePartTable
                                                ? {
                                                    gridTemplateColumns:
                                                      '44px minmax(110px, 1fr) minmax(140px, 1.2fr) minmax(100px, .8fr) minmax(110px, .8fr) minmax(130px, 1fr) 130px',
                                                  }
                                                : undefined
                                            }
                                          >
                                            <span>STT</span>
                                            <span>
                                              {isSparePartTable
                                                ? 'Loại / Danh mục'
                                                : 'Loại nhạc cụ'}
                                            </span>
                                            <span>
                                              {isSparePartTable ? 'Mã linh kiện' : 'Model'}
                                            </span>
                                            {isSparePartTable && <span>Tên linh kiện</span>}
                                            <span>Số lượng thực tế</span>
                                            <span>Thời gian nhận</span>
                                            <span>Ghi chú</span>
                                            <span
                                              style={{ textAlign: 'right', paddingRight: '8px' }}
                                            >Thao tác</span>
                                          </div>
                                          {rowList.map(({ product, entry }, rowIndex) => {
                                            const isEditing =
                                              editingEntryId === entry.receivingQuantityEntryId;
                                            const batchItem = (detail?.batchItems || []).find(
                                              (item) =>
                                                Number(item.batchItemId) ===
                                                Number(product.batchItemId),
                                            );
                                            const sparePartId =
                                              product.sparePartId || batchItem?.sparePartId;
                                            const sparePartCode =
                                              product.sparePartCode || batchItem?.sparePartCode;
                                            const sparePart = isSparePartTable
                                              ? spareParts.find(
                                                  (item) =>
                                                    Number(item.sparePartId) ===
                                                    Number(sparePartId),
                                                ) ||
                                                spareParts.find(
                                                  (item) => item.partCode === sparePartCode,
                                                ) ||
                                                spareParts.find(
                                                  (item) =>
                                                    normalize(item.partName) ===
                                                    normalize(product.instrumentName),
                                                ) ||
                                                spareParts.find(
                                                  (item) =>
                                                    normalize(item.partName) ===
                                                    normalize(entry.instrumentName),
                                                )
                                              : null;

                                            const categoryText = isSparePartTable
                                              ? sparePart?.category ||
                                                product.sparePartCategory ||
                                                'Linh kiện'
                                              : product.instrumentTypeName || '—';

                                            const codeText = isSparePartTable
                                              ? sparePart?.partCode ||
                                                product.sparePartCode ||
                                                batchItem?.sparePartCode ||
                                                '—'
                                              : product.modelName || '—';

                                            const nameText = isSparePartTable
                                              ? sparePart?.partName ||
                                                entry.instrumentName ||
                                                product.instrumentName ||
                                                product.modelName ||
                                                '—'
                                              : product.instrumentTypeName
                                                ? `${product.instrumentTypeName} · Model ${product.modelName || product.instrumentName}`
                                                : product.modelName ||
                                                  product.instrumentName ||
                                                  '—';

                                            const spareUnit = isSparePartTable
                                              ? sparePart?.unit ||
                                                product.sparePartUnit ||
                                                product.unit ||
                                                batchItem?.partUnit ||
                                                'Cái'
                                              : 'cây';

                                            const isUnexpected =
                                              isOutsidePoEntry(entry) || !product.batchItemId;

                                            return (
                                              <div
                                                className={`sbm-container-product-table-row ${isEditing ? 'is-editing' : ''} ${isUnexpected ? 'is-unexpected' : ''}`}
                                                key={entry.receivingQuantityEntryId}
                                                style={
                                                  !isSparePartTable
                                                    ? {
                                                        gridTemplateColumns:
                                                          '44px minmax(110px, 1fr) minmax(140px, 1.2fr) minmax(100px, .8fr) minmax(110px, .8fr) minmax(130px, 1fr) 130px',
                                                      }
                                                    : undefined
                                                }
                                              >
                                                <span className="sbm-table-index">
                                                  {rowIndex + 1}
                                                </span>
                                                <span
                                                  data-label={
                                                    isSparePartTable ? 'Danh mục' : 'Loại nhạc cụ'
                                                  }
                                                >
                                                  {categoryText}
                                                </span>
                                                <span
                                                  data-label={
                                                    isSparePartTable ? 'Mã linh kiện' : 'Model'
                                                  }
                                                  style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    flexWrap: 'wrap',
                                                  }}
                                                >
                                                  <strong
                                                    className={
                                                      isSparePartTable ? 'sbm-id-badge' : ''
                                                    }
                                                  >
                                                    {codeText}
                                                  </strong>
                                                  {!isSparePartTable &&
                                                    (isUsedItem(product) || isUsedItem(entry)) && (
                                                      <span
                                                        className="sbm-badge sbm-badge-purple"
                                                        style={{
                                                          fontSize: '10px',
                                                          padding: '1px 6px',
                                                        }}
                                                      >
                                      Đàn cũ
                                    </span>
                                                    )}
                                                  {!isSparePartTable &&
                                                    (isUnexpected ? (
                                                      <span
                                                        className="sbm-badge sbm-badge-red"
                                                        style={{
                                                          fontSize: '10px',
                                                          padding: '1px 6px',
                                                        }}
                                                      >
                                        Ngoài PO
                                      </span>
                                                    ) : (
                                                      <span
                                                        className="sbm-badge sbm-badge-green"
                                                        style={{
                                                          fontSize: '10px',
                                                          padding: '1px 6px',
                                                        }}
                                                      >
                                        Trong PO
                                      </span>
                                                    ))}
                                                </span>
                                                {isSparePartTable && (
                                                  <span
                                                    data-label="Tên linh kiện"
                                                    style={{
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      gap: '6px',
                                                      flexWrap: 'wrap',
                                                    }}
                                                  >
                                                    {nameText}
                                                    {isUnexpected ? (
                                                      <span
                                                        className="sbm-badge sbm-badge-red"
                                                        style={{
                                                          fontSize: '10px',
                                                          padding: '1px 6px',
                                                        }}
                                                      >
                                        Ngoài PO
                                      </span>
                                                    ) : (
                                                      <span
                                                        className="sbm-badge sbm-badge-green"
                                                        style={{
                                                          fontSize: '10px',
                                                          padding: '1px 6px',
                                                        }}
                                                      >
                                        Trong PO
                                      </span>
                                                    )}
                                                  </span>
                                                )}
                                                <strong
                                                  data-label="Số lượng thực tế"
                                                  className="sbm-entry-quantity"
                                                >
                                                  {entry.quantity} {spareUnit}
                                                </strong>
                                                <span data-label="Thời gian nhận">
                                                  {formatDate(entry.receivedAt)}
                                                </span>
                                                <span
                                                  data-label="Ghi chú"
                                                  className="sbm-entry-notes"
                                                >
                                                  {isSparePartTable && entry.locationCode ? (
                                                    <span
                                                      className="sbm-badge sbm-badge-purple"
                                                      style={{
                                                        marginRight: '6px',
                                                        fontSize: '11px',
                                                        padding: '1px 6px',
                                                      }}
                                                    >
                                      📍 {entry.locationCode}
                                                    </span>
                                                  ) : null}
                                                  {entry.notes || '—'}
                                                </span>
                                                <div className="sbm-container-product-actions">
                                                  <button
                                                    type="button"
                                                    className="sbm-icon-button"
                                                    onClick={() =>
                                                      setSelectedProductDetail({
                                                        product,
                                                        entry,
                                                        containerName: group.containerName,
                                                      })
                                                    }
                                                    title="Xem chi tiết"
                                                  >
                                                    <Eye size={15} />
                                                  </button>
                                                  {isEditable && (
                                                    <>
                                                      <button
                                                        type="button"
                                                        className="sbm-icon-button"
                                                        onClick={() =>
                                                          handleStartEditProduct({
                                                            product,
                                                            entry,
                                                            containerName: group.containerName,
                                                          })
                                                        }
                                                        title="Sửa sản phẩm"
                                                      >
                                                        <Edit2 size={14} />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        className="sbm-icon-button sbm-icon-button-danger"
                                                        onClick={() => handleDeleteEntry(entry)}
                                                        title="Xóa sản phẩm"
                                                      >
                                                        <Trash2 size={14} />
                                                      </button>
                                                    </>
                                                  )}
                                                  {canEditLocations && (
                                                    <button
                                                      type="button"
                                                      className="sbm-icon-button"
                                                      onClick={() =>
                                                        handleStartEditProduct({
                                                          product,
                                                          entry,
                                                          containerName: group.containerName,
                                                        })
                                                      }
                                                      title="Chỉnh vị trí lưu kho"
                                                    >
                                                      <MapPin size={14} />
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );

                                    return (
                                      <div className="sbm-container-product-table-wrap">
                                        {rows.length === 0 ? (
                                          <div className="sbm-container-picker-empty">Container chưa có sản phẩm.</div>
                                        ) : (
                                          <>
                                            {instrumentRows.length > 0 &&
                                              renderSubTable(
                                                'Danh sách nhạc cụ',
                                                instrumentRows,
                                                false,
                                              )}
                                            {sparePartRows.length > 0 &&
                                              renderSubTable(
                                                'Danh sách linh kiện',
                                                sparePartRows,
                                                true,
                                              )}
                                          </>
                                        )}
                                      </div>
                                    );
                                  })()}

                                {/* Legacy product cards retained temporarily for existing edit helpers. */}
                                {false && isContainerOpen && (
                                  <div
                                    className="sbm-receiving-product-list"
                                    style={{
                                      padding: '16px',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '12px',
                                    }}
                                  >
                                    {group.products.map((item, index) => {
                                      const key = `${comparisonKey(item)}__${group.containerName}`;
                                      const draft = quantityDrafts[key] || {};
                                      const entries = item.containerEntries || entriesFor(item);
                                      const isExpanded = Boolean(expandedItems[key]);
                                      const isFormOpen = Boolean(openFormItems[key]);

                                      const sortDir = sortDirections[key] || 'desc';
                                      const sortedEntries = [...entries].sort((a, b) => {
                                        const dateA = new Date(a.receivedAt || 0).getTime();
                                        const dateB = new Date(b.receivedAt || 0).getTime();
                                        return sortDir === 'asc' ? dateA - dateB : dateB - dateA;
                                      });

                                      const PAGE_SIZE = entryPageSize;
                                      const currentPage = entryPages[key] || 1;
                                      const totalEntries = sortedEntries.length;
                                      const totalPages = Math.ceil(totalEntries / PAGE_SIZE) || 1;
                                      const paginatedEntries = sortedEntries.slice(
                                        (currentPage - 1) * PAGE_SIZE,
                                        currentPage * PAGE_SIZE,
                                      );

                                      return (
                                        <article
                                          key={key}
                                          className={`sbm-receiving-product sbm-receiving-product-${item.status?.toLowerCase()}`}
                                        >
                                          <div
                                            className="sbm-receiving-product-summary"
                                            onClick={() => toggleExpand(key)}
                                            style={{ cursor: 'pointer' }}
                                          >
                                            <div className="sbm-receiving-product-left">
                                              <span className="sbm-product-index">{index + 1}</span>
                                              <div className="sbm-product-info">
                                                {isSparePartItemFn(item) ? (
                                                  <>
                                                    <strong className="sbm-product-name">
                                                      {spareParts.find(
                                                        (part) =>
                                                          Number(part.sparePartId) ===
                                                          Number(
                                                            item.sparePartId ||
                                                              (detail?.batchItems || []).find(
                                                                (entry) =>
                                                                  Number(entry.batchItemId) ===
                                                                  Number(item.batchItemId),
                                                              )?.sparePartId,
                                                          ),
                                                      )?.partName ||
                                                        item.instrumentName ||
                                                        item.modelName ||
                                                        'Linh kiện'}
                                                    </strong>
                                                    <span className="sbm-product-subtitle">
                                        Mã: {item.sparePartCode ||
                                                        spareParts.find(
                                                          (part) =>
                                                            Number(part.sparePartId) ===
                                                            Number(
                                                              item.sparePartId ||
                                                                (detail?.batchItems || []).find(
                                                                  (entry) =>
                                                                    Number(entry.batchItemId) ===
                                                                    Number(item.batchItemId),
                                                                )?.sparePartId,
                                                            ),
                                                        )?.partCode ||
                                                        (detail?.batchItems || []).find(
                                                          (entry) =>
                                                            Number(entry.batchItemId) ===
                                                            Number(item.batchItemId),
                                                        )?.sparePartCode ||
                                                        (detail?.batchItems || []).find(
                                                          (entry) =>
                                                            Number(entry.batchItemId) ===
                                                            Number(item.batchItemId),
                                                        )?.partCode ||
                                                        '—'}
                                                      {!item.batchItemId ? ' · Ngoài PO' : ''}
                                                    </span>
                                                  </>
                                                ) : (
                                                  <>
                                                    <strong className="sbm-product-name">
                                                      {item.instrumentTypeName
                                                        ? `${item.instrumentTypeName} · Model ${item.modelName || item.instrumentName}`
                                                        : item.modelName || item.instrumentName}
                                                    </strong>
                                                    {!item.batchItemId && (
                                                      <span className="sbm-product-subtitle">Ngoài PO</span>
                                                    )}
                                                  </>
                                                )}
                                              </div>
                                            </div>

                                            <div
                                              className="sbm-receiving-product-right"
                                              onClick={(e) => e.stopPropagation()}
                                            >
                                              {!group.isPendingGroup && (
                                                <div className="sbm-quantity-stat">
                                                  <span>Đã nhận cont này</span>
                                                  <b style={{ color: '#7c3aed' }}>
                                                    {item.containerActualQuantity}
                                                  </b>
                                                </div>
                                              )}
                                              <div className="sbm-quantity-stat">
                                                <span>PO yêu cầu</span>
                                                <b>{item.orderedQuantity}</b>
                                              </div>
                                              <div className="sbm-quantity-stat">
                                                <span>Tổng đã nhận</span>
                                                <b>{item.actualQuantity}</b>
                                              </div>
                                              <span
                                                data-label="Kết quả"
                                                className={`sbm-comparison sbm-comparison-${item.status?.toLowerCase()}`}
                                              >
                                                {item.status === 'Matched'
                                                  ? 'Đã đủ'
                                                  : item.status === 'Short'
                                                    ? `Thiếu ${Math.abs(item.difference)}`
                                                    : `Dư ${item.difference}`}
                                              </span>

                                              <button
                                                type="button"
                                                className="sbm-btn-icon"
                                                style={{
                                                  background: 'none',
                                                  border: 'none',
                                                  cursor: 'pointer',
                                                  padding: '4px',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  color: '#64748b',
                                                }}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  toggleExpand(key);
                                                }}
                                                title={isExpanded ? 'Thu gọn' : 'Mở rộng'}
                                              >
                                                <ChevronDown
                                                  size={20}
                                                  className={`sbm-chevron-icon ${isExpanded ? 'expanded' : ''}`}
                                                />
                                              </button>
                                            </div>
                                          </div>

                                          {isExpanded && (
                                            <>
                                              <div className="sbm-container-entries">
                                                <div
                                                  className={`sbm-container-entry sbm-container-entry-head ${isEditable ? 'sbm-container-entry-has-actions' : ''}`}
                                                >
                                                  <span>STT</span>
                                                  <span>Container / lô nhận</span>
                                                  <span>Số lượng thực tế</span>
                                                  <span
                                                    onClick={() => toggleSort(key)}
                                                    style={{
                                                      cursor: 'pointer',
                                                      userSelect: 'none',
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      gap: '4px',
                                                    }}
                                                    title="Bấm để thay đổi thứ tự sắp xếp (mới nhất / cũ nhất)"
                                                  >
                                      Thời điểm nhận
                                      {sortDir === 'asc' ? (
                                                      <ArrowUp size={14} />
                                                    ) : (
                                                      <ArrowDown size={14} />
                                                    )}
                                                  </span>
                                                  <span>Ghi chú</span>
                                                  {isEditable && <span>Thao tác</span>}
                                                </div>
                                                {entries.length === 0 &&
                                                (!isEditable || !isFormOpen) ? (
                                                  <p className="sbm-no-entry">Chưa ghi nhận đợt hàng nào cho container này.</p>
                                                ) : (
                                                  paginatedEntries.map((entry, entryIndex) => {
                                                    const isEditing =
                                                      editingEntryId ===
                                                      entry.receivingQuantityEntryId;
                                                    return isEditing ? (
                                                      <div
                                                        className={`sbm-container-entry sbm-container-entry-editing ${isEditable ? 'sbm-container-entry-has-actions' : ''}`}
                                                        key={entry.receivingQuantityEntryId}
                                                        style={{
                                                          background: '#fffbe8',
                                                          borderTop: '1px solid #fde047',
                                                        }}
                                                      >
                                                        <span
                                                          style={{
                                                            fontWeight: '600',
                                                            color: '#d97706',
                                                          }}
                                                        >
                                                          {(currentPage - 1) * PAGE_SIZE +
                                                            entryIndex +
                                                            1}
                                                        </span>
                                                        <input
                                                          className="sbm-input"
                                                          value={editingForm.containerName}
                                                          onChange={(e) =>
                                                            setEditingForm((f) => ({
                                                              ...f,
                                                              containerName: e.target.value,
                                                            }))
                                                          }
                                                        />
                                                        <input
                                                          type="number"
                                                          min="1"
                                                          className="sbm-input"
                                                          value={editingForm.quantity}
                                                          onChange={(e) =>
                                                            setEditingForm((f) => ({
                                                              ...f,
                                                              quantity: e.target.value,
                                                            }))
                                                          }
                                                        />
                                                        <span data-label="Thời gian nhận">
                                                          {formatDate(entry.receivedAt)}
                                                        </span>
                                                        <input
                                                          className="sbm-input"
                                                          value={editingForm.notes}
                                                          onChange={(e) =>
                                                            setEditingForm((f) => ({
                                                              ...f,
                                                              notes: e.target.value,
                                                            }))
                                                          }
                                                        />
                                                        <div
                                                          style={{
                                                            display: 'flex',
                                                            gap: '6px',
                                                            alignItems: 'center',
                                                          }}
                                                        >
                                                          <button
                                                            type="button"
                                                            className="sbm-btn sbm-btn-primary"
                                                            style={{
                                                              padding: '4px 8px',
                                                              fontSize: '12px',
                                                            }}
                                                            disabled={loading}
                                                            onClick={() =>
                                                              handleSaveEditEntry(entry)
                                                            }
                                                            title="Lưu thay đổi"
                                                          >
                                                            <Check size={14} />
                                                          </button>
                                                          <button
                                                            type="button"
                                                            className="sbm-btn sbm-btn-outline"
                                                            style={{
                                                              padding: '4px 8px',
                                                              fontSize: '12px',
                                                            }}
                                                            onClick={handleCancelEditEntry}
                                                            title="Hủy"
                                                          >
                                                            <X size={14} />
                                                          </button>
                                                        </div>
                                                      </div>
                                                    ) : (
                                                      <div
                                                        className={`sbm-container-entry ${isEditable ? 'sbm-container-entry-has-actions' : ''}`}
                                                        key={entry.receivingQuantityEntryId}
                                                      >
                                                        <span
                                                          style={{
                                                            color: '#94a3b8',
                                                            fontSize: '12px',
                                                            fontWeight: '500',
                                                          }}
                                                        >
                                                          {(currentPage - 1) * PAGE_SIZE +
                                                            entryIndex +
                                                            1}
                                                        </span>
                                                        <span
                                                          data-label="Container / lô nhận"
                                                          className="sbm-entry-container-name"
                                                        >
                                                          {entry.containerName}
                                                        </span>
                                                        <strong
                                                          data-label="Số lượng"
                                                          className="sbm-entry-quantity"
                                                        >+{entry.quantity} cây</strong>
                                                        <span data-label="Thời gian nhận">
                                                          {formatDate(entry.receivedAt)}
                                                        </span>
                                                        <span
                                                          data-label="Ghi chú"
                                                          className="sbm-entry-notes"
                                                        >
                                                          {entry.notes || '—'}
                                                        </span>
                                                        {isEditable && (
                                                          <div
                                                            style={{
                                                              display: 'flex',
                                                              gap: '6px',
                                                              alignItems: 'center',
                                                            }}
                                                          >
                                                            <button
                                                              type="button"
                                                              className="sbm-btn sbm-btn-outline"
                                                              style={{
                                                                padding: '4px 8px',
                                                                fontSize: '12px',
                                                                color: '#475569',
                                                              }}
                                                              onClick={() =>
                                                                handleStartEditEntry(entry)
                                                              }
                                                              title="Sửa đợt nhận"
                                                            >
                                                              <Edit2 size={13} />
                                                            </button>
                                                            <button
                                                              type="button"
                                                              className="sbm-btn sbm-btn-outline"
                                                              style={{
                                                                padding: '4px 8px',
                                                                fontSize: '12px',
                                                                color: '#dc2626',
                                                                borderColor: '#fecaca',
                                                              }}
                                                              onClick={() =>
                                                                handleDeleteEntry(entry)
                                                              }
                                                              title="Xóa đợt nhận"
                                                            >
                                                              <Trash2 size={13} />
                                                            </button>
                                                          </div>
                                                        )}
                                                      </div>
                                                    );
                                                  })
                                                )}

                                                {isEditable && isFormOpen && (
                                                  <div
                                                    className="sbm-add-entry-form"
                                                    style={{
                                                      marginTop: '10px',
                                                      background: '#f8fafc',
                                                      padding: '12px',
                                                      borderRadius: '10px',
                                                      border: '1px solid #e2e8f0',
                                                    }}
                                                  >
                                                    <div
                                                      style={{
                                                        fontWeight: '600',
                                                        fontSize: '13px',
                                                        color: '#334155',
                                                        marginBottom: '8px',
                                                      }}
                                                    >Ghi nhận đợt nhận mới:</div>
                                                    <div
                                                      style={{
                                                        display: 'grid',
                                                        gridTemplateColumns:
                                                          'repeat(auto-fit, minmax(160px, 1fr))',
                                                        gap: '10px',
                                                        marginBottom: '8px',
                                                      }}
                                                    >
                                                      <input
                                                        className="sbm-input"
                                                        placeholder="Tên container / số lô *"
                                                        value={
                                                          draft.containerName !== undefined
                                                            ? draft.containerName
                                                            : group.isPendingGroup
                                                              ? ''
                                                              : group.containerName
                                                        }
                                                        onChange={(event) =>
                                                          setQuantityDrafts((current) => ({
                                                            ...current,
                                                            [key]: {
                                                              ...draft,
                                                              containerName: event.target.value,
                                                            },
                                                          }))
                                                        }
                                                      />
                                                      <input
                                                        className="sbm-input"
                                                        type="number"
                                                        min="1"
                                                        placeholder="Số lượng *"
                                                        value={draft.quantity || ''}
                                                        onChange={(event) =>
                                                          setQuantityDrafts((current) => ({
                                                            ...current,
                                                            [key]: {
                                                              ...draft,
                                                              quantity: event.target.value,
                                                            },
                                                          }))
                                                        }
                                                      />
                                                    </div>
                                                    <div
                                                      style={{
                                                        display: 'flex',
                                                        gap: '8px',
                                                        alignItems: 'center',
                                                      }}
                                                    >
                                                      <input
                                                        className="sbm-input"
                                                        placeholder="Ghi chú thêm..."
                                                        style={{ flex: 1 }}
                                                        value={draft.notes || ''}
                                                        onChange={(event) =>
                                                          setQuantityDrafts((current) => ({
                                                            ...current,
                                                            [key]: {
                                                              ...draft,
                                                              notes: event.target.value,
                                                            },
                                                          }))
                                                        }
                                                      />
                                                      <button
                                                        type="button"
                                                        className="sbm-btn sbm-btn-primary"
                                                        style={{
                                                          padding: '6px 14px',
                                                          fontSize: '12px',
                                                          whiteSpace: 'nowrap',
                                                        }}
                                                        disabled={loading}
                                                        onClick={() =>
                                                          addQuantityEntry(
                                                            item,
                                                            group.containerName,
                                                          )
                                                        }
                                                      >
                                          Lưu
                                        </button>
                                                      <button
                                                        type="button"
                                                        className="sbm-btn sbm-btn-outline"
                                                        style={{
                                                          padding: '6px 12px',
                                                          fontSize: '12px',
                                                          whiteSpace: 'nowrap',
                                                        }}
                                                        onClick={() => toggleForm(key)}
                                                      >
                                          Hủy
                                        </button>
                                                    </div>
                                                  </div>
                                                )}

                                                {totalEntries > 0 && (
                                                  <div
                                                    className="sbm-pagination-bar"
                                                    style={{
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      justifyContent: 'space-between',
                                                      padding: '10px 14px',
                                                      borderTop: '1px solid #edf2f7',
                                                      background: '#faf5ff',
                                                      flexWrap: 'wrap',
                                                      gap: '8px',
                                                    }}
                                                  >
                                                    <PaginationSummary
                                                      count={Math.min(
                                                        PAGE_SIZE,
                                                        Math.max(
                                                          0,
                                                          totalEntries -
                                                            (currentPage - 1) * PAGE_SIZE,
                                                        ),
                                                      )}
                                                      total={totalEntries}
                                                      label="đợt nhận"
                                                    />
                                                    <Pagination
                                                      page={currentPage}
                                                      totalPages={totalPages}
                                                      onChange={(value) =>
                                                        setEntryPages((prev) => ({
                                                          ...prev,
                                                          [key]: value,
                                                        }))
                                                      }
                                                    />
                                                  </div>
                                                )}
                                              </div>
                                            </>
                                          )}
                                        </article>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                    </div>

                    {/* Container Level Pagination Bar */}
                    {filteredContainerGroups.length > 0 && (
                      <div
                        className="sbm-pagination-bar"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '14px 20px',
                          background: '#ffffff',
                          borderRadius: '14px',
                          border: '1px solid #e2e8f0',
                          marginTop: '16px',
                          flexWrap: 'wrap',
                          gap: '10px',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                        }}
                      >
                        <PaginationSummary
                          count={Math.min(
                            CONTAINER_PAGE_SIZE,
                            Math.max(
                              0,
                              filteredContainerGroups.length -
                                (containerPage - 1) * CONTAINER_PAGE_SIZE,
                            ),
                          )}
                          total={filteredContainerGroups.length}
                          label="container"
                        />
                        <Pagination
                          page={containerPage}
                          totalPages={totalContainerPages}
                          onChange={setContainerPage}
                        />
                      </div>
                    )}
                  </section>
                )}

                <div className="sbm-page-actions">
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline back-action-button"
                    onClick={() => navigate('/supplier-batch-management?tab=receiving')}
                  >Quay lại</button>
                  {canCompleteStandaloneReceipt && (
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-primary"
                      disabled={!canConfirm || loading}
                      onClick={completeReceipt}
                    >
                      <ShieldCheck size={17} />
                      {hasReceivedInstruments ? 'Hoàn tất nhập kho' : 'Hoàn tất nhập kho linh kiện'}
                    </button>
                  )}
                </div>
              </>
            )
          )}
        </div>
      </main>
      {editingEntryModal &&
        (() => {
          const {
            entry,
            product,
            containerName,
            isSparePart,
            totalOrdered,
            maxQuotaForThisEntry,
            isAlreadyUnexpected,
            notes,
            items,
            quantity,
            locationId,
          } = editingEntryModal;
          const currentCount = isSparePart ? Number(quantity || 0) : items?.length || 0;
          const isExceeding = !isAlreadyUnexpected && currentCount > maxQuotaForThisEntry;
          const excessAmount = Math.max(0, currentCount - maxQuotaForThisEntry);
          const editingSparePart = isSparePart
            ? spareParts.find((s) => Number(s.sparePartId) === Number(product.sparePartId)) ||
              spareParts.find((s) => normalize(s.partName) === normalize(product.instrumentName)) ||
              spareParts.find((s) => s.partCode === product.sparePartCode)
            : null;
          const editUnit = isSparePart
            ? editingEntryModal.sparePart?.unit ||
              editingSparePart?.unit ||
              product.sparePartUnit ||
              product.unit ||
              'Cái'
            : 'cây';
          const productName = isSparePart
            ? editingEntryModal.sparePart?.partName ||
              editingSparePart?.partName ||
              product.instrumentName ||
              product.modelName ||
              'Linh kiện'
            : product.instrumentTypeName
              ? `${product.instrumentTypeName} · Model ${product.modelName || product.instrumentName}`
              : product.modelName || product.instrumentName || 'Nhạc cụ';

          return (
            <div
              className="sbm-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setEditingEntryModal(null);
                }
              }}
            >
              <div
                className="sbm-modal-container sbm-receiving-edit-modal"
                style={{
                  maxWidth: isSparePart
                    ? '640px'
                    : editingEntryModal.isUsedPiano
                      ? '1060px'
                      : '980px',
                  width: '95%',
                }}
                role="dialog"
                aria-modal="true"
              >
                <div className="sbm-modal-header-dark">
                  <div>
                    <h2 className="sbm-modal-title-light">
                      {isSparePart
                        ? 'Chỉnh sửa linh kiện thực nhận'
                        : 'Chỉnh sửa danh sách nhạc cụ thực nhận'}
                    </h2>
                    <p className="sbm-modal-subtitle">
                Container: <b>{containerName}</b> · {productName} {totalOrdered > 0 ? `(PO: ${totalOrdered})` : '(Ngoài PO)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="sbm-modal-close-light"
                    onClick={() => setEditingEntryModal(null)}
                    aria-label="Đóng"
                  >
                    <X size={22} />
                  </button>
                </div>

                <div
                  className="sbm-modal-body"
                  style={{ maxHeight: '75vh', overflowY: 'auto', padding: '20px' }}
                >
                  {editingEntryModal.locationOnly && (
                    <div
                      style={{
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: '10px',
                        padding: '10px 14px',
                        marginBottom: '14px',
                        color: '#1e40af',
                        fontSize: '13px',
                      }}
                    >
                Phiếu đang ở trạng thái <b>Chờ xếp kho</b>: số lượng thực tế đã được xác nhận.
                Bạn chỉ có thể điều chỉnh <b>vị trí lưu kho</b> cho từng cây đàn trước khi gửi yêu cầu xếp kho.
              </div>
                  )}
                  {/* Quota / Status Notification */}
                  {!isAlreadyUnexpected && totalOrdered > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: isExceeding ? '#fef2f2' : '#f0fdf4',
                        border: `1px solid ${isExceeding ? '#fecaca' : '#bbf7d0'}`,
                        borderRadius: '10px',
                        padding: '10px 16px',
                        marginBottom: '16px',
                        fontSize: '13px',
                        color: isExceeding ? '#991b1b' : '#166534',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: '700' }}>Hạn mức PO còn lại cho đợt này:</span>
                        <span
                          className={`sbm-badge ${isExceeding ? 'sbm-badge-red' : 'sbm-badge-green'}`}
                        >
                          {maxQuotaForThisEntry} {editUnit}
                        </span>
                      </div>
                      <div>
                        <span>Đang nhập: <b>{currentCount}</b> {editUnit}
                        </span>
                        {isExceeding && (
                          <span style={{ marginLeft: '10px', fontWeight: '700', color: '#dc2626' }}>
                      (Vượt PO: +{excessAmount})
                    </span>
                        )}
                      </div>
                    </div>
                  )}

                  {isExceeding && (
                    <div
                      style={{
                        background: '#fff1f2',
                        border: '1px dashed #f43f5e',
                        borderRadius: '10px',
                        padding: '12px 16px',
                        marginBottom: '16px',
                        color: '#9f1239',
                        fontSize: '13px',
                        lineHeight: '1.5',
                      }}
                    >
                      <strong>⚠️ Chú ý:</strong> Số lượng thực tế ({currentCount}) vượt quá hạn mức PO ({maxQuotaForThisEntry}). Khi lưu, <b>{excessAmount}</b> sản phẩm vượt mức sẽ được tự động tạo thành dòng <b>Sản phẩm ngoài PO</b> và tô đỏ trong container "<b>{containerName}</b>".
              </div>
                  )}

                  {isSparePart ? (
                    /* Form chỉnh sửa linh kiện */
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="sbm-form-group">
                        <span className="sbm-field-label">Tên linh kiện</span>
                        <input
                          className="sbm-input"
                          disabled
                          value={productName}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        <div className="sbm-form-group">
                          <span className="sbm-field-label">Số lượng thực nhận *</span>
                          <input
                            type="number"
                            min="1"
                            className="sbm-input"
                            required
                            value={quantity}
                            onChange={(e) =>
                              setEditingEntryModal((m) => ({ ...m, quantity: e.target.value }))
                            }
                          />
                        </div>
                        <div className="sbm-form-group">
                          <span className="sbm-field-label">Vị trí lưu kho *</span>
                          <select
                            className="sbm-input"
                            required
                            value={locationId || ''}
                            onChange={(e) =>
                              setEditingEntryModal((m) => ({ ...m, locationId: e.target.value }))
                            }
                          >
                            <option value="">Chọn kệ linh kiện...</option>
                            {sparePartLocations.map((loc) => (
                              <option
                                key={loc.locationId}
                                value={loc.locationId}
                              >
                                {loc.locationCode}
                                {loc.locationName ? ` — ${loc.locationName}` : ''} ({loc.boxCount ?? 0} thùng)
                        </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="sbm-form-group">
                        <span className="sbm-field-label">Ghi chú đợt nhận</span>
                        <input
                          className="sbm-input"
                          placeholder="Nhập ghi chú thêm..."
                          value={notes}
                          onChange={(e) =>
                            setEditingEntryModal((m) => ({ ...m, notes: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    /* Form chỉnh sửa đàn - Bảng danh sách từng cây đàn */
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '12px',
                        }}
                      >
                        <span style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b' }}>
                    Danh sách chi tiết ({items.length} nhạc cụ)
                  </span>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          onClick={addModalItem}
                          disabled={editingEntryModal.locationOnly}
                          title={
                            editingEntryModal.locationOnly
                              ? 'Đã xác nhận số lượng thực tế — không thể thêm cây đàn'
                              : undefined
                          }
                        >
                          <PlusCircle size={15} /> Thêm nhạc cụ
                  </button>
                      </div>

                      <div
                        className="sbm-detail-table-wrapper"
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          overflowX: 'auto',
                        }}
                      >
                        <table
                          className="sbm-table"
                          style={{
                            margin: 0,
                            width: '100%',
                            minWidth: editingEntryModal.isUsedPiano ? '960px' : '850px',
                          }}
                        >
                          <thead style={{ background: '#f8fafc' }}>
                            <tr>
                              <th style={{ width: '45px', textAlign: 'center' }}>STT</th>
                              <th style={{ minWidth: '130px' }}>Loại / Model</th>
                              <th style={{ width: '165px' }}>Serial Number <span style={{ color: '#dc2626' }}>*</span>
                              </th>
                              {editingEntryModal.isUsedPiano && (
                                <th style={{ width: '160px' }}>Khả năng sửa chữa</th>
                              )}
                              <th style={{ width: '85px' }}>Năm SX</th>
                              <th style={{ width: '110px' }}>Xuất xứ</th>
                              <th style={{ minWidth: '150px' }}>Vị trí lưu kho *</th>
                              <th style={{ width: '55px', textAlign: 'center' }}></th>
                            </tr>
                          </thead>
                          <tbody>
                            {items.map((it, idx) => {
                              const isItemUnexpected =
                                !isAlreadyUnexpected && idx >= maxQuotaForThisEntry;
                              return (
                                <tr
                                  key={idx}
                                  style={{
                                    background: isItemUnexpected
                                      ? '#fff5f5'
                                      : idx % 2 === 0
                                        ? '#ffffff'
                                        : '#fbfcfe',
                                    borderLeft: isItemUnexpected ? '4px solid #ef4444' : 'none',
                                  }}
                                >
                                  <td
                                    data-label="STT"
                                    style={{ textAlign: 'center', verticalAlign: 'middle' }}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '2px',
                                      }}
                                    >
                                      <strong>{idx + 1}</strong>
                                      {isItemUnexpected && (
                                        <span
                                          className="sbm-badge sbm-badge-red"
                                          style={{
                                            fontSize: '9px',
                                            padding: '1px 4px',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                    Ngoài PO
                                  </span>
                                      )}
                                    </div>
                                  </td>
                                  <td
                                    data-label="Loại / Model"
                                    style={{ verticalAlign: 'middle' }}
                                  >
                                    <strong
                                      style={{
                                        fontSize: '13px',
                                        color: isItemUnexpected ? '#b91c1c' : '#334155',
                                      }}
                                    >
                                      {productName}
                                    </strong>
                                  </td>
                                  <td
                                    data-label="Serial"
                                    style={{ verticalAlign: 'middle' }}
                                  >
                                    {(() => {
                                      const rawSerial = it.serialNumber || '';
                                      const trimmed = rawSerial.trim().toLowerCase();
                                      const isDupInModal = Boolean(
                                        trimmed &&
                                        items.filter(
                                          (o) =>
                                            (o.serialNumber || '').trim().toLowerCase() === trimmed,
                                        ).length > 1,
                                      );
                                      const dbErr = rawSerial.trim()
                                        ? dbSerialErrors[rawSerial.trim()]
                                        : null;
                                      const isChecking = rawSerial.trim()
                                        ? checkingSerials[rawSerial.trim()]
                                        : false;

                                      return (
                                        <div style={{ position: 'relative', width: '100%' }}>
                                          <input
                                            className="sbm-input"
                                            required
                                            placeholder="Serial Number *"
                                            style={{
                                              padding: '6px 10px',
                                              fontSize: '13px',
                                              ...(isDupInModal || dbErr
                                                ? { borderColor: '#ef4444', background: '#fef2f2' }
                                                : {}),
                                            }}
                                            title={
                                              isDupInModal
                                                ? 'Số serial bị trùng lặp trong danh sách'
                                                : dbErr || undefined
                                            }
                                            value={rawSerial}
                                            onChange={(e) => {
                                              const oldS = it.serialNumber?.trim();
                                              const newS = e.target.value;
                                              updateModalItem(idx, 'serialNumber', newS);
                                              if (
                                                oldS &&
                                                oldS !== newS.trim() &&
                                                dbSerialErrors[oldS]
                                              ) {
                                                setDbSerialErrors((prev) => {
                                                  const next = { ...prev };
                                                  delete next[oldS];
                                                  return next;
                                                });
                                              }
                                            }}
                                            onBlur={() => {
                                              if (rawSerial.trim()) {
                                                checkSerialInDb(
                                                  rawSerial,
                                                  entry.receivingQuantityEntryId,
                                                );
                                              }
                                            }}
                                          />
                                          {isChecking && (
                                            <span
                                              style={{
                                                color: '#6366f1',
                                                fontSize: '10px',
                                                fontWeight: '600',
                                                display: 'block',
                                                marginTop: '2px',
                                              }}
                                            >
                                        Đang kiểm tra database...
                                      </span>
                                          )}
                                          {isDupInModal && (
                                            <span
                                              style={{
                                                color: '#ef4444',
                                                fontSize: '10px',
                                                fontWeight: '600',
                                                display: 'block',
                                                marginTop: '2px',
                                              }}
                                            >
                                        Trùng số serial
                                      </span>
                                          )}
                                          {!isChecking && !isDupInModal && dbErr && (
                                            <span
                                              style={{
                                                color: '#ef4444',
                                                fontSize: '10px',
                                                fontWeight: '600',
                                                display: 'block',
                                                marginTop: '2px',
                                              }}
                                            >
                                              {dbErr}
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </td>
                                  {editingEntryModal.isUsedPiano && (
                                    <td
                                      data-label="Khả năng sửa chữa"
                                      style={{ verticalAlign: 'middle' }}
                                    >
                                      <select
                                        className="sbm-input"
                                        style={{
                                          padding: '6px 8px',
                                          fontSize: '12px',
                                          borderColor:
                                            it.isRepairable === false ? '#fca5a5' : '#93c5fd',
                                          background:
                                            it.isRepairable === false ? '#fef2f2' : '#f0fdf4',
                                          color: it.isRepairable === false ? '#b91c1c' : '#15803d',
                                          fontWeight: '600',
                                        }}
                                        value={it.isRepairable === false ? 'false' : 'true'}
                                        onChange={(e) =>
                                          updateModalItem(
                                            idx,
                                            'isRepairable',
                                            e.target.value === 'true',
                                          )
                                        }
                                      >
                                        <option value="true">Có thể sửa chữa</option>
                                        <option value="false">Không thể sửa chữa</option>
                                      </select>
                                    </td>
                                  )}
                                  <td
                                    data-label="Năm sản xuất"
                                    style={{ verticalAlign: 'middle' }}
                                  >
                                    <input
                                      className="sbm-input"
                                      type="number"
                                      placeholder="Năm..."
                                      style={{ padding: '6px 8px', fontSize: '13px' }}
                                      value={it.year || ''}
                                      onChange={(e) => updateModalItem(idx, 'year', e.target.value)}
                                    />
                                  </td>
                                  <td
                                    data-label="Xuất xứ"
                                    style={{ verticalAlign: 'middle' }}
                                  >
                                    <input
                                      className="sbm-input"
                                      placeholder="Xuất xứ..."
                                      style={{ padding: '6px 10px', fontSize: '13px' }}
                                      value={it.origin || ''}
                                      onChange={(e) =>
                                        updateModalItem(idx, 'origin', e.target.value)
                                      }
                                    />
                                  </td>
                                  <td
                                    data-label="Vị trí lưu kho"
                                    style={{ verticalAlign: 'middle' }}
                                  >
                                    <select
                                      className="sbm-input"
                                      required
                                      style={{ padding: '6px 10px', fontSize: '13px' }}
                                      value={it.locationId || ''}
                                      onChange={(e) =>
                                        updateModalItem(idx, 'locationId', e.target.value)
                                      }
                                    >
                                      <option value="">Chọn vị trí đàn...</option>
                                      {instrumentLocations
                                        .filter(
                                          (loc) =>
                                            !items.some(
                                              (other, otherIndex) =>
                                                otherIndex !== idx &&
                                                String(other.locationId) === String(loc.locationId),
                                            ),
                                        )
                                        .map((loc) => (
                                          <option
                                            key={loc.locationId}
                                            value={loc.locationId}
                                          >
                                            {loc.locationCode}
                                            {loc.locationName ? ` — ${loc.locationName}` : ''}
                                          </option>
                                        ))}
                                    </select>
                                  </td>
                                  <td
                                    data-label="Thao tác"
                                    style={{
                                      textAlign: 'center',
                                      verticalAlign: 'middle',
                                      width: '55px',
                                      padding: '8px',
                                    }}
                                  >
                                    {!editingEntryModal.locationOnly && (
                                      <button
                                        type="button"
                                        className="sbm-icon-button sbm-icon-button-danger"
                                        style={{ margin: '0 auto' }}
                                        onClick={() => removeModalItem(idx)}
                                        title="Xóa cây đàn này"
                                      >
                                        <Trash2 size={15} />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div
                        className="sbm-form-group"
                        style={{ marginTop: '16px' }}
                      >
                        <span className="sbm-field-label">Ghi chú đợt nhận</span>
                        <input
                          className="sbm-input"
                          placeholder="Ghi chú thêm..."
                          value={notes}
                          onChange={(e) =>
                            setEditingEntryModal((m) => ({ ...m, notes: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="sbm-modal-footer">
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    onClick={() => setEditingEntryModal(null)}
                  >
              Hủy
            </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary"
                    disabled={loading}
                    onClick={handleSaveEditingModal}
                  >
                    <Save size={16} /> Lưu thay đổi
            </button>
                </div>
              </div>
            </div>
          );
        })()}
      {selectedProductDetail &&
        (() => {
          const { product, entry, containerName } = selectedProductDetail;
          const isSparePart = isSparePartItemFn(product) || isSparePartItemFn(entry);
          const isEntryUnexpected = isOutsidePoEntry(entry);
          const batchItem = (detail?.batchItems || []).find(
            (item) => Number(item.batchItemId) === Number(product.batchItemId),
          );
          const sparePartId = product.sparePartId || batchItem?.sparePartId;
          const sparePart =
            spareParts.find((item) => Number(item.sparePartId) === Number(sparePartId)) ||
            spareParts.find(
              (item) => normalize(item.partName) === normalize(product.instrumentName),
            ) ||
            spareParts.find(
              (item) => normalize(item.partName) === normalize(entry.instrumentName),
            ) ||
            spareParts.find(
              (item) => item.partCode === (product.sparePartCode || batchItem?.sparePartCode),
            );
          const sparePartUnit =
            sparePart?.unit ||
            product.sparePartUnit ||
            product.unit ||
            batchItem?.partUnit ||
            entry?.partUnit ||
            'Cái';
          const receivedInstruments = getEntryInstruments(entry, product, containerName);
          const isUsed =
            isUsedItem(product) ||
            isUsedItem(entry) ||
            receivedInstruments.some((inst) => isUsedItem(inst));

          return (
            <div
              className="sbm-modal-overlay"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setSelectedProductDetail(null);
                }
              }}
            >
              <div
                className="sbm-modal-container sbm-po-detail-modal sbm-receiving-product-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="receiving-product-detail-title"
              >
                <div className="sbm-modal-header-dark">
                  <div>
                    <h2
                      id="receiving-product-detail-title"
                      className="sbm-modal-title-light"
                    >
                      {isSparePart ? 'Chi tiết linh kiện' : 'Chi tiết sản phẩm'}
                    </h2>
                    <p
                      className="sbm-modal-subtitle"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>Container: <b>{containerName}</b>
                      </span>
                      {isEntryUnexpected ? (
                        <span
                          className="sbm-badge sbm-badge-red"
                          style={{ fontSize: '11px', padding: '1px 8px' }}
                        >
                    Sản phẩm ngoài PO
                  </span>
                      ) : (
                        <span
                          className="sbm-badge sbm-badge-purple"
                          style={{ fontSize: '11px', padding: '1px 8px' }}
                        >
                    Sản phẩm trong PO
                  </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="sbm-modal-close-light"
                    onClick={() => setSelectedProductDetail(null)}
                    aria-label="Đóng"
                  >
                    <X size={22} />
                  </button>
                </div>
                <div className="sbm-modal-body">
                  <section className="sbm-detail-section">
                    <div className="sbm-detail-grid">
                      <div className="sbm-detail-field">
                        <span>Tên {isSparePart ? 'linh kiện' : 'sản phẩm'}</span>
                        <strong>
                          {isSparePart
                            ? sparePart?.partName ||
                              entry.instrumentName ||
                              product.instrumentName ||
                              product.modelName ||
                              '—'
                            : product.instrumentTypeName
                              ? `${product.instrumentTypeName} · Model ${product.modelName || product.instrumentName}`
                              : product.modelName ||
                                product.instrumentName ||
                                entry.instrumentName ||
                                '—'}
                        </strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Nguồn sản phẩm</span>
                        <strong>
                          {isEntryUnexpected ? (
                            <span className="sbm-badge sbm-badge-red">Ngoài PO</span>
                          ) : (
                            <span className="sbm-badge sbm-badge-green">Trong PO</span>
                          )}
                        </strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Số lượng thực nhận dòng này</span>
                        <strong
                          style={{
                            fontSize: '16px',
                            color: isEntryUnexpected ? '#dc2626' : '#1e293b',
                          }}
                        >
                          {entry.quantity || 0} {isSparePart ? sparePartUnit : 'cây'}
                        </strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Vị trí lưu kho</span>
                        <strong>
                          {entry.locationCode
                            ? `${entry.locationCode}${entry.locationName ? ` - ${entry.locationName}` : ''}`
                            : warehouseLocations.find(
                                  (item) => Number(item.locationId) === Number(entry.locationId),
                                )
                              ? `${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationCode}${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationName ? ` - ${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationName}` : ''}`
                              : '—'}
                        </strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Thời gian nhận</span>
                        <strong>{formatDate(entry.receivedAt)}</strong>
                      </div>
                      <div className="sbm-detail-field">
                        <span>Ghi chú</span>
                        <strong>{entry.notes || '—'}</strong>
                      </div>
                    </div>
                  </section>
                  {isSparePart ? (
                    <section className="sbm-detail-section">
                      <div className="sbm-detail-section-heading">
                        <h3
                          className="sbm-section-title"
                          style={{ color: '#0e7c66' }}
                        >Chi tiết linh kiện dòng này</h3>
                      </div>
                      <div className="sbm-detail-table-wrapper">
                        <table className="sbm-table">
                          <thead>
                            <tr>
                              <th>Mã linh kiện</th>
                              <th>Loại / Danh mục</th>
                              <th>Tên linh kiện</th>
                              <th>Đơn vị</th>
                              <th>Số lượng dòng này</th>
                              <th>Phân loại</th>
                              <th>Vị trí</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td data-label="Mã linh kiện">
                                <span className="sbm-id-badge">
                                  {product.sparePartCode ||
                                    batchItem?.sparePartCode ||
                                    sparePart?.partCode ||
                                    '—'}
                                </span>
                              </td>
                              <td data-label="Danh mục">
                                {sparePart?.category || product.sparePartCategory || 'Linh kiện'}
                              </td>
                              <td
                                data-label="Tên linh kiện"
                                className="sbm-text-bold"
                              >
                                {sparePart?.partName ||
                                  entry.instrumentName ||
                                  product.instrumentName ||
                                  '—'}
                              </td>
                              <td data-label="Đơn vị">{sparePartUnit}</td>
                              <td data-label="Số lượng">
                                <strong>
                                  {entry.quantity || 0} {sparePartUnit}
                                </strong>
                              </td>
                              <td data-label="Phân loại">
                                {isEntryUnexpected ? (
                                  <span className="sbm-badge sbm-badge-red">Ngoài PO</span>
                                ) : (
                                  <span className="sbm-badge sbm-badge-green">Trong PO</span>
                                )}
                              </td>
                              <td data-label="Vị trí">
                                {entry.locationCode
                                  ? `${entry.locationCode}${entry.locationName ? ` - ${entry.locationName}` : ''}`
                                  : warehouseLocations.find(
                                      (item) =>
                                        Number(item.locationId) === Number(entry.locationId),
                                    )?.locationCode || '—'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ) : (
                    <section className="sbm-detail-section">
                      <div className="sbm-detail-section-heading">
                        <h3 className="sbm-section-title">Danh sách nhạc cụ ({receivedInstruments.length || entry.quantity || 0} cây)</h3>
                        {isEntryUnexpected ? (
                          <span className="sbm-badge sbm-badge-red">Sản phẩm ngoài PO ({entry.quantity} cây)</span>
                        ) : (
                          <span className="sbm-badge sbm-badge-purple">Sản phẩm trong PO ({entry.quantity} cây)</span>
                        )}
                      </div>
                      <div className="sbm-detail-table-wrapper">
                        <table className="sbm-table">
                          <thead>
                            <tr>
                              <th style={{ width: '50px', textAlign: 'center' }}>STT</th>
                              <th>Model</th>
                              <th>Serial</th>
                              {isUsed && <th>Khả năng sửa chữa</th>}
                              <th>Năm SX</th>
                              <th>Xuất xứ</th>
                              <th>Vị trí</th>
                              <th>Phân loại</th>
                            </tr>
                          </thead>
                          <tbody>
                            {receivedInstruments.length > 0
                              ? receivedInstruments.map((item, index) => (
                                  <tr
                                    key={item.receivingInstrumentId || index}
                                    style={{
                                      background: isEntryUnexpected ? '#fff5f5' : undefined,
                                    }}
                                  >
                                    <td
                                      data-label="STT"
                                      style={{ textAlign: 'center' }}
                                    >
                                      {index + 1}
                                    </td>
                                    <td
                                      data-label="Model"
                                      className="sbm-text-bold"
                                    >
                                      {item.modelName || product.modelName || '—'}
                                    </td>
                                    <td data-label="Serial">
                                      <strong>{item.serialNumber || '—'}</strong>
                                    </td>
                                    {isUsed && (
                                      <td data-label="Khả năng sửa chữa">
                                        {item.isRepairable === false ? (
                                          <span
                                            className="sbm-badge sbm-badge-red"
                                            style={{ fontSize: '11px' }}
                                          >Không thể sửa chữa</span>
                                        ) : (
                                          <span
                                            className="sbm-badge sbm-badge-green"
                                            style={{ fontSize: '11px' }}
                                          >Có thể sửa chữa</span>
                                        )}
                                      </td>
                                    )}
                                    <td data-label="Năm sản xuất">{item.year || '—'}</td>
                                    <td data-label="Xuất xứ">{item.origin || '—'}</td>
                                    <td data-label="Vị trí">
                                      {item.locationCode ||
                                        entry.locationCode ||
                                        warehouseLocations.find(
                                          (loc) =>
                                            Number(loc.locationId) ===
                                            Number(item.locationId || entry.locationId),
                                        )?.locationCode ||
                                        '—'}
                                    </td>
                                    <td data-label="Phân loại">
                                      {isEntryUnexpected ? (
                                        <span
                                          className="sbm-badge sbm-badge-red"
                                          style={{ fontSize: '11px' }}
                                        >Ngoài PO</span>
                                      ) : (
                                        <span
                                          className="sbm-badge sbm-badge-green"
                                          style={{ fontSize: '11px' }}
                                        >Trong PO</span>
                                      )}
                                    </td>
                                  </tr>
                                ))
                              : Array.from({ length: entry.quantity || 1 }).map((_, index) => (
                                  <tr
                                    key={index}
                                    style={{
                                      background: isEntryUnexpected ? '#fff5f5' : undefined,
                                    }}
                                  >
                                    <td
                                      data-label="STT"
                                      style={{ textAlign: 'center' }}
                                    >
                                      {index + 1}
                                    </td>
                                    <td
                                      data-label="Model"
                                      className="sbm-text-bold"
                                    >
                                      {product.modelName || '—'}
                                    </td>
                                    <td data-label="Serial">—</td>
                                    {isUsed && <td data-label="Khả năng sửa chữa">—</td>}
                                    <td data-label="Năm sản xuất">—</td>
                                    <td data-label="Xuất xứ">—</td>
                                    <td data-label="Vị trí">
                                      {entry.locationCode ||
                                        warehouseLocations.find(
                                          (loc) =>
                                            Number(loc.locationId) === Number(entry.locationId),
                                        )?.locationCode ||
                                        '—'}
                                    </td>
                                    <td data-label="Phân loại">
                                      {isEntryUnexpected ? (
                                        <span
                                          className="sbm-badge sbm-badge-red"
                                          style={{ fontSize: '11px' }}
                                        >Ngoài PO</span>
                                      ) : (
                                        <span
                                          className="sbm-badge sbm-badge-green"
                                          style={{ fontSize: '11px' }}
                                        >Trong PO</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}
                </div>
                <div className="sbm-modal-footer">
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    onClick={() => setSelectedProductDetail(null)}
                  >Đóng</button>
                </div>
              </div>
            </div>
          );
        })()}
      {showDiscrepancy && (
        <div className="sbm-modal-overlay">
          <form
            className="sbm-modal-container sbm-small-dialog"
            onSubmit={reportDiscrepancy}
          >
            <div className="sbm-modal-header-dark">
              <div>
                <h2 className="sbm-modal-title-light">Báo cáo sai lệch</h2>
                <p className="sbm-modal-subtitle">{detail?.receivingCode}</p>
              </div>
              <button
                type="button"
                className="sbm-modal-close-light"
                onClick={() => setShowDiscrepancy(false)}
              >
                <X size={22} />
              </button>
            </div>
            <div className="sbm-modal-body">
              <label className="sbm-form-group">
                <span>Ghi chú sai lệch</span>
                <textarea
                  className="sbm-input sbm-discrepancy-textarea"
                  rows="8"
                  required
                  value={discrepancyNotes}
                  onChange={(event) => setDiscrepancyNotes(event.target.value)}
                />
              </label>
            </div>
            <div className="sbm-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setShowDiscrepancy(false)}
              >Hủy</button>
              <button
                className="sbm-btn sbm-btn-danger"
                disabled={loading}
              >Gửi Chủ doanh nghiệp</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
