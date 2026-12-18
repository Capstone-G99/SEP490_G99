import ReconciliationItemCells, {
  ReconciliationColumnHeaders,
  reconciliationFields,
} from './ReconciliationItemCells.jsx';
import { stripContainerTotal } from '../../services/containerDescription.js';
import usePdfPassword from './usePdfPassword.jsx';
import { importReviewIssue } from '../../services/pdfImportReview.js';
import ImportPianoReview, { focusImportReview } from './ImportPianoReview.jsx';
import { useInvoiceImportSave } from './useInvoiceImportSave.js';
import ImportPdfPanel, { ImportPdfToggle } from './ImportPdfPanel.jsx';
import {
  importImageExtensions,
  isImportImage,
  prepareImportPdf,
} from '../../services/importDocumentFile.js';
import { isInvoiceImportAllowed } from '../../services/invoiceLifecycle.js';
import Pagination, { PaginationSummary } from '../common/Pagination';
import React, { useState, useEffect, useMemo, useRef, Fragment } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  FileText,
  Receipt,
  Upload,
  Search,
  RotateCcw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  ArrowLeft,
  ArrowRight,
  Layers,
  Check,
  X,
  FileCheck,
  ChevronLeft,
  ChevronRight,
  Printer,
  Download,
  Trash2,
  Building2,
  Ship,
  DollarSign,
  Package,
  PackageCheck,
  PlusCircle,
  Plus,
  GitCompare,
  TrendingUp,
  Edit2,
  Save,
  Clock,
  CreditCard,
  Ban,
  Anchor,
  Truck,
  FilePlus,
  ExternalLink,
} from 'lucide-react';
import {
  invoiceService,
  EPCO_INVOICE_INITIAL,
  generateDemoDiscrepancyInvoice,
  validateInvoiceFileName,
  getInvoiceReceivedQuantities,
  getInvoiceExtraReceivedItems,
} from '../../services/invoiceService';
import { salesContractService, cleanContainerName } from '../../services/salesContractService';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import MobileSelect from '../common/MobileSelect.jsx';
import InvoiceCompensationBadge from './InvoiceCompensationBadge.jsx';
import InvoiceOverviewAmount from './InvoiceOverviewAmount.jsx';
import {
  findInvoiceReceivingRecord,
  getInvoiceReceivingStatus,
} from '../../services/invoiceReceivingLifecycle.js';
import './SalesContractManagement.css';
import './InvoiceManagement.css';

const INVOICE_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'PendingConfirmation', label: 'Chờ xác nhận' },
  { value: 'WaitingDelivery', label: 'Chờ giao hàng' },
  { value: 'ApproachingPort', label: 'Đơn sắp đến cảng' },
  { value: 'ArrivedAtPort', label: 'Đơn hàng đã đến cảng' },
  { value: 'ContainerAtWarehouse', label: 'Container đã đến kho' },
  { value: 'AwaitingReceiving', label: 'Chờ nhập kho' },
  { value: 'Completed', label: 'Hoàn tất' },
  { value: 'Cancelled', label: 'Đã hủy' },
];

function InvoiceItemReceivingBadge({ received, expected, shortageResolution }) {
  if (received === 0) {
    if (shortageResolution === 'compensation') {
      return <span className="inv-badge inv-badge-discrepancy">Chờ giao bù</span>;
    }
    if (shortageResolution === 'deduct') {
      return <span className="inv-badge inv-badge-mismatch">Đã khấu trừ</span>;
    }
    return <span className="inv-badge inv-badge-shortage">Chưa nhận</span>;
  }
  if (received < expected) {
    return (
      <span className="inv-badge inv-badge-discrepancy">Nhận một phần ({received}/{expected})</span>
    );
  }
  return <span className="inv-badge inv-badge-matched">Đã nhận</span>;
}

function renderInvoiceTotal(viewingInvoice) {
  const isDeducted =
    viewingInvoice.shortageResolution === 'deduct' ||
    Number(viewingInvoice.shortageDeductedAmount || 0) > 0 ||
    (viewingInvoice.finalTotalAmount != null &&
      Number(viewingInvoice.finalTotalAmount) < Number(viewingInvoice.totalAmount));
  const orig = Number(viewingInvoice.totalAmount || 0);
  const finalVal = Number(viewingInvoice.finalTotalAmount || orig);
  if (isDeducted && orig > 0 && finalVal < orig) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <div
          style={{
            textDecoration: 'line-through',
            color: '#94a3b8',
            fontSize: '12px',
            fontWeight: 500,
          }}
        >
          ¥{orig.toLocaleString()}
        </div>
        <div style={{ color: '#166534', fontWeight: 800, fontSize: '14px' }}>
          ¥{finalVal.toLocaleString()}
        </div>
        <span style={{ fontSize: '10.5px', color: '#b45309', fontWeight: 600 }}>
          (Đã khấu trừ -¥{(orig - finalVal).toLocaleString()})
        </span>
      </div>
    );
  }
  return <span>¥{orig.toLocaleString()}</span>;
}

export const createEmptyPaymentNote = () => ({
  title: 'Ghi chú thanh toán',
  groups: [
    {
      id: 'invoice',
      category: 'Invoice',
      items: [
        {
          id: `inv_${Date.now()}_1`,
          content: 'Tiền hàng',
          yen: '',
          source: 'TK Công Ty',
          vnd: '',
        },
      ],
    },
    {
      id: 'ngoai_invoice',
      category: 'Ngoài Invoice',
      items: [
        {
          id: `out_${Date.now()}_1`,
          content: '',
          yen: '',
          source: 'Tiền mặt',
          vnd: '',
        },
      ],
    },
    {
      id: 'thue_phi',
      category: 'Thuế + Phí',
      items: [
        {
          id: `tax_${Date.now()}_1`,
          content: '',
          yen: '',
          source: 'TK Công Ty',
          vnd: '',
        },
      ],
    },
  ],
});

