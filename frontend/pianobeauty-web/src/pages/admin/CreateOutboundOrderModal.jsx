import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileText,
  Filter,
  Eye,
  Info,
  MapPin,
  Mail,
  Building,
  Truck,
  Music,
  PackageOpen,
  Plus,
  Phone,
  Search,
  Send,
  Sparkles,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { businessGet, money } from '../../api/businessService';
import {
  brandService,
  instrumentModelService,
  warehouseLocationService,
} from '../../api/masterDataService';
import outboundOrderService from '../../api/outboundOrderService';
import { releaseAfterReload, trackSelection } from '../../api/outboundSelectionSession';
import accessoryService from '../../api/accessoryService';
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authService';
import { notificationService } from '../../services/notificationService';
import { normalizeVietnamPhone } from '../../services/phoneValidation';
import MobileDatePicker from '../../components/common/MobileDatePicker';
import MobileSelect from '../../components/common/MobileSelect';
import DeliveryAddressPicker from '../../components/common/DeliveryAddressPicker';
import './CreateOutboundOrderModal.css';

const MOBILE_HANDOVER_VIEWPORT = '(max-width: 760px)';
const previousSelectionReleased = releaseAfterReload(outboundOrderService.releaseSelection);

function HandoverInfoSection({ id, title, icon: Icon, collapsed, onToggle, onReveal, children }) {
  const isCollapsed = collapsed;
  return (
    <section
      className={`handover-section-card ${isCollapsed ? 'is-collapsed' : ''}`}
      aria-labelledby={`${id}-title`}
      onInvalidCapture={() => {
        // Reveal required fields before the browser focuses an invalid control.
        if (isCollapsed) {
          flushSync(onReveal);
        }
      }}
    >
      <div className="handover-section-header">
        <Icon
          size={16}
          aria-hidden="true"
        />
        <span id={`${id}-title`}>{title}</span>
        <button
          type="button"
          className="handover-section-toggle"
          onClick={onToggle}
          aria-expanded={!isCollapsed}
          aria-controls={`${id}-content`}
          aria-label={`${isCollapsed ? 'Mở rộng' : 'Thu gọn'} ${title.toLowerCase()}`}
        >
          {isCollapsed ? 'Mở rộng' : 'Thu gọn'}
          <ChevronDown
            size={16}
            className={isCollapsed ? '' : 'is-expanded'}
            aria-hidden="true"
          />
        </button>
      </div>
      <div
        id={`${id}-content`}
        className="handover-section-content"
        hidden={isCollapsed}
      >
        {children}
      </div>
    </section>
  );
}

function AccessorySelect({ id, accessories, selectedIds, onToggle }) {
  const [query, setQuery] = useState('');
  const detailsRef = useRef(null);
  useEffect(() => {
    const closeOutside = (event) => {
      const details = detailsRef.current;
      if (details?.open && !details.contains(event.target)) {
        details.open = false;
      }
    };
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, []);
  const keyword = query.trim().toLocaleLowerCase('vi');
  const filteredAccessories = accessories.filter((accessory) =>
    [accessory.accessoryName, accessory.accessoryCode, accessory.category, accessory.brand].some(
      (value) =>
        String(value || '')
          .toLocaleLowerCase('vi')
          .includes(keyword),
    ),
  );

  return (
    <details
      ref={detailsRef}
      className="handover-accessory-combobox"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && detailsRef.current?.open) {
          event.stopPropagation();
          detailsRef.current.open = false;
          detailsRef.current.querySelector('summary')?.focus();
        }
      }}
    >
      <summary
        id={id}
        className="handover-accessory-combobox-trigger"
      >
        <span>+ Chọn phụ kiện cho cây đàn này</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
        />
      </summary>
      <div className="handover-accessory-combobox-menu">
        <div className="handover-accessory-combobox-search">
          <Search
            size={14}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            placeholder="Tìm tên hoặc mã phụ kiện..."
            aria-label="Tìm phụ kiện"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="handover-accessory-combobox-options">
          {filteredAccessories.map((accessory) => {
            const selected = selectedIds.has(Number(accessory.accessoryId));
            const remaining = Number(accessory.stockQuantity || 0);
            return (
              <label
                key={accessory.accessoryId}
                className="handover-accessory-combobox-option"
              >
                <input
                  type="checkbox"
                  checked={selected}
                  disabled={!selected && remaining <= 0}
                  onChange={() => onToggle(accessory.accessoryId, selected)}
                />
                <span>{accessory.accessoryName}</span>
                <small>Còn {remaining} {accessory.unit || 'cái'}
                </small>
              </label>
            );
          })}
          {filteredAccessories.length === 0 && (
            <div className="handover-accessory-combobox-empty">Không tìm thấy phụ kiện phù hợp</div>
          )}
        </div>
      </div>
    </details>
  );
}

const EMPTY_DELIVERY_INFO = {
  carrierName: '',
  taxOrCccd: '',
  companyName: '',
  recipientEmail: '',
  deliveryNotes: '',
  latitude: null,
  longitude: null,
  geocodedAddress: null,
  addressDetails: null,
};
const EMPTY_PAYMENT_DETAILS = {
  customerBankAccountNumber: '',
  customerBankName: '',
  paymentMethod: 'Cash',
  taxRate: '',
  discountRate: '',
};
const PAYMENT_METHOD_OPTIONS = [
  { value: 'Cash', label: 'Tiền mặt' },
  { value: 'BankTransfer', label: 'Chuyển khoản' },
];
const parsePercentage = (value) => {
  const normalized = String(value).trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const percentage = Number(normalized);
  return percentage <= 100 ? percentage : null;
};
const localToday = () => {
  const value = new Date();
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const parseAccessoryAvailableQuantity = (notes, fallback) => {
  const match = String(notes || '').match(/^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]/i);
  return match ? Number(match[1]) : Number(fallback || 0);
};
const ACCESSORY_INSTRUMENT_MARKER = /\[ATTACHED_TO_INSTRUMENT:(\d+)\]/i;
const attachedInstrumentIdFromNotes = (notes) =>
  Number(String(notes || '').match(ACCESSORY_INSTRUMENT_MARKER)?.[1]) || null;
const accessoryNotesWithInstrument = (notes, instrumentId) => {
  const cleanNotes = String(notes || '')
    .replace(ACCESSORY_INSTRUMENT_MARKER, '')
    .trim();
  const inspection = cleanNotes.match(
    /^\[OUTBOUND_PICKING:status=(?:pass|missing);available=\d+\]/i,
  )?.[0];
  const remainingNotes = inspection ? cleanNotes.slice(inspection.length).trim() : cleanNotes;
  return [inspection, `[ATTACHED_TO_INSTRUMENT:${instrumentId}]`, remainingNotes]
    .filter(Boolean)
    .join('\n');
};
const accessorySelectionKey = (accessoryId, instrumentId) =>
  `${Number(instrumentId)}:${Number(accessoryId)}`;

export default function CreateOutboundOrderModal({
  isOpen,
  onClose,
  onSuccess,
  initialOutboundOrder = null,
}) {
  const editingOutboundOrderId =
    initialOutboundOrder?.outboundOrderId || initialOutboundOrder?.orderHandoverId;
  const isEditing = Boolean(editingOutboundOrderId);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [salesChannel, setSalesChannel] = useState('Retail');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState({ ...EMPTY_DELIVERY_INFO });
  const [paymentDetails, setPaymentDetails] = useState({ ...EMPTY_PAYMENT_DETAILS });
  const updatePaymentField = (field, value) =>
    setPaymentDetails((previous) => ({ ...previous, [field]: value }));
  const updateDeliveryField = (field, value) =>
    setDeliveryInfo((previous) => ({ ...previous, [field]: value }));
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_HANDOVER_VIEWPORT).matches,
  );
  const [customerCollapsed, setCustomerCollapsed] = useState(false);
  const [deliveryCollapsed, setDeliveryCollapsed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_HANDOVER_VIEWPORT);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const [stockInstruments, setStockInstruments] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
  const [locations, setLocations] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [pickerType, setPickerType] = useState('INSTRUMENT');

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [pickerPage, setPickerPage] = useState(1);
  const [selectedPage, setSelectedPage] = useState(1);
  const PICKER_PAGE_SIZE = 10;

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [accessoryNotice, setAccessoryNotice] = useState('');

  // Map of instrumentId -> { instrument, salePrice, notes }
  const [selectedItems, setSelectedItems] = useState(new Map());
  const selectionSession = useRef(null);
  const pendingSelection = useRef(null);
  const [selectionBusy, setSelectionBusy] = useState(false);
  const [heldByOthers, setHeldByOthers] = useState(new Set());
  const [unavailableItems, setUnavailableItems] = useState(new Set());
  const [selectedAccessories, setSelectedAccessories] = useState(new Map());
  const phoneValidationError =
    customerPhone.length > 0 && !normalizeVietnamPhone(customerPhone)
      ? 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.'
      : '';

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    setAccessoryNotice('');
    setSelectedPage(1);
    setSelectedItems(new Map());
    setSelectedAccessories(new Map());
    setPickerType('INSTRUMENT');
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setSalesChannel('Retail');
    setExpectedDeliveryDate('');
    setNotes('');
    setDeliveryInfo({ ...EMPTY_DELIVERY_INFO });
    setPaymentDetails({ ...EMPTY_PAYMENT_DETAILS });
    setSearch('');
    setConditionFilter('all');
    setBrandFilter('all');
    setPickerPage(1);
    setCustomerCollapsed(false);
    setDeliveryCollapsed(false);
    setPreviewOpen(false);

    Promise.all([
      businessGet('business-inventory/instrument-groups')
        .then((groups) =>
          (groups || []).flatMap((g) =>
            (g.instruments || []).map((i) => ({
              ...i,
              condition: g.condition,
              modelId: g.modelId,
              receivedDate: i.receivedAt,
              sellingPrice: i.sellingPrice ?? g.sellingPrice ?? null,
            })),
          ),
        )
        .catch(() => []),
      instrumentModelService.getAll().catch(() => []),
      brandService.getAll().catch(() => []),
      warehouseLocationService.getAll().catch(() => []),
      accessoryService.getAll().catch(() => []),
      isEditing ? outboundOrderService.getById(editingOutboundOrderId) : Promise.resolve(null),
    ])
      .then(async ([insts, modelList, brandList, locList, accessoryList, handoverDetail]) => {
        if (!active) {
          return;
        }
        const modelsArr = Array.isArray(modelList) ? modelList : modelList?.items || [];
        const brandsArr = Array.isArray(brandList) ? brandList : brandList?.items || [];
        const locsArr = Array.isArray(locList) ? locList : locList?.items || [];

        setModels(modelsArr);
        setBrands(brandsArr);
        setLocations(locsArr);
        const allAccessories = Array.isArray(accessoryList)
          ? accessoryList
          : accessoryList?.items || [];

        // Filter available stock instruments
        const available = (insts || []).filter((item) => {
          const st = String(item.status || '')
            .trim()
            .toLowerCase();
          const excluded = [
            'sold',
            'đã bán',
            'scrapped',
            'đã thanh lý',
            'reserved',
            'chờ xuất',
            'dispatching',
            'đang xuất',
            'pendinginspection',
            'chờ kiểm định',
            'under-repair',
            'under_repair',
            'đang sửa chữa',
            'in-repair',
            'in_repair',
          ];
          return item.locationId != null && item.sellingPrice != null && !excluded.includes(st);
        });

        // Deduplicate by instrumentId
        const seen = new Set();
        const deduped = available.filter((item) => {
          const instrumentId = Number(item?.instrumentId);
          if (!Number.isInteger(instrumentId) || instrumentId <= 0 || seen.has(instrumentId)) {
            return false;
          }
          const st = String(item.status || '')
            .trim()
            .toLowerCase();
          if (
            ['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(st)
          ) {
            return false;
          }
          seen.add(instrumentId);
          return true;
        });

        if (handoverDetail) {
          const outboundDetail = handoverDetail;
          const outboundByInstrument = new Map(
            (outboundDetail?.items || []).map((item) => [
              Number(item.instrumentId),
              String(item.status || '').toLowerCase(),
            ]),
          );
          const activeHandoverItems = [
            ...(handoverDetail.items || []),
            ...(handoverDetail.accessories || []).map((item) => ({
              ...item,
              itemType: 'ACCESSORY',
            })),
          ]
            .filter(
              (item) =>
                !item.removedFromHandover &&
                !String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]'),
            )
            .filter(
              (item) =>
                !item.instrumentId ||
                !['missing', 'lost'].includes(outboundByInstrument.get(Number(item.instrumentId))),
            )
            .map((item) =>
              item.accessoryId &&
              /^\[OUTBOUND_PICKING:status=missing;/i.test(String(item.notes || ''))
                ? { ...item, quantity: parseAccessoryAvailableQuantity(item.notes, item.quantity) }
                : item,
            )
            .filter((item) => !item.accessoryId || Number(item.quantity) > 0);
          setCustomerName(handoverDetail.customerName || '');
          setCustomerPhone(handoverDetail.customerPhone || '');
          setDeliveryAddress(handoverDetail.deliveryAddress || '');
          setSalesChannel(handoverDetail.salesChannel || 'Retail');
          setExpectedDeliveryDate(handoverDetail.expectedDeliveryDate?.slice(0, 10) || '');
          setNotes(handoverDetail.notes || '');
          setDeliveryInfo({ ...EMPTY_DELIVERY_INFO, ...handoverDetail.deliveryInfo });
          setPaymentDetails({
            ...EMPTY_PAYMENT_DETAILS,
            ...handoverDetail.paymentDetails,
            customerBankAccountNumber:
              handoverDetail.paymentDetails?.customerBankAccountNumber || '',
            customerBankName: handoverDetail.paymentDetails?.customerBankName || '',
            paymentMethod: handoverDetail.paymentDetails?.paymentMethod || 'Cash',
            taxRate:
              handoverDetail.paymentDetails?.taxRate == null
                ? ''
                : String(handoverDetail.paymentDetails.taxRate),
            discountRate:
              handoverDetail.paymentDetails?.discountRate == null
                ? ''
                : String(handoverDetail.paymentDetails.discountRate),
          });

          const instrumentSelections = new Map();
          const currentInstruments = [];
          activeHandoverItems
            .filter((item) => item.instrumentId)
            .forEach((item) => {
              const fromInventory = (insts || []).find(
                (inst) => Number(inst.instrumentId) === Number(item.instrumentId),
              );
              const instrument = fromInventory
                ? {
                    ...fromInventory,
                    sellingPrice: fromInventory.sellingPrice ?? item.salePrice ?? null,
                  }
                : {
                    instrumentId: item.instrumentId,
                    inventoryNumber: item.inventoryNumber,
                    serialNumber: item.serialNumber,
                    condition: item.condition,
                    status: item.instrumentStatus,
                    locationName: item.locationName,
                    modelName: item.modelName,
                    brandName: item.brandName,
                    sellingPrice: item.salePrice ?? null,
                  };
              currentInstruments.push(instrument);
              instrumentSelections.set(Number(item.instrumentId), {
                instrument,
                salePrice: Number(item.salePrice) || 0,
                notes: item.notes || '',
              });
            });
          setStockInstruments(
            [...currentInstruments, ...deduped].filter(
              (item, index, list) =>
                list.findIndex(
                  (candidate) => Number(candidate.instrumentId) === Number(item.instrumentId),
                ) === index,
            ),
          );
          setSelectedItems(instrumentSelections);

          const quantities = new Map();
          activeHandoverItems
            .filter((item) => item.accessoryId)
            .forEach((item) =>
              quantities.set(
                Number(item.accessoryId),
                Number(quantities.get(Number(item.accessoryId)) || 0) + Number(item.quantity),
              ),
            );
          const editableAccessories = allAccessories.map((accessory) => ({
            ...accessory,
            stockQuantity:
              Number(accessory.stockQuantity || 0) +
              Number(quantities.get(Number(accessory.accessoryId)) || 0),
          }));
          const accessorySelections = new Map();
          const firstInstrumentId = instrumentSelections.keys().next().value || null;
          let removedAccessoryCount = 0;
          activeHandoverItems
            .filter((item) => item.accessoryId)
            .forEach((item) => {
              const accessory = editableAccessories.find(
                (entry) => Number(entry.accessoryId) === Number(item.accessoryId),
              ) || {
                accessoryId: item.accessoryId,
                accessoryCode: item.accessoryCode,
                accessoryName: item.accessoryName,
                unit: item.unit,
                stockQuantity: Number(item.quantity),
              };
              const originalInstrumentId = attachedInstrumentIdFromNotes(item.notes);
              if (originalInstrumentId && !instrumentSelections.has(originalInstrumentId)) {
                removedAccessoryCount += Number(item.quantity);
                return;
              }
              const attachedInstrumentId = originalInstrumentId || firstInstrumentId;
              const selectionKey = accessorySelectionKey(item.accessoryId, attachedInstrumentId);
              accessorySelections.set(selectionKey, {
                accessory,
                quantity:
                  Number(accessorySelections.get(selectionKey)?.quantity || 0) +
                  Number(item.quantity),
                salePrice: Number(item.salePrice) || 0,
                notes: item.notes || '',
                attachedInstrumentId,
              });
            });
          setAccessories(editableAccessories);
          setSelectedAccessories(accessorySelections);
          if (removedAccessoryCount > 0) {
            setAccessoryNotice(
              `${removedAccessoryCount} phụ kiện đi kèm đàn không còn trong đơn sẽ được hoàn về kho khi lưu thay đổi.`,
            );
          }
        } else {
          setStockInstruments(deduped);
          setAccessories(allAccessories);
        }
      })
      .catch((err) => {
        if (active) {
          setError(apiErrorMessage(err, 'Không thể tải danh sách đàn trong kho.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, isEditing, editingOutboundOrderId]);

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

  const isLostInstrument = (instrument) => {
    const status = String(instrument?.status || instrument?.instrumentStatus || '')
      .trim()
      .toLowerCase();
    return status === 'lost' || status === 'bị mất';
  };

  const isUnrepairableInstrument = (instrument) => {
    const condition = String(instrument?.condition || '')
      .trim()
      .toLowerCase();
    const status = String(instrument?.status || instrument?.instrumentStatus || '')
      .trim()
      .toLowerCase();
    return (
      condition === 'unrepairable' ||
      condition === 'không thể sửa chữa' ||
      [
        'pendingdisposal',
        'pendingdisposaltransfer',
        'chờ thanh lý',
        'chờ điều chuyển thanh lý',
      ].includes(status)
    );
  };

  const instrumentConditionTag = (instrument) =>
    isUnrepairableInstrument(instrument)
      ? { label: 'Không thể sửa chữa', className: 'unrepairable' }
      : conditionTag(instrument?.condition);

  const getLocationDisplay = (item) => {
    const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
    return loc?.locationName || item.locationName || 'Chưa xếp ô kệ';
  };

  const getBrandName = (modelId) => {
    const model = models.find((m) => Number(m.modelId) === Number(modelId));
    if (model?.brandName) {
      return model.brandName;
    }
    const brand = brands.find((b) => Number(b.brandId) === Number(model?.brandId));
    return brand?.brandName || '';
  };

  // Filter counters
  const counts = useMemo(() => {
    let countNew = 0;
    let countRepaired = 0;
    let countUsed = 0;
    let countUnrepairable = 0;

    stockInstruments.forEach((i) => {
      const cond = isLostInstrument(i) ? 'unrepairable' : instrumentConditionTag(i).className;
      if (cond === 'new') {
        countNew += 1;
      } else if (cond === 'repaired') {
        countRepaired += 1;
      } else if (cond === 'unrepairable') {
        countUnrepairable += 1;
      } else {
        countUsed += 1;
      }
    });

    return {
      all: stockInstruments.length,
      new: countNew,
      repaired: countRepaired,
      used: countUsed,
      unrepairable: countUnrepairable,
    };
  }, [stockInstruments]);

  const filteredInstruments = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return stockInstruments.filter((item) => {
      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
      const brand = getBrandName(item.modelId);
      const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
      const cond = instrumentConditionTag(item);
      const filterCondition = isLostInstrument(item) ? 'unrepairable' : cond.className;

      // Filter by condition
      if (conditionFilter !== 'all' && filterCondition !== conditionFilter) {
        return false;
      }

      // Filter by brand
      if (
        brandFilter !== 'all' &&
        String(brand || '').toLowerCase() !== brandFilter.toLowerCase()
      ) {
        return false;
      }

      // Filter by keyword search
      if (!kw) {
        return true;
      }
      return [
        item.serialNumber,
        item.inventoryNumber,
        item.condition,
        cond.label,
        model?.modelName,
        brand,
        loc?.locationCode,
        loc?.locationName,
      ].some((val) =>
        String(val || '')
          .toLowerCase()
          .includes(kw),
      );
    });
  }, [stockInstruments, models, brands, locations, search, conditionFilter, brandFilter]);

  useEffect(() => {
    if (!isOpen || isEditing) {
      return;
    }
    const session = globalThis.crypto.randomUUID();
    const stopTracking = trackSelection(session, outboundOrderService.releaseOnExit);
    selectionSession.current = session;
    setHeldByOthers(new Set());
    setUnavailableItems(new Set());
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) {
        return;
      }
      refreshing = true;
      try {
        await previousSelectionReleased;
        if (selectionSession.current !== session) {
          return;
        }
        const ids = await outboundOrderService.refreshSelection(session);
        if (selectionSession.current === session) {
          setHeldByOthers(new Set(ids));
        }
      } catch {
        // The next refresh retries; the server still checks every selection.
      } finally {
        refreshing = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => {
      window.clearInterval(timer);
      stopTracking();
      selectionSession.current = null;
      pendingSelection.current = null;
      setSelectionBusy(false);
      void outboundOrderService.releaseSelection(session).catch(() => {});
    };
  }, [isOpen, isEditing]);

  const toggleSelect = async (instrument) => {
    const id = instrument.instrumentId;
    const removing = selectedItems.has(id);
    if (
      submitting ||
      pendingSelection.current ||
      isLostInstrument(instrument) ||
      (!removing && (heldByOthers.has(id) || unavailableItems.has(id)))
    ) {
      return;
    }
    const session = selectionSession.current;
    if (session) {
      pendingSelection.current = session;
      setSelectionBusy(true);
      try {
        if (removing) {
          await outboundOrderService.releaseSelection(session, id);
        } else {
          await outboundOrderService.holdInstrument(session, id);
        }
        if (selectionSession.current !== session) {
          if (!removing) {
            void outboundOrderService.releaseSelection(session, id).catch(() => {});
          }
          return;
        }
        setError('');
      } catch (error) {
        if (selectionSession.current !== session) {
          return;
        }
        const status = error.response?.status;
        if (status === 409) {
          setHeldByOthers((previous) => new Set([...previous, id]));
        }
        if (status === 422) {
          setUnavailableItems((previous) => new Set([...previous, id]));
        }
        setError(
          error.response?.data?.error?.message || 'Không thể cập nhật giữ chỗ. Vui lòng thử lại.',
        );
        return;
      } finally {
        if (pendingSelection.current === session) {
          pendingSelection.current = null;
          setSelectionBusy(false);
        }
      }
    }
    setSelectedItems((prev) => {
      const next = new Map(prev);
      if (next.has(instrument.instrumentId)) {
        next.delete(instrument.instrumentId);
      } else {
        next.set(instrument.instrumentId, {
          instrument,
          salePrice: Number(instrument.sellingPrice) || 0,
          notes: '',
        });
      }
      return next;
    });
    if (removing) {
      setSelectedAccessories((previous) => {
        const next = new Map(previous);
        for (const [selectionKey, entry] of [...next]) {
          if (Number(entry.attachedInstrumentId) !== Number(id)) {
            continue;
          }
          next.delete(selectionKey);
        }
        return next;
      });
    }
  };

  const selectedList = useMemo(() => Array.from(selectedItems.values()), [selectedItems]);
  const selectedTotalPages = Math.max(1, Math.ceil(selectedList.length / 5));
  const currentSelectedPage = Math.min(selectedPage, selectedTotalPages);
  const pagedSelectedList = selectedList.slice(
    (currentSelectedPage - 1) * 5,
    currentSelectedPage * 5,
  );
  useEffect(() => {
    if (selectedPage > selectedTotalPages) {
      setSelectedPage(selectedTotalPages);
    }
  }, [selectedPage, selectedTotalPages]);
  const selectedAccessoryList = useMemo(
    () => Array.from(selectedAccessories.values()),
    [selectedAccessories],
  );
  const accessoriesWithRemainingStock = useMemo(
    () =>
      accessories.map((accessory) => {
        const selectedQuantity = selectedAccessoryList
          .filter((entry) => Number(entry.accessory.accessoryId) === Number(accessory.accessoryId))
          .reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
        return {
          ...accessory,
          stockQuantity: Math.max(0, Number(accessory.stockQuantity || 0) - selectedQuantity),
        };
      }),
    [accessories, selectedAccessoryList],
  );
  useEffect(() => {
    if (selectedList.length === 0 && pickerType === 'ACCESSORY') {
      setPickerType('INSTRUMENT');
    }
  }, [selectedList.length, pickerType]);
  const invalidAccessorySelections = useMemo(
    () =>
      selectedAccessoryList.filter((item) => {
        const quantity = Number(item.quantity);
        const stockQuantity = Number(item.accessory.stockQuantity || 0);
        const totalSelected = selectedAccessoryList
          .filter(
            (candidate) =>
              Number(candidate.accessory.accessoryId) === Number(item.accessory.accessoryId),
          )
          .reduce((sum, candidate) => sum + Number(candidate.quantity || 0), 0);
        return !Number.isInteger(quantity) || quantity <= 0 || totalSelected > stockQuantity;
      }),
    [selectedAccessoryList],
  );
  const hasInvalidAccessoryQuantity = invalidAccessorySelections.length > 0;
  const filteredAccessories = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    if (!keyword) {
      return accessories;
    }
    return accessories.filter((item) =>
      [item.accessoryName, item.accessoryCode, item.category, item.brand].some((value) =>
        String(value || '')
          .toLocaleLowerCase('vi')
          .includes(keyword),
      ),
    );
  }, [accessories, search]);
  const pickerTotalItems =
    pickerType === 'ACCESSORY' ? filteredAccessories.length : filteredInstruments.length;
  const pickerTotalPages = Math.max(1, Math.ceil(pickerTotalItems / PICKER_PAGE_SIZE));
  const pagedInstruments = useMemo(
    () =>
      filteredInstruments.slice((pickerPage - 1) * PICKER_PAGE_SIZE, pickerPage * PICKER_PAGE_SIZE),
    [filteredInstruments, pickerPage, PICKER_PAGE_SIZE],
  );
  const pagedAccessories = useMemo(
    () =>
      filteredAccessories.slice((pickerPage - 1) * PICKER_PAGE_SIZE, pickerPage * PICKER_PAGE_SIZE),
    [filteredAccessories, pickerPage, PICKER_PAGE_SIZE],
  );
  useEffect(() => {
    setPickerPage(1);
  }, [pickerType, search, conditionFilter, brandFilter]);
  useEffect(() => {
    if (pickerPage > pickerTotalPages) {
      setPickerPage(pickerTotalPages);
    }
  }, [pickerPage, pickerTotalPages]);
  const toggleAccessory = (accessory) =>
    setSelectedAccessories((previous) => {
      const next = new Map(previous);
      const existingKey = [...next].find(
        ([, entry]) => Number(entry.accessory.accessoryId) === Number(accessory.accessoryId),
      )?.[0];
      if (existingKey) {
        next.delete(existingKey);
      } else {
        const attachedInstrumentId = Number(selectedList[0]?.instrument?.instrumentId);
        if (!attachedInstrumentId) {
          return previous;
        }
        next.set(accessorySelectionKey(accessory.accessoryId, attachedInstrumentId), {
          accessory,
          quantity: 1,
          salePrice: Number(accessory.unitPrice || accessory.purchasePrice || 0),
          notes: '',
          attachedInstrumentId,
        });
      }
      return next;
    });
  const updateAccessorySelection = (selectionKey, patch) =>
    setSelectedAccessories((previous) => {
      const next = new Map(previous);
      const current = next.get(selectionKey);
      if (!current) {
        return previous;
      }
      const updated = { ...current, ...patch };
      const updatedKey = accessorySelectionKey(
        current.accessory.accessoryId,
        updated.attachedInstrumentId,
      );
      if (updatedKey !== selectionKey) {
        next.delete(selectionKey);
        const existing = next.get(updatedKey);
        next.set(
          updatedKey,
          existing
            ? { ...existing, quantity: Number(existing.quantity) + Number(updated.quantity) }
            : updated,
        );
      } else {
        next.set(selectionKey, updated);
      }
      return next;
    });
  const removeAccessoryFromInstrument = (accessoryId, instrumentId) =>
    setSelectedAccessories((previous) => {
      const next = new Map(previous);
      next.delete(accessorySelectionKey(accessoryId, instrumentId));
      return next;
    });
  const addAccessoryToInstrument = (accessoryId, instrumentId) => {
    const accessory = accessories.find((item) => Number(item.accessoryId) === Number(accessoryId));
    if (!accessory || Number(accessory.stockQuantity || 0) <= 0) {
      return;
    }
    setSelectedAccessories((previous) => {
      const next = new Map(previous);
      const selectionKey = accessorySelectionKey(accessory.accessoryId, instrumentId);
      const selectedQuantity = [...next.values()]
        .filter((entry) => Number(entry.accessory.accessoryId) === Number(accessory.accessoryId))
        .reduce((sum, entry) => sum + Number(entry.quantity || 0), 0);
      if (!next.has(selectionKey) && selectedQuantity < Number(accessory.stockQuantity || 0)) {
        next.set(selectionKey, {
          accessory,
          quantity: 1,
          salePrice: Number(accessory.unitPrice || accessory.purchasePrice || 0),
          notes: '',
          attachedInstrumentId: Number(instrumentId),
        });
      }
      return next;
    });
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || pendingSelection.current) {
      return;
    }

    if (!customerName.trim()) {
      setCustomerCollapsed(false);
      return setError('Vui lòng nhập họ và tên khách hàng.');
    }
    if (!customerPhone.trim()) {
      setCustomerCollapsed(false);
      return setError('Vui lòng nhập số điện thoại khách hàng.');
    }
    const normalizedCustomerPhone = normalizeVietnamPhone(customerPhone);
    if (!normalizedCustomerPhone) {
      setCustomerCollapsed(false);
      return setError(
        'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số, bắt đầu bằng 0 (ví dụ: 0912345678).',
      );
    }
    if (!deliveryAddress.trim()) {
      setDeliveryCollapsed(false);
      return setError('Vui lòng nhập địa chỉ giao hàng.');
    }
    if (expectedDeliveryDate && expectedDeliveryDate < localToday()) {
      setDeliveryCollapsed(false);
      return setError('Ngày hẹn giao dự kiến không được là ngày trong quá khứ.');
    }
    if (!PAYMENT_METHOD_OPTIONS.some((option) => option.value === paymentDetails.paymentMethod)) {
      setDeliveryCollapsed(false);
      return setError('Vui lòng chọn phương thức thanh toán.');
    }
    const taxRate = parsePercentage(paymentDetails.taxRate);
    if (taxRate === null) {
      setDeliveryCollapsed(false);
      return setError('Thuế suất là bắt buộc, từ 0 đến 100%, có tối đa 2 chữ số thập phân.');
    }
    const discountRate = parsePercentage(paymentDetails.discountRate);
    if (String(paymentDetails.discountRate).trim() && discountRate === null) {
      setDeliveryCollapsed(false);
      return setError('Tỷ lệ chiết khấu phải từ 0 đến 100%, có tối đa 2 chữ số thập phân.');
    }
    if (selectedList.length === 0 && selectedAccessoryList.length === 0) {
      return setError('Đơn xuất hàng phải có ít nhất 1 sản phẩm.');
    }
    if (selectedAccessoryList.length > 0 && selectedList.length === 0) {
      return setError('Vui lòng chọn ít nhất một cây đàn trước khi thêm phụ kiện đi kèm.');
    }
    if (
      selectedAccessoryList.some((item) => !selectedItems.has(Number(item.attachedInstrumentId)))
    ) {
      return setError('Vui lòng chọn cây đàn đi kèm cho tất cả phụ kiện.');
    }
    if (
      selectedList.some(
        (item) =>
          !Number.isInteger(Number(item.instrument?.instrumentId)) ||
          Number(item.instrument.instrumentId) <= 0,
      )
    ) {
      return setError(
        'Dữ liệu đàn không hợp lệ. Vui lòng đóng biểu mẫu, mở lại và chọn đàn lần nữa.',
      );
    }
    if (hasInvalidAccessoryQuantity) {
      return setError(
        'Số lượng phụ kiện phải là số nguyên lớn hơn 0 và không vượt quá tồn kho đang có.',
      );
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: normalizedCustomerPhone,
        deliveryAddress: deliveryAddress.trim() || null,
        deliveryInfo: Object.fromEntries(
          Object.entries(deliveryInfo).map(([key, value]) => [
            key,
            typeof value === 'string' ? value.trim() : value,
          ]),
        ),
        paymentDetails: {
          customerBankAccountNumber: paymentDetails.customerBankAccountNumber.trim(),
          customerBankName: paymentDetails.customerBankName.trim(),
          paymentMethod: paymentDetails.paymentMethod,
          taxRate,
          discountRate,
        },
        salesChannel: salesChannel.trim() || 'Retail',
        expectedDeliveryDate: expectedDeliveryDate
          ? new Date(expectedDeliveryDate).toISOString()
          : null,
        notes: notes.trim() || null,
        items: [
          ...selectedList.map((item) => ({
            instrumentId: Number(item.instrument.instrumentId),
            quantity: 1,
            salePrice: item.salePrice ? Number(item.salePrice) : null,
            notes: item.notes || null,
          })),
          ...selectedAccessoryList.map((item) => ({
            accessoryId: item.accessory.accessoryId,
            quantity: Number(item.quantity),
            salePrice: Number(item.salePrice) || 0,
            notes: accessoryNotesWithInstrument(item.notes, item.attachedInstrumentId),
          })),
        ],
      };

      const result = isEditing
        ? await outboundOrderService.update(editingOutboundOrderId, {
            orderCode:
              initialOutboundOrder?.outboundOrderCode || initialOutboundOrder?.handoverCode,
            expectedDeliveryDate: payload.expectedDeliveryDate,
            status:
              initialOutboundOrder?.outboundStatus ||
              {
                PENDING: 'PendingReview',
                WAITING_PICKING: 'Assigned',
                OUTBOUND_CREATED: 'Assigned',
                PICKING: 'Picking',
                INSPECTED: 'Inspected',
                PENDING_DISPATCH: 'PendingDispatch',
                CANCELLED: 'Cancelled',
                COMPLETED: 'Completed',
              }[initialOutboundOrder?.status] ||
              initialOutboundOrder?.status ||
              'PendingReview',
            assignedTo: initialOutboundOrder?.assignedTo || null,
            instrumentIds: payload.items
              .filter((item) => item.instrumentId)
              .map((item) => item.instrumentId),
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            deliveryAddress: payload.deliveryAddress,
            deliveryInfo: payload.deliveryInfo,
            paymentDetails: payload.paymentDetails,
            notes: payload.notes,
            accessories: payload.items
              .filter((item) => item.accessoryId)
              .map((item) => ({
                accessoryId: item.accessoryId,
                quantity: item.quantity,
                salePrice: item.salePrice,
                notes: item.notes,
              })),
          })
        : await outboundOrderService.create(payload, selectionSession.current);

      // Gửi thông báo đến Owner
      try {
        const staffUser = getCurrentUser();
        const staffDisplayName = staffUser?.fullName || staffUser?.username || 'Sale Staff';
        const itemCount =
          selectedList.length +
          selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity), 0);
        const codeText = result?.handoverCode ? ` #${result.handoverCode}` : '';
        const pxkText = result?.outboundOrderCode
          ? ` (Phiếu xuất: #${result.outboundOrderCode})`
          : '';
        const customerInfo = `${customerName.trim()} - ${normalizedCustomerPhone}`;

        notificationService.add({
          dedupKey: result?.orderHandoverId
            ? `${isEditing ? 'order_handover_updated' : 'order_handover_submitted'}_${result.orderHandoverId}_${result.updatedAt || Date.now()}`
            : undefined,
          type: isEditing ? 'ORDER_HANDOVER_UPDATED' : 'ORDER_HANDOVER_SUBMITTED',
          role: 'OWNER',
          title: isEditing ? 'Sale Staff đã cập nhật đơn xuất hàng' : 'Đơn xuất hàng mới từ Sale',
          desc: isEditing
            ? `Nhân viên ${staffDisplayName} vừa cập nhật đơn xuất hàng${codeText} cho khách hàng ${customerInfo}${pxkText}. Các nhiệm vụ kiểm định đã giao vẫn tiếp tục.`
            : `Nhân viên ${staffDisplayName} vừa gửi đơn xuất hàng${codeText} gồm ${itemCount} sản phẩm cho khách hàng ${customerInfo}${pxkText}. Vui lòng xem xét và duyệt xuất kho.`,
          time: 'Vừa xong',
          data: {
            orderHandoverId: result?.orderHandoverId,
            handoverCode: result?.handoverCode,
            customerName: customerName.trim(),
            customerPhone: normalizedCustomerPhone,
            itemCount,
            outboundOrderId: result?.outboundOrderId,
            outboundOrderCode: result?.outboundOrderCode,
            saleStaffName: staffDisplayName,
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo đơn xuất hàng cho Owner:', notifErr);
      }

      onSuccess?.();
    } catch (err) {
      setError(
        apiErrorMessage(
          err,
          isEditing
            ? 'Không thể cập nhật đơn xuất hàng. Vui lòng kiểm tra lại.'
            : 'Không thể tạo đơn xuất hàng. Vui lòng kiểm tra lại.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeliveryAddressChange = (result) => {
    setDeliveryAddress(result.address);
    setDeliveryInfo((previous) => ({
      ...previous,
      latitude: result.latitude,
      longitude: result.longitude,
      geocodedAddress: result.geocodedAddress,
      addressDetails: result.addressDetails,
    }));
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="handover-modal-backdrop"
      onMouseDown={onClose}
    >
      <section
        className="handover-modal-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="handover-modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="handover-modal-header">
          <div className="handover-header-title-wrap">
            <h2
              id="handover-modal-title"
              className="handover-header-title"
            >
              <PackageOpen
                size={22}
                style={{ color: '#7c3aed' }}
              />
              {isEditing ? 'Cập nhật đơn xuất hàng' : 'Tạo đơn xuất hàng'}
            </h2>
          </div>
          <div className="handover-header-actions">
            <button
              type="button"
              className="handover-preview-btn"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye size={16} /> Xem trước
            </button>
            <button
              type="button"
              className="handover-close-btn"
              aria-label="Đóng"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {previewOpen && (
          <div
            className="handover-preview-overlay"
            role="presentation"
            onMouseDown={() => setPreviewOpen(false)}
          >
            <section
              className="handover-preview-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="handover-preview-title"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <header className="handover-preview-header">
                <div>
                  <span>BẢN XEM TRƯỚC</span>
                  <h3 id="handover-preview-title">
                    {isEditing ? 'Cập nhật đơn xuất hàng' : 'Đơn xuất hàng mới'}
                  </h3>
                </div>
                <button
                  type="button"
                  className="handover-close-btn"
                  aria-label="Đóng xem trước"
                  onClick={() => setPreviewOpen(false)}
                >
                  <X size={18} />
                </button>
              </header>
              <div className="handover-preview-body">
                <div className="handover-preview-info-grid">
                  <div>
                    <span>Khách hàng</span>
                    <strong>{customerName.trim() || 'Chưa nhập'}</strong>
                    <small>{customerPhone.trim() || 'Chưa nhập số điện thoại'}</small>
                  </div>
                  <div>
                    <span>Địa chỉ giao hàng</span>
                    <strong>{deliveryAddress.trim() || 'Chưa nhập'}</strong>
                    <small>
                      {expectedDeliveryDate
                        ? `Dự kiến: ${expectedDeliveryDate}`
                        : 'Chưa chọn ngày giao'}
                    </small>
                  </div>
                  <div>
                    <span>Thanh toán</span>
                    <strong>
                      {PAYMENT_METHOD_OPTIONS.find(
                        (option) => option.value === paymentDetails.paymentMethod,
                      )?.label || paymentDetails.paymentMethod}
                    </strong>
                    <small>Thuế: {paymentDetails.taxRate === '' ? 'Chưa nhập' : `${paymentDetails.taxRate}%`} · Chiết khấu: {paymentDetails.discountRate || 0}%</small>
                  </div>
                </div>
                <div className="handover-preview-products">
                  <h4>Sản phẩm ({selectedList.length} đàn · {selectedAccessoryList.reduce(
                      (sum, item) => sum + Number(item.quantity || 0),
                      0,
                    )} phụ kiện)</h4>
                  {selectedList.length === 0 ? (
                    <div className="handover-preview-empty">Chưa chọn cây đàn nào.</div>
                  ) : (
                    selectedList.map(({ instrument, salePrice }) => {
                      const model = models.find(
                        (item) => Number(item.modelId) === Number(instrument.modelId),
                      );
                      const attached = selectedAccessoryList.filter(
                        (item) =>
                          Number(item.attachedInstrumentId) === Number(instrument.instrumentId),
                      );
                      return (
                        <article
                          key={instrument.instrumentId}
                          className="handover-preview-product"
                        >
                          <div className="handover-preview-product-main">
                            <Music size={18} />
                            <div>
                              <strong>
                                {model?.modelName || `Đàn #${instrument.instrumentId}`}
                              </strong>
                              <small>Serial: {instrument.serialNumber || '—'}</small>
                            </div>
                            <b>{money(salePrice)}</b>
                          </div>
                          <div className="handover-preview-accessories">
                            {attached.length ? (
                              attached.map((item) => (
                                <span key={item.accessory.accessoryId}>
                                  <PackageOpen size={13} /> {item.accessory.accessoryName} × {item.quantity}
                                </span>
                              ))
                            ) : (
                              <small>Không có phụ kiện đi kèm</small>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
                {notes.trim() && (
                  <div className="handover-preview-notes">
                    <span>Ghi chú nội bộ</span>
                    <p>{notes}</p>
                  </div>
                )}
              </div>
              <footer className="handover-preview-footer">
                <button
                  type="button"
                  className="handover-btn-secondary"
                  onClick={() => setPreviewOpen(false)}
                >Tiếp tục chỉnh sửa</button>
              </footer>
            </section>
          </div>
        )}

        {error && (
          <div
            className="handover-error-banner"
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form
          className="handover-form"
          onSubmit={handleSubmit}
        >
          {/* Main 2-Column Split Body */}
          <div className="handover-modal-body">
            {/* Left Column: Customer & Delivery Info */}
            <div className="handover-col-left">
              <div className="handover-column-heading">
                <span>01</span>
                <div>
                  <h3>Thông tin đơn hàng</h3>
                  <p>Khách hàng và giao hàng</p>
                </div>
              </div>
              {/* Customer Information Card */}
              <HandoverInfoSection
                id="handover-customer"
                title="Thông tin khách hàng"
                icon={User}
                collapsed={customerCollapsed}
                onToggle={() => setCustomerCollapsed((value) => !value)}
                onReveal={() => setCustomerCollapsed(false)}
              >
                <div className="handover-input-grid">
                  <label className="handover-field-label">
                    <span>Họ và tên khách hàng <b>*</b>
                    </span>
                    <div className="handover-input-wrapper">
                      <User
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Văn A"
                        required
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Số điện thoại liên hệ <b>*</b>
                    </span>
                    <div className="handover-input-wrapper">
                      <Phone
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        type="tel"
                        inputMode="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ví dụ: 0912 345 678"
                        maxLength={20}
                        autoComplete="tel"
                        aria-invalid={phoneValidationError ? 'true' : undefined}
                        aria-describedby={phoneValidationError ? 'handover-phone-error' : undefined}
                        required
                      />
                    </div>
                    {phoneValidationError && (
                      <small
                        id="handover-phone-error"
                        className="handover-field-error"
                        role="alert"
                      >
                        {phoneValidationError}
                      </small>
                    )}
                  </label>

                  <label className="handover-field-label">
                    <span>Email khách hàng</span>
                    <div className="handover-input-wrapper">
                      <Mail
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        type="email"
                        maxLength={254}
                        value={deliveryInfo.recipientEmail || ''}
                        onChange={(event) =>
                          updateDeliveryField('recipientEmail', event.target.value)
                        }
                        placeholder="khachhang@example.com"
                      />
                    </div>
                  </label>
                  <label className="handover-field-label">
                    <span>MST / CCCD</span>
                    <div className="handover-input-wrapper">
                      <FileText
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        maxLength={100}
                        value={deliveryInfo.taxOrCccd || ''}
                        onChange={(event) => updateDeliveryField('taxOrCccd', event.target.value)}
                        placeholder="Mã số thuế hoặc số CCCD"
                      />
                    </div>
                  </label>
                  <label className="handover-field-label handover-field-wide">
                    <span>Tên công ty / Đơn vị mua hàng</span>
                    <div className="handover-input-wrapper">
                      <Building
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        maxLength={255}
                        value={deliveryInfo.companyName || ''}
                        onChange={(event) => updateDeliveryField('companyName', event.target.value)}
                        placeholder="Nhập nếu khách mua cho công ty"
                      />
                    </div>
                  </label>
                </div>
              </HandoverInfoSection>

              <HandoverInfoSection
                id="handover-delivery"
                title="Thông tin giao hàng"
                icon={Truck}
                collapsed={deliveryCollapsed}
                onToggle={() => setDeliveryCollapsed((value) => !value)}
                onReveal={() => setDeliveryCollapsed(false)}
              >
                <div className="handover-input-grid">
                  <div className="handover-field-label handover-payment-method">
                    <label htmlFor="handover-payment-method">Phương thức thanh toán <b>*</b>
                    </label>
                    {isMobile ? (
                      <MobileSelect
                        id="handover-payment-method"
                        label="Phương thức thanh toán"
                        value={paymentDetails.paymentMethod}
                        options={PAYMENT_METHOD_OPTIONS}
                        onChange={(value) => updatePaymentField('paymentMethod', value)}
                      />
                    ) : (
                      <div className="handover-input-wrapper">
                        <CreditCard
                          size={15}
                          className="handover-input-icon"
                        />
                        <select
                          id="handover-payment-method"
                          value={paymentDetails.paymentMethod}
                          required
                          onChange={(event) =>
                            updatePaymentField('paymentMethod', event.target.value)
                          }
                        >
                          {PAYMENT_METHOD_OPTIONS.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <label className="handover-field-label">
                    <span>Thuế suất (%) <b>*</b>
                    </span>
                    <input
                      className="handover-percentage-input"
                      type="text"
                      inputMode="decimal"
                      required
                      value={paymentDetails.taxRate}
                      onChange={(event) => updatePaymentField('taxRate', event.target.value)}
                      placeholder="Ví dụ: 0, 8 hoặc 10"
                    />
                  </label>
                  {paymentDetails.paymentMethod === 'BankTransfer' && (
                    <>
                      <label className="handover-field-label">
                        <span>Số tài khoản khách hàng</span>
                        <div className="handover-input-wrapper">
                          <CreditCard
                            size={15}
                            className="handover-input-icon"
                          />
                          <input
                            type="text"
                            maxLength={100}
                            value={paymentDetails.customerBankAccountNumber}
                            onChange={(event) =>
                              updatePaymentField('customerBankAccountNumber', event.target.value)
                            }
                            placeholder="Nhập số tài khoản"
                          />
                        </div>
                      </label>
                      <label className="handover-field-label">
                        <span>Tên ngân hàng khách hàng</span>
                        <div className="handover-input-wrapper">
                          <Building
                            size={15}
                            className="handover-input-icon"
                          />
                          <input
                            maxLength={255}
                            value={paymentDetails.customerBankName}
                            onChange={(event) =>
                              updatePaymentField('customerBankName', event.target.value)
                            }
                            placeholder="Nhập tên ngân hàng"
                          />
                        </div>
                      </label>
                    </>
                  )}
                  <label className="handover-field-label handover-field-wide">
                    <span>Tỷ lệ chiết khấu (%)</span>
                    <input
                      className="handover-percentage-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="100"
                      step="0.01"
                      value={paymentDetails.discountRate}
                      onChange={(event) => updatePaymentField('discountRate', event.target.value)}
                      placeholder="Để trống nếu không chiết khấu"
                    />
                  </label>

                  <label className="handover-field-label">
                    <span>Kênh bán hàng</span>
                    <div className="handover-input-wrapper">
                      <Store
                        size={15}
                        className="handover-input-icon"
                      />
                      <input
                        type="text"
                        value={salesChannel}
                        onChange={(e) => setSalesChannel(e.target.value)}
                        maxLength={100}
                        placeholder="Ví dụ: Showroom, Website, Fanpage, Đại lý..."
                      />
                    </div>
                  </label>

                  <div className="handover-field-label">
                    <label htmlFor="handover-delivery-date">Ngày hẹn giao dự kiến</label>
                    <MobileDatePicker
                      id="handover-delivery-date"
                      label="Ngày hẹn giao dự kiến"
                      value={expectedDeliveryDate}
                      onChange={setExpectedDeliveryDate}
                      min={localToday()}
                      clearLabel="Xóa ngày hẹn"
                    />
                  </div>

                  <DeliveryAddressPicker
                    value={deliveryAddress}
                    disabled={submitting}
                    location={{
                      latitude: deliveryInfo.latitude,
                      longitude: deliveryInfo.longitude,
                      geocodedAddress: deliveryInfo.geocodedAddress,
                      addressDetails: deliveryInfo.addressDetails,
                    }}
                    onChange={handleDeliveryAddressChange}
                  />

                  <label className="handover-field-label handover-field-wide">
                    <span>Ghi chú giao hàng</span>
                    <div className="handover-input-wrapper">
                      <FileText
                        size={15}
                        className="handover-input-icon"
                        style={{ top: '12px' }}
                      />
                      <textarea
                        maxLength={2000}
                        rows={2}
                        value={deliveryInfo.deliveryNotes || ''}
                        onChange={(event) =>
                          updateDeliveryField('deliveryNotes', event.target.value)
                        }
                        placeholder="Giờ nhận hàng, hướng dẫn đường đi, yêu cầu liên hệ..."
                      />
                    </div>
                  </label>
                  <div className="handover-form-group-heading">
                    <FileText size={15} /> Ghi chú nội bộ</div>
                  <label className="handover-field-label handover-field-wide">
                    <span>Ghi chú từ nhân viên bán hàng gửi chủ doanh nghiệp và bộ phận kho</span>
                    <div className="handover-input-wrapper">
                      <FileText
                        size={15}
                        className="handover-input-icon"
                        style={{ top: '12px' }}
                      />
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Yêu cầu kiểm tra phím, tặng kèm khăn phủ/ống sấy, hẹn giao giờ hành chính..."
                        rows={2}
                      />
                    </div>
                  </label>
                </div>
              </HandoverInfoSection>

              {/* Live Summary Card */}
              <div className="handover-summary-box">
                <div className="handover-summary-top">
                  <span className="handover-summary-badge">
                    <CheckCircle2 size={13} /> Tóm tắt đơn xuất hàng
                  </span>
                </div>

                <div className="handover-summary-stats-grid">
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Số lượng đàn:</span>
                    <span
                      className="handover-stat-value"
                      style={{ color: '#7c3aed' }}
                    >
                      {selectedList.length} đàn · {selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity), 0)} phụ kiện
                    </span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Khách nhận:</span>
                    <span
                      className="handover-stat-value"
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {customerName.trim() || '—'}
                    </span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Kênh bán:</span>
                    <span className="handover-stat-value">{salesChannel}</span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Trạng thái gửi:</span>
                    <span
                      className="handover-stat-value"
                      style={{ color: '#2563eb' }}
                    >
                      Chờ soạn hàng
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Instrument Picker & Selected List */}
            <div className="handover-col-right">
              {/* Filter Toolbar */}
              <div className="handover-filter-toolbar">
                <div className="handover-column-heading">
                  <span>02</span>
                  <div>
                    <h3>Chọn sản phẩm</h3>
                    <p>Tìm và thêm sản phẩm từ kho</p>
                  </div>
                </div>
                <div className="handover-search-row">
                  <div className="handover-search-input-wrap">
                    <Search
                      size={16}
                      className="search-icon"
                    />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        pickerType === 'ACCESSORY'
                          ? 'Tìm tên, mã hoặc phân loại phụ kiện...'
                          : 'Tìm theo số serial, model đàn, thương hiệu, vị trí kho...'
                      }
                    />
                    {search && (
                      <button
                        type="button"
                        className="handover-search-clear"
                        onClick={() => setSearch('')}
                        title="Xóa tìm kiếm"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Condition Pills */}
                {pickerType === 'INSTRUMENT' && (
                  <div className="handover-pills-row handover-condition-filters">
                    <button
                      type="button"
                      className={`handover-pill-btn ${conditionFilter === 'all' ? 'active' : ''}`}
                      onClick={() => setConditionFilter('all')}
                    >
                    Tất cả đàn ({counts.all})
                  </button>
                    <button
                      type="button"
                      className={`handover-pill-btn ${conditionFilter === 'new' ? 'active' : ''}`}
                      onClick={() => setConditionFilter('new')}
                    >
                    Đàn mới ({counts.new})
                  </button>
                    <button
                      type="button"
                      className={`handover-pill-btn ${conditionFilter === 'repaired' ? 'active' : ''}`}
                      onClick={() => setConditionFilter('repaired')}
                    >
                    Đã sửa chữa ({counts.repaired})
                  </button>
                    <button
                      type="button"
                      className={`handover-pill-btn ${conditionFilter === 'used' ? 'active' : ''}`}
                      onClick={() => setConditionFilter('used')}
                    >
                    Đàn cũ ({counts.used})
                  </button>
                    <button
                      type="button"
                      className={`handover-pill-btn ${conditionFilter === 'unrepairable' ? 'active' : ''}`}
                      onClick={() => setConditionFilter('unrepairable')}
                    >
                    Không thể sửa chữa ({counts.unrepairable})
                  </button>
                  </div>
                )}
              </div>

              {/* Scrollable Stock Grid */}
              <div className="handover-grid-container">
                {loading ? (
                  <div className="handover-empty-state">
                    <div className="handover-empty-icon">
                      <Music size={26} />
                    </div>
                    <p>Đang tải danh sách đàn trong kho...</p>
                    <span>Vui lòng chờ trong giây lát</span>
                  </div>
                ) : pickerType === 'ACCESSORY' ? (
                  filteredAccessories.length === 0 ? (
                    <div className="handover-empty-state">
                      <PackageOpen size={26} />
                      <p>Không có phụ kiện còn tồn phù hợp</p>
                    </div>
                  ) : (
                    <div className="handover-grid handover-accessory-grid">
                      {pagedAccessories.map((item) => {
                        const entry = selectedAccessoryList.find(
                          (candidate) =>
                            Number(candidate.accessory.accessoryId) === Number(item.accessoryId),
                        );
                        const selectionKey = entry
                          ? accessorySelectionKey(item.accessoryId, entry.attachedInstrumentId)
                          : null;
                        return (
                          <article
                            key={`accessory-${item.accessoryId}`}
                            className={`handover-accessory-card ${entry ? 'selected' : ''}`}
                          >
                            <div className="handover-accessory-card-head">
                              <div className="handover-accessory-icon">
                                <PackageOpen size={20} />
                              </div>
                              <div className="handover-selection-info">
                                <strong>{item.accessoryName}</strong>
                                <small>Mã: {item.accessoryCode || '—'}</small>
                              </div>
                              <button
                                type="button"
                                className={`handover-accessory-add ${entry ? 'selected' : ''}`}
                                aria-pressed={Boolean(entry)}
                                aria-label={`${entry ? 'Bỏ chọn' : 'Thêm'} ${item.accessoryName}`}
                                onClick={() => toggleAccessory(item)}
                              >
                                {entry ? <Check size={15} /> : <Plus size={15} />}
                                {entry ? 'Đã thêm' : 'Thêm'}
                              </button>
                            </div>
                            {!entry && (
                              <div className="handover-accessory-stock">Có thể chọn: <strong>
                                  {item.stockQuantity} {item.unit || 'cái'}
                                </strong>
                              </div>
                            )}
                            {entry && (
                              <label
                                className="handover-accessory-instrument-link"
                                htmlFor={`catalog-accessory-instrument-${item.accessoryId}`}
                              >
                                <span>Đi kèm cây đàn</span>
                                <select
                                  id={`catalog-accessory-instrument-${item.accessoryId}`}
                                  value={entry.attachedInstrumentId || ''}
                                  onChange={(event) =>
                                    updateAccessorySelection(selectionKey, {
                                      attachedInstrumentId: Number(event.target.value),
                                    })
                                  }
                                >
                                  {selectedList.map(({ instrument }) => (
                                    <option
                                      key={instrument.instrumentId}
                                      value={instrument.instrumentId}
                                    >
                                      {models.find(
                                        (model) =>
                                          Number(model.modelId) === Number(instrument.modelId),
                                      )?.modelName || `Đàn #${instrument.instrumentId}`} · SN {instrument.serialNumber || '—'}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )
                ) : filteredInstruments.length === 0 ? (
                  <div className="handover-empty-state">
                    <div className="handover-empty-icon">
                      <PackageOpen size={26} />
                    </div>
                    <p>Không tìm thấy cây đàn nào phù hợp</p>
                    <span>Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc tình trạng đàn.</span>
                  </div>
                ) : (
                  <div className="handover-grid">
                    {pagedInstruments.map((item) => {
                      const isSelected = selectedItems.has(item.instrumentId);
                      const isLost = isLostInstrument(item);
                      const isHeld = !isSelected && heldByOthers.has(item.instrumentId);
                      const isUnavailable = unavailableItems.has(item.instrumentId);
                      const isDisabled =
                        isLost || isHeld || isUnavailable || selectionBusy || submitting;
                      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
                      const cond = instrumentConditionTag(item);

                      return (
                        <div
                          key={item.instrumentId}
                          className={`handover-inst-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''} ${isLost ? 'lost' : ''}`}
                          onClick={isDisabled ? undefined : () => toggleSelect(item)}
                          aria-disabled={isDisabled}
                        >
                          <span className="handover-checkbox">
                            {isSelected && <Check size={14} />}
                          </span>

                          <div className="handover-inst-content">
                            <div className="handover-inst-top">
                              <span className="handover-inst-model">
                                {model?.modelName || `Model #${item.modelId}`}
                              </span>
                              <span className={`handover-condition-badge ${cond.className}`}>
                                {isLost
                                  ? 'Bị mất'
                                  : isHeld
                                    ? 'Đang được chọn'
                                    : isUnavailable
                                      ? 'Không khả dụng'
                                      : cond.label}
                              </span>
                            </div>

                            <span className="handover-serial-pill">
                              SN: {item.serialNumber || 'Chưa có Serial'}
                            </span>

                            <div className="handover-location-tag">
                              <MapPin size={11} />
                              <span
                                style={{
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {getLocationDisplay(item)}
                              </span>
                            </div>

                            <div className="handover-selling-price">
                              <span>Giá bán</span>
                              <strong>{money(item.sellingPrice)}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {pickerTotalItems > 0 && (
                <div className="handover-picker-pagination">
                  <PaginationSummary
                    count={Math.min(
                      PICKER_PAGE_SIZE,
                      Math.max(0, pickerTotalItems - (pickerPage - 1) * PICKER_PAGE_SIZE),
                    )}
                    total={pickerTotalItems}
                    label="sản phẩm"
                  />
                  <Pagination
                    page={pickerPage}
                    totalPages={pickerTotalPages}
                    onChange={setPickerPage}
                  />
                </div>
              )}

              {/* Selected Pianos Bottom Drawer */}
              <div className="handover-selected-drawer">
                <div className="handover-column-heading">
                  <span>03</span>
                  <div>
                    <h3>Sản phẩm đã chọn</h3>
                    <p>Kiểm tra và thêm phụ kiện</p>
                  </div>
                </div>
                <div className="handover-selected-drawer-head">
                  <div className="handover-selected-title">
                    <CheckCircle2 size={16} />
                    <span>Danh sách xuất hàng ({selectedList.length} đàn, {selectedAccessoryList.length} loại phụ kiện)</span>
                  </div>
                </div>

                <div className="handover-selected-list">
                  {selectedList.length === 0 && (
                    <div className="handover-selection-empty">
                      <Music size={22} />
                      <strong>Chưa có sản phẩm</strong>
                      <span>Chọn đàn từ danh sách để bắt đầu.</span>
                    </div>
                  )}
                  {selectedList.length > 0 && (
                    <div
                      className="handover-selected-group"
                      role="group"
                      aria-label="Đàn đã chọn"
                    >
                      {pagedSelectedList.map((entry, idx) => {
                        const m = models.find(
                          (model) => Number(model.modelId) === Number(entry.instrument.modelId),
                        );
                        return (
                          <div
                            key={entry.instrument.instrumentId}
                            className="handover-selected-product piano"
                          >
                            <Music
                              size={18}
                              className="handover-selection-icon"
                            />
                            <div className="handover-selection-info">
                              <strong>
                                {m?.modelName || `Model #${entry.instrument.modelId}`}
                              </strong>
                              <small>Serial: {entry.instrument.serialNumber || '—'}</small>
                              <span className="handover-selected-price">Giá bán: <b>{money(entry.salePrice)}</b>
                              </span>
                            </div>
                            <button
                              type="button"
                              className="handover-pill-delete-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(entry.instrument);
                              }}
                              title="Bỏ chọn cây đàn này"
                              aria-label={`Bỏ chọn đàn ${entry.instrument.serialNumber || m?.modelName || idx + 1}`}
                            >
                              <Trash2 size={13} />
                            </button>
                            <details className="handover-piano-details">
                              <summary>Phụ kiện đi kèm <span>
                                  {selectedAccessoryList
                                    .filter(
                                      (accessory) =>
                                        Number(accessory.attachedInstrumentId) ===
                                        Number(entry.instrument.instrumentId),
                                    )
                                    .reduce(
                                      (sum, accessory) => sum + Number(accessory.quantity || 0),
                                      0,
                                    )} món</span>
                                <ChevronDown size={16} />
                              </summary>
                              <div className="handover-piano-accessories">
                                <span className="handover-piano-accessories-label">Phụ kiện đi kèm</span>
                                <AccessorySelect
                                  id={`piano-accessory-${entry.instrument.instrumentId}`}
                                  accessories={accessoriesWithRemainingStock}
                                  selectedIds={
                                    new Set(
                                      selectedAccessoryList
                                        .filter(
                                          (accessory) =>
                                            Number(accessory.attachedInstrumentId) ===
                                            Number(entry.instrument.instrumentId),
                                        )
                                        .map((accessory) =>
                                          Number(accessory.accessory.accessoryId),
                                        ),
                                    )
                                  }
                                  onToggle={(accessoryId, selected) =>
                                    selected
                                      ? removeAccessoryFromInstrument(
                                          accessoryId,
                                          entry.instrument.instrumentId,
                                        )
                                      : addAccessoryToInstrument(
                                          accessoryId,
                                          entry.instrument.instrumentId,
                                        )
                                  }
                                />
                                <div className="handover-piano-accessory-list">
                                  {selectedAccessoryList
                                    .filter(
                                      (accessory) =>
                                        Number(accessory.attachedInstrumentId) ===
                                        Number(entry.instrument.instrumentId),
                                    )
                                    .map((accessory) => {
                                      const quantity = Number(accessory.quantity);
                                      const stockQuantity = Number(
                                        accessory.accessory.stockQuantity || 0,
                                      );
                                      const totalSelected = selectedAccessoryList
                                        .filter(
                                          (candidate) =>
                                            Number(candidate.accessory.accessoryId) ===
                                            Number(accessory.accessory.accessoryId),
                                        )
                                        .reduce(
                                          (sum, candidate) => sum + Number(candidate.quantity || 0),
                                          0,
                                        );
                                      const invalidQuantity =
                                        !Number.isInteger(quantity) ||
                                        quantity <= 0 ||
                                        totalSelected > stockQuantity;
                                      return (
                                        <div
                                          key={accessory.accessory.accessoryId}
                                          className={`handover-piano-accessory-item ${invalidQuantity ? 'invalid' : ''}`}
                                        >
                                          <div className="handover-accessory-card-head">
                                            <PackageOpen
                                              size={16}
                                              className="handover-selection-icon"
                                            />
                                            <div className="handover-selection-info">
                                              <strong>
                                                {accessory.accessory.accessoryName}
                                                {quantity > 1 && ` × ${quantity}`}
                                              </strong>
                                              <small>
                                                {accessory.accessory.accessoryCode || 'Phụ kiện'}
                                              </small>
                                            </div>
                                            <button
                                              type="button"
                                              className="handover-pill-delete-btn"
                                              title="Gỡ phụ kiện"
                                              aria-label={`Gỡ ${accessory.accessory.accessoryName} khỏi đàn ${entry.instrument.serialNumber || ''}`}
                                              onClick={() =>
                                                removeAccessoryFromInstrument(
                                                  accessory.accessory.accessoryId,
                                                  entry.instrument.instrumentId,
                                                )
                                              }
                                            >
                                              <Trash2 size={13} />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  {!selectedAccessoryList.some(
                                    (accessory) =>
                                      Number(accessory.attachedInstrumentId) ===
                                      Number(entry.instrument.instrumentId),
                                  ) && <small>Chưa chọn phụ kiện đi kèm</small>}
                                </div>
                              </div>
                            </details>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              {selectedList.length > 0 && (
                <div className="handover-selected-pagination">
                  <PaginationSummary
                    count={pagedSelectedList.length}
                    total={selectedList.length}
                    label="đàn"
                  />
                  <Pagination
                    page={currentSelectedPage}
                    totalPages={selectedTotalPages}
                    onChange={setSelectedPage}
                    label="Phân trang đàn đã chọn"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <footer className="handover-modal-footer">
            <div className="handover-footer-summary">
              <span>Đã chọn: <strong>
                  {selectedList.length} đàn · {selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} phụ kiện</strong>
              </span>
              {selectedList.length === 0 && selectedAccessoryList.length === 0 && (
                <small id="handover-selection-hint">Chọn ít nhất 1 sản phẩm để tạo đơn.</small>
              )}
            </div>

            <div className="handover-footer-actions">
              <button
                type="button"
                className="handover-btn-secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="handover-btn-primary"
                aria-describedby={
                  selectedList.length === 0 && selectedAccessoryList.length === 0
                    ? 'handover-selection-hint'
                    : undefined
                }
                disabled={
                  submitting ||
                  selectionBusy ||
                  !deliveryAddress.trim() ||
                  Boolean(phoneValidationError) ||
                  hasInvalidAccessoryQuantity ||
                  (selectedList.length === 0 && selectedAccessoryList.length === 0)
                }
              >
                <Send size={15} />
                <span>
                  {submitting
                    ? isEditing
                      ? 'Đang lưu...'
                      : 'Đang gửi...'
                    : isEditing
                      ? 'Lưu thay đổi'
                      : 'Gửi đơn xuất hàng'}
                </span>
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