export function InvoiceManagement({
  onSelectReceiving,
  onOpenReceivingRecord,
  receivingRecords = [],
  initialContractForImport = null,
  initialInvoiceToView = null,
  onImportComplete = null,
  onOpenReconciliation = null,
  suppliers = [],
  onNavigateToContract = null,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const pdfPassword = usePdfPassword(location.pathname);

  const lastLocationKeyRef = useRef(location.key);

  const [invoices, setInvoices] = useState(() => invoiceService.getAll());
  const [selectedSupplierModal, setSelectedSupplierModal] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState({ type: '', text: '', id: 0 });
  const notificationTimerRef = useRef(null);

  // Pagination for main table
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobileView, setIsMobileView] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches,
  );
  const listPageSize = 10;
  const InvoiceOverview = isMobileView ? 'div' : 'table';
  const InvoiceOverviewBody = isMobileView ? 'div' : 'tbody';
  const InvoiceOverviewRow = isMobileView ? 'article' : 'tr';
  const InvoiceOverviewCell = isMobileView ? 'div' : 'td';

  // Modals state - Mặc định khi chuyển tab Hóa đơn thương mại sẽ xem danh sách (list) thay vì xem chi tiết
  const [viewingInvoice, setViewingInvoice] = useState(initialInvoiceToView || null);
  const [viewingDocPage, setViewingDocPage] = useState(1);
  const [docSearch, setDocSearch] = useState('');
  const [isExportingOriginal, setIsExportingOriginal] = useState(false);
  const docPageSize = 10;

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobileView(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, listPageSize]);
  useEffect(() => {
    setViewingDocPage(1);
  }, [docPageSize, viewingInvoice, docSearch]);
  useEffect(() => {
    setDocSearch('');
  }, [viewingInvoice?.invoiceId, viewingInvoice?.invoiceNo]);

  const handleBackToList = () => {
    setViewingInvoice(null);
  };

  useEffect(() => {
    if (initialInvoiceToView) {
      setViewingInvoice(initialInvoiceToView);
    }
  }, [initialInvoiceToView]);

  // Khi chuyển qua tab Hóa đơn thương mại (hoặc bấm submenu Sidebar): mặc định xem danh sách thay vì xem chi tiết
  useEffect(() => {
    if (lastLocationKeyRef.current !== location.key) {
      lastLocationKeyRef.current = location.key;
      if (!initialInvoiceToView) {
        setViewingInvoice(null);
      }
    }
  }, [location.key, initialInvoiceToView]);

  // Payment Note Modal state
  const [exchangeRate, setExchangeRate] = useState(163.32);
  const [isLoadingRate, setIsLoadingRate] = useState(false);
  const [paymentNoteModalInvoice, setPaymentNoteModalInvoice] = useState(null);
  const [paymentNoteData, setPaymentNoteData] = useState(() => createEmptyPaymentNote());

  // Cancel transaction modal state
  const [cancellingInvoice, setCancellingInvoice] = useState(null);
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const fetchLiveRate = async () => {
    setIsLoadingRate(true);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/JPY');
      if (res.ok) {
        const data = await res.json();
        if (data?.rates?.VND) {
          const rate = Number(data.rates.VND);
          setExchangeRate(rate);
          setIsLoadingRate(false);
          return rate;
        }
      }
    } catch (e) {
      console.warn('Direct exchange rate fetch failed, trying backend:', e);
    }

    try {
      const res = await fetch('/api/v1/invoices/exchange-rate?baseCur=JPY&targetCur=VND');
      if (res.ok) {
        const data = await res.json();
        if (data?.rate) {
          const rate = Number(data.rate);
          setExchangeRate(rate);
          setIsLoadingRate(false);
          return rate;
        }
      }
    } catch (e) {
      console.warn('Backend exchange rate fetch failed:', e);
    } finally {
      setIsLoadingRate(false);
    }
    return 163.32;
  };

  useEffect(() => {
    fetchLiveRate();
  }, []);

  const handleOpenPaymentNote = (invoice) => {
    if (!invoice) {
      return;
    }
    const contract = contracts.find(
      (c) =>
        (invoice.contractId && String(c.contractId) === String(invoice.contractId)) ||
        (invoice.contractNo &&
          c.contractNo &&
          c.contractNo.toLowerCase() === invoice.contractNo.toLowerCase()),
    );
    const effStatus = getEffectiveInvoiceStatus(invoice, contract);
    const isConfirmed = Boolean(
      effStatus &&
      effStatus !== 'PendingConfirmation' &&
      effStatus !== 'Draft' &&
      effStatus !== 'Cancelled',
    );
    if (!isConfirmed) {
      notify(
        'warning',
        'Chỉ được lập hoặc xem Ghi chú thanh toán sau khi Commercial Invoice đã được xác nhận!',
        'Chưa xác nhận Invoice',
      );
      return;
    }
    fetchLiveRate();
    setPaymentNoteModalInvoice(invoice);
    if (invoice.paymentNote) {
      setPaymentNoteData(invoice.paymentNote);
      return;
    }
    if (invoice.paymentNoteJson) {
      try {
        const parsed = JSON.parse(invoice.paymentNoteJson);
        setPaymentNoteData(parsed);
        return;
      } catch (e) {
        console.warn('Could not parse paymentNoteJson from invoice:', e);
      }
    }
    try {
      const saved = localStorage.getItem(`payment_note_${invoice.invoiceId || invoice.invoiceNo}`);
      if (saved) {
        setPaymentNoteData(JSON.parse(saved));
        return;
      }
    } catch (e) {
      console.warn('Could not read saved payment note:', e);
    }
    setPaymentNoteData(createEmptyPaymentNote());
  };

  const handleSavePaymentNote = async () => {
    if (!paymentNoteModalInvoice) {
      return;
    }
    try {
      await invoiceService.savePaymentNote(
        paymentNoteModalInvoice.invoiceId || paymentNoteModalInvoice.invoiceNo,
        paymentNoteData,
      );

      // Synchronize in-memory invoice state
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.invoiceId === paymentNoteModalInvoice.invoiceId ||
          inv.invoiceNo === paymentNoteModalInvoice.invoiceNo
            ? {
                ...inv,
                paymentNote: paymentNoteData,
                paymentNoteJson: JSON.stringify(paymentNoteData),
              }
            : inv,
        ),
      );

      notify('success', 'Đã lưu thông tin Ghi chú thanh toán vào cơ sở dữ liệu thành công!');
    } catch (e) {
      notify('error', 'Lỗi lưu ghi chú: ' + e.message);
    }
  };

  const handleAddRow = (groupIdx) => {
    const newGroups = [...paymentNoteData.groups];
    const group = newGroups[groupIdx];
    const item = {
      id: `row_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      content: '',
      yen: '',
      source: groupIdx === 1 ? 'Tiền mặt' : 'TK Công Ty',
      vnd: '',
    };
    newGroups[groupIdx] = { ...group, items: [...(group.items || []), item] };
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const handleDeleteRow = (groupIdx, itemIdx) => {
    const newGroups = [...paymentNoteData.groups];
    newGroups[groupIdx].items.splice(itemIdx, 1);
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const handleContentChange = (groupIdx, itemIdx, value) => {
    const newGroups = [...paymentNoteData.groups];
    newGroups[groupIdx].items[itemIdx].content = value;
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const handleYenChange = (groupIdx, itemIdx, value) => {
    const newGroups = [...paymentNoteData.groups];
    const item = newGroups[groupIdx].items[itemIdx];
    item.yen = value;

    const rawNum = parseFloat(String(value).replace(/[^\d.-]/g, ''));
    if (!isNaN(rawNum) && rawNum > 0) {
      const convertedVnd = Math.round(rawNum * exchangeRate);
      item.vnd = convertedVnd.toLocaleString('vi-VN') + ' ₫';
    }
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const handleSourceChange = (groupIdx, itemIdx, value) => {
    const newGroups = [...paymentNoteData.groups];
    newGroups[groupIdx].items[itemIdx].source = value;
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const handleVndChange = (groupIdx, itemIdx, value) => {
    const newGroups = [...paymentNoteData.groups];
    newGroups[groupIdx].items[itemIdx].vnd = value;
    setPaymentNoteData({ ...paymentNoteData, groups: newGroups });
  };

  const getReceivingRecord = (inv) => findInvoiceReceivingRecord(inv, receivingRecords);

  const hasReceivingRecord = (inv) => Boolean(getReceivingRecord(inv));

  const getEffectiveInvoiceStatus = (inv, contract) => {
    if (!inv) {
      return 'PendingConfirmation';
    }
    if (inv.status === 'Cancelled' || contract?.status === 'Cancelled') {
      return 'Cancelled';
    }
    if (inv.status === 'Completed' || contract?.status === 'Completed') {
      return 'Completed';
    }

    const receivingStatus = getInvoiceReceivingStatus(inv, receivingRecords);
    if (receivingStatus) {
      return receivingStatus;
    }

    if (inv.status === 'ContainerAtWarehouse' || contract?.status === 'ContainerAtWarehouse') {
      return 'ContainerAtWarehouse';
    }
    if (inv.status === 'ArrivedAtPort' || contract?.status === 'ArrivedAtPort') {
      return 'ArrivedAtPort';
    }
    if (inv.status === 'ApproachingPort' || contract?.status === 'ApproachingPort') {
      return 'ApproachingPort';
    }

    // If explicitly WaitingDelivery or contract is already confirmed
    if (
      inv.status === 'WaitingDelivery' ||
      contract?.status === 'InvoiceConfirmed' ||
      contract?.status === 'WaitingDelivery'
    ) {
      return 'WaitingDelivery';
    }

    // Explicit PendingConfirmation / Pending
    if (
      inv.status === 'PendingConfirmation' ||
      inv.status === 'Pending' ||
      inv.status === 'PendingConfirmation_Matched' ||
      inv.status === 'PendingConfirmation_Discrepancy' ||
      inv.status === 'Matched' ||
      inv.status === 'Discrepancy'
    ) {
      return 'PendingConfirmation';
    }

    // Fallback for legacy Confirmed
    if (inv.status === 'Confirmed') {
      if (contract?.status === 'InvoiceConfirmed' || contract?.status === 'WaitingDelivery') {
        return 'WaitingDelivery';
      }
      return 'PendingConfirmation';
    }

    return inv.status || 'PendingConfirmation';
  };

  const renderInvoiceStatus = (inv, contract) => {
    const rawStatus = getEffectiveInvoiceStatus(inv, contract);
    const statusMap = {
      PendingConfirmation: {
        label: 'Chờ xác nhận',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        icon: Clock,
      },
      Pending: {
        label: 'Chờ xác nhận',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        icon: Clock,
      },
      Confirmed: {
        label: 'Chờ xác nhận',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        icon: Clock,
      },
      InvoiceConfirmed: {
        label: 'Đã xác nhận Invoice',
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe',
        icon: FileCheck,
      },
      WaitingDelivery: {
        label: 'Chờ giao hàng',
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe',
        icon: Clock,
      },
      ApproachingPort: {
        label: 'Đơn sắp đến cảng',
        bg: '#e0f2fe',
        color: '#0369a1',
        border: '#bae6fd',
        icon: Ship,
      },
      Departed: {
        label: 'Tàu đã khởi hành',
        bg: '#f0fdf4',
        color: '#15803d',
        border: '#bbf7d0',
        icon: Ship,
      },
      ArrivedAtPort: {
        label: 'Tàu đến cảng VN',
        bg: '#fffbeb',
        color: '#b45309',
        border: '#fde68a',
        icon: Anchor,
      },
      ContainerAtWarehouse: {
        label: 'Container đã đến kho',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0',
        icon: Truck,
      },
      AwaitingReceiving: {
        label: 'Chờ nhập kho',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        icon: PackageCheck,
      },
      WaitingReceiving: {
        label: 'Chờ nhập kho',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fde68a',
        icon: PackageCheck,
      },
      Completed: {
        label: 'Hoàn tất',
        bg: '#dcfce7',
        color: '#166534',
        border: '#bbf7d0',
        icon: CheckCircle2,
      },
      Paid: {
        label: 'Đã thanh toán',
        bg: '#dcfce7',
        color: '#166534',
        border: '#bbf7d0',
        icon: CheckCircle2,
      },
      InProgress: {
        label: 'Đang thực hiện',
        bg: '#ede9fe',
        color: '#6b21a8',
        border: '#ddd6fe',
        icon: Clock,
      },
      PendingConfirmation_Matched: {
        label: 'Trùng khớp',
        bg: '#dcfce7',
        color: '#166534',
        border: '#bbf7d0',
        icon: CheckCircle2,
      },
      Matched: {
        label: 'Trùng khớp',
        bg: '#dcfce7',
        color: '#166534',
        border: '#bbf7d0',
        icon: CheckCircle2,
      },
      PendingConfirmation_Discrepancy: {
        label: 'Sai lệch',
        bg: '#fee2e2',
        color: '#991b1b',
        border: '#fecaca',
        icon: AlertTriangle,
      },
      Discrepancy: {
        label: 'Sai lệch',
        bg: '#fee2e2',
        color: '#991b1b',
        border: '#fecaca',
        icon: AlertTriangle,
      },
      Draft: {
        label: 'Bản nháp',
        bg: '#f1f5f9',
        color: '#475569',
        border: '#e2e8f0',
        icon: FileText,
      },
      Cancelled: { label: 'Đã hủy', bg: '#fef2f2', color: '#991b1b', border: '#fecaca', icon: Ban },
    };
    const cfg = statusMap[rawStatus] || {
      label: rawStatus === 'Active' ? 'Đang thực hiện' : rawStatus,
      bg: '#eff6ff',
      color: '#1d4ed8',
      border: '#bfdbfe',
      icon: CheckCircle2,
    };
    const Icon = cfg.icon;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '3px 10px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            background: cfg.bg,
            color: cfg.color,
            border: `1px solid ${cfg.border}`,
            whiteSpace: 'nowrap',
          }}
          title={`Trạng thái: ${cfg.label}`}
        >
          <Icon size={12} />
          {cfg.label}
        </span>

        {rawStatus === 'ApproachingPort' && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#0284c7',
              background: '#f0f9ff',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px dashed #38bdf8',
              whiteSpace: 'nowrap',
            }}
            title={
              inv.expectedArrivalDate
                ? `Dự kiến đến cảng ngày: ${new Date(inv.expectedArrivalDate).toLocaleDateString('vi-VN')}`
                : 'Dự kiến 7 ngày đến cảng'
            }
          >
            <Clock size={11} />
            {(() => {
              if (!inv.expectedArrivalDate) {
                return 'Dự kiến 7 ngày';
              }
              const remMs = new Date(inv.expectedArrivalDate).getTime() - Date.now();
              const remDays = Math.max(0, Math.ceil(remMs / (24 * 60 * 60 * 1000)));
              return `Dự kiến còn ${remDays} ngày`;
            })()}
          </span>
        )}

        {rawStatus === 'ArrivedAtPort' && (
          <button
            type="button"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#b45309',
              background: '#fffbeb',
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1px dashed #f59e0b',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease-in-out',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#fef3c7';
              e.currentTarget.style.borderColor = '#d97706';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#fffbeb';
              e.currentTarget.style.borderColor = '#f59e0b';
            }}
            onClick={(e) => {
              e.stopPropagation();
              navigate('/warehouse-management/locations');
            }}
            title="Tàu đã cập cảng! Vui lòng sắp xếp lại kho trước khi container về (Nhấp để sang màn hình Vị trí lưu kho)."
          >
            <AlertCircle size={11} />
            <span>Hãy sắp xếp lại kho</span>
          </button>
        )}

        <InvoiceCompensationBadge
          invoice={inv}
          receivingRecords={receivingRecords}
        />

        {inv.shortageResolution === 'deduct' && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#047857',
              background: '#f0fdf4',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px dashed #86efac',
              whiteSpace: 'nowrap',
            }}
            title="Đã khấu trừ tiền các sản phẩm thiếu"
          >
            <Check size={11} />
            Đã trừ hàng thiếu
          </span>
        )}
      </div>
    );
  };

  // Reconciliation modal state
  const [reconcileData, setReconcileData] = useState(null);
  const [recActiveTab, setRecActiveTab] = useState('all'); // "all" | "matched" | "shortage" | "excess" | "mismatch"
  const [recPage, setRecPage] = useState(1);
  const REC_PAGE_SIZE = 10;

  // Import Modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [targetContract, setTargetContract] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [invalidItem, setInvalidItem] = useState(false);
  const invoiceImportSave = useInvoiceImportSave();
  const [importReconciliation, setImportReconciliation] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const invoiceImportVersion = useRef(0);
  const [pdfProgress, setPdfProgress] = useState('');
  const [sourcePdf, setSourcePdf] = useState(null);
  const eligibleContracts = contracts.filter((contract) => isInvoiceImportAllowed(contract.status));

  const resetImportPreview = () => {
    pdfPassword.dispose();
    invoiceImportVersion.current++;
    setSourcePdf(null);
    setImportPreview(null);
    setImportReconciliation(null);
    setImportLoading(false);
  };
  const closeInvoiceImport = () => {
    if (invoiceImportSave.saving) {
      return;
    }
    resetImportPreview();
    setIsImportModalOpen(false);
  };

  const notify = (type, text) => {
    if (notificationTimerRef.current) {
      window.clearTimeout(notificationTimerRef.current);
    }
    setMessage({ type, text, id: Date.now() });
    notificationTimerRef.current = window.setTimeout(() => {
      setMessage({ type: '', text: '', id: 0 });
      notificationTimerRef.current = null;
    }, 5000);
  };

  useEffect(
    () => () => {
      if (notificationTimerRef.current) {
        window.clearTimeout(notificationTimerRef.current);
      }
    },
    [],
  );

  const closeNotification = () => {
    if (notificationTimerRef.current) {
      window.clearTimeout(notificationTimerRef.current);
      notificationTimerRef.current = null;
    }
    setMessage({ type: '', text: '', id: 0 });
  };

  const loadData = async () => {
    const invList = invoiceService.getAll();
    const scList = salesContractService.getAll();
    setInvoices(invList);
    setContracts(scList);

    try {
      const [remoteInvoices, remoteContracts] = await Promise.all([
        invoiceService.fetchAll(),
        salesContractService.fetchAll(),
      ]);
      const finalInvoices = Array.isArray(remoteInvoices) ? remoteInvoices : invList;
      if (Array.isArray(remoteInvoices)) {
        setInvoices(remoteInvoices);
      }
      if (Array.isArray(remoteContracts)) {
        setContracts(remoteContracts);
      }

      setViewingInvoice((current) => {
        if (!current) {
          return null;
        }
        const updated = finalInvoices.find(
          (i) =>
            (i.invoiceId && i.invoiceId === current.invoiceId) ||
            (i.invoiceNo && i.invoiceNo === current.invoiceNo),
        );
        return updated || current;
      });
      notificationService.checkPortArrivalSchedules(finalInvoices);
    } catch (err) {
      console.warn('Could not fetch remote invoices from DB:', err);
      notificationService.checkPortArrivalSchedules(invList);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // A contract passed from the Sales Contract tab is context only. Importing
  // there is already completed directly, so never auto-open the reception modal.
  useEffect(() => {
    if (initialContractForImport) {
      setTargetContract(initialContractForImport);
      closeInvoiceImport();
      loadData();
    }
  }, [initialContractForImport]);

  // Compute KPI statistics
  const kpis = useMemo(() => {
    const total = invoices.length;
    let matchedCount = 0;
    let discrepancyCount = 0;
    let totalValueJpy = 0;

    invoices.forEach((inv) => {
      totalValueJpy += Number(inv.totalAmount || 0);
      const contract = contracts.find(
        (c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId,
      );
      const rec = invoiceService.reconcile(inv, contract || { items: inv.items });
      const isRecPure =
        rec.summary.status === 'MATCHED' && (rec.summary.missingInfoCount || 0) === 0;
      if (isRecPure) {
        matchedCount++;
      } else {
        discrepancyCount++;
      }
    });

    return { total, matchedCount, discrepancyCount, totalValueJpy };
  }, [invoices, contracts]);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (inv.invoiceNo && inv.invoiceNo.toLowerCase().includes(q)) ||
        (inv.contractNo && inv.contractNo.toLowerCase().includes(q)) ||
        (inv.sellerName && inv.sellerName.toLowerCase().includes(q)) ||
        (inv.portOfDischarge && inv.portOfDischarge.toLowerCase().includes(q));

      const contract = contracts.find(
        (c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId,
      );
      const effectiveStatus = getEffectiveInvoiceStatus(inv, contract);
      const matchStatus =
        !statusFilter ||
        effectiveStatus === statusFilter ||
        (statusFilter === 'PendingConfirmation' &&
          (effectiveStatus === 'PendingConfirmation' ||
            inv.status === 'Pending' ||
            inv.status === 'Confirmed')) ||
        (statusFilter === 'WaitingDelivery' &&
          (effectiveStatus === 'WaitingDelivery' || inv.status === 'Departed')) ||
        (statusFilter === 'ApproachingPort' && effectiveStatus === 'ApproachingPort') ||
        (statusFilter === 'ArrivedAtPort' && effectiveStatus === 'ArrivedAtPort') ||
        (statusFilter === 'AwaitingReceiving' &&
          (effectiveStatus === 'AwaitingReceiving' || inv.status === 'WaitingReceiving'));

      return matchQuery && matchStatus;
    });
  }, [invoices, contracts, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredInvoices.length / listPageSize) || 1;
  const invoicePageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (page) =>
      !isMobileView ||
      totalPages <= 5 ||
      page === 1 ||
      page === totalPages ||
      Math.abs(page - currentPage) <= 1,
  );
  const paginatedInvoices = useMemo(() => {
    return filteredInvoices.slice((currentPage - 1) * listPageSize, currentPage * listPageSize);
  }, [filteredInvoices, currentPage, listPageSize]);

  // Confirm Invoice -> WaitingDelivery & contract -> InvoiceConfirmed
  const handleConfirmInvoice = async (inv) => {
    try {
      await invoiceService.updateStatus(inv.invoiceId || inv.invoiceNo, 'WaitingDelivery');
      const linkedContract = contracts.find(
        (c) =>
          (inv.contractId && String(c.contractId) === String(inv.contractId)) ||
          (inv.contractNo &&
            c.contractNo &&
            c.contractNo.toLowerCase() === inv.contractNo.toLowerCase()),
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, 'InvoiceConfirmed');
      }
      await loadData();
      notify(
        'success',
        `Đã xác nhận Commercial Invoice ${inv.invoiceNo}! Hợp đồng chuyển sang "Đã xác nhận Invoice", Hóa đơn sang "Chờ giao hàng".`,
      );
    } catch (err) {
      console.error(err);
      notify('error', 'Lỗi khi xác nhận Invoice: ' + (err?.message || err));
    }
  };

  // Cancel invoice transaction & linked Sales Contract
  const handleConfirmCancel = async () => {
    if (!cancellingInvoice) {
      return;
    }
    const targetContract = contracts.find(
      (c) =>
        (cancellingInvoice.contractId &&
          String(c.contractId) === String(cancellingInvoice.contractId)) ||
        (cancellingInvoice.contractNo &&
          c.contractNo &&
          c.contractNo.toLowerCase() === cancellingInvoice.contractNo.toLowerCase()),
    );
    const effStatus = getEffectiveInvoiceStatus(cancellingInvoice, targetContract);
    if (
      [
        'ContainerAtWarehouse',
        'AwaitingReceiving',
        'WaitingReceiving',
        'Completed',
        'Paid',
      ].includes(effStatus) ||
      hasReceivingRecord(cancellingInvoice) ||
      cancellingInvoice.status === 'ContainerAtWarehouse'
    ) {
      notify(
        'error',
        'Không thể hủy giao dịch: Đơn hàng đã ở trạng thái Container đã đến kho hoặc đang/đã nhập kho.',
      );
      setCancellingInvoice(null);
      return;
    }
    setIsSubmittingCancel(true);
    try {
      const invNo = cancellingInvoice.invoiceNo;
      const invId = cancellingInvoice.invoiceId || invNo;

      // 1. Update invoice status to Cancelled in database & local storage
      await invoiceService.updateStatus(invId, 'Cancelled');

      // 2. Cascade cancel to linked Sales Contract in database & local storage
      const linkedContract = contracts.find(
        (c) =>
          (cancellingInvoice.contractId &&
            String(c.contractId) === String(cancellingInvoice.contractId)) ||
          (cancellingInvoice.contractNo &&
            c.contractNo &&
            c.contractNo.toLowerCase() === cancellingInvoice.contractNo.toLowerCase()),
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, 'Cancelled');
      }

      await loadData();
      notify(
        'warning',
        `Đã hủy giao dịch Commercial Invoice "${invNo}" và Sales Contract liên kết "${cancellingInvoice.contractNo || ''}".`,
      );
      setCancellingInvoice(null);
    } catch (err) {
      console.error('Error cancelling invoice transaction:', err);
      notify('error', 'Lỗi khi hủy giao dịch: ' + (err?.message || ''));
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  // Handle Stage Transition: Confirmed -> Departed -> ArrivedAtPort -> ContainerAtWarehouse
  const handleUpdateStage = async (inv, nextStage) => {
    try {
      const stageLabels = {
        ApproachingPort: 'Đơn sắp đến cảng',
        Departed: 'Tàu đã khởi hành',
        ArrivedAtPort: 'Tàu đến cảng Việt Nam',
        ContainerAtWarehouse: 'Container đã đến kho',
      };
      const label = stageLabels[nextStage] || nextStage;

      // 1. Update invoice status in database & local cache
      await invoiceService.updateStatus(inv.invoiceId || inv.invoiceNo, nextStage);

      // 2. Cascade update to linked Sales Contract if any
      const linkedContract = contracts.find(
        (c) =>
          (inv.contractId && String(c.contractId) === String(inv.contractId)) ||
          (inv.contractNo &&
            c.contractNo &&
            c.contractNo.toLowerCase() === inv.contractNo.toLowerCase()),
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, nextStage);
      }

      await loadData();

      if (nextStage === 'ArrivedAtPort') {
        notify(
          'warning',
          `Invoice ${inv.invoiceNo}: Tàu đã đến cảng Việt Nam! Hãy sắp xếp lại kho trước khi container về.`,
        );
      } else {
        notify('success', `Invoice ${inv.invoiceNo}: Đã chuyển sang giai đoạn "${label}".`);
      }
    } catch (err) {
      console.error('Error updating invoice stage:', err);
      notify('error', 'Lỗi khi chuyển giai đoạn: ' + (err?.message || ''));
    }
  };

  // Handle start 7-day countdown when clicking "Đơn sắp đến cảng"
  const handleStartApproachingPort = async (inv) => {
    try {
      const now = new Date();
      const expectedDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const patchData = {
        status: 'ApproachingPort',
        contractStatus: 'ApproachingPort',
        approachingPortStartedAt: now.toISOString(),
        expectedArrivalDate: expectedDate.toISOString(),
      };

      await invoiceService.update(inv.invoiceId || inv.invoiceNo, patchData);

      const linkedContract = contracts.find(
        (c) =>
          (inv.contractId && String(c.contractId) === String(inv.contractId)) ||
          (inv.contractNo &&
            c.contractNo &&
            c.contractNo.toLowerCase() === inv.contractNo.toLowerCase()),
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, 'ApproachingPort');
      }

      await loadData();
      notify(
        'success',
        `Invoice ${inv.invoiceNo}: Đã chuyển sang "Đơn sắp đến cảng" (Dự kiến 7 ngày đến cảng). Hệ thống sẽ tự động thông báo trước 3 ngày và 1 ngày.`,
      );
    } catch (err) {
      console.error('Error setting ApproachingPort:', err);
      notify('error', 'Lỗi khi cập nhật trạng thái sắp đến cảng: ' + (err?.message || ''));
    }
  };

  // Helper for testing: simulate remaining 3 days or 1 day milestone to trigger alert & modal immediately
  const handleSimulatePortMilestone = async (inv, daysRemaining) => {
    try {
      const now = new Date();
      // Set expectedArrivalDate so Math.ceil((expectedArrivalDate - now) / 1day) === daysRemaining
      const simulatedArrival = new Date(
        now.getTime() + daysRemaining * 24 * 60 * 60 * 1000 - 60000,
      );
      const patchData = {
        status: 'ApproachingPort',
        contractStatus: 'ApproachingPort',
        approachingPortStartedAt: new Date(
          now.getTime() - (7 - daysRemaining) * 24 * 60 * 60 * 1000,
        ).toISOString(),
        expectedArrivalDate: simulatedArrival.toISOString(),
      };

      await invoiceService.update(inv.invoiceId || inv.invoiceNo, patchData);

      const updatedInv = { ...inv, ...patchData };
      notificationService.sendPortArrivalAlert(updatedInv, daysRemaining, true);
      await loadData();
      notify(
        'info',
        `Đã kích hoạt giả lập còn ${daysRemaining} ngày tàu đến cảng cho hóa đơn ${inv.invoiceNo}.`,
      );
    } catch (err) {
      console.error('Error simulating port milestone:', err);
    }
  };

  // Handle Create Receiving Record -> Updates status to AwaitingReceiving
  const handleCreateReceivingRecord = async (inv) => {
    try {
      await invoiceService.updateStatus(inv.invoiceId || inv.invoiceNo, 'AwaitingReceiving');
      inv.status = 'AwaitingReceiving';
      await loadData();
    } catch (e) {
      console.warn('Could not update invoice status to AwaitingReceiving:', e);
    }
    if (onSelectReceiving) {
      onSelectReceiving(inv);
    } else {
      notify('info', `Đang chuyển sang tạo Phiếu Nhập Kho cho hóa đơn ${inv.invoiceNo}...`);
    }
  };

  // Delete invoice
  const handleDeleteInvoice = async (id, no) => {
    const confirmed = await modal.confirm({
      title: 'Xóa Invoice',
      message: `Bạn có chắc chắn muốn xóa Invoice số "${no}"?`,
      variant: 'danger',
      confirmText: 'Xóa Invoice',
    });
    if (confirmed) {
      invoiceService.remove(id);
      loadData();
      notify('success', `Đã xóa Invoice "${no}".`);
    }
  };

  // Reset default
  const handleResetDefaults = async () => {
    const confirmed = await modal.confirm({
      title: 'Khôi phục dữ liệu mẫu',
      message: 'Khôi phục danh sách Invoice mẫu từ EPCO INC.?',
      variant: 'warning',
      confirmText: 'Khôi phục',
    });
    if (confirmed) {
      invoiceService.resetDefaults();
      loadData();
      notify('success', 'Đã khôi phục dữ liệu Invoice mẫu.');
    }
  };

  // Open Reconciliation Viewer
  const handleOpenReconcile = (invoice) => {
    let contract = contracts.find(
      (c) => c.contractNo === invoice.contractNo || c.contractId === invoice.contractId,
    );
    if (!contract && contracts.length > 0) {
      contract = contracts[0];
    }
    const result = invoiceService.reconcile(invoice, contract);
    setReconcileData({
      invoice,
      contract,
      result,
    });
    setRecActiveTab('all');
    setRecPage(1);
  };

  const handleOpenContractReconciliation = (invoice) => {
    const linkedContract = contracts.find(
      (contract) =>
        (invoice.contractId != null &&
          String(contract.contractId) === String(invoice.contractId)) ||
        (invoice.contractNo &&
          String(contract.contractNo).toLowerCase() === String(invoice.contractNo).toLowerCase()),
    );

    if (linkedContract && onOpenReconciliation) {
      setViewingInvoice(null);
      onOpenReconciliation(linkedContract);
      return;
    }

    setViewingInvoice(null);
    handleOpenReconcile(invoice);
  };

  // Handle File Selected for Import
  const handleFileSelected = async (file) => {
    if (!file) {
      return;
    }

    resetImportPreview();
    const version = invoiceImportVersion.current;

    // Validate filename format: Commercial Invoice  <Số HĐ> (trong đó <Số HĐ> phải trùng với Sales Contract)
    const validation = validateInvoiceFileName(file.name, targetContract?.contractNo);
    if (!validation.isValid) {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      notify('error', validation.error, 'Lỗi định dạng file Invoice');
      await modal.alert(
        `❌ TỪ CHỐI IMPORT COMMERCIAL INVOICE:\n\n${validation.error}\n\nQuy định: File phải có định dạng "Commercial Invoice  <Số HĐ>" (Ví dụ: "Commercial Invoice  ${targetContract?.contractNo || 'EP-260925'}.pdf") và số hợp đồng phải trùng khớp với Sales Contract!`,
        'Từ chối import Commercial Invoice',
        { variant: 'error' },
      );
      return;
    }

    setImportLoading(true);
    try {
      let parsed,
        documentPdf = null;
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.pdf') || file.type === 'application/pdf' || isImportImage(file)) {
        documentPdf = await prepareImportPdf(file);
        if (version !== invoiceImportVersion.current) {
          return;
        }
        const session = pdfPassword.create(documentPdf, { autoOcr: true, confirmOnSave: false });
        parsed = await invoiceService.parsePdf(
          documentPdf,
          (page, count) => {
            if (version !== invoiceImportVersion.current) {
              return false;
            }
            setSourcePdf(documentPdf);
            setPdfProgress(`Đang đọc trang ${page}/${count}`);
          },
          session,
        );
      } else if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
        const text = await file.text();
        parsed = invoiceService.parseCsv(text, file.name);
      } else {
        parsed = await invoiceService.parseExcel(file);
      }
      if (version !== invoiceImportVersion.current) {
        return;
      }

      // Link to target contract if available
      if (targetContract) {
        parsed.contractNo = targetContract.contractNo;
        parsed.contractId = targetContract.contractId;
      }

      const rec = invoiceService.reconcile(parsed, targetContract || contracts[0]);
      setSourcePdf(documentPdf);
      setImportPreview(parsed);
      setImportReconciliation(rec);
      notify(
        'success',
        `Đã đọc file: ${file.name} với ${parsed.items?.length || 0} sản phẩm. Đối chiếu tự động đã sẵn sàng.`,
      );
    } catch (err) {
      if (err?.name === 'AbortError') {
        return;
      }
      console.error(err);
      if (version === invoiceImportVersion.current) {
        notify('error', 'Lỗi đọc file Invoice: ' + err.message);
      }
    } finally {
      if (version === invoiceImportVersion.current) {
        setImportLoading(false);
      }
    }
  };

  // Quick Demo: Load Standard 100% Matching Invoice
  const handleLoadSampleEpcoInvoice = () => {
    resetImportPreview();
    const sample = JSON.parse(JSON.stringify(EPCO_INVOICE_INITIAL));
    if (targetContract) {
      sample.contractNo = targetContract.contractNo;
      sample.contractId = targetContract.contractId;
    }
    setImportPreview(sample);
    const rec = invoiceService.reconcile(sample, targetContract || contracts[0]);
    setImportReconciliation(rec);
    notify('success', 'Đã nạp Commercial Invoice mẫu chuẩn EPCO (EP-260707).');
  };

  // Quick Demo: Load Discrepancy Invoice (demonstrates Thừa / Thiếu / Nhầm lẫn)
  const handleLoadDiscrepancyInvoice = () => {
    resetImportPreview();
    const demoDiff = generateDemoDiscrepancyInvoice(targetContract || contracts[0]);
    setImportPreview(demoDiff);
    const rec = invoiceService.reconcile(demoDiff, targetContract || contracts[0]);
    setImportReconciliation(rec);
    notify(
      'success',
      'Đã tạo Invoice thử nghiệm có sai lệch (1 thiếu, 1 thừa, 1 nhầm Serial, 1 lệch giá, thiếu 10 ghế).',
    );
  };

  // Save imported invoice
  const handleSaveImportedInvoice = async (event) => {
    if (importReviewIssue(importPreview)) {
      focusImportReview(event);
      return;
    }
    if (!importPreview) {
      return;
    }
    if (targetContract && targetContract.status === 'Cancelled') {
      notify('error', `Hợp đồng ${targetContract.contractNo} đã bị hủy.`);
      return;
    }
    try {
      const saved = await invoiceImportSave.save(
        importPreview,
        targetContract,
        importReconciliation?.summary,
      );
      if (!saved) {
        return;
      }
      const isMatched = saved.reconciliationStatus === 'MATCHED';
      loadData();
      closeInvoiceImport();
      setViewingInvoice(saved);
      notify(
        'success',
        `Đã lưu Commercial Invoice số ${saved.invoiceNo} thành công! Hợp đồng tự động chuyển sang trạng thái "${isMatched ? 'Trùng khớp' : 'Sai lệch'}".`,
      );

      if (onImportComplete) {
        onImportComplete(saved);
      }
    } catch (err) {
      notify('error', 'Lỗi lưu Invoice: ' + err.message);
    }
  };

  const handleExportOriginalInvoice = async (invoice) => {
    if (!invoice || isExportingOriginal) {
      return;
    }
    setIsExportingOriginal(true);
    try {
      const original = await invoiceService.getOriginalFile(invoice.invoiceNo);
      if (!original?.blob) {
        notify('warning', `Không tìm thấy file gốc đã import của hóa đơn ${invoice.invoiceNo}.`);
        return;
      }
      const blobUrl = URL.createObjectURL(original.blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = original.fileName || `${invoice.invoiceNo}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (error) {
      notify('error', `Không thể xuất file hóa đơn gốc: ${error?.message || 'Lỗi không xác định'}`);
    } finally {
      setIsExportingOriginal(false);
    }
  };

  // Filter reconciliation rows in modal
  const currentRecRows = useMemo(() => {
    if (!reconcileData?.result) {
      return [];
    }
    const { rows, matchedRows, shortageRows, excessRows, mismatchRows, missingInfoRows } =
      reconcileData.result;
    if (recActiveTab === 'matched') {
      return matchedRows;
    }
    if (recActiveTab === 'missing_info') {
      return missingInfoRows || rows.filter((r) => r.status === 'MISSING_INFO');
    }
    if (recActiveTab === 'shortage') {
      return shortageRows;
    }
    if (recActiveTab === 'excess') {
      return excessRows;
    }
    if (recActiveTab === 'mismatch') {
      return mismatchRows;
    }
    return rows;
  }, [reconcileData, recActiveTab]);

  const totalRecPages = Math.ceil(currentRecRows.length / REC_PAGE_SIZE) || 1;
  const paginatedRecRows = useMemo(() => {
    return currentRecRows.slice((recPage - 1) * REC_PAGE_SIZE, recPage * REC_PAGE_SIZE);
  }, [currentRecRows, recPage]);

  // Invoice Doc Viewer Paginated Items
  const docItems = viewingInvoice?.items || [];
  const docReceipt = getReceivingRecord(viewingInvoice);
  const shortageResolution = viewingInvoice?.shortageResolution || docReceipt?.shortageResolution;
  const extraReceivedItems = getInvoiceExtraReceivedItems(viewingInvoice, docReceipt);
  const receivedQuantities = useMemo(
    () => getInvoiceReceivedQuantities(viewingInvoice, docReceipt),
    [viewingInvoice, docReceipt],
  );
  const receivedQuantityByItem =
    receivedQuantities && new Map(docItems.map((item, index) => [item, receivedQuantities[index]]));
  const filteredDocItems = useMemo(() => {
    const normalize = (value) =>
      String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    const query = normalize(docSearch);
    if (!query) {
      return docItems;
    }
    const terms = query.split(' ');
    return docItems.filter((item) => {
      const text = normalize(
        [item.serialNo, item.modelNo, item.maker, item.usedInstrument, item.name, item.type]
          .filter(Boolean)
          .join(' '),
      );
      return terms.every((term) => text.includes(term));
    });
  }, [docItems, docSearch]);
  const totalDocPages = Math.ceil(filteredDocItems.length / docPageSize) || 1;
  const paginatedDocItems = useMemo(() => {
    return filteredDocItems.slice((viewingDocPage - 1) * docPageSize, viewingDocPage * docPageSize);
  }, [filteredDocItems, viewingDocPage, docPageSize]);
  const docEmptyMessage = docSearch.trim()
    ? `Không tìm thấy sản phẩm phù hợp với "${docSearch.trim()}".`
    : 'Chưa có sản phẩm trong Invoice.';

  return (
    <div className={`inv-container ${viewingInvoice ? 'inv-commercial-document-view' : ''}`}>
      {pdfPassword.panel}
      {/* System toast notification */}
      {message.text &&
        createPortal(
          <div
            key={message.id}
            className={`inv-toast inv-toast-${message.type || 'info'}`}
            role={message.type === 'error' ? 'alert' : 'status'}
            aria-live={message.type === 'error' ? 'assertive' : 'polite'}
          >
            <div className="inv-toast-icon">
              {message.type === 'error' && <AlertCircle size={21} />}
              {message.type === 'warning' && <AlertTriangle size={21} />}
              {message.type === 'success' && <CheckCircle2 size={21} />}
              {(message.type === 'info' || !message.type) && <HelpCircle size={21} />}
            </div>
            <div className="inv-toast-content">
              <div className="inv-toast-heading">
                {message.type === 'error' && 'Đã xảy ra lỗi'}
                {message.type === 'warning' && 'Cần chú ý'}
                {message.type === 'success' && 'Thao tác thành công'}
                {(message.type === 'info' || !message.type) && 'Thông báo'}
              </div>
              <div className="inv-toast-message">{message.text}</div>
            </div>
            <button
              type="button"
              className="inv-toast-close"
              onClick={closeNotification}
              aria-label="Đóng thông báo"
            >
              <X size={17} />
            </button>
            <span
              className="inv-toast-progress"
              aria-hidden="true"
            />
          </div>,
          document.body,
        )}

      {/* Header Bar */}
      <div className="inv-header-bar">
        <div className="inv-header-info">
          <h3>
            <Receipt
              size={24}
              color="#7c3aed"
            />
            Quản lý Commercial Invoice
          </h3>
        </div>
        <button
          type="button"
          className="sbm-btn sc-btn-primary"
          disabled={!eligibleContracts.length}
          onClick={() => {
            resetImportPreview();
            setTargetContract(
              eligibleContracts.find((c) => c.contractId === targetContract?.contractId) ||
                eligibleContracts[0],
            );
            setIsImportModalOpen(true);
          }}
        >
          <Upload size={16} /> Import Commercial Invoice
        </button>
      </div>

      {/* Toolbar & Filters */}
      <div className="inv-toolbar">
        <div className="inv-search-box">
          <Search
            size={16}
            color="#94a3b8"
          />
          <input
            type="text"
            placeholder="Tìm theo Mã Invoice, Số Hợp đồng, Nhà cung cấp..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
          {searchQuery && (
            <button
              type="button"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setSearchQuery('')}
            >
              <X
                size={14}
                color="#94a3b8"
              />
            </button>
          )}
        </div>

        <div className="inv-filters-group">
          {isMobileView ? (
            <MobileSelect
              label="Lọc trạng thái Commercial Invoice"
              value={statusFilter}
              onChange={setStatusFilter}
              options={INVOICE_FILTER_OPTIONS}
            />
          ) : (
            <select
              className="inv-select"
              aria-label="Lọc trạng thái Commercial Invoice"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {INVOICE_FILTER_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          )}

          {(searchQuery || statusFilter) && (
            <button
              type="button"
              className="sbm-btn sbm-btn-outline sbm-btn-sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('');
              }}
            >
              <RotateCcw size={14} /> Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      <div className={`inv-table-card ${isMobileView ? 'inv-mobile-cards-panel' : ''}`}>
        <div className="inv-list-table-scroll">
          <InvoiceOverview
            className={
              isMobileView
                ? 'inv-mobile-overview'
                : `inv-table${filteredInvoices.length === 0 ? ' inv-table-empty' : ''}`
            }
          >
            {!isMobileView && (
              <colgroup>
                {[4, 12, 13, 11, 12, 9, 12, 12, 15].map((width, index) => (
                  <col
                    key={index}
                    style={{ width: `${width}%` }}
                  />
                ))}
              </colgroup>
            )}
            {!isMobileView && (
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>STT</th>
                  <th>Mã Commercial Invoice</th>
                  <th>Hợp Đồng Ngoại Thương</th>
                  <th>Nhà Cung Cấp</th>
                  <th>Tuyến Vận Chuyển</th>
                  <th>Ngày Invoice</th>
                  <th style={{ textAlign: 'right' }}>Tổng Trị Giá</th>
                  <th style={{ textAlign: 'center' }}>Trạng thái</th>
                  <th style={{ textAlign: 'center' }}>Thao Tác</th>
                </tr>
              </thead>
            )}
            <InvoiceOverviewBody
              className={isMobileView ? 'inv-mobile-card-list' : undefined}
              role={isMobileView ? 'list' : undefined}
              aria-label={isMobileView ? 'Danh sách Commercial Invoice' : undefined}
            >
              {paginatedInvoices.length === 0 ? (
                <InvoiceOverviewRow className="inv-mobile-empty">
                  <InvoiceOverviewCell
                    colSpan={isMobileView ? undefined : 9}
                    style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}
                  >
                    <Receipt
                      size={36}
                      color="#cbd5e1"
                      style={{ margin: '0 auto 10px auto', display: 'block' }}
                    />
                    <strong>Chưa có Commercial Invoice nào.</strong>
                    <p style={{ margin: '6px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                    Import Commercial Invoice từ Sales Contract tương ứng để bắt đầu đối chiếu.
                  </p>
                  </InvoiceOverviewCell>
                </InvoiceOverviewRow>
              ) : (
                paginatedInvoices.map((inv, idx) => {
                  const globalIndex = (currentPage - 1) * listPageSize + idx + 1;
                  const contract = contracts.find(
                    (c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId,
                  );

                  return (
                    <InvoiceOverviewRow
                      key={inv.invoiceId}
                      className={isMobileView ? 'inv-mobile-list-card' : undefined}
                      role={isMobileView ? 'listitem' : undefined}
                      aria-label={isMobileView ? inv.invoiceNo : undefined}
                    >
                      <InvoiceOverviewCell
                        className="inv-mobile-index"
                        style={{ textAlign: 'center', color: '#64748b', fontWeight: 600 }}
                      >
                        {globalIndex}
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell className="inv-mobile-number">
                        <b style={{ color: '#7c3aed', fontSize: '14px' }}>{inv.invoiceNo}</b>
                        {inv.items?.length > 0 && (
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                            {inv.items.length} dòng sản phẩm</div>
                        )}
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-field inv-mobile-contract"
                        data-label="Hợp đồng liên kết"
                      >
                        <button
                          type="button"
                          className="inv-badge inv-badge-contract"
                          style={{
                            cursor: inv.contractNo ? 'pointer' : 'default',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: inv.contractNo ? '#ede9fe' : '#f1f5f9',
                            color: inv.contractNo ? '#5b21b6' : '#94a3b8',
                            border: `1px solid ${inv.contractNo ? '#ddd6fe' : '#e2e8f0'}`,
                            borderRadius: '6px',
                            padding: '4px 8px',
                            fontSize: '12px',
                            fontWeight: 600,
                            fontFamily: 'monospace',
                            transition: 'all 0.15s ease',
                          }}
                          onClick={() => {
                            if (!inv.contractNo) {
                              return;
                            }
                            if (onNavigateToContract) {
                              onNavigateToContract(inv.contractNo);
                            } else {
                              navigate(
                                `?tab=contracts&viewContract=${encodeURIComponent(inv.contractNo)}`,
                              );
                            }
                          }}
                          title={
                            inv.contractNo
                              ? 'Nhấp để sang tab Hợp đồng ngoại thương và mở xem chi tiết hợp đồng này'
                              : 'Chưa liên kết hợp đồng'
                          }
                        >
                          <FileText size={13} />
                          <span>{inv.contractNo || 'Chưa gán'}</span>
                          {inv.contractNo && (
                            <ExternalLink
                              size={11}
                              style={{ opacity: 0.7 }}
                            />
                          )}
                        </button>
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-field inv-mobile-supplier"
                        data-label="Bên bán"
                      >
                        {(() => {
                          const matchedSupplier = (suppliers || []).find(
                            (s) =>
                              s.supplierName?.trim().toLowerCase() ===
                                inv.sellerName?.trim().toLowerCase() ||
                              (inv.sellerName &&
                                s.supplierName &&
                                inv.sellerName
                                  .toLowerCase()
                                  .includes(s.supplierName.toLowerCase())),
                          );
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedSupplierModal({
                                  invoice: inv,
                                  contract,
                                  supplier: matchedSupplier,
                                })
                              }
                              title="Nhấp để xem chi tiết thông tin nhà cung cấp"
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                font: 'inherit',
                                cursor: 'pointer',
                                color: '#4f46e5',
                                fontWeight: 650,
                                textAlign: 'left',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <Building2
                                size={15}
                                color="#6366f1"
                                style={{ flexShrink: 0 }}
                              />
                              <span
                                style={{ textDecoration: 'underline', textUnderlineOffset: '3px' }}
                              >
                                {inv.sellerName || 'Chưa có tên NCC'}
                              </span>
                            </button>
                          );
                        })()}
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-field inv-mobile-route"
                        data-label="Vận chuyển"
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '12px',
                          }}
                        >
                          <span style={{ color: '#475569' }}>
                            {inv.portOfLoading || 'YOKOHAMA'}
                          </span>
                          <ArrowRight
                            size={13}
                            color="#94a3b8"
                          />
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>
                            {inv.portOfDischarge || 'CAT LAI'}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                          {cleanContainerName(inv.containerName || inv.containerDetails)}
                        </div>
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-field"
                        data-label="Ngày Invoice"
                      >
                        {inv.invoiceDate}
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-field inv-mobile-amount"
                        data-label="Tổng trị giá"
                        style={{ textAlign: 'right' }}
                      >
                        <InvoiceOverviewAmount
                          invoice={inv}
                          receipt={getReceivingRecord(inv)}
                        />
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-status"
                        style={{ textAlign: 'center' }}
                      >
                        {renderInvoiceStatus(inv, contract)}
                      </InvoiceOverviewCell>
                      <InvoiceOverviewCell
                        className="inv-mobile-actions"
                        style={{ textAlign: 'center' }}
                      >
                        {(() => {
                          const effectiveStatus = getEffectiveInvoiceStatus(inv, contract);
                          return (
                            <div
                              style={{
                                display: 'flex',
                                gap: '6px',
                                justifyContent: 'center',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                              }}
                            >
                              {/* ================= CÁC BUTTON CHUYỂN STAGE ================= */}
                              {effectiveStatus !== 'Cancelled' && (
                                <>
                                  {/* Luôn cho phép xem chi tiết hóa đơn ở mọi giai đoạn */}
                                  <button
                                    type="button"
                                    className="sc-btn-icon view"
                                    onClick={() => {
                                      setViewingInvoice(inv);
                                      setViewingDocPage(1);
                                    }}
                                    title="Xem chi tiết hóa đơn thương mại"
                                  >
                                    <Eye size={16} />
                                  </button>

                                  {/* GIAI ĐOẠN 1: Chờ xác nhận -> Nút Xác nhận và nút Đối chiếu (nếu có hợp đồng) */}
                                  {effectiveStatus === 'PendingConfirmation' && (
                                    <>
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-sm"
                                        style={{
                                          padding: '4px 10px',
                                          fontSize: '12px',
                                          color: '#ffffff',
                                          background: '#2563eb',
                                          borderColor: '#2563eb',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
                                        }}
                                        onClick={() => handleConfirmInvoice(inv)}
                                        title="Xác nhận Commercial Invoice với Hợp đồng Ngoại thương (chuyển sang Chờ giao hàng)"
                                      >
                                        <CheckCircle2 size={13} /> Xác Nhận
                                    </button>

                                      {contract && onOpenReconciliation && (
                                        <button
                                          type="button"
                                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                          style={{
                                            padding: '4px 9px',
                                            fontSize: '12px',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                          }}
                                          onClick={() => onOpenReconciliation(contract)}
                                          title="Xem bảng đối chiếu chi tiết giữa Invoice và Sales Contract"
                                        >
                                          <GitCompare size={13} /> Đối chiếu
                                      </button>
                                      )}
                                    </>
                                  )}

                                  {/* GIAI ĐOẠN 2: Chờ giao hàng -> Nút Đơn sắp đến cảng */}
                                  {effectiveStatus === 'WaitingDelivery' && (
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-sm"
                                      style={{
                                        padding: '4px 10px',
                                        fontSize: '12px',
                                        color: '#ffffff',
                                        background: '#0284c7',
                                        borderColor: '#0284c7',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                      }}
                                      onClick={() => handleStartApproachingPort(inv)}
                                      title="Chuyển sang trạng thái Đơn sắp đến cảng (Bắt đầu tính 7 ngày tàu đến cảng)"
                                    >
                                      <Ship size={13} /> Đơn sắp đến cảng
                                  </button>
                                  )}

                                  {/* GIAI ĐOẠN 2.5: Đơn sắp đến cảng -> Nút Đơn đã đến cảng + Giả lập mốc 3 ngày / 1 ngày */}
                                  {effectiveStatus === 'ApproachingPort' && (
                                    <div
                                      className="inv-port-arrival-actions"
                                      style={{
                                        display: 'inline-flex',
                                        flexDirection: 'column',
                                        gap: '4px',
                                        alignItems: 'flex-start',
                                      }}
                                    >
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-sm"
                                        style={{
                                          padding: '4px 10px',
                                          fontSize: '12px',
                                          color: '#ffffff',
                                          background: '#2563eb',
                                          borderColor: '#2563eb',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                        }}
                                        onClick={() => handleUpdateStage(inv, 'ArrivedAtPort')}
                                        title="Xác nhận tàu chở hàng đã cập cảng Việt Nam"
                                      >
                                        <Anchor size={13} /> Đơn đã đến cảng
                                    </button>
                                      <div
                                        className="inv-port-countdown-tags"
                                        style={{ display: 'inline-flex', gap: '4px' }}
                                      >
                                        <button
                                          type="button"
                                          style={{
                                            fontSize: '10px',
                                            padding: '1px 5px',
                                            background: '#fef3c7',
                                            color: '#b45309',
                                            border: '1px solid #fde68a',
                                            borderRadius: '3px',
                                            cursor: 'pointer',
                                            fontWeight: 600,
                                          }}
                                          onClick={() => handleSimulatePortMilestone(inv, 3)}
                                          title="Giả lập còn 3 ngày để kiểm tra Modal và Thông báo"
                                        >
                                        ⚡ Còn 3 ngày
                                      </button>
                                        <button
                                          type="button"
                                          style={{
                                            fontSize: '10px',
                                            padding: '1px 5px',
                                            background: '#fee2e2',
                                            color: '#b91c1c',
                                            border: '1px solid #fecaca',
                                            borderRadius: '3px',
                                            cursor: 'pointer',
                                            fontWeight: 600,
                                          }}
                                          onClick={() => handleSimulatePortMilestone(inv, 1)}
                                          title="Giả lập còn 1 ngày để kiểm tra Modal và Thông báo"
                                        >
                                        ⚡ Còn 1 ngày
                                      </button>
                                      </div>
                                    </div>
                                  )}

                                  {/* GIAI ĐOẠN 3: Đã đến cảng -> Nút Xác nhận hàng đã đến kho */}
                                  {effectiveStatus === 'ArrivedAtPort' && (
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-sm"
                                      style={{
                                        padding: '4px 10px',
                                        fontSize: '12px',
                                        color: '#ffffff',
                                        background: '#059669',
                                        borderColor: '#059669',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                      }}
                                      onClick={() => handleUpdateStage(inv, 'ContainerAtWarehouse')}
                                      title="Xác nhận hàng hóa đã được vận chuyển đến kho công ty"
                                    >
                                      <Truck size={13} /> Xác nhận hàng đã đến kho
                                  </button>
                                  )}

                                  {/* GIAI ĐOẠN 4: Container đã đến kho -> Button Tạo Phiếu Nhập Kho */}
                                  {effectiveStatus === 'ContainerAtWarehouse' &&
                                    !hasReceivingRecord(inv) && (
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-sm"
                                        style={{
                                          padding: '4px 10px',
                                          fontSize: '12px',
                                          color: '#ffffff',
                                          background: '#16a34a',
                                          borderColor: '#16a34a',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          boxShadow: '0 2px 6px rgba(22, 163, 74, 0.35)',
                                        }}
                                        onClick={() => handleCreateReceivingRecord(inv)}
                                        title="Mở biểu mẫu Tạo Phiếu Nhập Kho để kiểm đếm thực nhận"
                                      >
                                        <FilePlus size={13} /> Tạo Phiếu Nhập Kho
                                  </button>
                                    )}

                                  {/* GIAI ĐOẠN 5: Chờ nhập kho -> Button Xem Phiếu Nhập Kho */}
                                  {hasReceivingRecord(inv) && effectiveStatus !== 'Completed' && (
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-sm"
                                      style={{
                                        padding: '4px 10px',
                                        fontSize: '12px',
                                        color: '#ffffff',
                                        background: '#7c3aed',
                                        borderColor: '#7c3aed',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        boxShadow: '0 2px 6px rgba(124, 58, 237, 0.3)',
                                      }}
                                      onClick={() => {
                                        const record = getReceivingRecord(inv);
                                        if (record && onOpenReceivingRecord) {
                                          onOpenReceivingRecord(record, inv);
                                        } else if (onSelectReceiving) {
                                          onSelectReceiving(inv);
                                        }
                                      }}
                                      title="Mở Phiếu Nhập Kho liên kết để kiểm đếm thực nhận"
                                    >
                                      <PackageCheck size={13} /> Xem Phiếu Nhập Kho
                                  </button>
                                  )}
                                </>
                              )}

                              {/* Nút HỦY hoặc Badge ĐÃ HỦY */}
                              {effectiveStatus === 'Cancelled' ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontSize: '12px',
                                    color: '#991b1b',
                                    padding: '4px 8px',
                                    background: '#fef2f2',
                                    borderRadius: '4px',
                                    border: '1px solid #fecaca',
                                    fontWeight: 600,
                                  }}
                                  title="Giao dịch này đã bị hủy"
                                >
                                  <Ban size={13} /> Đã hủy
                              </span>
                              ) : (
                                (() => {
                                  const isCancelDisabled =
                                    [
                                      'ContainerAtWarehouse',
                                      'AwaitingReceiving',
                                      'WaitingReceiving',
                                      'Completed',
                                      'Paid',
                                    ].includes(effectiveStatus) ||
                                    hasReceivingRecord(inv) ||
                                    inv.status === 'ContainerAtWarehouse' ||
                                    inv.status === 'AwaitingReceiving' ||
                                    inv.status === 'Completed';

                                  return (
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                      disabled={isCancelDisabled}
                                      style={{
                                        padding: '4px 9px',
                                        fontSize: '12px',
                                        color: isCancelDisabled ? '#94a3b8' : '#dc2626',
                                        borderColor: isCancelDisabled ? '#cbd5e1' : '#fca5a5',
                                        background: isCancelDisabled ? '#f1f5f9' : '#fff5f5',
                                        fontWeight: 600,
                                        cursor: isCancelDisabled ? 'not-allowed' : 'pointer',
                                        opacity: isCancelDisabled ? 0.55 : 1,
                                      }}
                                      onClick={() => {
                                        if (isCancelDisabled) {
                                          return;
                                        }
                                        setCancellingInvoice(inv);
                                      }}
                                      title={
                                        isCancelDisabled
                                          ? 'Không thể hủy: Đơn hàng đã ở trạng thái Container đã đến kho hoặc đang/đã nhập kho.'
                                          : 'Hủy giao dịch (hủy Invoice và Sales Contract liên kết)'
                                      }
                                    >
                                      <Ban size={13} /> Hủy
                                </button>
                                  );
                                })()
                              )}
                            </div>
                          );
                        })()}
                      </InvoiceOverviewCell>
                    </InvoiceOverviewRow>
                  );
                })
              )}
            </InvoiceOverviewBody>
          </InvoiceOverview>
        </div>

        {/* Pagination Bar */}
        {filteredInvoices.length > 0 && (
          <div className="inv-pagination">
            <PaginationSummary
              count={Math.min(
                listPageSize,
                Math.max(0, filteredInvoices.length - (currentPage - 1) * listPageSize),
              )}
              total={filteredInvoices.length}
              label="hóa đơn"
            />
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* ================= MODAL 1: RECONCILIATION MATRIX (BẢNG ĐỐI CHIẾU THỪA THIẾU NHẦM LẪN) ================= */}
      {reconcileData && (
        <div
          className="inv-modal-overlay"
          onClick={() => setReconcileData(null)}
        >
          <div
            className="inv-modal-container"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inv-modal-header">
              <h4>
                <GitCompare
                  size={18}
                  color="#4f46e5"
                />
                Bảng Đối Chiếu: Invoice [{reconcileData.invoice.invoiceNo}] ⟷ Hợp Đồng [{reconcileData.contract?.contractNo || 'HĐ Gốc'}]
              </h4>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                onClick={() => setReconcileData(null)}
              >
                <X
                  size={18}
                  color="#64748b"
                />
              </button>
            </div>

            <div className="inv-modal-body">
              {/* Summary Metrics Bar */}
              <div className="inv-rec-summary-bar">
                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Hợp đồng đã ký</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#0f172a' }}
                  >
                    {reconcileData.result.summary.contractUnits} <small style={{ fontSize: '12px', fontWeight: 400 }}>cây</small>
                  </span>
                  <small style={{ color: '#64748b' }}>¥{reconcileData.result.summary.contractAmount.toLocaleString()}
                  </small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Invoice thực nhận</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#4f46e5' }}
                  >
                    {reconcileData.result.summary.invoiceUnits} <small style={{ fontSize: '12px', fontWeight: 400 }}>cây</small>
                  </span>
                  <small style={{ color: '#64748b' }}>¥{reconcileData.result.summary.invoiceAmount.toLocaleString()}
                  </small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Khớp hoàn toàn 100%</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#166534' }}
                  >
                    {reconcileData.result.summary.matchedCount}
                  </span>
                  <small style={{ color: '#166534' }}>Đúng Serial &amp; Model</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thiếu thông tin</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#0284c7' }}
                  >
                    {reconcileData.result.summary.missingInfoCount || 0}
                  </span>
                  <small style={{ color: '#0284c7' }}>Chưa có số Serial</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thiếu hàng</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#dc2626' }}
                  >
                    {reconcileData.result.summary.shortageCount}
                  </span>
                  <small style={{ color: '#dc2626' }}>HĐ có, Invoice không</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thừa hàng</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#7c3aed' }}
                  >
                    {reconcileData.result.summary.excessCount}
                  </span>
                  <small style={{ color: '#7c3aed' }}>Invoice có ngoài HĐ</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Nhầm lẫn Serial/Model</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#ea580c' }}
                  >
                    {reconcileData.result.summary.mismatchCount}
                  </span>
                  <small style={{ color: '#ea580c' }}>Giao sai số Serial</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Sai lệch đơn giá</span>
                  <span
                    className="inv-rec-metric-val"
                    style={{ color: '#b45309' }}
                  >
                    {reconcileData.result.summary.priceMismatchCount}
                  </span>
                  <small style={{ color: '#b45309' }}>
                    {reconcileData.result.summary.amountDiff !== 0
                      ? `${reconcileData.result.summary.amountDiff > 0 ? '+' : ''}¥${reconcileData.result.summary.amountDiff.toLocaleString()}`
                      : '¥0'}
                  </small>
                </div>
              </div>

              {/* Status Banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background:
                    reconcileData.result.summary.status === 'MATCHED' ? '#f0fdf4' : '#fffbeb',
                  border: `1px solid ${reconcileData.result.summary.status === 'MATCHED' ? '#bbf7d0' : '#fef08a'}`,
                  color: reconcileData.result.summary.status === 'MATCHED' ? '#166534' : '#92400e',
                  fontSize: '13px',
                  fontWeight: 600,
                  marginBottom: '16px',
                }}
              >
                {reconcileData.result.summary.status === 'MATCHED' ? (
                  <CheckCircle2
                    size={18}
                    color="#166534"
                  />
                ) : (
                  <AlertTriangle
                    size={18}
                    color="#d97706"
                  />
                )}
                <span>Kết luận đối chiếu: {reconcileData.result.summary.statusText}</span>
              </div>

              {/* Filter Tabs inside Modal */}
              <div className="inv-rec-tabs">
                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('all');
                    setRecPage(1);
                  }}
                >
                  Tất cả hạng mục
                  <span className="inv-rec-tab-count">{reconcileData.result.rows.length}</span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'matched' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('matched');
                    setRecPage(1);
                  }}
                >
                  <Check
                    size={14}
                    color="#166534"
                  /> Khớp hoàn toàn
                  <span className="inv-rec-tab-count">
                    {reconcileData.result.matchedRows.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'missing_info' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('missing_info');
                    setRecPage(1);
                  }}
                >
                  <AlertCircle
                    size={14}
                    color="#0284c7"
                  /> Thiếu thông tin
                  <span
                    className="inv-rec-tab-count"
                    style={{ background: '#e0f2fe', color: '#0369a1' }}
                  >
                    {reconcileData.result.missingInfoRows?.length || 0}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'shortage' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('shortage');
                    setRecPage(1);
                  }}
                >
                  <AlertCircle
                    size={14}
                    color="#dc2626"
                  /> Thiếu hàng
                  <span
                    className="inv-rec-tab-count"
                    style={{ background: '#fee2e2', color: '#991b1b' }}
                  >
                    {reconcileData.result.shortageRows.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'excess' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('excess');
                    setRecPage(1);
                  }}
                >
                  <PlusCircle
                    size={14}
                    color="#7c3aed"
                  /> Thừa hàng
                  <span
                    className="inv-rec-tab-count"
                    style={{ background: '#ede9fe', color: '#6d28d9' }}
                  >
                    {reconcileData.result.excessRows.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === 'mismatch' ? 'active' : ''}`}
                  onClick={() => {
                    setRecActiveTab('mismatch');
                    setRecPage(1);
                  }}
                >
                  <HelpCircle
                    size={14}
                    color="#ea580c"
                  /> Nhầm lẫn / Sai lệch
                  <span
                    className="inv-rec-tab-count"
                    style={{ background: '#ffedd5', color: '#9a3412' }}
                  >
                    {reconcileData.result.mismatchRows.length}
                  </span>
                </button>
              </div>

              {/* Color Guide Legend */}
              <div
                style={{
                  display: 'flex',
                  gap: '16px',
                  alignItems: 'center',
                  fontSize: '12px',
                  marginBottom: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      background: '#fee2e2',
                      border: '1px solid #ef4444',
                      display: 'inline-block',
                    }}
                  ></span>
                  <span style={{ color: '#991b1b', fontWeight: 600 }}>Bôi đỏ: Thừa hoặc thiếu hàng</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      background: '#fef3c7',
                      border: '1px solid #f59e0b',
                      display: 'inline-block',
                    }}
                  ></span>
                  <span style={{ color: '#92400e', fontWeight: 600 }}>Bôi vàng: Sai lệch thông tin (Serial, Model, Đơn giá)</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      background: '#f0f9ff',
                      border: '1px solid #0ea5e9',
                      display: 'inline-block',
                    }}
                  ></span>
                  <span style={{ color: '#0369a1', fontWeight: 600 }}>Bôi xanh lam: Thiếu thông tin (chưa có Serial)</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      background: '#ffffff',
                      border: '1px solid #22c55e',
                      display: 'inline-block',
                    }}
                  ></span>
                  <span style={{ color: '#166534', fontWeight: 600 }}>Trắng: Khớp hoàn toàn</span>
                </span>
              </div>

              {/* Reconciliation Comparison Table with 2 Information Columns (A <-> A) */}
              <div
                style={{
                  overflowX: 'auto',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#ffffff',
                }}
              >
                <table
                  className="inv-table document-comparison-table"
                  style={{
                    fontSize: '12px',
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                    width: '100%',
                  }}
                >
                  <thead>
                    <tr style={{ background: '#f8fafc' }}>
                      <th
                        rowSpan={2}
                        style={{
                          width: '40px',
                          textAlign: 'center',
                          background: '#f1f5f9',
                          borderRight: '1px solid #cbd5e1',
                          borderBottom: '1px solid #cbd5e1',
                        }}
                      >
                        STT
                      </th>
                      <th
                        colSpan={reconciliationFields.length}
                        style={{
                          textAlign: 'center',
                          background: '#eef2ff',
                          color: '#3730a3',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          padding: '8px',
                          borderRight: '2px solid #cbd5e1',
                          borderBottom: '1px solid #c7d2fe',
                        }}
                      >
                        📄 THÔNG TIN HỢP ĐỒNG (SALES CONTRACT)
                      </th>
                      <th
                        rowSpan={2}
                        style={{
                          width: '36px',
                          textAlign: 'center',
                          background: '#f1f5f9',
                          color: '#64748b',
                          fontWeight: 700,
                          borderRight: '1px solid #cbd5e1',
                          borderBottom: '1px solid #cbd5e1',
                        }}
                      >
                        ⟷
                      </th>
                      <th
                        colSpan={reconciliationFields.length}
                        style={{
                          textAlign: 'center',
                          background: '#f0fdf4',
                          color: '#166534',
                          fontWeight: 700,
                          fontSize: '12.5px',
                          padding: '8px',
                          borderBottom: '1px solid #bbf7d0',
                        }}
                      >
                        🧾 THÔNG TIN COMMERCIAL INVOICE
                      </th>
                    </tr>
                    <tr style={{ background: '#f8fafc' }}>
                      <ReconciliationColumnHeaders currency={reconcileData.invoice.currency} />
                      <ReconciliationColumnHeaders currency={reconcileData.invoice.currency} />
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRecRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={reconciliationFields.length * 2 + 2}
                          style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}
                        >
                          Không có hạng mục nào thuộc tab này.
                        </td>
                      </tr>
                    ) : (
                      paginatedRecRows.map((r, idx) => {
                        const rowIdx = (recPage - 1) * REC_PAGE_SIZE + idx + 1;
                        const isShortage = r.status === 'SHORTAGE';
                        const isExcess = r.status === 'EXCESS';
                        const isSerialMismatch = r.status === 'MISMATCH_SERIAL';
                        const isModelMismatch = r.status === 'MISMATCH_MODEL';
                        const isPriceMismatch = r.status === 'MISMATCH_PRICE';
                        const isMismatch = isSerialMismatch || isModelMismatch || isPriceMismatch;
                        const isMissingInfo = r.status === 'MISSING_INFO';

                        // Rule: Thừa hoặc thiếu thì bôi đỏ, sai thông tin thì bôi vàng, thiếu thông tin bôi xanh lam
                        let rowBg = '#ffffff';
                        let borderLeft = '4px solid transparent';

                        if (isShortage || isExcess) {
                          rowBg = '#fee2e2';
                          borderLeft = '4px solid #ef4444';
                        } else if (isMismatch) {
                          rowBg = '#fef3c7';
                          borderLeft = '4px solid #f59e0b';
                        } else if (isMissingInfo) {
                          rowBg = '#f0f9ff';
                          borderLeft = '4px solid #0ea5e9';
                        } else {
                          rowBg = '#ffffff';
                          borderLeft = '4px solid #22c55e';
                        }

                        return (
                          <tr
                            key={r.key || `rec-inv-row-${rowIdx}`}
                            style={{
                              background: rowBg,
                              borderBottom: '1px solid #e2e8f0',
                            }}
                          >
                            <td
                              style={{
                                textAlign: 'center',
                                fontWeight: 700,
                                color:
                                  isShortage || isExcess
                                    ? '#991b1b'
                                    : isMismatch
                                      ? '#92400e'
                                      : isMissingInfo
                                        ? '#0369a1'
                                        : '#64748b',
                                borderLeft: borderLeft,
                                borderRight: '1px solid #e2e8f0',
                              }}
                            >
                              {rowIdx}
                            </td>

                            {isExcess && !r.contractItem ? (
                              <td
                                colSpan={reconciliationFields.length}
                                className="document-missing-item"
                              >
                                — Không có trong Hợp đồng (Hàng thừa trên Invoice) —
                              </td>
                            ) : (
                              <ReconciliationItemCells
                                row={r}
                                side="contract"
                                currency={reconcileData.invoice.currency}
                              />
                            )}

                            {/* COMPARISON ICON ⟷ */}
                            <td
                              style={{
                                textAlign: 'center',
                                fontWeight: 700,
                                borderRight: '1px solid #cbd5e1',
                                fontSize: '14px',
                              }}
                            >
                              {isShortage || isExcess ? (
                                <span
                                  title="Thừa / Thiếu hàng"
                                  style={{ color: '#dc2626' }}
                                >✕</span>
                              ) : isMismatch ? (
                                <span
                                  title="Sai lệch thông tin"
                                  style={{ color: '#d97706' }}
                                >≠</span>
                              ) : isMissingInfo ? (
                                <span
                                  title="Thiếu thông tin Serial (Trùng khớp Maker, Model & Giá)"
                                  style={{ color: '#0284c7', fontWeight: 700 }}
                                >~</span>
                              ) : (
                                <span
                                  title="Khớp hoàn toàn 100%"
                                  style={{ color: '#16a34a' }}
                                >✔</span>
                              )}
                            </td>

                            {isShortage && !r.invoiceItem ? (
                              <td
                                colSpan={reconciliationFields.length}
                                className="document-missing-item"
                              >
                                — Thiếu trong Invoice (Bên bán chưa xuất hàng) —
                              </td>
                            ) : (
                              <ReconciliationItemCells
                                row={r}
                                side="invoice"
                                currency={reconcileData.invoice.currency}
                              />
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Modal Pagination */}
              {totalRecPages > 1 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: '12px',
                    padding: '6px 0',
                  }}
                >
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Trang {recPage} / {totalRecPages} ({currentRecRows.length} mục)
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      disabled={recPage <= 1}
                      onClick={() => setRecPage((p) => p - 1)}
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      disabled={recPage >= totalRecPages}
                      onClick={() => setRecPage((p) => p + 1)}
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="inv-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => window.print()}
                title="In biên bản đối chiếu"
              >
                <Printer size={15} /> In Biên Bản Đối Chiếu
              </button>

              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                onClick={() => setReconcileData(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: IMPORT INVOICE & REAL-TIME RECONCILIATION PREVIEW ================= */}
      {isImportModalOpen && (
        <div
          className="inv-modal-overlay"
          onClick={closeInvoiceImport}
        >
          <div
            inert={invoiceImportSave.saving ? '' : undefined}
            aria-busy={invoiceImportSave.saving}
            className="inv-modal-container inv-import-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inv-modal-header">
              <h4>
                <Upload
                  size={18}
                  color="#7c3aed"
                />
                Tiếp Nhận Commercial Invoice &amp; Tự Động Đối Chiếu Với Hợp Đồng
              </h4>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                onClick={closeInvoiceImport}
              >
                <X
                  size={18}
                  color="#64748b"
                />
              </button>
            </div>

            <ImportPdfPanel
              file={sourcePdf}
              bodyClassName="inv-modal-body"
            >
              {sourcePdf && !importPreview && (
                <div>
                  <ImportPdfToggle /> {importLoading && pdfProgress}
                </div>
              )}
              {/* Target Contract Selector */}
              <div
                className="inv-import-target"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  padding: '14px 18px',
                  background: '#f8fafc',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>HỢP ĐỒNG ĐỐI CHIẾU MỤC TIÊU:</span>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}
                  >
                    <FileText
                      size={18}
                      color="#4f46e5"
                    />
                    <select
                      className="inv-select"
                      style={{ fontWeight: 700, color: '#1e1b4b' }}
                      value={targetContract?.contractId || ''}
                      onChange={(e) => {
                        resetImportPreview();
                        setTargetContract(
                          eligibleContracts.find((c) => String(c.contractId) === e.target.value),
                        );
                      }}
                    >
                      {eligibleContracts.map((c) => (
                        <option
                          key={c.contractId}
                          value={c.contractId}
                        >
                          {c.contractNo} — {c.sellerName} ({c.totalUnits} cây đàn)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{
                      background: '#f5f3ff',
                      borderColor: '#7c3aed',
                      color: '#7c3aed',
                      fontWeight: 600,
                    }}
                    onClick={handleLoadSampleEpcoInvoice}
                    title="Nạp ngay hóa đơn chuẩn từ file EPCO INC. EP-260707"
                  >
                    ⚡ Nạp mẫu chuẩn EPCO (EP-260707)
                  </button>

                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{
                      background: '#fff7ed',
                      borderColor: '#ea580c',
                      color: '#c2410c',
                      fontWeight: 600,
                    }}
                    onClick={handleLoadDiscrepancyInvoice}
                    title="Nạp hóa đơn có sai lệch để thử nghiệm đối chiếu thừa thiếu nhầm lẫn"
                  >
                    🧪 Thử nghiệm đối chiếu Thừa / Thiếu / Nhầm
                  </button>
                </div>
              </div>

              {/* Upload Drop Zone */}
              <div
                style={{
                  border: isDragging ? '2px dashed #7c3aed' : '2px dashed #cbd5e1',
                  background: isDragging ? '#f5f3ff' : '#faf5ff',
                  borderRadius: '12px',
                  padding: '24px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  marginBottom: '20px',
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const files = e.dataTransfer.files;
                  if (files && files.length > 0) {
                    handleFileSelected(files[0]);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  accept={`.pdf,${importImageExtensions},.xlsx,.xls,.csv,.txt`}
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFileSelected(e.target.files[0]);
                      e.target.value = '';
                    }
                  }}
                />
                <Upload
                  size={32}
                  color="#7c3aed"
                  style={{ margin: '0 auto 8px auto', display: 'block' }}
                />
                <strong style={{ color: '#4c1d95', fontSize: '14px' }}>
                  Kéo thả Commercial Invoice hoặc nhấp để chọn tệp
                </strong>
                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                  PDF, ảnh scan PNG/JPG, Excel, CSV hoặc TXT
                </p>
                {importLoading && (
                  <div
                    style={{
                      marginTop: '10px',
                      color: '#7c3aed',
                      fontWeight: 600,
                      fontSize: '13px',
                    }}
                  >
                    Đang đọc và phân tích file hóa đơn...
                  </div>
                )}
              </div>

              {/* Instant Reconciliation Preview */}
              {importPreview && importReconciliation && (
                <div
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '16px',
                    background: '#ffffff',
                  }}
                >
                  <div className="inv-import-preview-heading">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileCheck
                        size={20}
                        color="#166534"
                      />
                      <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                        Kết quả đọc file &amp; Đối chiếu sơ bộ: Invoice [{importPreview.invoiceNo}]
                      </strong>
                      <ImportPdfToggle disabled={invalidItem} />
                    </div>

                    <span
                      className={`inv-badge ${
                        importReconciliation.summary.status === 'MATCHED'
                          ? 'inv-badge-matched'
                          : 'inv-badge-discrepancy'
                      }`}
                    >
                      {importReconciliation.summary.statusText}
                    </span>
                  </div>

                  {/* Comparison Summary KPIs */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                      gap: '10px',
                      background: '#f8fafc',
                      padding: '12px',
                      borderRadius: '8px',
                      marginBottom: '14px',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>TỔNG ĐÀN HĐ</span>
                      <div style={{ fontSize: '17px', fontWeight: 700 }}>
                        {importReconciliation.summary.contractUnits} cây</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>TỔNG ĐÀN INVOICE</span>
                      <div style={{ fontSize: '17px', fontWeight: 700, color: '#4f46e5' }}>
                        {importReconciliation.summary.invoiceUnits} cây
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#166534' }}>TRÙNG KHỚP 100%</span>
                      <div style={{ fontSize: '17px', fontWeight: 700, color: '#166534' }}>
                        {importReconciliation.summary.matchedCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#dc2626' }}>THIẾU HÀNG</span>
                      <div style={{ fontSize: '17px', fontWeight: 700, color: '#dc2626' }}>
                        {importReconciliation.summary.shortageCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#7c3aed' }}>THỪA HÀNG</span>
                      <div style={{ fontSize: '17px', fontWeight: 700, color: '#7c3aed' }}>
                        {importReconciliation.summary.excessCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#ea580c' }}>NHẦM LẪN SERIAL</span>
                      <div style={{ fontSize: '17px', fontWeight: 700, color: '#ea580c' }}>
                        {importReconciliation.summary.mismatchCount}
                      </div>
                    </div>
                  </div>

                  {!importPreview.pdfReview && importReviewIssue(importPreview) && (
                    <p role="status">{importReviewIssue(importPreview)}</p>
                  )}
                  <ImportPianoReview
                    session={pdfPassword.session.current}
                    draft={importPreview}
                    reconciliation={importReconciliation}
                    onInvalid={setInvalidItem}
                    disabled={invoiceImportSave.saving}
                    onChange={(next) => {
                      setImportPreview(next);
                      setImportReconciliation(
                        invoiceService.reconcile(next, targetContract || contracts[0]),
                      );
                    }}
                  />
                  {importReconciliation.rows.some(
                    (row) => !row.invoiceItem && row.contractItem,
                  ) && (
                    <details className="inv-import-missing">
                      <summary>Dòng hợp đồng chưa có trong Invoice</summary>
                      <ul>
                        {importReconciliation.rows
                          .filter((row) => !row.invoiceItem && row.contractItem)
                          .map((row) => (
                            <li key={row.key}>
                              {[
                                row.contractItem.maker,
                                row.contractItem.modelNo,
                                row.contractItem.serialNo,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                              {' — '}
                              {row.contractQty} {row.contractItem.usedInstrument}
                            </li>
                          ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </ImportPdfPanel>

            <div className="inv-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={closeInvoiceImport}
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
                disabled={!importPreview || invalidItem || invoiceImportSave.saving}
                onClick={handleSaveImportedInvoice}
              >
                <Check size={16} /> Lưu Commercial Invoice &amp; Xác Nhận Đối Chiếu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: INVOICE DOCUMENT VIEWER (COMMERCIAL INVOICE OFFICIAL FORMAT) ================= */}
      {viewingInvoice && (
        <div className="inv-document-page-view">
          <div className="inv-document-page-shell">
            <div className="inv-document-detail-header">
              <div className="inv-document-header-title">
                <h2 style={{ margin: 0 }}>
                  <Receipt
                    size={20}
                    color="#7c3aed"
                  />
                  Commercial Invoice: {viewingInvoice.invoiceNo}
                </h2>
                {invoices.length > 1 &&
                  (isMobileView ? (
                    <MobileSelect
                      label="Chuyển Invoice"
                      value={String(viewingInvoice.invoiceId || viewingInvoice.invoiceNo)}
                      options={invoices.map((invoice) => ({
                        value: String(invoice.invoiceId || invoice.invoiceNo),
                        label: `Invoice: ${invoice.invoiceNo}`,
                      }))}
                      onChange={(value) => {
                        const selected = invoices.find(
                          (invoice) => String(invoice.invoiceId || invoice.invoiceNo) === value,
                        );
                        if (selected) {
                          setViewingInvoice(selected);
                        }
                      }}
                    />
                  ) : (
                    <select
                      value={viewingInvoice.invoiceId || viewingInvoice.invoiceNo}
                      onChange={(e) => {
                        const selected = invoices.find(
                          (i) =>
                            String(i.invoiceId) === e.target.value ||
                            i.invoiceNo === e.target.value,
                        );
                        if (selected) {
                          setViewingInvoice(selected);
                          setViewingDocPage(1);
                        }
                      }}
                      style={{
                        fontSize: '12.5px',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid #c4b5fd',
                        background: '#faf5ff',
                        color: '#6d28d9',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                      title="Chuyển nhanh sang xem hóa đơn khác"
                    >
                      {invoices.map((inv) => (
                        <option
                          key={inv.invoiceId || inv.invoiceNo}
                          value={inv.invoiceId || inv.invoiceNo}
                        >
                        Invoice: {inv.invoiceNo} {inv.contractNo ? `(HĐ: ${inv.contractNo})` : ''}
                        </option>
                      ))}
                    </select>
                  ))}
              </div>
              <div className="inv-document-header-actions">
                {(() => {
                  const linkedContract = contracts.find(
                    (c) =>
                      (viewingInvoice.contractId &&
                        String(c.contractId) === String(viewingInvoice.contractId)) ||
                      (viewingInvoice.contractNo &&
                        c.contractNo &&
                        c.contractNo.toLowerCase() === viewingInvoice.contractNo.toLowerCase()),
                  );
                  const effStatus = getEffectiveInvoiceStatus(viewingInvoice, linkedContract);
                  const isConfirmed = Boolean(
                    effStatus &&
                    effStatus !== 'PendingConfirmation' &&
                    effStatus !== 'Draft' &&
                    effStatus !== 'Cancelled',
                  );

                  return (
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      disabled={!isConfirmed}
                      style={
                        !isConfirmed
                          ? {
                              color: '#94a3b8',
                              borderColor: '#cbd5e1',
                              background: '#f1f5f9',
                              cursor: 'not-allowed',
                              opacity: 0.6,
                            }
                          : {
                              color: '#7c3aed',
                              borderColor: '#c4b5fd',
                              background: '#faf5ff',
                              cursor: 'pointer',
                            }
                      }
                      onClick={() => handleOpenPaymentNote(viewingInvoice)}
                      title={
                        !isConfirmed
                          ? 'Chưa xác nhận Invoice: Vui lòng Xác Nhận Commercial Invoice trước khi lập/xem Ghi chú thanh toán.'
                          : 'Ghi chú thanh toán'
                      }
                    >
                      <Receipt size={14} /> Ghi chú thanh toán
                    </button>
                  );
                })()}
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm export-file-button export-file-blue"
                  onClick={() => handleExportOriginalInvoice(viewingInvoice)}
                  title="Xuất file hóa đơn gốc đã import"
                  disabled={isExportingOriginal}
                >
                  <Download size={14} /> {isExportingOriginal ? 'Đang tải...' : 'Xuất file'}
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm back-action-button"
                  onClick={handleBackToList}
                >
                  <ArrowLeft size={16} /> Quay lại
                </button>
              </div>
            </div>

            <div className="inv-document-detail-body">
              <div className="inv-invoice-detail-content">
                <div className="inv-invoice-detail-summary">
                  <div>
                    <span>Số hóa đơn</span>
                    <strong>{viewingInvoice.invoiceNo}</strong>
                  </div>
                  <div>
                    <span>Ngày hóa đơn</span>
                    <strong>{viewingInvoice.invoiceDate || '—'}</strong>
                  </div>
                  <div>
                    <span>Sales Contract liên kết</span>
                    {viewingInvoice.contractNo ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToContract) {
                            onNavigateToContract(viewingInvoice.contractNo);
                          } else {
                            navigate(
                              `?tab=contracts&viewContract=${encodeURIComponent(viewingInvoice.contractNo)}`,
                            );
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          color: '#4f46e5',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontFamily: 'monospace',
                          textDecoration: 'underline',
                        }}
                        title="Xem chi tiết Sales Contract liên kết"
                      >
                        <FileText size={13} />
                        {viewingInvoice.contractNo}
                        <ExternalLink size={11} />
                      </button>
                    ) : (
                      <strong>—</strong>
                    )}
                  </div>
                  <div>
                    <span>Tổng sản phẩm</span>
                    <strong>{viewingInvoice.totalUnits || 0} cây</strong>
                  </div>
                  <div>
                    <span>Tổng giá trị</span>
                    <strong className="inv-invoice-detail-money">¥{Number(viewingInvoice.totalAmount || 0).toLocaleString()}
                    </strong>
                  </div>
                </div>

                <div className="inv-invoice-detail-grid">
                  <section className="inv-invoice-detail-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                      }}
                    >
                      <h3 style={{ margin: 0 }}>Thông tin nhà cung cấp</h3>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                        onClick={() => {
                          const matchedSupplier = (suppliers || []).find(
                            (s) =>
                              s.supplierName?.trim().toLowerCase() ===
                                viewingInvoice.sellerName?.trim().toLowerCase() ||
                              (viewingInvoice.sellerName &&
                                s.supplierName &&
                                viewingInvoice.sellerName
                                  .toLowerCase()
                                  .includes(s.supplierName.toLowerCase())),
                          );
                          const linkedContract = contracts.find(
                            (c) =>
                              c.contractNo === viewingInvoice.contractNo ||
                              c.contractId === viewingInvoice.contractId,
                          );
                          setSelectedSupplierModal({
                            invoice: viewingInvoice,
                            contract: linkedContract,
                            supplier: matchedSupplier,
                          });
                        }}
                      >
                        <Building2
                          size={12}
                          color="#6366f1"
                        /> Chi tiết NCC
                      </button>
                    </div>
                    <dl>
                      <div>
                        <dt>Tên công ty</dt>
                        <dd>{viewingInvoice.sellerName || 'EPCO INC.'}</dd>
                      </div>
                      <div>
                        <dt>Địa chỉ</dt>
                        <dd>{viewingInvoice.sellerAddress || '—'}</dd>
                      </div>
                      <div>
                        <dt>Điện thoại</dt>
                        <dd>{viewingInvoice.sellerTel || '—'}</dd>
                      </div>
                    </dl>
                  </section>
                  <section className="inv-invoice-detail-card">
                    <h3>Thông tin bên mua và vận chuyển</h3>
                    <dl>
                      <div>
                        <dt>Bên mua</dt>
                        <dd>{viewingInvoice.buyerName || '—'}</dd>
                      </div>
                      <div>
                        <dt>Tuyến vận chuyển</dt>
                        <dd>
                          {viewingInvoice.portOfLoading || 'YOKOHAMA'} → {viewingInvoice.portOfDischarge || 'CAT LAI'}
                        </dd>
                      </div>
                      <div>
                        <dt>Ngày giao hàng</dt>
                        <dd>{viewingInvoice.shipmentDate || '—'}</dd>
                      </div>
                      <div>
                        <dt>Thanh toán</dt>
                        <dd>{viewingInvoice.termsOfPayment || '—'}</dd>
                      </div>
                    </dl>
                  </section>
                </div>

                {extraReceivedItems.length > 0 && (
                  <section className="inv-invoice-detail-card">
                    <h3>Sản phẩm thực nhận ngoài Invoice</h3>
                    {extraReceivedItems.map((item, index) => (
                      <dl key={item.serialNo || index}>
                        <div>
                          <dt>Sản phẩm</dt>
                          <dd>
                            {[item.usedInstrument, item.maker, item.modelNo]
                              .filter(Boolean)
                              .join(' · ')}
                          </dd>
                        </div>
                        <div>
                          <dt>Serial</dt>
                          <dd>{item.serialNo || '—'}</dd>
                        </div>
                        <div>
                          <dt>Số lượng</dt>
                          <dd>{item.quantity ?? 1}</dd>
                        </div>
                        <div>
                          <dt>Vị trí lúc nhập</dt>
                          <dd>{item.locationLabelAtReceiving || '—'}</dd>
                        </div>
                      </dl>
                    ))}
                  </section>
                )}

                <div className="inv-invoice-products-heading">
                  <div>
                    <h3>Danh sách sản phẩm</h3>
                    <span role="status">
                      {docSearch.trim()
                        ? `${filteredDocItems.length} / ${docItems.length}`
                        : docItems.length} sản phẩm</span>
                  </div>
                  <div className="inv-product-search">
                    <Search
                      size={16}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Tìm sản phẩm trong Invoice"
                      placeholder="Tìm Serial, Model, Hãng, tên sản phẩm..."
                      value={docSearch}
                      onChange={(event) => setDocSearch(event.target.value)}
                    />
                    {docSearch && (
                      <button
                        type="button"
                        aria-label="Xóa tìm kiếm sản phẩm"
                        onClick={() => setDocSearch('')}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                {isMobileView ? (
                  <>
                    <div
                      className="inv-product-card-list"
                      role="list"
                      aria-label="Danh sách sản phẩm Invoice"
                    >
                      {paginatedDocItems.length === 0 ? (
                        <p className="inv-product-empty">{docEmptyMessage}</p>
                      ) : (
                        paginatedDocItems.map((item, i) => (
                          <article
                            className="inv-product-card"
                            role="listitem"
                            key={i}
                          >
                            <header>
                              <span>#{(viewingDocPage - 1) * docPageSize + i + 1}</span>
                              <h4>
                                {[item.maker, item.modelNo].filter(Boolean).join(' ') ||
                                  item.name ||
                                  item.usedInstrument ||
                                  'Sản phẩm'}
                              </h4>
                            </header>
                            <p>{item.usedInstrument || item.type || '—'}</p>
                            <dl>
                              <div className="serial">
                                <dt>Serial</dt>
                                <dd>{item.serialNo || '—'}</dd>
                              </div>
                              <div>
                                <dt>Số lượng</dt>
                                <dd>{item.quantity ?? 1}</dd>
                              </div>
                              <div>
                                <dt>Năm sản xuất</dt>
                                <dd>{item.year || '—'}</dd>
                              </div>
                              <div>
                                <dt>Xuất xứ</dt>
                                <dd>{item.origin || '—'}</dd>
                              </div>
                              {receivedQuantityByItem && (
                                <div>
                                  <dt>Thực nhận</dt>
                                  <dd>
                                    <InvoiceItemReceivingBadge
                                      received={receivedQuantityByItem.get(item)}
                                      expected={item.quantity ?? 1}
                                      shortageResolution={shortageResolution}
                                    />
                                  </dd>
                                </div>
                              )}
                            </dl>
                            <footer>
                              <span>Đơn giá</span>
                              <strong>¥{Number(item.price || 0).toLocaleString('vi-VN')}</strong>
                            </footer>
                          </article>
                        ))
                      )}
                    </div>
                    <div className="inv-mobile-document-total">
                      <span>
                        {stripContainerTotal(viewingInvoice.containerDetails) ||
                          '1 x 40ftHQ CONTAINER'}
                      </span>
                      <span>Tổng số lượng: <b>{viewingInvoice.totalUnits || 0} cây</b>
                      </span>
                      <div>
                        <span>Tổng trị giá</span>
                        <div className="inv-mobile-total-money">
                          {renderInvoiceTotal(viewingInvoice)}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="inv-invoice-table-scroll">
                    <table className="inv-doc-items-table">
                      <thead>
                        <tr>
                          <th style={{ width: '35px' }}>NO.</th>
                          <th>USED INSTRUMENT</th>
                          <th>MAKER</th>
                          <th>MODEL NO.</th>
                          <th>SERIAL NO.</th>
                          <th style={{ width: '50px' }}>QUANTITY</th>
                          <th style={{ width: '50px' }}>YEAR</th>
                          <th style={{ width: '50px' }}>ORIGIN</th>
                          <th style={{ width: '85px' }}>PRICE (JP YEN)</th>
                          {receivedQuantityByItem && (
                            <th
                              scope="col"
                              className="inv-received-cell"
                            >THỰC NHẬN</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedDocItems.length === 0 && (
                          <tr>
                            <td
                              colSpan={receivedQuantityByItem ? 10 : 9}
                              className="inv-product-search-empty"
                            >
                              {docEmptyMessage}
                            </td>
                          </tr>
                        )}
                        {paginatedDocItems.map((item, i) => {
                          const itemIdx = (viewingDocPage - 1) * docPageSize + i + 1;
                          return (
                            <tr key={i}>
                              <td style={{ textAlign: 'center' }}>{item.no || itemIdx}</td>
                              <td>{item.usedInstrument}</td>
                              <td>{item.maker}</td>
                              <td>{item.modelNo}</td>
                              <td style={{ fontFamily: 'monospace' }}>{item.serialNo || ''}</td>
                              <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                              <td style={{ textAlign: 'center' }}>{item.year || ''}</td>
                              <td style={{ textAlign: 'center' }}>{item.origin || ''}</td>
                              <td style={{ textAlign: 'right' }}>¥{Number(item.price || 0).toLocaleString()}
                              </td>
                              {receivedQuantityByItem && (
                                <td className="inv-received-cell">
                                  <InvoiceItemReceivingBadge
                                    received={receivedQuantityByItem.get(item)}
                                    expected={item.quantity ?? 1}
                                    shortageResolution={shortageResolution}
                                  />
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr style={{ fontWeight: 800 }}>
                          <td
                            colSpan={5}
                            style={{ textAlign: 'right' }}
                          >
                        TOTAL: {stripContainerTotal(viewingInvoice.containerDetails) ||
                              '1 x 40ftHQ CONTAINER'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {viewingInvoice.totalUnits} UNITS.</td>
                          <td
                            colSpan={2}
                            style={{ textAlign: 'right' }}
                          >C.I.F. TOTAL:</td>
                          <td style={{ textAlign: 'right', color: '#166534' }}>
                            {renderInvoiceTotal(viewingInvoice)}
                          </td>
                          {receivedQuantityByItem && <td />}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {/* Doc Pagination Controls */}
                {filteredDocItems.length > 0 && (
                  <div className="inv-doc-pagination">
                    <PaginationSummary
                      count={paginatedDocItems.length}
                      total={filteredDocItems.length}
                      label="sản phẩm"
                    />
                    <Pagination
                      page={viewingDocPage}
                      totalPages={totalDocPages}
                      onChange={setViewingDocPage}
                    />
                  </div>
                )}

                <section className="inv-invoice-detail-card inv-invoice-bank-card">
                  <h3>Thông tin ngân hàng</h3>
                  <dl>
                    <div>
                      <dt>Ngân hàng</dt>
                      <dd>{viewingInvoice.bankDetails?.payingBank || 'MUFG BANK, LTD.'}</dd>
                    </div>
                    <div>
                      <dt>Chi nhánh</dt>
                      <dd>{viewingInvoice.bankDetails?.branch || 'SOKA BRANCH'}</dd>
                    </div>
                    <div>
                      <dt>SWIFT</dt>
                      <dd>{viewingInvoice.bankDetails?.swiftCode || 'BOTKJPJT'}</dd>
                    </div>
                    <div>
                      <dt>Số tài khoản</dt>
                      <dd>{viewingInvoice.bankDetails?.accountNumber || '291-1496330'}</dd>
                    </div>
                    <div>
                      <dt>Người thụ hưởng</dt>
                      <dd>{viewingInvoice.bankDetails?.beneficiaryName || 'EPCO Inc.'}</dd>
                    </div>
                  </dl>
                </section>
              </div>
            </div>

            <div className="inv-document-detail-footer">
              <div
                className="workflow-screen-links"
                aria-label="Liên kết hồ sơ liên quan"
              >
                {getReceivingRecord(viewingInvoice) && (
                  <button
                    type="button"
                    className="workflow-screen-link"
                    onClick={() =>
                      onOpenReceivingRecord?.(getReceivingRecord(viewingInvoice), viewingInvoice)
                    }
                  >
                    <ExternalLink size={14} /> Phiếu nhập kho {getReceivingRecord(viewingInvoice).receivingCode}
                  </button>
                )}
              </div>

              {getEffectiveInvoiceStatus(
                viewingInvoice,
                contracts.find(
                  (c) =>
                    c.contractNo === viewingInvoice.contractNo ||
                    c.contractId === viewingInvoice.contractId,
                ),
              ) === 'PendingConfirmation' && (
                <button
                  type="button"
                  className="sbm-btn"
                  style={{
                    background: '#2563eb',
                    borderColor: '#2563eb',
                    color: '#fff',
                    fontWeight: 700,
                  }}
                  onClick={async () => {
                    const invoice = viewingInvoice;
                    setViewingInvoice(null);
                    await handleConfirmInvoice(invoice);
                  }}
                  title="Xác nhận Commercial Invoice với Hợp đồng (chuyển sang Chờ giao hàng)"
                >
                  <CheckCircle2 size={15} /> Xác Nhận Commercial Invoice
                </button>
              )}

              {getEffectiveInvoiceStatus(
                viewingInvoice,
                contracts.find(
                  (c) =>
                    c.contractNo === viewingInvoice.contractNo ||
                    c.contractId === viewingInvoice.contractId,
                ),
              ) === 'ContainerAtWarehouse' &&
                !hasReceivingRecord(viewingInvoice) && (
                  <button
                    type="button"
                    className="sbm-btn"
                    style={{
                      background: '#16a34a',
                      borderColor: '#16a34a',
                      color: '#fff',
                    }}
                    onClick={() => {
                      const invoice = viewingInvoice;
                      setViewingInvoice(null);
                      handleCreateReceivingRecord(invoice);
                    }}
                  >
                    <FilePlus size={15} /> Tạo Phiếu Nhập Kho
                </button>
                )}

              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                onClick={() => handleOpenContractReconciliation(viewingInvoice)}
              >
                <GitCompare size={14} /> Chuyển Sang Bảng Đối Chiếu
              </button>

              <button
                type="button"
                className="sbm-btn sbm-btn-outline back-action-button"
                onClick={handleBackToList}
              >
                <ArrowLeft size={16} /> Quay lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 4: GHI CHÚ THANH TOÁN (PAYMENT NOTE) ================= */}
      {paymentNoteModalInvoice &&
        createPortal(
          <div
            className="inv-modal-overlay inv-payment-note-overlay"
            onClick={() => setPaymentNoteModalInvoice(null)}
          >
            <div
              className="inv-pn-modal-container"
              role="dialog"
              aria-modal="true"
              aria-labelledby="inv-payment-note-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="inv-modal-header">
                <div className="inv-pn-heading">
                  <Receipt
                    size={20}
                    color="#7c3aed"
                  />
                  <div>
                    <h4 id="inv-payment-note-title">
                    Biểu Mẫu Ghi Chú Thanh Toán
                  </h4>
                    <small style={{ color: '#64748b' }}>
                    Invoice: <strong style={{ color: '#7c3aed' }}>
                        {paymentNoteModalInvoice.invoiceNo}
                      </strong> • Hợp đồng: <strong>{paymentNoteModalInvoice.contractNo || 'EP-260707'}</strong>
                    </small>
                  </div>
                </div>

                <div className="inv-pn-header-actions">
                  <div
                    className="inv-pn-rate"
                    title="Tỷ giá JPY/VNĐ được cập nhật tự động theo thời gian thực"
                  >
                    <span
                      className="inv-pn-rate-indicator"
                      aria-hidden="true"
                    />
                    <span>
                    Tỷ giá thời gian thực:{" "}
                    <strong style={{ color: '#15803d' }}>1 JPY ≈ {Number(exchangeRate).toFixed(2)} VNĐ</strong>
                    </span>
                    <button
                      type="button"
                      className="inv-pn-refresh-rate"
                      onClick={fetchLiveRate}
                      title="Làm mới tỷ giá thời gian thực"
                    >
                      <RotateCcw
                        size={12}
                        style={{
                          animation: isLoadingRate ? 'spin 1s linear infinite' : 'none',
                        }}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="sbm-btn sc-btn-primary sbm-btn-sm"
                    style={{ background: '#16a34a', borderColor: '#16a34a' }}
                    onClick={handleSavePaymentNote}
                  >
                    <Save size={13} /> Lưu Ghi Chú
                </button>
                </div>

                <button
                  type="button"
                  className="inv-pn-close"
                  aria-label="Đóng biểu mẫu ghi chú thanh toán"
                  onClick={() => setPaymentNoteModalInvoice(null)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="inv-pn-table-wrapper">
                {(() => {
                  const invoiceGroup = paymentNoteData?.groups?.find((g) => g.id === 'invoice');
                  const invoiceSubtotal = (invoiceGroup?.items || []).reduce((sum, item) => {
                    const num = parseFloat(String(item.vnd || '').replace(/[^\d]/g, ''));
                    return sum + (isNaN(num) ? 0 : num);
                  }, 0);

                  const grandTotal = (paymentNoteData?.groups || []).reduce((total, group) => {
                    return (
                      total +
                      (group.items || []).reduce((sub, item) => {
                        const num = parseFloat(String(item.vnd || '').replace(/[^\d]/g, ''));
                        return sub + (isNaN(num) ? 0 : num);
                      }, 0)
                    );
                  }, 0);

                  return (
                    <table className="inv-pn-table">
                      <thead>
                        <tr>
                          <th
                            colSpan={6}
                            className="inv-pn-banner"
                          >
                          Ghi chú thanh toán
                        </th>
                        </tr>
                        <tr className="inv-pn-header-row">
                          <th
                            colSpan={2}
                            style={{ textAlign: 'center' }}
                          >Nội dung</th>
                          <th style={{ width: '150px', textAlign: 'center' }}>Yên</th>
                          <th style={{ width: '155px', textAlign: 'center' }}>Nguồn</th>
                          <th style={{ width: '185px', textAlign: 'center' }}>Quy đổi VNĐ</th>
                          <th style={{ width: '45px', textAlign: 'center' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentNoteData.groups.map((group, groupIdx) => {
                          const items = group.items || [];
                          const categoryCell = (
                            <th
                              rowSpan={items.length || 1}
                              className="inv-pn-cat-cell"
                            >
                              <div className="inv-pn-category">
                                <span>{group.category}</span>
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-outline sbm-btn-sm inv-pn-add-btn"
                                  onClick={() => handleAddRow(groupIdx)}
                                  title={`Thêm hàng vào nhóm ${group.category}`}
                                >
                                  <Plus size={12} /> Thêm hàng
                              </button>
                              </div>
                            </th>
                          );

                          if (items.length === 0) {
                            return (
                              <tr
                                key={group.id || groupIdx}
                                className="inv-pn-empty-row"
                              >
                                {categoryCell}
                                <td
                                  colSpan={5}
                                  className="inv-pn-empty-message"
                                >
                                Chưa có dòng nào trong nhóm {group.category}. Nhấn "Thêm hàng" để bắt đầu.
                              </td>
                              </tr>
                            );
                          }

                          return items.map((item, itemIdx) => (
                            <tr
                              key={item.id || `${groupIdx}-${itemIdx}`}
                              className="inv-pn-item-row"
                            >
                              {itemIdx === 0 && categoryCell}

                              <td className="inv-pn-content-cell">
                                <label className="inv-pn-field">
                                  <span>Nội dung</span>
                                  <input
                                    type="text"
                                    className="inv-pn-cell-input"
                                    placeholder="Nhập nội dung chi phí..."
                                    value={item.content || ''}
                                    onChange={(e) =>
                                      handleContentChange(groupIdx, itemIdx, e.target.value)
                                    }
                                  />
                                </label>
                              </td>

                              <td className="inv-pn-jpy-cell">
                                <label className="inv-pn-field">
                                  <span>Yên</span>
                                  <input
                                    type="text"
                                    className="inv-pn-cell-input"
                                    placeholder="Nhập số Yên (hoặc cty, Chưa tt...)"
                                    value={item.yen || ''}
                                    onChange={(e) =>
                                      handleYenChange(groupIdx, itemIdx, e.target.value)
                                    }
                                  />
                                </label>
                              </td>

                              <td className="inv-pn-source-cell">
                                <label className="inv-pn-field">
                                  <span>Nguồn</span>
                                  <select
                                    className="inv-pn-cell-select"
                                    value={item.source || ''}
                                    onChange={(e) =>
                                      handleSourceChange(groupIdx, itemIdx, e.target.value)
                                    }
                                  >
                                    <option value="">-- Chọn nguồn --</option>
                                    <option value="TK Công Ty">TK Công Ty</option>
                                    <option value="Tiền mặt">Tiền mặt</option>
                                  </select>
                                </label>
                              </td>

                              <td className="inv-pn-vnd-cell">
                                <label className="inv-pn-field">
                                  <span>Quy đổi VNĐ</span>
                                  <input
                                    type="text"
                                    className="inv-pn-cell-input"
                                    placeholder="0 ₫"
                                    value={item.vnd || ''}
                                    onChange={(e) =>
                                      handleVndChange(groupIdx, itemIdx, e.target.value)
                                    }
                                  />
                                </label>
                              </td>

                              <td className="inv-pn-delete-cell">
                                <button
                                  type="button"
                                  className="inv-pn-del-btn"
                                  onClick={() => handleDeleteRow(groupIdx, itemIdx)}
                                  title="Xóa dòng này"
                                >
                                  <Trash2 size={14} />
                                  <span>Xóa dòng</span>
                                </button>
                              </td>
                            </tr>
                          ));
                        })}

                        {/* Tổng Invoice */}
                        <tr className="inv-pn-summary-row">
                          <td
                            colSpan={2}
                            style={{ fontWeight: 700, paddingLeft: '16px' }}
                          >
                          Tổng Invoice
                        </td>
                          <td></td>
                          <td></td>
                          <td
                            style={{
                              textAlign: 'right',
                              fontWeight: 700,
                              paddingRight: '16px',
                              color: '#166534',
                            }}
                          >
                            {invoiceSubtotal > 0
                              ? invoiceSubtotal.toLocaleString('vi-VN') + ' ₫'
                              : '—'}
                          </td>
                          <td></td>
                        </tr>

                        {/* Tổng tiền thực */}
                        <tr
                          className="inv-pn-summary-row"
                          style={{ background: '#f8fafc' }}
                        >
                          <td
                            colSpan={2}
                            style={{ fontWeight: 800, paddingLeft: '16px', fontSize: '14.5px' }}
                          >
                          Tổng tiền thực
                        </td>
                          <td></td>
                          <td></td>
                          <td
                            style={{
                              textAlign: 'right',
                              fontWeight: 800,
                              paddingRight: '16px',
                              fontSize: '15px',
                              color: '#0055d4',
                            }}
                          >
                            {grandTotal > 0 ? grandTotal.toLocaleString('vi-VN') + ' ₫' : '0 ₫'}
                          </td>
                          <td></td>
                        </tr>
                      </tbody>
                    </table>
                  );
                })()}
              </div>

              <div className="inv-pn-footer">
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                * Bảng ghi chú hạch toán chi phí ngoài Invoice &amp; Thuế phí cho từng lô hàng thực tế.
              </div>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => setPaymentNoteModalInvoice(null)}
                >
                Đóng
              </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {/* ================= MODAL XÁC NHẬN HỦY GIAO DỊCH ================= */}
      {cancellingInvoice && (
        <div
          className="inv-modal-overlay"
          onClick={() => !isSubmittingCancel && setCancellingInvoice(null)}
          style={{ background: 'transparent', backdropFilter: 'none' }}
        >
          <div
            className="inv-modal-container"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '520px',
              height: 'auto',
              maxHeight: '90vh',
              borderRadius: '16px',
              boxShadow: '0 25px 60px -15px rgba(0,0,0,0.3), 0 0 0 1px #cbd5e1',
            }}
          >
            <div
              className="inv-modal-header"
              style={{
                background: '#fef2f2',
                borderBottom: '1px solid #fee2e2',
                padding: '16px 20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: '#fee2e2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#dc2626',
                  }}
                >
                  <Ban size={20} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#991b1b' }}>
                    Xác Nhận Hủy Giao Dịch
                  </h4>
                  <div style={{ fontSize: '12px', color: '#b91c1c' }}>
                    Hành động này sẽ hủy cả Commercial Invoice và Sales Contract liên kết
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="inv-btn-close"
                onClick={() => !isSubmittingCancel && setCancellingInvoice(null)}
                disabled={isSubmittingCancel}
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="inv-modal-body"
              style={{ padding: '20px 24px' }}
            >
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  background: '#fff1f2',
                  border: '1px solid #fecdd3',
                  color: '#9f1239',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  marginBottom: '16px',
                  display: 'flex',
                  gap: '10px',
                  alignItems: 'flex-start',
                }}
              >
                <AlertTriangle
                  size={18}
                  style={{ flexShrink: 0, marginTop: '2px', color: '#e11d48' }}
                />
                <div>
                  <strong>Cảnh báo quan trọng:</strong> Bạn đang thao tác hủy giao dịch nhập khẩu. Cả hóa đơn thương mại (Invoice) và Hợp đồng mua bán (Sales Contract) liên kết sẽ được chuyển sang trạng thái <strong>"Đã hủy"</strong>.
                </div>
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  padding: '14px 16px',
                  fontSize: '13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Số Commercial Invoice:</span>
                  <strong style={{ color: '#0f172a' }}>{cancellingInvoice.invoiceNo}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Số Sales Contract liên kết:</span>
                  <strong style={{ color: '#2563eb' }}>
                    {cancellingInvoice.contractNo || 'Chưa gán'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Nhà cung cấp:</span>
                  <span style={{ fontWeight: 600, color: '#334155' }}>
                    {cancellingInvoice.sellerName || 'EPCO INC.'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Quy mô hàng hóa:</span>
                  <span style={{ fontWeight: 600, color: '#334155' }}>
                    {cancellingInvoice.totalUnits} cây</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Tổng giá trị:</span>
                  <strong style={{ color: '#166534' }}>¥{Number(cancellingInvoice.totalAmount || 0).toLocaleString()}
                  </strong>
                </div>
              </div>
            </div>

            <div
              className="inv-modal-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '14px 20px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
              }}
            >
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setCancellingInvoice(null)}
                disabled={isSubmittingCancel}
              >
                Đóng
              </button>
              <button
                type="button"
                className="sbm-btn"
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  borderColor: '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 600,
                }}
                onClick={handleConfirmCancel}
                disabled={isSubmittingCancel}
              >
                <Ban size={15} />
                {isSubmittingCancel ? 'Đang xử lý...' : 'Xác nhận Hủy Giao Dịch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CHI TIẾT NHÀ CUNG CẤP ================= */}
      {selectedSupplierModal &&
        createPortal(
          <div
            className="sc-modal-backdrop"
            onClick={() => setSelectedSupplierModal(null)}
          >
            <div
              className="sc-modal-container"
              style={{ maxWidth: 680 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sc-modal-header">
                <h2>
                  <Building2
                    size={22}
                    color="#4f46e5"
                  />
                Thông Tin Chi Tiết Nhà Cung Cấp
              </h2>
                <button
                  type="button"
                  className="sc-modal-close"
                  onClick={() => setSelectedSupplierModal(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                className="sc-modal-body"
                style={{ padding: '24px' }}
              >
                {/* Supplier Header Card */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    padding: '16px 20px',
                    background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    marginBottom: '20px',
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: '0 0 6px',
                        fontSize: '18px',
                        color: '#0f172a',
                        fontWeight: 700,
                      }}
                    >
                      {selectedSupplierModal.supplier?.supplierName ||
                        selectedSupplierModal.invoice?.sellerName ||
                        selectedSupplierModal.contract?.sellerName ||
                        'Chưa có tên'}
                    </h3>
                    <div
                      style={{
                        fontSize: '13px',
                        color: '#64748b',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>Mã NCC: <strong style={{ color: '#334155' }}>
                          {selectedSupplierModal.supplier?.supplierCode ||
                            `NCC-${(selectedSupplierModal.invoice?.sellerName || selectedSupplierModal.contract?.sellerName || '').slice(0, 4).toUpperCase().trim()}`}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>Xuất xứ / Cảng bốc: <strong style={{ color: '#334155' }}>
                          {selectedSupplierModal.invoice?.portOfLoading
                            ? `${selectedSupplierModal.invoice.portOfLoading} (JAPAN)`
                            : selectedSupplierModal.contract?.portOfLoading
                              ? `${selectedSupplierModal.contract.portOfLoading} (JAPAN)`
                              : 'Nhật Bản'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <span
                    className="sc-badge sc-badge-confirmed"
                    style={{ fontSize: '12px', padding: '4px 12px' }}
                  >
                    {selectedSupplierModal.supplier?.status === 'Inactive'
                      ? 'Tạm ngưng'
                      : 'Đang hợp tác'}
                  </span>
                </div>

                {/* Thông tin liên hệ cơ bản */}
                <div style={{ marginBottom: '20px' }}>
                  <h4
                    style={{
                      margin: '0 0 12px',
                      fontSize: '13px',
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      fontWeight: 700,
                    }}
                  >
                  1. Thông tin liên hệ &amp; Trụ sở
                </h4>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
                      gap: '12px',
                      fontSize: '13px',
                    }}
                  >
                    <div
                      style={{
                        background: '#f8fafc',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '2px' }}>Người đại diện / President</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {selectedSupplierModal.contract?.sellerPresident ||
                          selectedSupplierModal.supplier?.contactPerson ||
                          'RYOTA NAKAMURA'}
                      </div>
                    </div>

                    <div
                      style={{
                        background: '#f8fafc',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '2px' }}>Số điện thoại (Tel)</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {selectedSupplierModal.invoice?.sellerTel ||
                          selectedSupplierModal.contract?.sellerTel ||
                          selectedSupplierModal.supplier?.phone ||
                          '81-48-954-7577'}
                      </div>
                    </div>

                    {(selectedSupplierModal.contract?.sellerFax ||
                      selectedSupplierModal.invoice?.sellerFax) && (
                      <div
                        style={{
                          background: '#f8fafc',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '2px' }}>Số Fax</div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {selectedSupplierModal.invoice?.sellerFax ||
                            selectedSupplierModal.contract?.sellerFax}
                        </div>
                      </div>
                    )}

                    <div
                      style={{
                        background: '#f8fafc',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '2px' }}>Email liên hệ</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {selectedSupplierModal.supplier?.email || 'epco.japan@piano-supplier.jp'}
                      </div>
                    </div>

                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: '#f8fafc',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ color: '#64748b', fontSize: '11px', marginBottom: '2px' }}>Địa chỉ văn phòng / Nhà xưởng</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {selectedSupplierModal.invoice?.sellerAddress ||
                          selectedSupplierModal.contract?.sellerAddress ||
                          selectedSupplierModal.supplier?.address ||
                          '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Thông tin tài khoản ngân hàng thụ hưởng (Paying Bank) */}
                {(selectedSupplierModal.invoice?.payingBank ||
                  selectedSupplierModal.contract?.payingBank ||
                  selectedSupplierModal.invoice?.accountNumber ||
                  selectedSupplierModal.contract?.accountNumber) && (
                  <div style={{ marginBottom: '20px' }}>
                    <h4
                      style={{
                        margin: '0 0 12px',
                        fontSize: '13px',
                        color: '#475569',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        fontWeight: 700,
                      }}
                    >
                    2. Thông tin thanh toán quốc tế (Bank Account)
                  </h4>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
                        gap: '12px',
                        fontSize: '13px',
                      }}
                    >
                      <div
                        style={{
                          background: '#eff6ff',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '2px' }}>Ngân hàng thụ hưởng</div>
                        <div style={{ fontWeight: 600, color: '#1e3a8a' }}>
                          {selectedSupplierModal.invoice?.payingBank ||
                            selectedSupplierModal.contract?.payingBank ||
                            'MUFG BANK, LTD.'}
                        </div>
                      </div>

                      <div
                        style={{
                          background: '#eff6ff',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '2px' }}>Chi nhánh (Branch)</div>
                        <div style={{ fontWeight: 600, color: '#1e3a8a' }}>
                          {selectedSupplierModal.invoice?.bankBranch ||
                            selectedSupplierModal.contract?.bankBranch ||
                            'SOKA BRANCH'}
                        </div>
                      </div>

                      <div
                        style={{
                          background: '#eff6ff',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '2px' }}>Số tài khoản (A/C No.)</div>
                        <div style={{ fontWeight: 700, color: '#1e3a8a' }}>
                          {selectedSupplierModal.invoice?.accountNumber ||
                            selectedSupplierModal.contract?.accountNumber ||
                            '291-1496330'}
                        </div>
                      </div>

                      <div
                        style={{
                          background: '#eff6ff',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '2px' }}>Mã SWIFT Code</div>
                        <div style={{ fontWeight: 700, color: '#1e3a8a' }}>
                          {selectedSupplierModal.invoice?.swiftCode ||
                            selectedSupplierModal.contract?.swiftCode ||
                            'BOTKJPJT'}
                        </div>
                      </div>

                      <div
                        style={{
                          gridColumn: '1 / -1',
                          background: '#eff6ff',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        <div style={{ color: '#1e40af', fontSize: '11px', marginBottom: '2px' }}>Tên người thụ hưởng (Beneficiary)</div>
                        <div style={{ fontWeight: 600, color: '#1e3a8a' }}>
                          {selectedSupplierModal.invoice?.beneficiaryName ||
                            selectedSupplierModal.contract?.beneficiaryName ||
                            selectedSupplierModal.invoice?.sellerName ||
                            selectedSupplierModal.contract?.sellerName}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Thông tin giao dịch & Hợp đồng */}
                <div>
                  <h4
                    style={{
                      margin: '0 0 12px',
                      fontSize: '13px',
                      color: '#475569',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      fontWeight: 700,
                    }}
                  >
                  3. Lịch sử hóa đơn &amp; Hợp đồng
                </h4>
                  <div
                    style={{
                      padding: '12px 16px',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '13px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                    Đang xem từ Invoice: <strong>{selectedSupplierModal.invoice?.invoiceNo}</strong> ({selectedSupplierModal.invoice?.invoiceDate})
                    {selectedSupplierModal.invoice?.contractNo && (
                        <span style={{ marginLeft: '8px', color: '#64748b' }}>
                        • HĐ: <strong>{selectedSupplierModal.invoice.contractNo}</strong>
                        </span>
                      )}
                    </div>
                    <div>
                    Tổng số đơn với NCC: <strong>
                        {
                          invoices.filter(
                            (i) =>
                              (i.sellerName || '').trim().toLowerCase() ===
                              (selectedSupplierModal.invoice?.sellerName || '')
                                .trim()
                                .toLowerCase(),
                          ).length
                        }
                      </strong> hóa đơn
                  </div>
                  </div>
                </div>
              </div>

              <div className="sc-modal-footer">
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => setSelectedSupplierModal(null)}
                >
                Đóng
              </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default InvoiceManagement;
