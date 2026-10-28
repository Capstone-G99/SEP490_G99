import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  FileText,
  FilePlus,
  Upload,
  PlusCircle,
  Eye,
  Trash2,
  Edit2,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Search,
  RotateCcw,
  X,
  ArrowLeft,
  ArrowRight,
  Copy,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Ship,
  XCircle,
  AlertTriangle,
  Anchor,
  Receipt,
  GitCompare,
  HelpCircle,
  Loader2,
  UploadCloud,
  Building2,
  Warehouse,
  Info,
  Piano,
  Boxes,
  Wrench,
} from "lucide-react";
import { salesContractService, validateContractFileName, cleanContainerName } from "../../services/salesContractService";
import { invoiceService, EPCO_INVOICE_INITIAL, generateDemoDiscrepancyInvoice } from "../../services/invoiceService";
import { batchService, supplierService } from "../../api/supplyService";
import "./SalesContractManagement.css";

// One-time development reset requested on 2026-10-26 so the complete
// Sales Contract -> Commercial Invoice -> Receiving flow can be retested.
// The marker prevents data created after this reset from being removed again.
const WORKFLOW_RESET_MARKER = "pb_procurement_workflow_reset_20261026_clear_v4";
if (typeof window !== "undefined" && window.localStorage.getItem(WORKFLOW_RESET_MARKER) !== "done") {
  const exactKeys = new Set([
    "pb_sales_contracts",
    "pb_commercial_invoices",
    "pb_custom_receivings",
  ]);
  const prefixKeys = ["pb_invoice_receiving_draft_v1:", "payment_note_"];

  Object.keys(window.localStorage).forEach((key) => {
    if (exactKeys.has(key) || prefixKeys.some((prefix) => key.startsWith(prefix))) {
      window.localStorage.removeItem(key);
    }
  });
  window.localStorage.setItem(WORKFLOW_RESET_MARKER, "done");

  if (window.indexedDB) {
    window.indexedDB.deleteDatabase("pianobeauty-original-documents");
  }
}

export const getContractContainerName = (contract) => {
  return cleanContainerName(contract?.containerName || contract?.containerDetails || contract?.containerInfo);
};

export const detectItemCategory = (item) => {
  if (!item) return "PIANO";
  const explicitCategory = String(item.category || item.itemCategory || item.itemType || "").trim().toUpperCase();
  if (item.isSparePart === true || item.sparePartId != null || explicitCategory === "SPARE_PART" || explicitCategory === "LINH_KIEN" || explicitCategory === "COMPONENT") return "SPARE_PART";
  if (item.isAccessory === true || item.accessoryId != null || explicitCategory === "ACCESSORY" || explicitCategory === "PHU_KIEN") return "ACCESSORY";
  if (explicitCategory === "PIANO" || explicitCategory === "INSTRUMENT") return "PIANO";

  const name = [item.usedInstrument, item.name, item.itemDescription, item.partName, item.partCategory, item.category]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
  const maker = String(item.maker || item.brand || "").trim();
  const model = String(item.modelNo || item.model || "").trim();
  const serial = String(item.serialNo || item.serial || "").trim();
  const qty = Number(item.quantity || item.qty || 1);

  const isAccessoryKeyword =
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|METRONOME|MÁY ĐẬP NHỊP|CASTER|CHÉN KÊ|PEDAL|PHỤ KIỆN|ACCESSORY|STOOL|CHAIR|STAND|HEADPHONE|ADAPTER/i.test(name) ||
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|PHỤ KIỆN/i.test(model) ||
    /BENCH|GHẾ/i.test(maker);

  const isSparePartKeyword =
    /HAMMER|BÚA|STRING|DÂY ĐÀN|ACTION|TUNING PIN|CHỐT PIN|TRỤC PIN|DAMPER|FELT|NỈ|KEYTOP|PHÍM ĐÀN|FLANGE|SPRING|LÒ XO|LINH KIỆN|SPARE PART|PHỤ TÙNG|COMPONENT/i.test(name) ||
    /HAMMER|STRING|ACTION|TUNING PIN|DAMPER|FELT|LINH KIỆN|PHỤ TÙNG/i.test(model);

  const hasNoMaker = !maker || maker === "—" || maker === "-" || maker.toUpperCase() === "UNKNOWN";
  const hasNoModel = !model || model === "—" || model === "-" || model.toUpperCase() === "STANDARD";
  const hasNoSerial = !serial || serial === "—" || serial === "-";
  const isGenericBulk = hasNoMaker && hasNoModel && hasNoSerial && qty > 1;

  if (isSparePartKeyword) return "SPARE_PART";
  if (isAccessoryKeyword || isGenericBulk) return "ACCESSORY";
  return "PIANO";
};

export const SALES_CONTRACT_STATUSES = [
  {
    value: "Confirmed",
    label: "Đã xác nhận",
    shortLabel: "Đã xác nhận",
    displayLabel: "Đã xác nhận",
    badgeClass: "sc-badge-confirmed",
    desc: "Hợp đồng đã xác nhận, sẵn sàng đối chiếu Commercial Invoice",
  },
  {
    value: "PendingConfirmation_Matched",
    label: "Trùng khớp",
    shortLabel: "Trùng khớp",
    displayLabel: "Trùng khớp",
    badgeClass: "sc-badge-pending-confirm-matched",
    desc: "Invoice và Hợp đồng trùng khớp hoàn toàn 100%",
    isGreen: true,
  },
  {
    value: "PendingConfirmation_Discrepancy",
    label: "Sai lệch",
    shortLabel: "Sai lệch",
    displayLabel: "Sai lệch",
    badgeClass: "sc-badge-pending-confirm-discrepancy",
    desc: "Invoice có sai lệch hoặc thiếu sót thông tin so với Hợp đồng",
    isRed: true,
  },
  {
    value: "InvoiceConfirmed",
    label: "Đã xác nhận Invoice",
    shortLabel: "Đã xác nhận Invoice",
    displayLabel: "Đã xác nhận Invoice",
    badgeClass: "sc-badge-confirmed",
    desc: "Đã xác nhận Commercial Invoice, chờ giao hàng",
  },
  {
    value: "WaitingDelivery",
    label: "Chờ giao hàng",
    shortLabel: "Chờ giao hàng",
    displayLabel: "Chờ giao hàng",
    badgeClass: "sc-badge-warning",
    desc: "Hàng hóa đang trên đường vận chuyển đến cảng",
  },
  {
    value: "ApproachingPort",
    label: "Đơn sắp đến cảng",
    shortLabel: "Sắp đến cảng",
    displayLabel: "Đơn sắp đến cảng",
    badgeClass: "sc-badge-in-progress",
    desc: "Tàu đang trên lộ trình về cảng (dự kiến 7 ngày)",
  },
  {
    value: "Departed",
    label: "Tàu đã khởi hành",
    shortLabel: "Tàu khởi hành",
    displayLabel: "Tàu đã khởi hành",
    badgeClass: "sc-badge-in-progress",
    desc: "Tàu chở container đã rời cảng xuất xứ",
  },
  {
    value: "ArrivedAtPort",
    label: "Đơn hàng đã đến cảng",
    shortLabel: "Đã đến cảng",
    displayLabel: "Đơn hàng đã đến cảng",
    badgeClass: "sc-badge-warning",
    desc: "Đơn hàng đã cập cảng đích, cần sắp xếp kho và tạo phiếu nhập kho",
  },
  {
    value: "ContainerAtWarehouse",
    label: "Container đã đến kho",
    shortLabel: "Đến kho",
    displayLabel: "Container đã đến kho",
    badgeClass: "sc-badge-success",
    desc: "Container đã về tới kho, sẵn sàng tạo phiếu nhập kho",
  },
  {
    value: "InProgress",
    label: "Đang thực hiện",
    shortLabel: "Đang thực hiện",
    displayLabel: "Đang thực hiện",
    badgeClass: "sc-badge-in-progress",
    desc: "Đã xác nhận đối chiếu, đang thực hiện giao nhận & thông quan hàng",
  },
  {
    value: "Completed",
    label: "Hoàn tất",
    shortLabel: "Hoàn tất",
    displayLabel: "Hoàn tất",
    badgeClass: "sc-badge-completed",
    desc: "Đã hoàn thành toàn bộ nghĩa vụ và nhập kho thành công",
  },
  {
    value: "AwaitingReceiving",
    label: "Chờ nhập kho",
    shortLabel: "Chờ nhập kho",
    displayLabel: "Chờ nhập kho",
    badgeClass: "sc-badge-warning",
    desc: "Đã tạo phiếu nhập kho, đang chờ kiểm đếm và nhận hàng",
  },
  {
    value: "WaitingReceiving",
    label: "Chờ nhập kho",
    shortLabel: "Chờ nhập kho",
    displayLabel: "Chờ nhập kho",
    badgeClass: "sc-badge-warning",
    desc: "Đang chờ nhập kho",
  },
  {
    value: "PartiallyReceived",
    label: "Đã nhận một phần",
    shortLabel: "Nhận một phần",
    displayLabel: "Đã nhận một phần",
    badgeClass: "sc-badge-in-progress",
    desc: "Đã nhập kho một phần hàng hóa",
  },
  {
    value: "Inspecting",
    label: "Đang kiểm tra",
    shortLabel: "Đang kiểm tra",
    displayLabel: "Đang kiểm tra",
    badgeClass: "sc-badge-in-progress",
    desc: "Hàng hóa đang được kiểm tra chất lượng",
  },
  {
    value: "WaitingSupplemental",
    label: "Chờ bổ sung",
    shortLabel: "Chờ bổ sung",
    displayLabel: "Chờ bổ sung",
    badgeClass: "sc-badge-warning",
    desc: "Đang chờ nhà cung cấp bổ sung số lượng thiếu hụt",
  },
  {
    value: "Cancelled",
    label: "Đã hủy",
    shortLabel: "Đã hủy",
    displayLabel: "Đã hủy",
    badgeClass: "sc-badge-cancelled",
    desc: "Hợp đồng đã bị hủy bỏ",
  },
];

export const isInvoiceImportAllowed = (status) => {
  return [
    "Confirmed",
    "InvoiceConfirmed",
    "WaitingDelivery",
    "ApproachingPort",
    "Departed",
    "ArrivedAtPort",
    "ContainerAtWarehouse",
    "PendingConfirmation_Discrepancy",
    "PendingConfirmation_Matched",
    "Matched",
    "Discrepancy",
    "InProgress",
    "Completed",
  ].includes(status);
};

export const isContractPaidPhase2OrLater = isInvoiceImportAllowed;

export const getStatusMeta = (status) => {
  let normalized = status || "Confirmed";
  if (normalized === "Active" || normalized === "Draft" || normalized === "PendingApproval") {
    normalized = "Confirmed";
  } else if (normalized === "Matched") {
    normalized = "PendingConfirmation_Matched";
  } else if (normalized === "Discrepancy") {
    normalized = "PendingConfirmation_Discrepancy";
  } else if (normalized === "WaitingReceiving") {
    normalized = "AwaitingReceiving";
  } else if (normalized === "AwaitingDelivery") {
    normalized = "WaitingDelivery";
  } else if (normalized === "PendingSupplementalPO") {
    normalized = "WaitingSupplemental";
  } else if (
    normalized === "InTransit" ||
    normalized === "PaidPhase1" ||
    normalized === "PaidPhase1_InTransit" ||
    normalized === "PortArrived" ||
    normalized === "PaidPhase2"
  ) {
    normalized = "InProgress";
  } else if (normalized === "Completed" || normalized === "PaidPhase3" || normalized === "PaidPhase3_Completed") {
    normalized = "Completed";
  } else if (
    normalized === "PaidPhase3_Shortage" ||
    normalized === "PaidPhase3_Shortage_NextBatch" ||
    normalized === "PaidPhase3_Shortage_Deduct"
  ) {
    normalized = "PendingConfirmation_Discrepancy";
  }

  const found = SALES_CONTRACT_STATUSES.find((s) => s.value === normalized);
  if (found) return found;

  const STATUS_DICT = {
    AwaitingReceiving: "Chờ nhập kho",
    WaitingReceiving: "Chờ nhập kho",
    AwaitingDelivery: "Chờ giao hàng",
    WaitingDelivery: "Chờ giao hàng",
    PartiallyReceived: "Đã nhận một phần",
    Inspecting: "Đang kiểm tra",
    WaitingSupplemental: "Chờ bổ sung",
    PendingSupplementalPO: "Chờ bổ sung",
    Confirmed: "Đã xác nhận",
    PendingConfirmation_Matched: "Trùng khớp",
    PendingConfirmation_Discrepancy: "Sai lệch",
    InvoiceConfirmed: "Đã xác nhận Invoice",
    ApproachingPort: "Đơn sắp đến cảng",
    Departed: "Tàu đã khởi hành",
    ArrivedAtPort: "Đơn hàng đã đến cảng",
    ContainerAtWarehouse: "Container đã đến kho",
    InProgress: "Đang thực hiện",
    Completed: "Hoàn tất",
    Cancelled: "Đã hủy",
    Draft: "Bản nháp",
    Active: "Đang hoạt động",
  };

  const viText = STATUS_DICT[normalized] || normalized;

  return {
    value: normalized,
    label: viText,
    displayLabel: viText,
    shortLabel: viText,
    badgeClass: "sc-badge-confirmed",
  };
};

export default function SalesContractManagement({
  suppliers = [],
  warehouses = [],
  brands = [],
  types = [],
  models = [],
  receivingRecords = [],
  onSupplierAdded,
  onConvertToBatchSuccess,
  onNavigateToInvoices,
  onCreateReceiving,
  onInvoiceImported,
  reconciliationContractNo,
  onOpenReconciliation,
  onCloseReconciliation,
  viewContractNo,
  onCloseContractDetail,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [contracts, setContracts] = useState([]);
  const [invoicesList, setInvoicesList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState({ type: "", text: "", title: "", id: null });
  const messageTimeoutRef = useRef(null);

  const closeMessage = () => {
    if (messageTimeoutRef.current) {
      clearTimeout(messageTimeoutRef.current);
    }
    setMessage({ type: "", text: "", title: "", id: null });
  };

  // Hoàn tất hợp đồng
  const handleCompleteContract = async (contract) => {
    if (!contract || contract.status === "Completed") return;
    const ok = await modal.confirm({ title: "Hoàn tất hợp đồng", message: `Xác nhận hoàn tất hợp đồng "${contract.contractNo}"? Đã giao nhận đủ hàng và quyết toán.`, variant: "success", confirmText: "Xác nhận hoàn tất" });
    if (!ok) return;
    await salesContractService.updateStatus(contract.contractId, "Completed");
    setContracts(salesContractService.getAll());
    await loadContracts();
    notify("success", `Hợp đồng "${contract.contractNo}" đã chuyển sang trạng thái "Hoàn tất"!`);
  };

  const [shortageModalContract, setShortageModalContract] = useState(null);
  const [shortageForm, setShortageForm] = useState({
    resolution: "NextBatch",
    notes: "",
    shortageUnits: "",
    shortageAmount: "",
  });

  // Direct file input for importing invoice for a contract
  const invoiceFileInputRef = useRef(null);
  const [importTargetContract, setImportTargetContract] = useState(null);
  const [importingContractId, setImportingContractId] = useState(null);

  // Modal View Reconciliation / Comparison Details between Contract & Invoice
  const [invoiceModalContract, setInvoiceModalContract] = useState(null);
  const [invoiceModalPreview, setInvoiceModalPreview] = useState(null);
  const [invoiceModalReconcile, setInvoiceModalReconcile] = useState(null);
  const [invoiceModalLoading, setInvoiceModalLoading] = useState(false);
  const [invoiceModalRecTab, setInvoiceModalRecTab] = useState("all");
  const [invoiceModalRecPage, setInvoiceModalRecPage] = useState(1);
  const [invoiceModalRecSearch, setInvoiceModalRecSearch] = useState("");
  const [isConfirmingWarehouseArrival, setIsConfirmingWarehouseArrival] = useState(false);
  const INVOICE_MODAL_REC_PAGE_SIZE = 10;
  const invoiceModalFileInputRef = useRef(null);

  const invoiceModalFilteredRows = useMemo(() => {
    if (!invoiceModalReconcile) return [];
    let rows = [];
    if (invoiceModalRecTab === "matched") rows = invoiceModalReconcile.matchedRows || [];
    else if (invoiceModalRecTab === "missing_info") rows = invoiceModalReconcile.missingInfoRows || invoiceModalReconcile.rows?.filter(r => r.status === "MISSING_INFO") || [];
    else if (invoiceModalRecTab === "shortage") rows = invoiceModalReconcile.shortageRows || [];
    else if (invoiceModalRecTab === "excess") rows = invoiceModalReconcile.excessRows || [];
    else if (invoiceModalRecTab === "mismatch") rows = invoiceModalReconcile.mismatchRows || [];
    else rows = invoiceModalReconcile.rows || [];

    const q = (invoiceModalRecSearch || "").trim().toLowerCase();
    if (!q) return rows;

    return rows.filter((r) => {
      const c = r.contractItem || {};
      const inv = r.invoiceItem || {};
      return (
        (c.serialNo && c.serialNo.toLowerCase().includes(q)) ||
        (c.modelNo && c.modelNo.toLowerCase().includes(q)) ||
        (c.usedInstrument && c.usedInstrument.toLowerCase().includes(q)) ||
        (c.maker && c.maker.toLowerCase().includes(q)) ||
        (inv.serialNo && inv.serialNo.toLowerCase().includes(q)) ||
        (inv.modelNo && inv.modelNo.toLowerCase().includes(q)) ||
        (inv.usedInstrument && inv.usedInstrument.toLowerCase().includes(q)) ||
        (inv.name && inv.name.toLowerCase().includes(q)) ||
        (inv.maker && inv.maker.toLowerCase().includes(q))
      );
    });
  }, [invoiceModalReconcile, invoiceModalRecTab, invoiceModalRecSearch]);

  const totalInvoiceModalRecPages = Math.ceil((invoiceModalFilteredRows?.length || 0) / INVOICE_MODAL_REC_PAGE_SIZE) || 1;

  const paginatedInvoiceModalRows = useMemo(() => {
    const list = invoiceModalFilteredRows || [];
    return list.slice(
      (invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE,
      invoiceModalRecPage * INVOICE_MODAL_REC_PAGE_SIZE
    );
  }, [invoiceModalFilteredRows, invoiceModalRecPage]);

  const handleSelectStatus = async (contract, newStatus, resolution = null) => {
    const meta = getStatusMeta(newStatus);
    await salesContractService.updateStatus(contract.contractId, newStatus, {
      shortageResolution: resolution,
    });
    setContracts(salesContractService.getAll());
    await loadContracts();
    notify("success", `Đã cập nhật trạng thái hợp đồng ${contract.contractNo} thành "${meta.label}".`);
  };

  const [confirmInProgressContract, setConfirmInProgressContract] = useState(null);
  const [isConfirmingInProgress, setIsConfirmingInProgress] = useState(false);

  const handleConfirmToInProgress = (contract) => {
    if (!contract) return;
    setConfirmInProgressContract(contract);
  };

  const handleExecuteConfirmToInProgress = async () => {
    if (!confirmInProgressContract) return;
    try {
      setIsConfirmingInProgress(true);
      // 1. Cập nhật Sales Contract sang trạng thái "InvoiceConfirmed" (Đã xác nhận Invoice)
      const linkedInv = invoicesList.find(
        (i) =>
          i.contractNo === confirmInProgressContract.contractNo ||
          i.contractId === confirmInProgressContract.contractId
      );

      await salesContractService.updateStatus(confirmInProgressContract.contractId, "InvoiceConfirmed");

      // 2. Cập nhật Commercial Invoice liên kết sang trạng thái "WaitingDelivery" (Chờ giao hàng)
      if (linkedInv) {
        await invoiceService.updateStatus(linkedInv.invoiceId || linkedInv.invoiceNo, "WaitingDelivery");
      }

      setInvoiceModalContract((current) => current && current.contractId === confirmInProgressContract.contractId
        ? { ...current, status: "InvoiceConfirmed" }
        : current);
      setContracts(salesContractService.getAll());
      setInvoicesList(invoiceService.getAll());
      await loadContracts();
      notify("success", `Hợp đồng ${confirmInProgressContract.contractNo} đã sang trạng thái "Đã xác nhận Invoice" và Commercial Invoice sang trạng thái "Chờ giao hàng"!`);
      setConfirmInProgressContract(null);
    } catch (err) {
      console.error(err);
      notify("error", "Có lỗi xảy ra khi xác nhận hợp đồng.");
    } finally {
      setIsConfirmingInProgress(false);
    }
  };

  const handleOpenShortageModal = (contract, defaultResolution = "NextBatch") => {
    setShortageModalContract(contract);
    setShortageForm({
      resolution: defaultResolution,
      notes: contract.shortageNotes || "",
      shortageUnits: contract.shortageUnits || "",
      shortageAmount: contract.shortageAmount || "",
    });
  };

  const handleSaveShortageModal = async () => {
    if (!shortageModalContract) return;
    const newStatus = shortageForm.resolution === "Deduct" ? "PaidPhase3_Shortage_Deduct" : "PaidPhase3_Shortage_NextBatch";
    const contractId = shortageModalContract.contractId;
    setShortageModalContract(null);
    await salesContractService.updateStatus(contractId, newStatus, {
      shortageResolution: shortageForm.resolution,
      shortageNotes: shortageForm.notes,
      shortageUnits: shortageForm.shortageUnits,
      shortageAmount: shortageForm.shortageAmount,
    });
    setContracts(salesContractService.getAll());
    await loadContracts();
    notify("success", `Đã lưu phương án xử lý thiếu hàng (${shortageForm.resolution === "Deduct" ? "Trừ tiền thiếu hàng" : "Bù lô sau"}).`);
  };

  // ================= INVOICE IMPORT & RECONCILIATION =================
  const triggerImportInvoice = (contract) => {
    if (!contract) return;
    if (!isInvoiceImportAllowed(contract.status)) {
      notify("error", "Chỉ sau khi Hợp đồng ở trạng thái 'Đã xác nhận' mới được import file Commercial Invoice để đối chiếu.");
      return;
    }
    setImportTargetContract(contract);
    if (invoiceFileInputRef.current) {
      invoiceFileInputRef.current.value = "";
      invoiceFileInputRef.current.click();
    }
  };

  const handleProcessInvoiceImport = async (contract, file) => {
    if (!contract || !file) return;
    setImportingContractId(contract.contractId);
    try {
      let parsed;
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pdf") || file.type === "application/pdf") {
        parsed = await invoiceService.parsePdf(file);
      } else if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
        const text = await file.text();
        parsed = invoiceService.parseCsv(text, file.name);
      } else {
        parsed = await invoiceService.parseExcel(file);
      }

      parsed.contractNo = contract.contractNo;
      parsed.contractId = contract.contractId;

      // Reconcile immediately with contract to evaluate pure match vs discrepancy / missing info
      const recResult = invoiceService.reconcile(parsed, contract);
      const summary = recResult?.summary;
      const isPureMatch =
        summary?.status === "MATCHED" &&
        (summary?.missingInfoCount || 0) === 0 &&
        (summary?.shortageCount || 0) === 0 &&
        (summary?.excessCount || 0) === 0 &&
        (summary?.mismatchCount || 0) === 0 &&
        (summary?.priceMismatchCount || 0) === 0;

      const nextContractStatus = isPureMatch ? "PendingConfirmation_Matched" : "PendingConfirmation_Discrepancy";

      const invoiceToSave = {
        ...parsed,
        contractNo: contract.contractNo,
        contractId: contract.contractId,
        reconciliationStatus: isPureMatch ? "MATCHED" : "DISCREPANCY",
        status: "PendingConfirmation",
        reconciliationSummary: summary || null,
      };

      const saved = await invoiceService.save(invoiceToSave);
      await invoiceService.saveOriginalFile(saved.invoiceNo, file);

      await salesContractService.updateStatus(contract.contractId, nextContractStatus, {
        shortageNotes: isPureMatch
          ? `Đối chiếu Invoice [${saved.invoiceNo || file.name}]: Trùng khớp hoàn toàn 100%`
          : `Đối chiếu Invoice [${saved.invoiceNo || file.name}]: ${summary?.statusText || "Có sai lệch hoặc thiếu sót thông tin"}`,
        shortageUnits: summary?.shortageCount || 0,
      });

      // Synchronize modal preview & reconciliation state if open
      if (invoiceModalContract && (String(invoiceModalContract.contractId) === String(contract.contractId) || invoiceModalContract.contractNo === contract.contractNo)) {
        setInvoiceModalContract((prev) => (prev ? { ...prev, status: nextContractStatus } : prev));
        setInvoiceModalPreview(saved);
        setInvoiceModalReconcile(recResult);
      }

      setContracts(salesContractService.getAll());
      setInvoicesList(invoiceService.getAll());
      await loadContracts();
      onInvoiceImported?.(saved);

      if (isPureMatch) {
        notify(
          "success",
          `Đã import Commercial Invoice [${saved.invoiceNo || file.name}] thành công. Dữ liệu trùng khớp hoàn toàn 100%! Hợp đồng đã chuyển sang trạng thái "Trùng khớp".`
        );
      } else {
        notify(
          "warning",
          `Đã import Commercial Invoice [${saved.invoiceNo || file.name}] thành công. Phát hiện có sai lệch hoặc thiếu sót thông tin! Hợp đồng đã chuyển sang trạng thái "Sai lệch".`
        );
      }
    } catch (err) {
      console.error("Lỗi khi import file Invoice:", err);
      notify("error", "Lỗi đọc / import file Invoice: " + (err.message || err));
    } finally {
      setImportingContractId(null);
    }
  };

  const handleOpenReconciliationDetail = (contract) => {
    if (!contract) return;
    if (onOpenReconciliation) {
      onOpenReconciliation(contract);
      return;
    }
    setInvoiceModalContract(contract);
    setInvoiceModalRecTab("all");
    setInvoiceModalRecPage(1);
    setInvoiceModalRecSearch("");
    const matching = invoiceService.getByContractNo(contract.contractNo);
    if (matching.length > 0) {
      setInvoiceModalPreview(matching[0]);
      const rec = invoiceService.reconcile(matching[0], contract);
      setInvoiceModalReconcile(rec);
    } else {
      setInvoiceModalPreview(null);
      setInvoiceModalReconcile(null);
    }
  };

  const effectiveViewContractNo = viewContractNo || new URLSearchParams(location.search).get("viewContract");

  useEffect(() => {
    if (!effectiveViewContractNo) return;
    if (contracts.length === 0) return;
    const target = contracts.find(
      (c) =>
        String(c.contractNo || "").trim().toLowerCase() === String(effectiveViewContractNo).trim().toLowerCase() ||
        String(c.contractId || "").trim().toLowerCase() === String(effectiveViewContractNo).trim().toLowerCase()
    );
    if (target) {
      handleOpenContractDetail(target);
    }
  }, [contracts, effectiveViewContractNo]);

  useEffect(() => {
    if (!reconciliationContractNo) {
      setInvoiceModalContract(null);
      setInvoiceModalPreview(null);
      setInvoiceModalReconcile(null);
      setInvoiceModalRecTab("all");
      setInvoiceModalRecPage(1);
      setInvoiceModalRecSearch("");
      return;
    }
    if (contracts.length === 0) return;
    const requestedContract = contracts.find((contract) =>
      String(contract.contractNo) === String(reconciliationContractNo) ||
      String(contract.contractId) === String(reconciliationContractNo)
    );
    if (requestedContract && String(invoiceModalContract?.contractId) !== String(requestedContract.contractId)) {
      setInvoiceModalContract(requestedContract);
      setInvoiceModalRecTab("all");
      setInvoiceModalRecPage(1);
      setInvoiceModalRecSearch("");
      const matching = invoiceService.getByContractNo(requestedContract.contractNo);
      if (matching.length > 0) {
        setInvoiceModalPreview(matching[0]);
        setInvoiceModalReconcile(invoiceService.reconcile(matching[0], requestedContract));
      } else {
        setInvoiceModalPreview(null);
        setInvoiceModalReconcile(null);
      }
    }
  }, [contracts, reconciliationContractNo, invoiceModalContract?.contractId]);

  const closeReconciliationDetail = () => {
    setInvoiceModalRecSearch("");
    if (reconciliationContractNo) {
      onCloseReconciliation?.();
      return;
    }
    setInvoiceModalContract(null);
  };

  const handleOpenImportInvoice = handleOpenReconciliationDetail;

  const handleInvoiceFileSelected = async (file) => {
    if (!file || !invoiceModalContract) return;
    await handleProcessInvoiceImport(invoiceModalContract, file);
  };

  const handleLoadSampleEpcoInModal = () => {
    if (!invoiceModalContract) return;
    const sample = JSON.parse(JSON.stringify(EPCO_INVOICE_INITIAL));
    sample.contractNo = invoiceModalContract.contractNo;
    sample.contractId = invoiceModalContract.contractId;
    setInvoiceModalPreview(sample);
    const rec = invoiceService.reconcile(sample, invoiceModalContract);
    setInvoiceModalReconcile(rec);
    notify("success", "Đã nạp Commercial Invoice mẫu chuẩn EPCO (EP-260707).");
  };

  const handleLoadDiscrepancyInModal = () => {
    if (!invoiceModalContract) return;
    const demoDiff = generateDemoDiscrepancyInvoice(invoiceModalContract);
    setInvoiceModalPreview(demoDiff);
    const rec = invoiceService.reconcile(demoDiff, invoiceModalContract);
    setInvoiceModalReconcile(rec);
    notify("success", "Đã nạp Invoice thử nghiệm có sai lệch (1 thiếu, 1 thừa, 1 nhầm Serial, 1 lệch giá, thiếu 10 ghế).");
  };

  const handleSaveInvoiceFromModal = async (confirmToInProgress = false) => {
    if (!invoiceModalPreview || !invoiceModalContract) return;
    try {
      const summary = invoiceModalReconcile?.summary;
      const isPureMatch =
        summary?.status === "MATCHED" &&
        (summary?.missingInfoCount || 0) === 0 &&
        (summary?.shortageCount || 0) === 0 &&
        (summary?.excessCount || 0) === 0 &&
        (summary?.mismatchCount || 0) === 0 &&
        (summary?.priceMismatchCount || 0) === 0;

      const invoiceToSave = {
        ...invoiceModalPreview,
        reconciliationStatus: isPureMatch ? "MATCHED" : "DISCREPANCY",
        status: "PendingConfirmation",
        reconciliationSummary: summary || null,
      };

      const saved = await invoiceService.save(invoiceToSave);

      let nextStatus;
      if (confirmToInProgress) {
        nextStatus = "InvoiceConfirmed";
      } else {
        nextStatus = isPureMatch ? "PendingConfirmation_Matched" : "PendingConfirmation_Discrepancy";
      }

      const contractId = invoiceModalContract.contractId;
      setInvoiceModalContract(null);
      setInvoiceModalPreview(null);
      setInvoiceModalReconcile(null);
      if (reconciliationContractNo) onCloseReconciliation?.();

      await salesContractService.updateStatus(contractId, nextStatus, {
        shortageNotes: isPureMatch
          ? `Đối chiếu Invoice [${saved.invoiceNo}]: Trùng khớp hoàn toàn 100%`
          : `Đối chiếu Invoice [${saved.invoiceNo}]: ${summary?.statusText || "Có sai lệch hoặc thiếu sót thông tin"}`,
        shortageUnits: summary?.shortageCount || 0,
      });

      setContracts(salesContractService.getAll());
      setInvoicesList(invoiceService.getAll());
      await loadContracts();

      if (nextStatus === "InvoiceConfirmed") {
        await invoiceService.updateStatus(saved.invoiceId || saved.invoiceNo, "WaitingDelivery");
        notify("success", `Đã lưu Commercial Invoice số ${saved.invoiceNo}! Hợp đồng đã sang trạng thái "Đã xác nhận Invoice" và Hóa đơn sang trạng thái "Chờ giao hàng".`);
      } else if (isPureMatch) {
        notify("success", `Commercial Invoice khớp hoàn toàn 100%! Trạng thái hợp đồng đã chuyển sang "Trùng khớp".`);
      } else {
        notify("warning", `Commercial Invoice có sai lệch hoặc thiếu sót thông tin so với Hợp đồng! Trạng thái hợp đồng đã chuyển sang "Sai lệch".`);
      }
    } catch (err) {
      notify("error", "Lỗi lưu Invoice: " + err.message);
    }
  };

  // Main table pagination
  const [contractPage, setContractPage] = useState(1);
  const CONTRACTS_PAGE_SIZE = 10;

  // Modals state
  const [selectedContract, setSelectedContract] = useState(null);
  const [isDocViewerOpen, setIsDocViewerOpen] = useState(false);
  const [docPage, setDocPage] = useState(1);
  const [docSearch, setDocSearch] = useState("");
  const [docViewAll, setDocViewAll] = useState(false);
  const [detailProductTab, setDetailProductTab] = useState("instrument");
  const [detailProductPage, setDetailProductPage] = useState(1);
  const [isDocExportMenuOpen, setIsDocExportMenuOpen] = useState(false);
  const docPageRef = useRef(null);
  const pdfWindowRef = useRef(null);
  const [pdfContractPending, setPdfContractPending] = useState(null);
  const DOC_PAGE_SIZE = 10;

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const [previewSearch, setPreviewSearch] = useState("");
  const PREVIEW_PAGE_SIZE = 10;

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editItemsPage, setEditItemsPage] = useState(1);
  const EDIT_PAGE_SIZE = 10;

  const [isPoModalOpen, setIsPoModalOpen] = useState(false);

  // Import state
  const [isDragging, setIsDragging] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importError, setImportError] = useState("");
  const [selectedSupplierModal, setSelectedSupplierModal] = useState(null);
  const [originalContractPdf, setOriginalContractPdf] = useState(null);
  const fileInputRef = useRef(null);

  // Category tab in Import Preview Modal: "PIANO" | "ACCESSORY" | "SPARE_PART" | "ALL"
  const [importCategoryTab, setImportCategoryTab] = useState("PIANO");

  // Group items by category in Import Preview Modal
  const previewItemsByCategory = useMemo(() => {
    const items = importPreview?.items || [];
    const pianos = [];
    const accessories = [];
    const spareParts = [];

    items.forEach((it) => {
      const cat = detectItemCategory(it);
      if (cat === "ACCESSORY") accessories.push(it);
      else if (cat === "SPARE_PART") spareParts.push(it);
      else pianos.push(it);
    });

    return {
      pianos,
      accessories,
      spareParts,
      totalCount: items.length,
      pianoUnits: pianos.reduce((s, it) => s + Number(it.quantity || 1), 0),
      accessoryUnits: accessories.reduce((s, it) => s + Number(it.quantity || 1), 0),
      sparePartUnits: spareParts.reduce((s, it) => s + Number(it.quantity || 1), 0),
    };
  }, [importPreview]);

  // Auto-switch to first non-empty category when import preview loads
  useEffect(() => {
    if (importPreview?.items?.length) {
      if (previewItemsByCategory.pianos.length > 0) {
        setImportCategoryTab("PIANO");
      } else if (previewItemsByCategory.accessories.length > 0) {
        setImportCategoryTab("ACCESSORY");
      } else if (previewItemsByCategory.spareParts.length > 0) {
        setImportCategoryTab("SPARE_PART");
      } else {
        setImportCategoryTab("ALL");
      }
    }
  }, [importPreview, previewItemsByCategory]);

  // Filtered & Paginated items in Import Preview Modal by Category & Search
  const filteredPreviewItems = useMemo(() => {
    let list = [];
    if (importCategoryTab === "PIANO") {
      list = previewItemsByCategory.pianos;
    } else if (importCategoryTab === "ACCESSORY") {
      list = previewItemsByCategory.accessories;
    } else if (importCategoryTab === "SPARE_PART") {
      list = previewItemsByCategory.spareParts;
    } else {
      list = importPreview?.items || [];
    }

    if (!previewSearch.trim()) return list;
    const q = previewSearch.trim().toLowerCase();
    return list.filter((it) => {
      const matchMaker = (it.maker || "").toLowerCase().includes(q);
      const matchModel = (it.modelNo || "").toLowerCase().includes(q);
      const matchSerial = (it.serialNo || "").toLowerCase().includes(q);
      const matchInstrument = (it.usedInstrument || "").toLowerCase().includes(q);
      const matchOrigin = (it.origin || "").toLowerCase().includes(q);
      const matchCondition = (it.condition === "New" ? "mới new" : "cũ used").includes(q);
      return matchMaker || matchModel || matchSerial || matchInstrument || matchOrigin || matchCondition;
    });
  }, [importCategoryTab, previewItemsByCategory, importPreview, previewSearch]);

  const totalPreviewPages = Math.max(1, Math.ceil(filteredPreviewItems.length / PREVIEW_PAGE_SIZE));

  const paginatedPreviewItems = useMemo(() => {
    return filteredPreviewItems.slice(
      (previewPage - 1) * PREVIEW_PAGE_SIZE,
      previewPage * PREVIEW_PAGE_SIZE
    );
  }, [filteredPreviewItems, previewPage]);

  useEffect(() => {
    setPreviewPage(1);
  }, [previewSearch, importCategoryTab, importPreview]);

  // Check if contractNo in importPreview already exists in system
  const isDuplicateContractNo = useMemo(() => {
    if (!importPreview?.contractNo) return false;
    const currentNo = importPreview.contractNo.trim().toLowerCase();
    return contracts.some((c) => (c.contractNo || "").trim().toLowerCase() === currentNo);
  }, [importPreview?.contractNo, contracts]);

  const handleAutoSuggestNewContractNo = () => {
    if (!importPreview?.contractNo) return;
    const base = importPreview.contractNo.replace(/-(?:V\d+|\d+)$/i, "");
    let counter = 2;
    let candidate = `${base}-${String(counter).padStart(2, "0")}`;
    while (contracts.some((c) => (c.contractNo || "").trim().toLowerCase() === candidate.toLowerCase())) {
      counter++;
      candidate = `${base}-${String(counter).padStart(2, "0")}`;
    }
    setImportPreview((prev) => ({
      ...prev,
      contractId: `SC-${Date.now()}`,
      contractNo: candidate,
    }));
    notify("info", `Đã tạo mã hợp đồng mới: ${candidate}`);
  };

  // Filtered & Paginated items in Document Viewer Modal
  const filteredDocItems = useMemo(() => {
    const items = selectedContract?.items || [];
    if (!docSearch.trim()) return items;
    const q = docSearch.trim().toLowerCase();
    return items.filter((it) => {
      const matchMaker = (it.maker || "").toLowerCase().includes(q);
      const matchModel = (it.modelNo || "").toLowerCase().includes(q);
      const matchSerial = (it.serialNo || "").toLowerCase().includes(q);
      const matchInstrument = (it.usedInstrument || "").toLowerCase().includes(q);
      const matchOrigin = (it.origin || "").toLowerCase().includes(q);
      const matchCondition = (it.condition === "New" ? "mới new" : "cũ used").includes(q);
      return matchMaker || matchModel || matchSerial || matchInstrument || matchOrigin || matchCondition;
    });
  }, [selectedContract, docSearch]);

  const totalDocPages = Math.max(1, Math.ceil(filteredDocItems.length / DOC_PAGE_SIZE));

  const paginatedDocItems = useMemo(() => {
    if (docViewAll) return filteredDocItems;
    return filteredDocItems.slice(
      (docPage - 1) * DOC_PAGE_SIZE,
      docPage * DOC_PAGE_SIZE
    );
  }, [filteredDocItems, docPage, docViewAll]);

  const isSparePartItem = (item) => {
    const explicitType = String(item?.itemType || item?.type || item?.category || "").toUpperCase();
    if (["SPARE_PART", "COMPONENT", "LINH_KIEN"].includes(explicitType)) return true;
    const searchable = [item?.usedInstrument, item?.maker, item?.modelNo, item?.name]
      .filter(Boolean)
      .join(" ");
    return /linh\s*kiện|spare\s*part|component|hammer|felt|piano\s*string|string\s*set|key\s*set|pedal\s*spring|bộ\s*phím|dây\s*đàn|vỏ\s*đàn/i.test(searchable);
  };

  const detailCategorizedItems = useMemo(() => {
    const pianos = [];
    const accessories = [];
    const spareParts = [];

    filteredDocItems.forEach((item) => {
      const cat = detectItemCategory(item);
      if (cat === "ACCESSORY") accessories.push(item);
      else if (cat === "SPARE_PART") spareParts.push(item);
      else pianos.push(item);
    });

    return {
      pianos,
      accessories,
      spareParts,
      totalCount: filteredDocItems.length,
    };
  }, [filteredDocItems]);

  const detailVisibleItems = useMemo(() => {
    if (detailProductTab === "accessory") return detailCategorizedItems.accessories;
    if (detailProductTab === "sparePart") return detailCategorizedItems.spareParts;
    return detailCategorizedItems.pianos;
  }, [detailProductTab, detailCategorizedItems]);

  const totalDetailProductPages = Math.max(1, Math.ceil(detailVisibleItems.length / DOC_PAGE_SIZE));
  const paginatedDetailItems = detailVisibleItems.slice(
    (detailProductPage - 1) * DOC_PAGE_SIZE,
    detailProductPage * DOC_PAGE_SIZE
  );

  useEffect(() => {
    setDetailProductPage(1);
  }, [detailProductTab, docSearch, selectedContract]);

  useEffect(() => {
    if (!pdfContractPending || !isDocViewerOpen || !docViewAll || !docPageRef.current) return;

    let cancelled = false;
    const createPdf = async () => {
      const documentNode = docPageRef.current;
      const updatePdfStatus = (message) => {
        const statusWindow = pdfWindowRef.current;
        if (!statusWindow || statusWindow.closed) return;
        const statusNode = statusWindow.document.getElementById("pdf-generation-status");
        if (statusNode) statusNode.textContent = message;
      };
      try {
        updatePdfStatus("Đang chuẩn bị dữ liệu hợp đồng...");
        // A broken/slow web font must not keep the PDF tab waiting forever.
        await Promise.race([
          document.fonts?.ready || Promise.resolve(),
          new Promise((resolve) => window.setTimeout(resolve, 1500)),
        ]);
        documentNode.classList.add("sc-pdf-export");
        updatePdfStatus("Đang phân trang theo chiều cao nội dung...");
        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
        const margin = 10;
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imageWidth = pageWidth - margin * 2;
        const usableHeight = pageHeight - margin * 2;
        const sourceTable = documentNode.querySelector(".sc-doc-table");
        const sourceRows = Array.from(sourceTable?.querySelectorAll("tbody tr") || []);
        const sourceTfoot = sourceTable?.querySelector("tfoot");
        const sourceClosing = documentNode.querySelector(".sc-doc-closing-block");
        if (!sourceTable || sourceRows.length === 0) {
          throw new Error("Không tìm thấy bảng sản phẩm để tạo PDF.");
        }

        const staging = document.createElement("div");
        staging.className = "sc-pdf-page-staging";
        document.body.appendChild(staging);
        const pageHeightPx = Math.floor(documentNode.scrollWidth * (usableHeight / imageWidth));
        const pages = [];
        const createPage = (includeHeader) => {
          const pageNode = documentNode.cloneNode(true);
          pageNode.classList.add("sc-pdf-page-fragment");
          const table = pageNode.querySelector(".sc-doc-table");
          const tbody = table.querySelector("tbody");
          tbody.replaceChildren();
          table.querySelector("tfoot")?.remove();
          pageNode.querySelector(".sc-doc-closing-block")?.remove();
          pageNode.querySelector(".sc-doc-product-toolbar")?.remove();
          pageNode.querySelector(".sc-pagination")?.remove();
          if (!includeHeader) {
            Array.from(pageNode.children).forEach((child) => {
              if (child !== table) child.remove();
            });
          }
          staging.appendChild(pageNode);
          return { node: pageNode, table, tbody };
        };

        let currentPage = createPage(true);
        for (const sourceRow of sourceRows) {
          const row = sourceRow.cloneNode(true);
          currentPage.tbody.appendChild(row);
          if (currentPage.node.scrollHeight > pageHeightPx && currentPage.tbody.children.length > 1) {
            row.remove();
            pages.push(currentPage);
            currentPage = createPage(false);
            currentPage.tbody.appendChild(row);
          }
        }

        if (sourceTfoot) {
          currentPage.table.appendChild(sourceTfoot.cloneNode(true));
          if (currentPage.node.scrollHeight > pageHeightPx) {
            currentPage.table.querySelector("tfoot")?.remove();
            pages.push(currentPage);
            currentPage = createPage(false);
            currentPage.table.appendChild(sourceTfoot.cloneNode(true));
          }
        }

        if (sourceClosing) {
          currentPage.node.appendChild(sourceClosing.cloneNode(true));
          if (currentPage.node.scrollHeight > pageHeightPx) {
            currentPage.node.querySelector(".sc-doc-closing-block")?.remove();
            pages.push(currentPage);
            currentPage = createPage(false);
            currentPage.table.remove();
            currentPage.node.appendChild(sourceClosing.cloneNode(true));
          }
        }
        pages.push(currentPage);

        for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
          if (cancelled) break;
          updatePdfStatus(`Đang hoàn thiện trang ${pageIndex + 1}/${pages.length}...`);
          const pageNode = pages[pageIndex].node;
          const canvas = await html2canvas(pageNode, {
            scale: 1.2,
            backgroundColor: "#ffffff",
            useCORS: true,
            logging: false,
            windowWidth: pageNode.scrollWidth,
            windowHeight: pageNode.scrollHeight,
          });
          if (pageIndex > 0) pdf.addPage("a4", "portrait");
          const renderedHeight = canvas.height * (imageWidth / canvas.width);
          pdf.addImage(
            canvas.toDataURL("image/jpeg", 0.86),
            "JPEG",
            margin,
            margin,
            imageWidth,
            Math.min(renderedHeight, usableHeight),
            undefined,
            "FAST"
          );
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
        staging.remove();

        updatePdfStatus("Đang mở file PDF...");
        const blobUrl = URL.createObjectURL(pdf.output("blob"));
        const pdfWindow = pdfWindowRef.current;
        if (pdfWindow && !pdfWindow.closed) {
          pdfWindow.location.replace(blobUrl);
        } else {
          window.open(blobUrl, "_blank", "noopener,noreferrer");
        }
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      } catch (cause) {
        console.error("Không thể tạo PDF hợp đồng:", cause);
        pdfWindowRef.current?.close();
        notify("error", `Không thể tạo PDF hợp đồng: ${cause?.message || "Lỗi không xác định"}`);
      } finally {
        document.querySelectorAll(".sc-pdf-page-staging").forEach((node) => node.remove());
        documentNode.classList.remove("sc-pdf-export");
        if (!cancelled) {
          setPdfContractPending(null);
          setIsDocViewerOpen(false);
        }
      }
    };

    const frameId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(createPdf);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
    };
  }, [pdfContractPending, isDocViewerOpen, docViewAll]);

  const handleOpenContractPdf = (contract) => {
    const linkedInvoice = invoicesList.find((i) => i.contractNo === contract.contractNo || i.contractId === contract.contractId);
    const enrichedContract = salesContractService.syncContractWithLinkedInvoice(contract, linkedInvoice);
    const pdfWindow = window.open("", "_blank");
    if (!pdfWindow) {
      notify("error", "Trình duyệt đang chặn cửa sổ PDF. Vui lòng cho phép mở pop-up cho trang này.");
      return;
    }
    pdfWindow.document.title = `Đang tạo PDF ${enrichedContract.contractNo || "hợp đồng"}...`;
    pdfWindow.document.body.innerHTML = '<div id="pdf-generation-status" style="font-family:Arial,sans-serif;padding:32px;color:#334155">Đang tạo file PDF, vui lòng chờ...</div>';
    pdfWindowRef.current = pdfWindow;
    setSelectedContract(enrichedContract);
    setDocSearch("");
    setDocPage(1);
    setDocViewAll(true);
    setPdfContractPending(enrichedContract);
    setIsDocViewerOpen(true);
  };

  const handleOpenContractDetail = (contract) => {
    const linkedInvoice = invoicesList.find((i) => i.contractNo === contract.contractNo || i.contractId === contract.contractId);
    const enrichedContract = salesContractService.syncContractWithLinkedInvoice(contract, linkedInvoice);
    setSelectedContract(enrichedContract);
    setDocSearch("");
    setDocPage(1);
    setDocViewAll(false);
    setDetailProductTab("instrument");
    setDetailProductPage(1);
    setIsDocExportMenuOpen(false);
    setIsDocViewerOpen(true);
  };

  const handleCloseDocViewer = () => {
    setIsDocViewerOpen(false);
    if (effectiveViewContractNo) {
      if (onCloseContractDetail) {
        onCloseContractDetail();
      } else {
        navigate("?tab=contracts", { replace: true });
      }
    }
  };

  const handleOpenOriginalContractPdf = async (contract) => {
    const pdfWindow = window.open("", "_blank");
    if (!pdfWindow) {
      notify("error", "Trình duyệt đang chặn cửa sổ PDF. Vui lòng cho phép mở pop-up cho trang này.");
      return;
    }
    pdfWindow.document.title = `Đang mở PDF gốc ${contract.contractNo || "hợp đồng"}...`;
    pdfWindow.document.body.innerHTML = '<div style="font-family:Arial,sans-serif;padding:32px;color:#334155">Đang tải file Sales Contract gốc...</div>';
    try {
      const original = await salesContractService.getOriginalPdf(contract.contractNo);
      if (!original?.blob) {
        pdfWindow.close();
        notify("warning", `Không tìm thấy file PDF gốc của hợp đồng ${contract.contractNo}. Vui lòng import lại PDF gốc cho hợp đồng này.`);
        return;
      }
      const blob = original.blob.type === "application/pdf"
        ? original.blob
        : new Blob([original.blob], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);
      pdfWindow.location.replace(blobUrl);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 300_000);
    } catch (error) {
      pdfWindow.close();
      notify("error", `Không thể mở file PDF gốc: ${error?.message || "Lỗi không xác định"}`);
    }
  };

  useEffect(() => {
    setDocPage(1);
  }, [docSearch, selectedContract]);

  // Manual / Edit state
  const [editingContract, setEditingContract] = useState(null);

  // PO Conversion state
  const [poForm, setPoForm] = useState({
    supplierId: "",
    warehouseId: "",
    batchCode: "",
    orderDate: new Date().toISOString().split("T")[0],
    expectedShipDate: "",
    paymentMethod: "TT",
    notes: "",
  });

  // Load contracts & invoices from localStorage and sync with Backend MySQL Database
  const loadContracts = async () => {
    // Immediate render from localStorage
    const list = salesContractService.getAll();
    setContracts(list);
    setInvoicesList(invoiceService.getAll());

    // Background fetch from Backend MySQL Database API
    try {
      const [apiContracts, apiInvoices] = await Promise.all([
        salesContractService.fetchAll(),
        invoiceService.fetchAll(),
      ]);
      if (apiContracts && Array.isArray(apiContracts)) setContracts(apiContracts);
      if (apiInvoices && Array.isArray(apiInvoices)) setInvoicesList(apiInvoices);
    } catch (e) {
      console.warn("Async fetch error from backend:", e);
    }
  };

  useEffect(() => {
    loadContracts();
    return () => {
      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current);
      }
    };
  }, []);

  const notify = (type, text, title = "") => {
    if (messageTimeoutRef.current) {
      clearTimeout(messageTimeoutRef.current);
    }
    const newId = Date.now();
    setMessage({ type, text, title, id: newId });
    messageTimeoutRef.current = setTimeout(() => {
      setMessage({ type: "", text: "", title: "", id: null });
    }, 5500);
  };

  // Filtered contracts
  const filteredContracts = useMemo(() => {
    return contracts.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (c.contractNo && c.contractNo.toLowerCase().includes(q)) ||
        (c.sellerName && c.sellerName.toLowerCase().includes(q)) ||
        (c.portOfDischarge && c.portOfDischarge.toLowerCase().includes(q)) ||
        (c.containerDetails && c.containerDetails.toLowerCase().includes(q)) ||
        (c.items && c.items.some(it => (it.maker && it.maker.toLowerCase().includes(q)) || (it.modelNo && it.modelNo.toLowerCase().includes(q)) || (it.serialNo && it.serialNo.toLowerCase().includes(q))));

      const contractStatus = getStatusMeta(c.status).value;
      const matchStatus = !statusFilter || c.status === statusFilter || contractStatus === statusFilter;

      return matchQuery && matchStatus;
    });
  }, [contracts, searchQuery, statusFilter]);

  const totalContractPages = Math.ceil(filteredContracts.length / CONTRACTS_PAGE_SIZE) || 1;

  const paginatedContracts = useMemo(() => {
    return filteredContracts.slice((contractPage - 1) * CONTRACTS_PAGE_SIZE, contractPage * CONTRACTS_PAGE_SIZE);
  }, [filteredContracts, contractPage]);

  useEffect(() => {
    setContractPage(1);
  }, [searchQuery, statusFilter]);

  // ================= KIỂM TRA HÀNG THIẾU TỪ ĐỢT TRƯỚC CỦA NHÀ CUNG CẤP =================
  const getPreviousShortageForSupplier = (sellerName) => {
    if (!sellerName) return null;
    const target = sellerName.trim().toLowerCase();

    const matchesSupplier = (name) => {
      if (!name) return false;
      const s = name.trim().toLowerCase();
      return s === target || s.includes(target) || target.includes(s);
    };

    // 1. Kiểm tra trong danh sách Phiếu Nhập Kho (bao gồm cả pb_custom_receivings)
    let allReceivings = Array.isArray(receivingRecords) ? [...receivingRecords] : [];
    try {
      const custom = JSON.parse(localStorage.getItem("pb_custom_receivings") || "[]");
      if (Array.isArray(custom)) {
        custom.forEach((c) => {
          if (!allReceivings.some((r) => r.receivingRecordId === c.receivingRecordId)) {
            allReceivings.push(c);
          }
        });
      }
    } catch {
      // bỏ qua nếu lỗi parse
    }

    const matchingReceivings = allReceivings.filter((r) => {
      const supName = r.supplierName || r.invoice?.sellerName || r.invoice?.supplierName || r.sellerName || "";
      const isMatch = matchesSupplier(supName);
      const hasShortage =
        r.compensationStatus === "PendingCompensation" ||
        r.shortageResolution === "compensation" ||
        (Array.isArray(r.pendingCompensationItems) && r.pendingCompensationItems.length > 0) ||
        (Array.isArray(r.missingItems) && r.missingItems.length > 0) ||
        Number(r.shortageCount) > 0 ||
        Number(r.shortageDeductedAmount) > 0;
      return isMatch && hasShortage;
    });

    // 2. Kiểm tra trong danh sách Hóa đơn thương mại
    const allInvoices = invoicesList || [];
    const matchingInvoices = allInvoices.filter((inv) => {
      const isMatch = matchesSupplier(inv.sellerName || inv.supplierName);
      const hasShortage =
        inv.compensationStatus === "PendingCompensation" ||
        inv.shortageResolution === "compensation" ||
        (Array.isArray(inv.pendingCompensationItems) && inv.pendingCompensationItems.length > 0) ||
        (Array.isArray(inv.missingItems) && inv.missingItems.length > 0) ||
        Number(inv.shortageCount) > 0;
      return isMatch && hasShortage;
    });

    // 3. Kiểm tra trong các Hợp đồng trước đây
    const allContracts = contracts || [];
    const matchingContracts = allContracts.filter((c) => {
      const isMatch = matchesSupplier(c.sellerName);
      const hasShortage =
        c.compensationStatus === "PendingCompensation" ||
        (Array.isArray(c.pendingCompensationItems) && c.pendingCompensationItems.length > 0) ||
        c.shortageResolution === "NextBatch" ||
        (c.shortageNotes && c.shortageNotes.toLowerCase().includes("thiếu"));
      return isMatch && hasShortage;
    });

    if (matchingReceivings.length === 0 && matchingInvoices.length === 0 && matchingContracts.length === 0) {
      return null;
    }

    // Thu thập danh sách sản phẩm giao thiếu và nguồn phát sinh
    let missingItems = [];
    let sourceLabels = [];
    let resolution = "compensation";
    let notes = [];

    matchingReceivings.forEach((r) => {
      const label = r.receivingCode || r.receivingRecordId || r.invoiceNo || "Đợt trước";
      if (!sourceLabels.includes(`Phiếu nhập ${label}`)) sourceLabels.push(`Phiếu nhập ${label}`);
      if (Array.isArray(r.pendingCompensationItems) && r.pendingCompensationItems.length > 0) {
        missingItems = [...missingItems, ...r.pendingCompensationItems];
      } else if (Array.isArray(r.missingItems) && r.missingItems.length > 0) {
        missingItems = [...missingItems, ...r.missingItems];
      }
      if (r.shortageResolution) resolution = r.shortageResolution;
      if (r.notes) notes.push(r.notes);
      if (r.compensationNote) notes.push(r.compensationNote);
    });

    matchingInvoices.forEach((inv) => {
      const label = inv.invoiceNo || "Hóa đơn trước";
      if (!sourceLabels.includes(`Hóa đơn ${label}`)) sourceLabels.push(`Hóa đơn ${label}`);
      if (Array.isArray(inv.pendingCompensationItems) && inv.pendingCompensationItems.length > 0) {
        inv.pendingCompensationItems.forEach((it) => {
          if (!missingItems.some((m) => m.serialNo && m.serialNo === it.serialNo)) {
            missingItems.push(it);
          }
        });
      }
      if (inv.compensationNote && !notes.includes(inv.compensationNote)) notes.push(inv.compensationNote);
    });

    matchingContracts.forEach((c) => {
      const label = c.contractNo || "HĐ trước";
      if (!sourceLabels.includes(`HĐ ${label}`)) sourceLabels.push(`HĐ ${label}`);
      if (Array.isArray(c.pendingCompensationItems) && c.pendingCompensationItems.length > 0) {
        c.pendingCompensationItems.forEach((it) => {
          if (!missingItems.some((m) => m.serialNo && m.serialNo === it.serialNo)) {
            missingItems.push(it);
          }
        });
      }
      if (c.shortageNotes && !notes.includes(c.shortageNotes)) notes.push(c.shortageNotes);
    });

    const totalMissingCount =
      missingItems.length ||
      matchingReceivings.reduce((sum, r) => sum + (Number(r.shortageCount) || 1), 0) ||
      matchingInvoices.reduce((sum, inv) => sum + (Number(inv.shortageCount) || 1), 0) ||
      1;

    return {
      supplierName: sellerName,
      totalMissingCount,
      missingItems,
      sourceLabel: sourceLabels.join(", ") || "Đợt nhập trước",
      resolution,
      notes: notes.filter(Boolean).join("; "),
    };
  };

  // Thông tin thiếu hàng của NCC đang import
  const previousShortageInfo = useMemo(() => {
    return importPreview ? getPreviousShortageForSupplier(importPreview.sellerName) : null;
  }, [importPreview, receivingRecords, invoicesList, contracts]);

  // ================= IMPORT HANDLING =================
  const handleFileSelected = async (file) => {
    if (!file) return;

    // Validate format tên file hợp đồng bắt buộc: SALES CONTRACT  <Số HĐ> (ví dụ: SALES CONTRACT  EP-260707)
    const validation = validateContractFileName(file.name);
    if (!validation.isValid) {
      setImportError(validation.error);
      notify("error", validation.error, "Lỗi định dạng tên file");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }
    setImportError("");

    setImportLoading(true);
    try {
      let parsed;
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
        parsed = await salesContractService.parsePdf(file);
        setOriginalContractPdf(file);
      } else if (lowerName.endsWith(".json")) {
        setOriginalContractPdf(null);
        const text = await file.text();
        parsed = JSON.parse(text);
      } else if (lowerName.endsWith(".csv") || lowerName.endsWith(".tsv") || lowerName.endsWith(".txt")) {
        setOriginalContractPdf(null);
        const text = await file.text();
        parsed = salesContractService.parseCsv(text, file.name);
      } else {
        // Excel (.xlsx, .xls)
        setOriginalContractPdf(null);
        parsed = await salesContractService.parseExcel(file);
      }

      // Tự động đồng bộ số hợp đồng trích xuất từ tên file nếu nội dung thiếu hoặc chưa có
      if (validation.contractNo && (!parsed.contractNo || parsed.contractNo.trim() === "")) {
        parsed.contractNo = validation.contractNo;
      }

      setImportPreview(parsed);

      const shortageAlert = getPreviousShortageForSupplier(parsed.sellerName);
      if (shortageAlert) {
        notify(
          "error",
          `⚠️ LƯU Ý: Đợt trước NCC "${parsed.sellerName}" đã giao thiếu ${shortageAlert.totalMissingCount} sản phẩm (đang chờ giao bù)! Vui lòng kiểm tra chi tiết trên màn hình xem trước.`
        );
      } else {
        notify("success", `Đã đọc thành công file: ${file.name} với ${parsed.items?.length || 0} sản phẩm.`);
      }
    } catch (err) {
      console.error(err);
      notify("error", "Lỗi đọc file: " + (err.message || "Định dạng file không hợp lệ."));
    } finally {
      setImportLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileSelected(files[0]);
    }
  };

  // Đảm bảo nhà cung cấp trên hợp đồng được lưu vào hệ thống
  const ensureSupplierExists = async (sellerData) => {
    const rawName = (sellerData.sellerName || "").trim();
    if (!rawName) return null;

    const norm = (str) => (str || "").trim().toLowerCase();

    // 1. Kiểm tra danh sách nhà cung cấp trong props
    const existingInProps = (suppliers || []).find(
      (s) => norm(s.supplierName) === norm(rawName)
    );
    if (existingInProps) return null; // Đã tồn tại

    // 2. Tải danh sách nhà cung cấp mới nhất từ API để tránh trùng lặp
    let existingApiSuppliers = [];
    try {
      const res = await supplierService.getAll();
      existingApiSuppliers = Array.isArray(res) ? res : (res?.items || []);
    } catch {
      existingApiSuppliers = suppliers || [];
    }

    const existingInApi = existingApiSuppliers.find(
      (s) => norm(s.supplierName) === norm(rawName)
    );
    if (existingInApi) {
      if (onSupplierAdded) onSupplierAdded(existingInApi);
      return null;
    }

    // 3. Tự động lưu nhà cung cấp mới vào hệ thống
    try {
      const clean = rawName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9\s]/g, "")
        .trim();
      const words = clean.split(/\s+/).filter(Boolean);
      let codePart = "SUP";
      if (words.length >= 2) {
        codePart = words.map((w) => w[0]).join("").toUpperCase();
      } else if (words.length === 1) {
        codePart = words[0].slice(0, 6).toUpperCase();
      }
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      const supplierCode = `NCC-${codePart}-${randomSuffix}`;

      const payload = {
        supplierCode,
        supplierName: rawName,
        phone: (sellerData.sellerPhone || sellerData.sellerTel || "").slice(0, 30) || null,
        email: sellerData.sellerEmail || null,
        address: (sellerData.sellerAddress || "").slice(0, 500) || null,
        status: "Active",
      };

      const created = await supplierService.create(payload);
      const newSup = created?.data || created || {
        ...payload,
        supplierId: Date.now(),
      };

      if (onSupplierAdded) {
        onSupplierAdded(newSup);
      }
      return newSup;
    } catch (err) {
      console.warn("Could not auto-create supplier via API:", err);
      const localSup = {
        supplierId: Date.now(),
        supplierCode: `NCC-AUTO-${Math.floor(100 + Math.random() * 900)}`,
        supplierName: rawName,
        phone: (sellerData.sellerPhone || sellerData.sellerTel || "").slice(0, 30) || null,
        address: (sellerData.sellerAddress || "").slice(0, 500) || null,
        status: "Active",
      };
      if (onSupplierAdded) {
        onSupplierAdded(localSup);
      }
      return localSup;
    }
  };

  const handleSaveImportedContract = async () => {
    if (!importPreview) return;
    const cleanNo = (importPreview.contractNo || "").trim();
    if (!cleanNo) {
      return notify("error", "Vui lòng nhập Số hợp đồng (Contract No).");
    }

    if (isDuplicateContractNo) {
      const ok = await modal.confirm({
        title: "Cảnh báo trùng số hợp đồng",
        message: `⚠️ CẢNH BÁO TRÙNG SỐ HỢP ĐỒNG:\n\nHợp đồng số "${cleanNo}" đã tồn tại trong danh sách.\n\n• Xác nhận: Để GHI ĐÈ / CẬP NHẬT hợp đồng cũ.\n• Hủy: Để hủy bỏ thao tác lưu.`,
        variant: "warning",
        confirmText: "Ghi đè",
        cancelText: "Hủy bỏ"
      });
      if (!ok) return;
    }

    try {
      setIsImportModalOpen(false);
      const contractToSave = {
        ...importPreview,
        contractNo: cleanNo,
      };
      setImportPreview(null);

      // Tự động kiểm tra và lưu nhà cung cấp nếu chưa có trong hệ thống
      if (contractToSave.sellerName) {
        await ensureSupplierExists(contractToSave);
      }

      const saved = await salesContractService.save(contractToSave);
      if (originalContractPdf) {
        await salesContractService.saveOriginalPdf(saved.contractNo, originalContractPdf);
      }
      setOriginalContractPdf(null);
      setContracts(salesContractService.getAll());
      await loadContracts();

      notify("success", `Đã lưu hợp đồng số ${saved.contractNo} thành công!`);
    } catch (err) {
      notify("error", "Không thể lưu hợp đồng: " + err.message);
    }
  };

  // ================= MANUAL CREATE / EDIT =================
  const handleOpenManualCreate = () => {
    setEditingContract({
      contractId: "",
      contractNo: `SC-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`,
      contractDate: new Date().toISOString().split("T")[0],
      sellerName: "EPCO INC.",
      sellerAddress: "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN",
      sellerTel: "81-48-954-7577",
      sellerFax: "81-48-954-7584",
      sellerPresident: "RYOTA NAKAMURA",
      buyerName: "SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY",
      buyerAddress: "Lot GH 17, Tan Vien Resettlement Area, Hai Phong City, Vietnam",
      buyerTel: "+84-0326630975",
      buyerEmail: "sunrise.ieco@gmail.com",
      buyerTaxCode: "0202185970",
      portOfLoading: "YOKOHAMA",
      portOfDischarge: "CAT LAI",
      shipmentDate: `${new Date().toLocaleString("en", { month: "long" })}, ${new Date().getFullYear()}`,
      termsOfPayment: "100 % TT ADVANCED PAYMENT",
      priceTerm: "C.I.F CAT LAI",
      containerName: "40ftHQ CONTAINER",
      containerDetails: "40ftHQ CONTAINER",
      totalUnits: 0,
      currency: "JPY",
      totalAmount: 0,
      bankDetails: {
        payingBank: "MUFG BANK, LTD.",
        branch: "SOKA BRANCH",
        address: "2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN",
        swiftCode: "BOTKJPJT",
        accountNumber: "291-1496330",
        beneficiaryName: "EPCO Inc.",
      },
      status: "Active",
      notes: "",
      items: [
        { no: 1, usedInstrument: "UPRIGHT PIANO", maker: "YAMAHA", modelNo: "U3H", serialNo: "", quantity: 1, year: 2010, origin: "JPN", price: 46000 }
      ],
    });
    setIsManualModalOpen(true);
  };

  const handleOpenManualEdit = (contract) => {
    setEditingContract(JSON.parse(JSON.stringify(contract)));
    setIsManualModalOpen(true);
  };

  const handleSaveManualContract = async () => {
    if (!editingContract.contractNo?.trim()) {
      return notify("error", "Vui lòng nhập Số hợp đồng (Contract No).");
    }
    if (!editingContract.sellerName?.trim()) {
      return notify("error", "Vui lòng nhập Tên bên bán (Nhà cung cấp).");
    }
    if (!editingContract.items || editingContract.items.length === 0) {
      return notify("error", "Hợp đồng phải có ít nhất 1 dòng sản phẩm.");
    }

    try {
      setIsManualModalOpen(false);
      const contractToSave = editingContract;
      setEditingContract(null);

      if (contractToSave.sellerName) {
        await ensureSupplierExists(contractToSave);
      }

      const saved = await salesContractService.save(contractToSave);
      setContracts(salesContractService.getAll());
      await loadContracts();

      notify("success", `Đã lưu hợp đồng số ${saved.contractNo} thành công!`);
    } catch (err) {
      notify("error", "Lỗi lưu hợp đồng: " + err.message);
    }
  };

  // Add line item in manual edit
  const handleAddItemRow = () => {
    setEditingContract((prev) => ({
      ...prev,
      items: [
        ...(prev.items || []),
        {
          no: (prev.items || []).length + 1,
          usedInstrument: "UPRIGHT PIANO",
          maker: "YAMAHA",
          modelNo: "",
          serialNo: "",
          quantity: 1,
          year: null,
          origin: "JPN",
          price: 0,
        },
      ],
    }));
  };

  const handleRemoveItemRow = (index) => {
    setEditingContract((prev) => {
      const updated = prev.items.filter((_, i) => i !== index).map((it, idx) => ({ ...it, no: idx + 1 }));
      return { ...prev, items: updated };
    });
  };

  const handleItemFieldChange = (index, field, value) => {
    setEditingContract((prev) => {
      const items = [...prev.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, items };
    });
  };

  // Hủy hợp đồng (Chuyển trạng thái sang Đã hủy và phải xác nhận)
  const handleCancelContract = async (contract) => {
    if (!contract || contract.status === "Cancelled") return;

    const linkedInvoice = contract.linkedInvoiceData || contract.linkedInvoice || invoicesList.find((i) => i.contractNo === contract.contractNo || i.contractId === contract.contractId);
    const isInvoiceActive = Boolean(
      (linkedInvoice && linkedInvoice.status !== "Cancelled") ||
      [
        "InvoiceConfirmed",
        "WaitingDelivery",
        "ApproachingPort",
        "Departed",
        "ArrivedAtPort",
        "ContainerAtWarehouse",
        "InProgress",
        "PendingConfirmation_Matched",
        "PendingConfirmation_Discrepancy",
      ].includes(contract.status)
    );

    if (isInvoiceActive) {
      notify("error", `Không thể hủy hợp đồng "${contract.contractNo}" khi Commercial Invoice đang hoạt động.`);
      return;
    }

    if (contract.status === "Completed") {
      notify("error", `Không thể hủy hợp đồng "${contract.contractNo}" đã hoàn tất.`);
      return;
    }

    const confirmed = await modal.confirm({ title: "Hủy hợp đồng", message: `Bạn có chắc chắn muốn hủy hợp đồng số "${contract.contractNo}" không? Thao tác này sẽ chuyển trạng thái hợp đồng sang "Đã hủy".`, variant: "danger", confirmText: "Hủy hợp đồng" });
    if (confirmed) {
      await salesContractService.updateStatus(contract.contractId, "Cancelled");
      setContracts(salesContractService.getAll());
      await loadContracts();
      notify("warning", `Hợp đồng "${contract.contractNo}" đã được chuyển sang trạng thái "Đã hủy".`);
    }
  };

  // Reset defaults
  const handleResetDefaults = async () => {
    const confirmed = await modal.confirm({ title: "Khôi phục hợp đồng mẫu", message: "Khôi phục danh sách hợp đồng mẫu (gồm hợp đồng EPCO INC. EP-260707)?", variant: "warning", confirmText: "Khôi phục" });
    if (confirmed) {
      salesContractService.resetDefaults();
      loadContracts();
      notify("success", "Đã khôi phục dữ liệu hợp đồng mẫu.");
    }
  };

  // ================= CONVERT TO PO / BATCH =================
  const handleOpenConvertToPo = (contract) => {
    setSelectedContract(contract);
    // Find matching supplier if any
    const matchedSupplier = suppliers.find(
      (s) => s.supplierName?.toLowerCase().includes(contract.sellerName?.toLowerCase()) ||
             contract.sellerName?.toLowerCase().includes(s.supplierName?.toLowerCase())
    );

    setPoForm({
      supplierId: matchedSupplier ? matchedSupplier.supplierId : (suppliers[0]?.supplierId || ""),
      warehouseId: warehouses[0]?.warehouseId || "",
      batchCode: `PO-${contract.contractNo.replace(/[^A-Za-z0-9]/g, "")}-${new Date().getFullYear()}`,
      orderDate: contract.contractDate || new Date().toISOString().split("T")[0],
      expectedShipDate: "",
      paymentMethod: contract.termsOfPayment || "TT",
      notes: `Tạo từ Sales Contract số: ${contract.contractNo} (Cảng: ${contract.portOfLoading} -> ${contract.portOfDischarge})`,
    });
    setIsPoModalOpen(true);
  };

  const handleExecuteConvertToPo = async () => {
    if (!poForm.batchCode?.trim()) return notify("error", "Vui lòng nhập Mã đơn nhập hàng (PO Code).");
    if (!poForm.supplierId) return notify("error", "Vui lòng chọn Nhà cung cấp trong hệ thống.");

    try {
      const contractItems = selectedContract.items || [];
      // Map contract items to batchItems
      const mappedBatchItems = contractItems.map((item) => {
        const isBench = /bench|ghế|phụ kiện/i.test(item.usedInstrument || "");
        return {
          isSparePart: isBench,
          instrumentName: `${item.maker || ""} ${item.modelNo || ""}`.trim() || item.usedInstrument,
          condition: item.condition || "Used",
          quantity: Number(item.quantity || 1),
          year: item.year ? Number(item.year) : null,
          origin: item.origin || null,
          serialNumber: item.serialNo || null,
          proposedPurchasePrice: Number(item.price || 0),
          brandName: item.maker || "",
          modelName: item.modelNo || "",
          instrumentTypeName: item.usedInstrument || "UPRIGHT PIANO",
        };
      });

      const totalQuantity = mappedBatchItems.reduce((s, i) => s + i.quantity, 0);

      const payload = {
        batchCode: poForm.batchCode.trim(),
        supplierId: Number(poForm.supplierId),
        orderDate: poForm.orderDate ? new Date(poForm.orderDate).toISOString() : null,
        expectedShipDate: poForm.expectedShipDate ? new Date(poForm.expectedShipDate).toISOString() : null,
        paymentMethod: poForm.paymentMethod || null,
        warehouseId: Number(poForm.warehouseId) || null,
        notes: poForm.notes || null,
        status: "PendingSend",
        totalQuantity,
        batchItems: mappedBatchItems,
      };

      await batchService.create(payload);

      // Update contract status to InProgress
      selectedContract.status = "InProgress";
      await salesContractService.save(selectedContract);
      setContracts(salesContractService.getAll());
      await loadContracts();

      setIsPoModalOpen(false);
      notify("success", `Tạo đơn nhập hàng ${poForm.batchCode} từ hợp đồng thành công!`);

      if (onConvertToBatchSuccess) {
        onConvertToBatchSuccess();
      }
    } catch (err) {
      console.error(err);
      notify("error", "Lỗi tạo đơn nhập hàng: " + (err.message || "Không thể kết nối API."));
    }
  };

  const selectedContractInvoice = selectedContract
    ? invoicesList.find((invoice) =>
        String(invoice.contractNo || "").trim().toLowerCase()
          === String(selectedContract.contractNo || "").trim().toLowerCase()
        || (invoice.contractId != null
          && selectedContract.contractId != null
          && String(invoice.contractId) === String(selectedContract.contractId))
      )
    : null;

  const invoiceModalReceivingRecord = invoiceModalPreview
    ? receivingRecords.find((record) =>
        String(record.invoiceNo || "") === String(invoiceModalPreview.invoiceNo || "")
        || (record.sourceInvoiceId != null
          && String(record.sourceInvoiceId) === String(invoiceModalPreview.invoiceId || invoiceModalPreview.id || ""))
      )
    : null;
  const isInvoiceModalAtWarehouse = invoiceModalPreview?.status === "ContainerAtWarehouse"
    || invoiceModalContract?.status === "ContainerAtWarehouse";

  const isInvoiceModalConfirmed = Boolean(
    [
      "InvoiceConfirmed",
      "WaitingDelivery",
      "ApproachingPort",
      "ArrivedAtPort",
      "ContainerAtWarehouse",
      "Completed",
      "PaidPhase2",
      "PaidPhase3_Completed",
      "PaidPhase3_Shortage_NextBatch",
      "PaidPhase3_Shortage_Deduct",
    ].includes(invoiceModalContract?.status) ||
    [
      "WaitingDelivery",
      "ApproachingPort",
      "ArrivedAtPort",
      "ContainerAtWarehouse",
      "Completed",
    ].includes(invoiceModalPreview?.status) ||
    (typeof invoiceModalContract?.status === "string" && invoiceModalContract.status.startsWith("Paid"))
  );

  const handleConfirmWarehouseArrival = async () => {
    if (!invoiceModalPreview || !invoiceModalContract || isConfirmingWarehouseArrival) return;
    try {
      setIsConfirmingWarehouseArrival(true);
      await invoiceService.updateStatus(
        invoiceModalPreview.invoiceId || invoiceModalPreview.invoiceNo,
        "ContainerAtWarehouse",
      );
      await salesContractService.updateStatus(invoiceModalContract.contractId, "ContainerAtWarehouse");

      setInvoiceModalPreview((current) => current ? { ...current, status: "ContainerAtWarehouse" } : current);
      setInvoiceModalContract((current) => current ? { ...current, status: "ContainerAtWarehouse" } : current);
      setInvoicesList(invoiceService.getAll());
      setContracts(salesContractService.getAll());
      notify("success", `Đã xác nhận hàng của hóa đơn ${invoiceModalPreview.invoiceNo} đã đến kho.`);
    } catch (error) {
      console.error(error);
      notify("error", "Không thể xác nhận hàng đã đến kho. Vui lòng thử lại.");
    } finally {
      setIsConfirmingWarehouseArrival(false);
    }
  };

  return (
    <div className={`sc-container ${reconciliationContractNo ? "sc-reconciliation-view" : ""} ${isDocViewerOpen ? "sc-contract-document-view" : ""}`}>
      {/* Hidden File Input for Direct Invoice Import */}
      <input
        type="file"
        ref={invoiceFileInputRef}
        style={{ display: "none" }}
        accept=".pdf, .xlsx, .xls, .csv, .txt"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && importTargetContract) {
            await handleProcessInvoiceImport(importTargetContract, file);
          }
          e.target.value = "";
        }}
      />


      {/* ================= MODAL: CHI TIẾT NHÀ CUNG CẤP ================= */}
      {selectedSupplierModal && createPortal(
        <div className="sc-modal-backdrop" onClick={() => setSelectedSupplierModal(null)}>
          <div className="sc-modal-container" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2>
                <Building2 size={22} color="#4f46e5" />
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

            <div className="sc-modal-body" style={{ padding: "24px" }}>
              {/* Supplier Header Card */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                padding: "16px 20px",
                background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                marginBottom: "20px"
              }}>
                <div>
                  <h3 style={{ margin: "0 0 6px", fontSize: "18px", color: "#0f172a", fontWeight: 700 }}>
                    {selectedSupplierModal.contract?.sellerName || selectedSupplierModal.supplier?.supplierName || "Chưa có tên"}
                  </h3>
                  <div style={{ fontSize: "13px", color: "#64748b", display: "flex", alignItems: "center", gap: "8px" }}>
                    <span>Mã NCC: <strong style={{ color: "#334155" }}>{selectedSupplierModal.supplier?.supplierCode || `NCC-${(selectedSupplierModal.contract?.sellerName || "").slice(0, 4).toUpperCase().trim()}`}</strong></span>
                    <span>•</span>
                    <span>Xuất xứ / Trụ sở: <strong style={{ color: "#334155" }}>{selectedSupplierModal.contract?.portOfLoading ? `${selectedSupplierModal.contract.portOfLoading} (JAPAN)` : "Nhật Bản"}</strong></span>
                  </div>
                </div>
                <span className="sc-badge sc-badge-confirmed" style={{ fontSize: "12px", padding: "4px 12px" }}>
                  {selectedSupplierModal.supplier?.status === "Inactive" ? "Tạm ngưng" : "Đang hợp tác"}
                </span>
              </div>

              {/* Thông tin liên hệ cơ bản */}
              <div style={{ marginBottom: "20px" }}>
                <h4 style={{ margin: "0 0 12px", fontSize: "13px", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>
                  1. Thông tin liên hệ &amp; Trụ sở
                </h4>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "12px",
                  fontSize: "13px"
                }}>
                  <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: "11px", marginBottom: "2px" }}>Người đại diện / President</div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedSupplierModal.contract?.sellerPresident || selectedSupplierModal.supplier?.contactPerson || "RYOTA NAKAMURA"}
                    </div>
                  </div>

                  <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: "11px", marginBottom: "2px" }}>Số điện thoại (Tel)</div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedSupplierModal.contract?.sellerTel || selectedSupplierModal.supplier?.phone || "81-48-954-7577"}
                    </div>
                  </div>

                  {selectedSupplierModal.contract?.sellerFax && (
                    <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                      <div style={{ color: "#64748b", fontSize: "11px", marginBottom: "2px" }}>Số Fax</div>
                      <div style={{ fontWeight: 600, color: "#0f172a" }}>
                        {selectedSupplierModal.contract.sellerFax}
                      </div>
                    </div>
                  )}

                  <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: "11px", marginBottom: "2px" }}>Email liên hệ</div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedSupplierModal.supplier?.email || "epco.japan@piano-supplier.jp"}
                    </div>
                  </div>

                  <div style={{ gridColumn: "1 / -1", background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: "11px", marginBottom: "2px" }}>Địa chỉ văn phòng / Nhà xưởng</div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedSupplierModal.contract?.sellerAddress || selectedSupplierModal.supplier?.address || "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Thông tin tài khoản ngân hàng thụ hưởng (Paying Bank) */}
              {(selectedSupplierModal.contract?.payingBank || selectedSupplierModal.contract?.accountNumber) && (
                <div style={{ marginBottom: "20px" }}>
                  <h4 style={{ margin: "0 0 12px", fontSize: "13px", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>
                    2. Thông tin thanh toán quốc tế (Bank Account)
                  </h4>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "12px",
                    fontSize: "13px"
                  }}>
                    <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
                      <div style={{ color: "#1e40af", fontSize: "11px", marginBottom: "2px" }}>Ngân hàng thụ hưởng</div>
                      <div style={{ fontWeight: 600, color: "#1e3a8a" }}>
                        {selectedSupplierModal.contract.payingBank || "MUFG BANK, LTD."}
                      </div>
                    </div>

                    <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
                      <div style={{ color: "#1e40af", fontSize: "11px", marginBottom: "2px" }}>Chi nhánh (Branch)</div>
                      <div style={{ fontWeight: 600, color: "#1e3a8a" }}>
                        {selectedSupplierModal.contract.bankBranch || "SOKA BRANCH"}
                      </div>
                    </div>

                    <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
                      <div style={{ color: "#1e40af", fontSize: "11px", marginBottom: "2px" }}>Số tài khoản (A/C No.)</div>
                      <div style={{ fontWeight: 700, color: "#1e3a8a" }}>
                        {selectedSupplierModal.contract.accountNumber || "291-1496330"}
                      </div>
                    </div>

                    <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
                      <div style={{ color: "#1e40af", fontSize: "11px", marginBottom: "2px" }}>Mã SWIFT Code</div>
                      <div style={{ fontWeight: 700, color: "#1e3a8a" }}>
                        {selectedSupplierModal.contract.swiftCode || "BOTKJPJT"}
                      </div>
                    </div>

                    <div style={{ gridColumn: "1 / -1", background: "#eff6ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
                      <div style={{ color: "#1e40af", fontSize: "11px", marginBottom: "2px" }}>Tên người thụ hưởng (Beneficiary)</div>
                      <div style={{ fontWeight: 600, color: "#1e3a8a" }}>
                        {selectedSupplierModal.contract.beneficiaryName || selectedSupplierModal.contract.sellerName}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Thông tin giao dịch & Hợp đồng */}
              <div>
                <h4 style={{ margin: "0 0 12px", fontSize: "13px", color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>
                  3. Lịch sử hợp đồng
                </h4>
                <div style={{
                  padding: "12px 16px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  fontSize: "13px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}>
                  <div>
                    Đang xem từ HĐ: <strong>{selectedSupplierModal.contract?.contractNo}</strong> ({selectedSupplierModal.contract?.contractDate})
                  </div>
                  <div>
                    Tổng số đơn với NCC: <strong>{contracts.filter(c => (c.sellerName || "").trim().toLowerCase() === (selectedSupplierModal.contract?.sellerName || "").trim().toLowerCase()).length}</strong> hợp đồng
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
        document.body
      )}

            {/* Alert Notification Toast */}
      {message.text && createPortal(
        <div className="sc-toast-container" role="region" aria-live="polite">
          <div
            className={`sbm-alert sc-modern-alert sc-alert-${message.type || "info"}`}
            role="alert"
          >
            {/* Icon Box */}
            <div className="sc-alert-icon-box">
              {message.type === "error" && <AlertCircle size={22} />}
              {message.type === "warning" && <AlertTriangle size={22} />}
              {message.type === "success" && <CheckCircle2 size={22} />}
              {message.type !== "error" && message.type !== "warning" && message.type !== "success" && (
                <Info size={22} />
              )}
            </div>

            {/* Content Details */}
            <div className="sc-alert-content">
              <div className="sc-alert-header">
                <span className="sc-alert-title">
                  {message.title || (
                    message.type === "error"
                      ? "Đã xảy ra lỗi"
                      : message.type === "warning"
                      ? "Cảnh báo / Lưu ý"
                      : message.type === "success"
                      ? "Thao tác thành công"
                      : "Thông báo hệ thống"
                  )}
                </span>
                <span className="sc-alert-badge">
                  {message.type === "error"
                    ? "Lỗi"
                    : message.type === "warning"
                    ? "Lưu ý"
                    : message.type === "success"
                    ? "Hoàn tất"
                    : "Hệ thống"}
                </span>
              </div>
              <div className="sc-alert-body">{message.text}</div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              className="sc-alert-close-btn"
              title="Đóng thông báo"
              onClick={closeMessage}
            >
              <X size={16} />
            </button>

            {/* Auto-dismiss progress countdown bar */}
            <div className="sc-alert-progress" key={message.id || message.text} />
          </div>
        </div>,
        document.body
      )}

      {/* Header and Quick Action Bar */}
      <div className="sc-header-bar">
        <div className="sc-header-info">
          <h3>
            <FileText size={22} color="#4f46e5" />
            Quản Lý Hợp Đồng Ngoại Thương (Sales Contract)
          </h3>
        </div>

        <div className="sc-actions-group">
          {/* Main Action: Import File */}
          <button
            type="button"
            className="sbm-btn sc-btn-primary"
            onClick={() => {
              setImportPreview(null);
              setOriginalContractPdf(null);
              setIsImportModalOpen(true);
            }}
            title="Tải lên file Excel, CSV hoặc JSON hợp đồng ngoại thương"
          >
            <Upload size={16} /> Import File Hợp Đồng
          </button>
        </div>
      </div>



      {/* Filter and Search Bar */}
      <div className="sc-filter-bar">
        <div className="sc-search-input">
          <Search className="sc-search-icon" size={17} />
          <input
            type="text"
            placeholder="Tìm theo mã hợp đồng (EP-260707), nhà cung cấp, cảng đến..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}
              onClick={() => setSearchQuery("")}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "13px", background: "#fff", outline: "none" }}
          >
            <option value="">Tất cả trạng thái</option>
            {SALES_CONTRACT_STATUSES.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>

          {(searchQuery || statusFilter) && (
            <button
              type="button"
              className="sbm-btn sbm-btn-outline sbm-btn-sm"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("");
              }}
            >
              <RotateCcw size={14} /> Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Contracts Table */}
      <div className="sc-table-card">
        <div className="sc-table-responsive">
          <table className="sc-table">
            <thead>
              <tr>
                <th style={{ width: 45, textAlign: "center" }}>STT</th>
                <th style={{ minWidth: 160 }}>Số Hợp Đồng</th>
                <th style={{ minWidth: 95 }}>Ngày Ký</th>
                <th style={{ minWidth: 150 }}>Nhà Cung Cấp (Bên Bán)</th>
                <th style={{ minWidth: 125 }}>Hành Trình (Cảng)</th>
                <th style={{ minWidth: 125 }}>Container</th>
                <th style={{ minWidth: 105, textAlign: "right" }}>Tổng Tiền</th>
                <th style={{ minWidth: 145, textAlign: "center" }}>Trạng Thái</th>
                <th style={{ minWidth: 180, textAlign: "right" }}>Thao Tác</th>
              </tr>
            </thead>
          <tbody>
            {filteredContracts.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8" }}>
                  <FileText size={36} style={{ margin: "0 auto 8px auto", display: "block", color: "#cbd5e1" }} />
                  Không tìm thấy hợp đồng nào phù hợp. Bạn có thể nhấn <b>"Import File Hợp Đồng"</b> để tải lên file hợp đồng mới.
                </td>
              </tr>
            ) : (
              paginatedContracts.map((contract, index) => {
                const globalIndex = (contractPage - 1) * CONTRACTS_PAGE_SIZE + index + 1;
                const statusMeta = getStatusMeta(contract.status);
                const currencySymbol = contract.currency === "JPY" ? "¥" : contract.currency === "USD" ? "$" : contract.currency === "EUR" ? "€" : "₫";
                const linkedInvoice = contract.linkedInvoiceData || contract.linkedInvoice || invoicesList.find((i) => i.contractNo === contract.contractNo || i.contractId === contract.contractId);
                const isInvoiceActive = Boolean(
                  (linkedInvoice && linkedInvoice.status !== "Cancelled") ||
                  [
                    "InvoiceConfirmed",
                    "WaitingDelivery",
                    "ApproachingPort",
                    "Departed",
                    "ArrivedAtPort",
                    "ContainerAtWarehouse",
                    "InProgress",
                    "PendingConfirmation_Matched",
                    "PendingConfirmation_Discrepancy",
                  ].includes(contract.status)
                );
                const linkedInvoiceRec = linkedInvoice ? invoiceService.reconcile(linkedInvoice, contract) : null;
                const isLinkedPureMatch =
                  linkedInvoiceRec?.summary?.status === "MATCHED" &&
                  (linkedInvoiceRec?.summary?.missingInfoCount || 0) === 0 &&
                  (linkedInvoiceRec?.summary?.shortageCount || 0) === 0 &&
                  (linkedInvoiceRec?.summary?.excessCount || 0) === 0 &&
                  (linkedInvoiceRec?.summary?.mismatchCount || 0) === 0 &&
                  (linkedInvoiceRec?.summary?.priceMismatchCount || 0) === 0;

                const contractAmount = Number(contract.totalAmount || 0);
                const contractUnits = Number(contract.totalUnits || 0);
                const invoiceFinalAmount = linkedInvoice ? Number(linkedInvoice.finalTotalAmount ?? linkedInvoice.totalAmount ?? 0) : 0;
                const invoiceTotalUnits = linkedInvoice ? Number(linkedInvoice.totalUnits || 0) : 0;
                const hasPriceDiff = Boolean(linkedInvoice && invoiceFinalAmount > 0 && contractAmount > 0 && invoiceFinalAmount !== contractAmount);
                const hasUnitDiff = Boolean(linkedInvoice && invoiceTotalUnits > 0 && contractUnits > 0 && invoiceTotalUnits !== contractUnits);

                return (
                  <Fragment key={contract.contractId}>
                    <tr>
                      <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{globalIndex}</td>
                      <td>
                        <b style={{ color: "#4f46e5", fontSize: "14px" }}>{contract.contractNo}</b>
                        {contract.items?.length > 0 && (
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>{contract.items.length} hạng mục</div>
                        )}
                        {/* Hiển thị thông tin invoice liên kết */}
                        {linkedInvoice && (
                          <div>
                            <span
                              className={`sc-invoice-linked-tag ${isLinkedPureMatch ? "matched" : "discrepancy"}`}
                              onClick={() => handleOpenReconciliationDetail(contract)}
                              title={`Commercial Invoice: ${linkedInvoice.invoiceNo} (Nhấp để xem chi tiết kết quả đối chiếu)`}
                            >
                              <Receipt size={11} /> {linkedInvoice.invoiceNo}
                            </span>
                          </div>
                        )}
                        {contract.status === "Confirmed" && !linkedInvoice && (
                          <div>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "2px 8px",
                                borderRadius: "6px",
                                fontSize: "11px",
                                fontWeight: 600,
                                background: "#eff6ff",
                                color: "#1d4ed8",
                                border: "1px dashed #93c5fd",
                                cursor: "pointer",
                                marginTop: "3px",
                              }}
                              onClick={() => triggerImportInvoice(contract)}
                              title="Hợp đồng đã xác nhận: Chưa đối chiếu Commercial Invoice"
                            >
                              <Receipt size={11} /> Chưa đối chiếu Invoice
                            </span>
                          </div>
                        )}
                      </td>
                      <td>{contract.contractDate}</td>
                      <td>
                        {(() => {
                          const matchedSupplier = (suppliers || []).find(
                            (s) => s.supplierName?.trim().toLowerCase() === contract.sellerName?.trim().toLowerCase() ||
                                   (contract.sellerName && s.supplierName && contract.sellerName.toLowerCase().includes(s.supplierName.toLowerCase()))
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => setSelectedSupplierModal({ contract, supplier: matchedSupplier })}
                              title="Nhấp để xem chi tiết thông tin nhà cung cấp"
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                font: "inherit",
                                cursor: "pointer",
                                color: "#4f46e5",
                                fontWeight: 650,
                                textAlign: "left",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <Building2 size={15} color="#6366f1" style={{ flexShrink: 0 }} />
                              <span style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>
                                {contract.sellerName || "Chưa có tên NCC"}
                              </span>
                            </button>
                          );
                        })()}
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px" }}>
                          <span style={{ color: "#475569" }}>{contract.portOfLoading || "YOKOHAMA"}</span>
                          <ArrowRight size={13} color="#94a3b8" />
                          <span style={{ fontWeight: 600, color: "#0f172a" }}>{contract.portOfDischarge || "CAT LAI"}</span>
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: "#334155" }}>{getContractContainerName(contract)}</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ fontWeight: 700, color: "#166534", fontSize: "13.5px" }}>
                          {currencySymbol}{contractAmount.toLocaleString()}
                        </div>
                        {hasPriceDiff && (
                          <div style={{ fontSize: "11px", marginTop: "3px", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "4px" }} title="PianoBeauty chốt và thanh toán theo Commercial Invoice">
                            <span style={{ 
                              background: "#e0f2fe", 
                              color: "#0369a1", 
                              fontWeight: 600, 
                              fontSize: "10.5px", 
                              padding: "1px 6px", 
                              borderRadius: "4px",
                              border: "1px solid #bae6fd",
                              whiteSpace: "nowrap"
                            }}>
                              Chốt TT: {currencySymbol}{invoiceFinalAmount.toLocaleString()}
                            </span>
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span
                          className={`sc-badge ${statusMeta.badgeClass}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            padding: "6px 13px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            letterSpacing: "0.2px",
                          }}
                          title={statusMeta.desc}
                        >
                          <span className="sc-status-dot" />
                          <span>{statusMeta.displayLabel || statusMeta.shortLabel || statusMeta.label}</span>
                        </span>
                      </td>
                      <td>
                        <div className="sc-actions-cell">
                          {/* 1. Trạng thái 'Đã xác nhận': Hiển thị button Import File Invoice */}
                          {contract.status === "Confirmed" && !linkedInvoice && (
                            <button
                              type="button"
                              className="sc-btn-import-inv"
                              disabled={importingContractId === contract.contractId}
                              title="Hợp đồng đã xác nhận: Tải lên file Commercial Invoice để tự động đối chiếu"
                              onClick={() => triggerImportInvoice(contract)}
                            >
                              {importingContractId === contract.contractId ? (
                                <>
                                  <Loader2 size={14} className="sc-spin" /> Đang import...
                                </>
                              ) : (
                                <>
                                  <Receipt size={14} /> Import File Invoice
                                </>
                              )}
                            </button>
                          )}

                          {contract.status === "Confirmed" && linkedInvoice && (
                            <button
                              type="button"
                              className="sc-btn-import-inv sc-btn-view-reconcile"
                              title="Tiếp nhận Commercial Invoice đã import và bắt đầu đối chiếu"
                              onClick={() => handleOpenReconciliationDetail(contract)}
                            >
                              <GitCompare size={14} /> Tiếp Nhận &amp; Đối Chiếu
                            </button>
                          )}

                          {/* 2. Trạng thái 'Trùng khớp' [Nền xanh] hoặc 'Sai lệch' [Nền đỏ]: Hiển thị button Xác Nhận (Sang Đã xác nhận Invoice & Chờ giao hàng) và button Xem Chi Tiết */}
                          {(contract.status === "PendingConfirmation_Discrepancy" ||
                            contract.status === "PendingConfirmation_Matched" ||
                            contract.status === "Matched" ||
                            contract.status === "Discrepancy") && (
                            <>
                              <button
                                type="button"
                                className="sc-btn-confirm-progress"
                                title="Xác nhận kết quả đối chiếu và chuyển Hợp đồng sang Đã xác nhận Invoice, Hóa đơn sang Chờ giao hàng"
                                onClick={() => handleConfirmToInProgress(contract)}
                              >
                                <CheckCircle2 size={14} /> Xác Nhận
                              </button>
                              <button
                                type="button"
                                className="sc-btn-import-inv sc-btn-view-reconcile"
                                title="Xem chi tiết kết quả so sánh SALES CONTRACT và Commercial Invoice"
                                onClick={() => handleOpenReconciliationDetail(contract)}
                              >
                                <GitCompare size={14} /> Xem Chi Tiết
                              </button>
                            </>
                          )}

                          {/* 3. Trạng thái 'Đã xác nhận Invoice':
                              - Có button: Đơn hàng đã đến cảng [Cảng đích]
                              - Có button: Sắp xếp lại kho
                              - Button: Xem Chi Tiết */}
                          {contract.status === "InvoiceConfirmed" && (
                            <button
                              type="button"
                              className="sc-btn-import-inv sc-btn-view-reconcile"
                              title="Xem chi tiết kết quả so sánh SALES CONTRACT và Commercial Invoice"
                              onClick={() => handleOpenReconciliationDetail(contract)}
                            >
                              <GitCompare size={14} /> Xem Chi Tiết
                            </button>
                          )}

                          {/* 4. Trạng thái 'Đơn sắp đến cảng' hoặc 'Đơn hàng đã đến cảng' */}
                          {(contract.status === "ApproachingPort" || contract.status === "ArrivedAtPort") && (
                            <button
                              type="button"
                              className="sc-btn-import-inv sc-btn-view-reconcile"
                              title="Xem chi tiết kết quả so sánh SALES CONTRACT và Commercial Invoice"
                              onClick={() => handleOpenReconciliationDetail(contract)}
                            >
                              <GitCompare size={14} /> Xem Chi Tiết
                            </button>
                          )}

                          {/* 5. Xem chi tiết kết quả so sánh nếu có invoice (cho Đang thực hiện hoặc Hoàn tất) */}
                          {(contract.status === "InProgress" || contract.status === "Completed") && linkedInvoice && (
                            <button
                              type="button"
                              className="sc-btn-import-inv sc-btn-view-reconcile"
                              title="Xem chi tiết kết quả so sánh SALES CONTRACT và Commercial Invoice"
                              onClick={() => handleOpenReconciliationDetail(contract)}
                            >
                              <GitCompare size={14} /> Xem Chi Tiết
                            </button>
                          )}

                          {/* View document (like PDF) */}
                          <button
                            type="button"
                            className="sc-btn-icon view"
                            title="Xem Hợp Đồng Gốc (Chuẩn PDF / In)"
                            onClick={() => handleOpenContractDetail(contract)}
                          >
                            <Eye size={16} />
                          </button>

                          {/* Hủy hợp đồng */}
                          {(() => {
                            let cancelDisabled = false;
                            let cancelTitle = "Hủy hợp đồng (Chuyển sang trạng thái Đã hủy)";

                            if (contract.status === "Cancelled") {
                              cancelDisabled = true;
                              cancelTitle = "Hợp đồng đã bị hủy";
                            } else if (isInvoiceActive) {
                              cancelDisabled = true;
                              cancelTitle = `Không thể hủy hợp đồng khi Commercial Invoice đang hoạt động${linkedInvoice?.invoiceNo ? ` (${linkedInvoice.invoiceNo})` : ""}`;
                            } else if (contract.status === "Completed") {
                              cancelDisabled = true;
                              cancelTitle = "Không thể hủy hợp đồng đã hoàn tất";
                            }

                            return (
                              <button
                                type="button"
                                className="sc-btn-icon delete"
                                title={cancelTitle}
                                disabled={cancelDisabled}
                                style={
                                  cancelDisabled
                                    ? { opacity: 0.35, cursor: "not-allowed", color: "#94a3b8" }
                                    : { color: "#dc2626", cursor: "pointer" }
                                }
                                onClick={() => handleCancelContract(contract)}
                              >
                                <XCircle size={16} />
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
        </div>

        {/* Pagination 10 for Main Contracts */}
        {filteredContracts.length > 0 && (
          <div className="sc-pagination">
            <div className="sc-pagination-info">
              Hiển thị <b>{(contractPage - 1) * CONTRACTS_PAGE_SIZE + 1} - {Math.min(contractPage * CONTRACTS_PAGE_SIZE, filteredContracts.length)}</b> trên tổng số <b>{filteredContracts.length}</b> hợp đồng
            </div>
            <div className="sc-pagination-controls">
              <button
                type="button"
                className="sc-page-btn"
                disabled={contractPage <= 1}
                onClick={() => setContractPage((p) => p - 1)}
              >
                Trước
              </button>
              {Array.from({ length: totalContractPages }, (_, i) => i + 1).map((pg) => (
                <button
                  type="button"
                  key={pg}
                  className={`sc-page-btn ${pg === contractPage ? "active" : ""}`}
                  onClick={() => setContractPage(pg)}
                >
                  {pg}
                </button>
              ))}
              <button
                type="button"
                className="sc-page-btn"
                disabled={contractPage >= totalContractPages}
                onClick={() => setContractPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= MODAL 1: IMPORT FILE HỢP ĐỒNG (ƯU TIÊN) ================= */}
      {isImportModalOpen && createPortal(
        <div className="sc-modal-backdrop sc-import-modal-backdrop" onClick={() => !importLoading && setIsImportModalOpen(false)}>
          <div className="sc-modal-container sc-import-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2>
                <Upload size={22} color="#4f46e5" />
                Import File Hợp Đồng Ngoại Thương (Sales Contract)
              </h2>
              <button
                type="button"
                className="sc-modal-close"
                onClick={() => setIsImportModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="sc-modal-body">
              {importError && (
                <div style={{
                  marginBottom: "16px",
                  padding: "12px 16px",
                  borderRadius: "8px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#b91c1c",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  fontSize: "13px",
                  lineHeight: 1.5,
                }}>
                  <AlertCircle size={18} color="#dc2626" style={{ minWidth: "18px", marginTop: "2px" }} />
                  <div>
                    <strong>Lỗi định dạng tên file:</strong>
                    <div>{importError}</div>
                  </div>
                </div>
              )}

              {!importPreview ? (
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    accept=".pdf, .xlsx, .xls, .csv, .tsv, .json"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelected(e.target.files[0]);
                      }
                      e.target.value = "";
                    }}
                  />

                  <div
                    className={`sc-dropzone ${isDragging ? "dragging" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="sc-dropzone-icon">
                      <Upload size={28} />
                    </div>
                    <h4>Kéo thả file hợp đồng vào đây, hoặc click để chọn file</h4>
                    <p>Hỗ trợ định dạng: <b style={{ color: "#dc2626" }}>.pdf (PDF Hợp đồng gốc)</b>, <b>.xlsx, .xls (Excel)</b>, <b>.csv</b>, <b>.json</b></p>
                    
                    <div style={{
                      margin: "8px 0 10px",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      background: "#eff6ff",
                      border: "1px solid #bfdbfe",
                      color: "#1e40af",
                      fontSize: "12px",
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                    }}>
                      <Info size={16} color="#2563eb" />
                      <span>
                        Định dạng file bắt buộc: <strong>SALES CONTRACT &lt;Số HĐ&gt;</strong> (Ví dụ: <code>SALES CONTRACT  EP-260707.pdf</code>)
                      </span>
                    </div>

                    <span style={{ fontSize: "12px", color: "#6366f1", background: "#eef2ff", padding: "4px 12px", borderRadius: "20px" }}>
                      Tự động nhận diện STT, Tên nhạc cụ, Hãng sản xuất, Model, Serial, Năm SX, Đơn giá...
                    </span>
                  </div>
                </div>
              ) : (
                /* Preview Extracted Contract */
                <div className="sc-import-preview">
                  <div className="sc-import-preview-summary">
                    <div className="sc-import-preview-summary-header">
                      <h4 style={{ margin: 0, color: "#0f172a", fontSize: "15px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <CheckCircle2 size={18} color="#16a34a" /> Xem Trước Dữ Liệu Trích Xuất
                      </h4>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        onClick={() => {
                          setImportError("");
                          setImportPreview(null);
                          setOriginalContractPdf(null);
                        }}
                      >
                        Chọn file khác
                      </button>
                    </div>

                    <div className="sc-import-preview-summary-grid">
                      {/* Cột 1: Thông tin Hợp đồng */}
                      <div className="sc-preview-col">
                        <div className="sc-preview-item">
                          <b>Số HĐ:</b>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              fontWeight: 700,
                              lineHeight: "18px",
                              color: isDuplicateContractNo ? "#b45309" : "#4f46e5",
                              background: isDuplicateContractNo ? "#fffbeb" : "#f1f5f9",
                              border: isDuplicateContractNo ? "1px solid #fde68a" : "1px solid #e2e8f0",
                              fontSize: "13px",
                            }}
                            title="Số hợp đồng cố định trích xuất từ file hợp đồng"
                          >
                            {importPreview.contractNo || "Chưa xác định"}
                          </span>
                        </div>
                        <div className="sc-preview-item"><b>Ngày ký:</b> <span>{importPreview.contractDate || "—"}</span></div>
                        <div className="sc-preview-item"><b>Bên bán:</b> <span>{importPreview.sellerName || "—"}</span></div>
                      </div>

                      {/* Cột 2: Vận chuyển & Giá trị */}
                      <div className="sc-preview-col">
                        <div className="sc-preview-item"><b>Hành trình cảng:</b> <span>{importPreview.portOfLoading} → {importPreview.portOfDischarge}</span></div>
                        <div className="sc-preview-item">
                          <b>Tổng số sản phẩm:</b>{" "}
                          <span style={{ color: "#166534", fontWeight: 700 }}>
                            {[
                              previewItemsByCategory.pianoUnits > 0 ? `${previewItemsByCategory.pianoUnits} cây đàn` : null,
                              previewItemsByCategory.accessoryUnits > 0 ? `${previewItemsByCategory.accessoryUnits} phụ kiện` : null,
                              previewItemsByCategory.sparePartUnits > 0 ? `${previewItemsByCategory.sparePartUnits} linh kiện` : null,
                            ].filter(Boolean).join(", ") || `${importPreview.items?.length || 0} sản phẩm`}
                          </span>
                        </div>
                        <div className="sc-preview-item"><b>Tổng giá trị CIF:</b> <span style={{ color: "#166534", fontWeight: 700 }}>{importPreview.currency === "JPY" ? "¥" : "$"}{importPreview.totalAmount?.toLocaleString()}</span></div>
                      </div>

                      {/* Cột 3: Cột riêng Bên Mua */}
                      <div className="sc-preview-col sc-preview-col-buyer">
                        <div className="sc-preview-item" style={{ flexDirection: "column", alignItems: "flex-start", gap: "3px" }}>
                          <div>
                            <b>Bên mua:</b>{" "}
                            <span style={{ fontWeight: 600, color: "#0f172a" }}>{importPreview.buyerName || "Chưa xác định"}</span>
                            {importPreview.buyerTaxCode && (
                              <span style={{ color: "#64748b", marginLeft: "6px", fontSize: "12px", fontWeight: 500 }}>
                                (MST: {importPreview.buyerTaxCode})
                              </span>
                            )}
                          </div>
                          {importPreview.buyerAddress && (
                            <div style={{ color: "#475569", fontSize: "12px", lineHeight: "1.45", marginTop: "2px" }}>
                              <b>Đ/C:</b> {importPreview.buyerAddress}
                            </div>
                          )}
                          {importPreview.buyerTel && (
                            <div style={{ color: "#64748b", fontSize: "12px", marginTop: "1px" }}>
                              <b>TEL:</b> {importPreview.buyerTel}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Cảnh báo trùng mã hợp đồng */}
                    {isDuplicateContractNo && (
                      <div
                        style={{
                          marginTop: "12px",
                          padding: "10px 14px",
                          borderRadius: "8px",
                          backgroundColor: "#fffbeb",
                          border: "1px solid #fde68a",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#92400e", fontSize: "13px" }}>
                          <AlertTriangle size={18} color="#d97706" style={{ minWidth: "18px" }} />
                          <span>
                            Số hợp đồng <b>"{importPreview.contractNo}"</b> đã có trong hệ thống! Nếu lưu, hợp đồng cũ sẽ bị ghi đè.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Thông báo nhắc nhở đợt trước NCC giao thiếu hàng */}
                  {previousShortageInfo && (
                    <div className="sc-shortage-alert-card">
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
                        <div
                          style={{
                            width: "42px",
                            height: "42px",
                            minWidth: "42px",
                            borderRadius: "10px",
                            background: "#fef3c7",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "#d97706",
                            marginTop: "2px",
                            border: "1px solid #fde68a",
                            boxShadow: "0 2px 8px rgba(245, 158, 11, 0.15)",
                          }}
                        >
                          <AlertTriangle size={24} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                            <div style={{ fontSize: "14.5px", fontWeight: 750, color: "#92400e", display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "16px" }}>⚠️</span>
                              <span>NHẮC NHỞ: ĐỢT NHẬP HÀNG TRƯỚC NHÀ CUNG CẤP GIAO THIẾU HÀNG!</span>
                            </div>
                            <span
                              className="sc-shortage-badge-pulse"
                              style={{
                                fontSize: "11px",
                                fontWeight: 750,
                                padding: "4px 12px",
                                borderRadius: "999px",
                                background: "linear-gradient(135deg, #d97706 0%, #b45309 100%)",
                                color: "#ffffff",
                                letterSpacing: "0.4px",
                                textTransform: "uppercase",
                              }}
                            >
                              Thiếu {previousShortageInfo.totalMissingCount} sản phẩm đợt trước
                            </span>
                          </div>
                          <p style={{ margin: "8px 0 10px", fontSize: "13px", color: "#92400e", lineHeight: "1.55" }}>
                            Ở đợt nhập hàng trước ({previousShortageInfo.sourceLabel}), nhà cung cấp <b>{importPreview.sellerName}</b> đã giao thiếu <b>{previousShortageInfo.totalMissingCount} sản phẩm</b>. Hệ thống đã ghi nhận để nhà cung cấp <b>giao bù trong đợt nhập này</b>.
                          </p>
                          <div style={{ fontSize: "12.5px", color: "#b45309", fontWeight: 650, display: "flex", alignItems: "center", gap: "6px" }}>
                            <span>👉</span>
                            <span>Vui lòng đối chiếu kỹ danh mục {importPreview.items?.length || 0} sản phẩm bên dưới xem NCC đã bổ sung các sản phẩm giao bù hay chưa:</span>
                          </div>

                          {/* Danh sách các cây bị thiếu đợt trước */}
                          {previousShortageInfo.missingItems && previousShortageInfo.missingItems.length > 0 && (
                            <div style={{ marginTop: "12px", padding: "12px 14px", background: "#ffffff", border: "1px solid #fde68a", borderRadius: "10px", boxShadow: "0 2px 6px rgba(245, 158, 11, 0.05)" }}>
                              <div style={{ fontSize: "11.5px", fontWeight: 750, color: "#92400e", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "8px" }}>
                                Danh sách sản phẩm giao thiếu đợt trước cần kiểm tra bù:
                              </div>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                {previousShortageInfo.missingItems.map((mItem, mIdx) => {
                                  const isFoundInNew = (importPreview.items || []).some(
                                    (it) => (mItem.serialNo && it.serialNo === mItem.serialNo) ||
                                            (mItem.modelNo && it.modelNo === mItem.modelNo)
                                  );
                                  return (
                                    <div
                                      key={mIdx}
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        padding: "6px 12px",
                                        borderRadius: "8px",
                                        fontSize: "12px",
                                        background: isFoundInNew ? "#ecfdf5" : "#fef2f2",
                                        border: isFoundInNew ? "1px solid #a7f3d0" : "1px solid #fecaca",
                                        color: isFoundInNew ? "#065f46" : "#991b1b",
                                        boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                                      }}
                                    >
                                      <span style={{ fontWeight: 700 }}>
                                        {mItem.maker || "PIANO"} {mItem.modelNo || mItem.model || "—"}
                                      </span>
                                      {mItem.serialNo && (
                                        <span style={{ opacity: 0.85, fontSize: "11px", fontFamily: "monospace" }}>#{mItem.serialNo}</span>
                                      )}
                                      {isFoundInNew ? (
                                        <span style={{ fontSize: "11px", fontWeight: 750, color: "#059669", display: "inline-flex", alignItems: "center", gap: "2px" }}>
                                          ✓ Đã bù trong đợt này
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: "11px", fontWeight: 750, color: "#dc2626", display: "inline-flex", alignItems: "center", gap: "2px" }}>
                                          ✗ Chưa có trong đợt này
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Category Switcher Tabs: Piano | Phụ Kiện | Linh Kiện (Tách rõ như làm phiếu nhập kho) */}
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      borderBottom: "2px solid #e2e8f0",
                      paddingBottom: "10px",
                      marginTop: "14px",
                      marginBottom: "12px",
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    <button
                      type="button"
                      className={`sbm-btn ${importCategoryTab === "PIANO" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                      style={{
                        padding: "8px 16px",
                        fontSize: "13px",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        borderRadius: "8px",
                        background: importCategoryTab === "PIANO" ? "#2563eb" : "#ffffff",
                        color: importCategoryTab === "PIANO" ? "#ffffff" : "#334155",
                        borderColor: importCategoryTab === "PIANO" ? "#2563eb" : "#cbd5e1",
                        boxShadow: importCategoryTab === "PIANO" ? "0 2px 6px rgba(37,99,235,0.25)" : "none",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setImportCategoryTab("PIANO");
                        setPreviewPage(1);
                      }}
                    >
                      <Piano size={16} />
                      <span>1. Đàn Piano</span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          background: importCategoryTab === "PIANO" ? "rgba(255,255,255,0.25)" : "#eff6ff",
                          color: importCategoryTab === "PIANO" ? "#ffffff" : "#1d4ed8",
                        }}
                      >
                        {previewItemsByCategory.pianos.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`sbm-btn ${importCategoryTab === "ACCESSORY" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                      style={{
                        padding: "8px 16px",
                        fontSize: "13px",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        borderRadius: "8px",
                        background: importCategoryTab === "ACCESSORY" ? "#7c3aed" : "#ffffff",
                        color: importCategoryTab === "ACCESSORY" ? "#ffffff" : "#334155",
                        borderColor: importCategoryTab === "ACCESSORY" ? "#7c3aed" : "#cbd5e1",
                        boxShadow: importCategoryTab === "ACCESSORY" ? "0 2px 6px rgba(124,58,237,0.25)" : "none",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setImportCategoryTab("ACCESSORY");
                        setPreviewPage(1);
                      }}
                    >
                      <Boxes size={16} />
                      <span>2. Phụ Kiện</span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          background: importCategoryTab === "ACCESSORY" ? "rgba(255,255,255,0.25)" : "#f5f3ff",
                          color: importCategoryTab === "ACCESSORY" ? "#ffffff" : "#6d28d9",
                        }}
                      >
                        {previewItemsByCategory.accessories.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`sbm-btn ${importCategoryTab === "SPARE_PART" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                      style={{
                        padding: "8px 16px",
                        fontSize: "13px",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        borderRadius: "8px",
                        background: importCategoryTab === "SPARE_PART" ? "#0891b2" : "#ffffff",
                        color: importCategoryTab === "SPARE_PART" ? "#ffffff" : "#334155",
                        borderColor: importCategoryTab === "SPARE_PART" ? "#0891b2" : "#cbd5e1",
                        boxShadow: importCategoryTab === "SPARE_PART" ? "0 2px 6px rgba(8,145,178,0.25)" : "none",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setImportCategoryTab("SPARE_PART");
                        setPreviewPage(1);
                      }}
                    >
                      <Wrench size={16} />
                      <span>3. Linh Kiện</span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          background: importCategoryTab === "SPARE_PART" ? "rgba(255,255,255,0.25)" : "#ecfeff",
                          color: importCategoryTab === "SPARE_PART" ? "#ffffff" : "#0e7490",
                        }}
                      >
                        {previewItemsByCategory.spareParts.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`sbm-btn ${importCategoryTab === "ALL" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                      style={{
                        padding: "8px 14px",
                        fontSize: "13px",
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        borderRadius: "8px",
                        marginLeft: "auto",
                        background: importCategoryTab === "ALL" ? "#475569" : "#f8fafc",
                        color: importCategoryTab === "ALL" ? "#ffffff" : "#475569",
                        borderColor: importCategoryTab === "ALL" ? "#475569" : "#cbd5e1",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setImportCategoryTab("ALL");
                        setPreviewPage(1);
                      }}
                    >
                      <span>Tất cả</span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "10px",
                          fontSize: "11px",
                          fontWeight: 700,
                          background: importCategoryTab === "ALL" ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                          color: importCategoryTab === "ALL" ? "#ffffff" : "#334155",
                        }}
                      >
                        {previewItemsByCategory.totalCount}
                      </span>
                    </button>
                  </div>

                  {/* Toolbar Tìm kiếm & Thống kê sản phẩm Import */}
                  <div className="sc-import-preview-toolbar">
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>
                        {importCategoryTab === "PIANO"
                          ? "Danh Sách Đàn Piano"
                          : importCategoryTab === "ACCESSORY"
                          ? "Danh Sách Phụ Kiện"
                          : importCategoryTab === "SPARE_PART"
                          ? "Danh Sách Linh Kiện"
                          : "Tất Cả Sản Phẩm"}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          background:
                            importCategoryTab === "PIANO"
                              ? "#eff6ff"
                              : importCategoryTab === "ACCESSORY"
                              ? "#f5f3ff"
                              : importCategoryTab === "SPARE_PART"
                              ? "#ecfeff"
                              : "#e0e7ff",
                          color:
                            importCategoryTab === "PIANO"
                              ? "#1d4ed8"
                              : importCategoryTab === "ACCESSORY"
                              ? "#6d28d9"
                              : importCategoryTab === "SPARE_PART"
                              ? "#0e7490"
                              : "#3730a3",
                          fontWeight: 700,
                        }}
                      >
                        {filteredPreviewItems.length}{" "}
                        {previewSearch
                          ? `/ ${
                              importCategoryTab === "PIANO"
                                ? previewItemsByCategory.pianos.length
                                : importCategoryTab === "ACCESSORY"
                                ? previewItemsByCategory.accessories.length
                                : importCategoryTab === "SPARE_PART"
                                ? previewItemsByCategory.spareParts.length
                                : importPreview.items?.length || 0
                            }`
                          : ""}{" "}
                        sản phẩm
                      </span>
                    </div>

                    <div className="sc-import-preview-search">
                      <div className="sc-search-input" style={{ width: "100%", maxWidth: "340px", height: "36px" }}>
                        <Search className="sc-search-icon" size={15} />
                        <input
                          type="text"
                          placeholder="Tìm theo Model, Serial, Hãng (Maker)..."
                          value={previewSearch}
                          onChange={(e) => setPreviewSearch(e.target.value)}
                          style={{ fontSize: "12.5px" }}
                        />
                        {previewSearch && (
                          <button
                            type="button"
                            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}
                            onClick={() => setPreviewSearch("")}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Items Preview Table */}
                  <div className="sc-import-preview-table-shell">
                    <div className="sc-import-preview-table-scroll">
                      <table className="sc-table" style={{ fontSize: "12px" }}>
                        <thead>
                          {importCategoryTab === "ACCESSORY" ? (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ textAlign: "center", width: 95 }}>Phân loại</th>
                              <th>Tên Phụ Kiện</th>
                              <th>Hãng / Thương hiệu</th>
                              <th>Model / Quy cách</th>
                              <th style={{ textAlign: "center", width: 65 }}>Đơn vị</th>
                              <th style={{ textAlign: "center", width: 85 }}>Tình trạng</th>
                              <th style={{ textAlign: "center", width: 65 }}>Xuất Xứ</th>
                              <th style={{ textAlign: "right" }}>Đơn Giá ({importPreview.currency})</th>
                            </tr>
                          ) : importCategoryTab === "SPARE_PART" ? (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ textAlign: "center", width: 95 }}>Phân loại</th>
                              <th>Tên Linh Kiện</th>
                              <th>Nhóm linh kiện</th>
                              <th>Hãng (Maker)</th>
                              <th>Mã / Quy cách</th>
                              <th style={{ textAlign: "center", width: 65 }}>Đơn vị</th>
                              <th style={{ textAlign: "center", width: 85 }}>Tình trạng</th>
                              <th style={{ textAlign: "right" }}>Đơn Giá ({importPreview.currency})</th>
                            </tr>
                          ) : importCategoryTab === "ALL" ? (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ textAlign: "center", width: 100 }}>Phân loại</th>
                              <th style={{ textAlign: "center", width: 85 }}>Tình trạng</th>
                              <th>Tên / Loại hàng</th>
                              <th>Hãng (Maker)</th>
                              <th>Model / Quy cách</th>
                              <th>Serial No</th>
                              <th style={{ textAlign: "center", width: 60 }}>Năm</th>
                              <th style={{ textAlign: "center", width: 60 }}>Xuất Xứ</th>
                              <th style={{ textAlign: "right" }}>Đơn Giá ({importPreview.currency})</th>
                            </tr>
                          ) : (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ textAlign: "center", width: 95 }}>Phân loại</th>
                              <th style={{ textAlign: "center", width: 95 }}>Tình trạng</th>
                              <th>Loại Đàn</th>
                              <th>Hãng (Maker)</th>
                              <th>Model</th>
                              <th>Serial No</th>
                              <th style={{ textAlign: "center", width: 65 }}>Năm</th>
                              <th style={{ textAlign: "center", width: 65 }}>Xuất Xứ</th>
                              <th style={{ textAlign: "right" }}>Đơn Giá ({importPreview.currency})</th>
                            </tr>
                          )}
                        </thead>
                        <tbody>
                          {paginatedPreviewItems.length === 0 ? (
                            <tr>
                              <td colSpan={10} style={{ textAlign: "center", padding: "32px 16px", color: "#64748b" }}>
                                {previewSearch
                                  ? `Không tìm thấy sản phẩm nào khớp với từ khóa "${previewSearch}" trong danh mục này.`
                                  : "Không có sản phẩm nào thuộc danh mục này trong hợp đồng."}
                              </td>
                            </tr>
                          ) : (
                            paginatedPreviewItems.map((it, idx) => {
                              const actualIdx = (previewPage - 1) * PREVIEW_PAGE_SIZE + idx + 1;
                              const cat = detectItemCategory(it);
                              const isNew = it.condition === "New";

                              const categoryBadge =
                                cat === "ACCESSORY" ? (
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      background: "#f5f3ff",
                                      color: "#6d28d9",
                                      border: "1px solid #ddd6fe",
                                      fontSize: "11px",
                                      padding: "2px 6px",
                                      borderRadius: "6px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                    }}
                                  >
                                    <Boxes size={12} /> Phụ kiện
                                  </span>
                                ) : cat === "SPARE_PART" ? (
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      background: "#ecfeff",
                                      color: "#0e7490",
                                      border: "1px solid #a5f3fc",
                                      fontSize: "11px",
                                      padding: "2px 6px",
                                      borderRadius: "6px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                    }}
                                  >
                                    <Wrench size={12} /> Linh kiện
                                  </span>
                                ) : (
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      background: "#eff6ff",
                                      color: "#1d4ed8",
                                      border: "1px solid #bfdbfe",
                                      fontSize: "11px",
                                      padding: "2px 6px",
                                      borderRadius: "6px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                    }}
                                  >
                                    <Piano size={12} /> Đàn Piano
                                  </span>
                                );

                              if (importCategoryTab === "ACCESSORY") {
                                return (
                                  <tr key={idx}>
                                    <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx}</td>
                                    <td style={{ textAlign: "center" }}>{categoryBadge}</td>
                                    <td style={{ fontWeight: 600, color: "#334155" }}>{it.usedInstrument || it.name || "GHẾ ĐÀN PIANO"}</td>
                                    <td>{it.maker || "—"}</td>
                                    <td><strong style={{ color: "#7c3aed" }}>{it.modelNo || "STANDARD"}</strong></td>
                                    <td style={{ textAlign: "center", color: "#64748b" }}>{it.unit || "Cái"}</td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                        {isNew ? "Mới 100%" : "Đã dùng"}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                    <td style={{ textAlign: "right", fontWeight: 600 }}>{it.price ? it.price.toLocaleString() : "0 (Đi kèm)"}</td>
                                  </tr>
                                );
                              }

                              if (importCategoryTab === "SPARE_PART") {
                                return (
                                  <tr key={idx}>
                                    <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx}</td>
                                    <td style={{ textAlign: "center" }}>{categoryBadge}</td>
                                    <td style={{ fontWeight: 600, color: "#334155" }}>{it.usedInstrument || it.partName || "Linh kiện đàn"}</td>
                                    <td>{it.partCategory || "Phụ tùng thay thế"}</td>
                                    <td>{it.maker || "—"}</td>
                                    <td><strong style={{ color: "#0891b2" }}>{it.partCode || it.modelNo || "—"}</strong></td>
                                    <td style={{ textAlign: "center", color: "#64748b" }}>{it.unit || "Cái"}</td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                        {isNew ? "Mới 100%" : "Cũ"}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "right", fontWeight: 600 }}>{it.price?.toLocaleString()}</td>
                                  </tr>
                                );
                              }

                              if (importCategoryTab === "ALL") {
                                return (
                                  <tr key={idx}>
                                    <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx}</td>
                                    <td style={{ textAlign: "center" }}>{categoryBadge}</td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                        {isNew ? "Mới" : "Cũ"}
                                      </span>
                                    </td>
                                    <td style={{ fontWeight: 600, color: "#334155" }}>{it.usedInstrument}</td>
                                    <td><b>{it.maker || "—"}</b></td>
                                    <td><strong style={{ color: "#2563eb" }}>{it.modelNo || "—"}</strong></td>
                                    <td style={{ fontFamily: "monospace" }}>{it.serialNo || "—"}</td>
                                    <td style={{ textAlign: "center" }}>{it.year || "—"}</td>
                                    <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                    <td style={{ textAlign: "right", fontWeight: 600 }}>{it.price?.toLocaleString()}</td>
                                  </tr>
                                );
                              }

                              // Mặc định: Đàn Piano (PIANO)
                              return (
                                <tr key={idx}>
                                  <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx}</td>
                                  <td style={{ textAlign: "center" }}>{categoryBadge}</td>
                                  <td style={{ textAlign: "center" }}>
                                    <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                      {isNew ? "Đàn mới" : "Đàn cũ"}
                                    </span>
                                  </td>
                                  <td>{it.usedInstrument}</td>
                                  <td><b>{it.maker}</b></td>
                                  <td><strong style={{ color: "#2563eb" }}>{it.modelNo}</strong></td>
                                  <td style={{ fontFamily: "monospace", fontWeight: 700 }}>{it.serialNo || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.year || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                  <td style={{ textAlign: "right", fontWeight: 600 }}>{it.price?.toLocaleString()}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination 10 for Import Preview */}
                    {filteredPreviewItems.length > 0 && (
                      <div className="sc-pagination" style={{ borderTop: "1px solid #e2e8f0" }}>
                        <div className="sc-pagination-info">
                          Hiển thị <b>{(previewPage - 1) * PREVIEW_PAGE_SIZE + 1} - {Math.min(previewPage * PREVIEW_PAGE_SIZE, filteredPreviewItems.length)}</b> trên tổng số <b>{filteredPreviewItems.length}</b> sản phẩm (Trang {previewPage}/{totalPreviewPages})
                        </div>
                        <div className="sc-pagination-controls">
                          <button
                            type="button"
                            className="sc-page-btn"
                            disabled={previewPage <= 1}
                            onClick={() => setPreviewPage((p) => p - 1)}
                          >
                            Trước
                          </button>
                          {Array.from({ length: totalPreviewPages }, (_, i) => i + 1).map((pg) => {
                            if (
                              pg === 1 ||
                              pg === totalPreviewPages ||
                              (pg >= previewPage - 2 && pg <= previewPage + 2)
                            ) {
                              return (
                                <button
                                  type="button"
                                  key={pg}
                                  className={`sc-page-btn ${pg === previewPage ? "active" : ""}`}
                                  onClick={() => setPreviewPage(pg)}
                                >
                                  {pg}
                                </button>
                              );
                            } else if (
                              (pg === previewPage - 3 && pg > 1) ||
                              (pg === previewPage + 3 && pg < totalPreviewPages)
                            ) {
                              return <span key={pg} style={{ padding: "0 4px", color: "#94a3b8" }}>...</span>;
                            }
                            return null;
                          })}
                          <button
                            type="button"
                            className="sc-page-btn"
                            disabled={previewPage >= totalPreviewPages}
                            onClick={() => setPreviewPage((p) => p + 1)}
                          >
                            Sau
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="sc-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setIsImportModalOpen(false)}
              >
                Hủy
              </button>
              {importPreview && (
                <button
                  type="button"
                  className="sbm-btn sc-btn-primary"
                  onClick={handleSaveImportedContract}
                >
                  <CheckCircle2 size={16} /> Xác Nhận Hợp Đồng
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL 2: NHẬP & CHỈNH SỬA THỦ CÔNG ================= */}
      {isManualModalOpen && editingContract && (
        <div className="sc-modal-backdrop" onClick={() => setIsManualModalOpen(false)}>
          <div className="sc-modal-container" style={{ maxWidth: 1100 }} onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2>
                <Edit2 size={20} color="#059669" />
                {editingContract.contractId ? "Chỉnh Sửa Hợp Đồng Ngoại Thương" : "Nhập Mới Hợp Đồng Thủ Công"}
              </h2>
              <button
                type="button"
                className="sc-modal-close"
                onClick={() => setIsManualModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="sc-modal-body">
              {/* Contract General Info */}
              <h4 style={{ margin: "0 0 10px 0", color: "#0f172a", fontSize: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                1. Thông Tin Hợp Đồng & Các Bên Tham Gia
              </h4>

              <div className="sc-form-grid">
                <div className="sc-form-group">
                  <label>Số Hợp Đồng (Contract No) *</label>
                  <input
                    type="text"
                    required
                    value={editingContract.contractNo}
                    onChange={(e) => setEditingContract({ ...editingContract, contractNo: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Ngày Ký (Contract Date)</label>
                  <input
                    type="date"
                    value={editingContract.contractDate}
                    onChange={(e) => setEditingContract({ ...editingContract, contractDate: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Trạng Thái Hợp Đồng</label>
                  <select
                    value={editingContract.status || "Confirmed"}
                    onChange={(e) => setEditingContract({ ...editingContract, status: e.target.value })}
                  >
                    {SALES_CONTRACT_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sc-form-group">
                  <label>Tình Trạng Hàng Hóa</label>
                  <select
                    value={editingContract.condition || "Used"}
                    onChange={(e) => setEditingContract({ ...editingContract, condition: e.target.value })}
                  >
                    <option value="Used">Toàn bộ Đàn cũ (Used)</option>
                    <option value="New">Toàn bộ Đàn mới (New)</option>
                    <option value="Mixed">Hỗn hợp Đàn cũ & mới</option>
                  </select>
                </div>

                <div className="sc-form-group">
                  <label>Bên Bán (Nhà Cung Cấp) *</label>
                  <input
                    type="text"
                    required
                    value={editingContract.sellerName}
                    onChange={(e) => setEditingContract({ ...editingContract, sellerName: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Địa Chỉ Bên Bán</label>
                  <input
                    type="text"
                    value={editingContract.sellerAddress}
                    onChange={(e) => setEditingContract({ ...editingContract, sellerAddress: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Đại Diện Bên Bán</label>
                  <input
                    type="text"
                    value={editingContract.sellerPresident}
                    onChange={(e) => setEditingContract({ ...editingContract, sellerPresident: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Bên Mua (Doanh Nghiệp)</label>
                  <input
                    type="text"
                    value={editingContract.buyerName}
                    onChange={(e) => setEditingContract({ ...editingContract, buyerName: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Mã Số Thuế Bên Mua</label>
                  <input
                    type="text"
                    value={editingContract.buyerTaxCode}
                    onChange={(e) => setEditingContract({ ...editingContract, buyerTaxCode: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Loại Tiền Tệ</label>
                  <select
                    value={editingContract.currency}
                    onChange={(e) => setEditingContract({ ...editingContract, currency: e.target.value })}
                  >
                    <option value="JPY">Yên Nhật (JPY - ¥)</option>
                    <option value="USD">Đô la Mỹ (USD - $)</option>
                    <option value="EUR">Euro (EUR - €)</option>
                    <option value="VND">Việt Nam Đồng (VND - ₫)</option>
                  </select>
                </div>
              </div>

              {/* Shipping & Payment Terms */}
              <h4 style={{ margin: "16px 0 10px 0", color: "#0f172a", fontSize: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                2. Vận Chuyển & Thanh Toán
              </h4>

              <div className="sc-form-grid">
                <div className="sc-form-group">
                  <label>Cảng Bốc Hàng (Loading Port)</label>
                  <input
                    type="text"
                    value={editingContract.portOfLoading}
                    onChange={(e) => setEditingContract({ ...editingContract, portOfLoading: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Cảng Dỡ Hàng (Discharge Port)</label>
                  <input
                    type="text"
                    value={editingContract.portOfDischarge}
                    onChange={(e) => setEditingContract({ ...editingContract, portOfDischarge: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Thời Gian Giao Hàng</label>
                  <input
                    type="text"
                    value={editingContract.shipmentDate}
                    onChange={(e) => setEditingContract({ ...editingContract, shipmentDate: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Điều Kiện Giá (Price Term)</label>
                  <input
                    type="text"
                    value={editingContract.priceTerm}
                    onChange={(e) => setEditingContract({ ...editingContract, priceTerm: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Điều Khoản Thanh Toán</label>
                  <input
                    type="text"
                    value={editingContract.termsOfPayment}
                    onChange={(e) => setEditingContract({ ...editingContract, termsOfPayment: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Tên Container</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Container 1, CONT-01..."
                    value={editingContract.containerName || cleanContainerName(editingContract.containerDetails)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingContract({
                        ...editingContract,
                        containerName: val,
                        containerDetails: val,
                      });
                    }}
                  />
                </div>
              </div>

              {/* Bank Details */}
              <h4 style={{ margin: "16px 0 10px 0", color: "#0f172a", fontSize: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                3. Tài Khoản Ngân Hàng Thanh Toán (Bank Details)
              </h4>

              <div className="sc-form-grid">
                <div className="sc-form-group">
                  <label>Ngân Hàng (Paying Bank)</label>
                  <input
                    type="text"
                    value={editingContract.bankDetails?.payingBank || ""}
                    onChange={(e) => setEditingContract({ ...editingContract, bankDetails: { ...editingContract.bankDetails, payingBank: e.target.value } })}
                  />
                </div>
                <div className="sc-form-group">
                  <label>Chi Nhánh (Branch)</label>
                  <input
                    type="text"
                    value={editingContract.bankDetails?.branch || ""}
                    onChange={(e) => setEditingContract({ ...editingContract, bankDetails: { ...editingContract.bankDetails, branch: e.target.value } })}
                  />
                </div>
                <div className="sc-form-group">
                  <label>SWIFT Code</label>
                  <input
                    type="text"
                    value={editingContract.bankDetails?.swiftCode || ""}
                    onChange={(e) => setEditingContract({ ...editingContract, bankDetails: { ...editingContract.bankDetails, swiftCode: e.target.value } })}
                  />
                </div>
                <div className="sc-form-group">
                  <label>Số Tài Khoản</label>
                  <input
                    type="text"
                    value={editingContract.bankDetails?.accountNumber || ""}
                    onChange={(e) => setEditingContract({ ...editingContract, bankDetails: { ...editingContract.bankDetails, accountNumber: e.target.value } })}
                  />
                </div>
                <div className="sc-form-group">
                  <label>Tên Thụ Hưởng (Beneficiary)</label>
                  <input
                    type="text"
                    value={editingContract.bankDetails?.beneficiaryName || ""}
                    onChange={(e) => setEditingContract({ ...editingContract, bankDetails: { ...editingContract.bankDetails, beneficiaryName: e.target.value } })}
                  />
                </div>
              </div>

              {/* Items Table Header */}
              <div className="sc-items-header">
                <div>
                  <h4 style={{ margin: 0, color: "#0f172a", fontSize: "15px" }}>
                    4. Danh Mục Chi Tiết Sản Phẩm ({editingContract.items?.length || 0} mục)
                  </h4>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    Tổng số lượng: <b>{editingContract.items?.reduce((s, i) => s + Number(i.quantity || 1), 0)}</b> · Tổng giá trị: <b style={{ color: "#166534" }}>{editingContract.currency === "JPY" ? "¥" : "$"}{editingContract.items?.reduce((s, i) => s + (Number(i.quantity || 1) * Number(i.price || 0)), 0).toLocaleString()}</b>
                  </span>
                </div>

                <button
                  type="button"
                  className="sbm-btn sc-btn-success sbm-btn-sm"
                  onClick={handleAddItemRow}
                >
                  <PlusCircle size={15} /> Thêm Dòng Sản Phẩm
                </button>
              </div>

              {/* Items Table Input */}
              <div className="sc-items-table-wrapper" style={{ borderRadius: Math.ceil((editingContract.items?.length || 0) / EDIT_PAGE_SIZE) > 1 ? "10px 10px 0 0" : "10px" }}>
                <table className="sc-items-input-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40, textAlign: "center" }}>STT</th>
                      <th style={{ width: 105, textAlign: "center" }}>Đàn Cũ / Mới</th>
                      <th style={{ width: 135 }}>Loại Nhạc Cụ</th>
                      <th style={{ width: 120 }}>Hãng (Maker)</th>
                      <th style={{ width: 110 }}>Model No.</th>
                      <th style={{ width: 120 }}>Serial No.</th>
                      <th style={{ width: 55, textAlign: "center" }}>SL</th>
                      <th style={{ width: 65, textAlign: "center" }}>Năm SX</th>
                      <th style={{ width: 65, textAlign: "center" }}>Xuất Xứ</th>
                      <th style={{ width: 95, textAlign: "right" }}>Đơn Giá ({editingContract.currency})</th>
                      <th style={{ width: 105, textAlign: "right" }}>Thành Tiền</th>
                      <th style={{ width: 35 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const editList = editingContract.items || [];
                      const editPaginated = editList.slice((editItemsPage - 1) * EDIT_PAGE_SIZE, editItemsPage * EDIT_PAGE_SIZE);
                      return editPaginated.map((item, localIdx) => {
                        const actualIdx = (editItemsPage - 1) * EDIT_PAGE_SIZE + localIdx;
                        return (
                          <tr key={actualIdx}>
                            <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx + 1}</td>
                            <td>
                              <select
                                value={item.condition || "Used"}
                                onChange={(e) => handleItemFieldChange(actualIdx, "condition", e.target.value)}
                                style={{ fontWeight: 600, color: item.condition === "New" ? "#0369a1" : "#7e22ce" }}
                              >
                                <option value="Used">Đàn cũ</option>
                                <option value="New">Đàn mới</option>
                              </select>
                            </td>
                            <td>
                              <select
                                value={item.usedInstrument}
                                onChange={(e) => handleItemFieldChange(actualIdx, "usedInstrument", e.target.value)}
                              >
                                <option value="UPRIGHT PIANO">UPRIGHT PIANO</option>
                                <option value="DIGITAL GRAND PIANO">DIGITAL GRAND PIANO</option>
                                <option value="DIGITAL UPRIGHT PIANO">DIGITAL UPRIGHT PIANO</option>
                                <option value="DIGITAL PIANO">DIGITAL PIANO</option>
                                <option value="GRAND PIANO">GRAND PIANO</option>
                                <option value="ELECTRIC ORGAN">ELECTRIC ORGAN</option>
                                <option value="PIANO BENCH">PIANO BENCH (Ghế)</option>
                                <option value="ACCESSORY">ACCESSORY (Phụ kiện)</option>
                              </select>
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="YAMAHA, KAWAI..."
                                value={item.maker}
                                onChange={(e) => handleItemFieldChange(actualIdx, "maker", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="U1H, BL31..."
                                value={item.modelNo}
                                onChange={(e) => handleItemFieldChange(actualIdx, "modelNo", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="2320645..."
                                value={item.serialNo}
                                onChange={(e) => handleItemFieldChange(actualIdx, "serialNo", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="1"
                                style={{ textAlign: "center" }}
                                value={item.quantity}
                                onChange={(e) => handleItemFieldChange(actualIdx, "quantity", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                placeholder="2012"
                                style={{ textAlign: "center" }}
                                value={item.year || ""}
                                onChange={(e) => handleItemFieldChange(actualIdx, "year", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                placeholder="JPN"
                                style={{ textAlign: "center" }}
                                value={item.origin}
                                onChange={(e) => handleItemFieldChange(actualIdx, "origin", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                style={{ textAlign: "right", fontWeight: 600 }}
                                value={item.price}
                                onChange={(e) => handleItemFieldChange(actualIdx, "price", e.target.value)}
                              />
                            </td>
                            <td style={{ fontWeight: 600, color: "#166534", textAlign: "right" }}>
                              {(Number(item.quantity || 1) * Number(item.price || 0)).toLocaleString()}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", padding: "4px" }}
                                onClick={() => handleRemoveItemRow(actualIdx)}
                                title="Xóa dòng"
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              {/* Pagination 10 for Edit Items */}
              {Math.ceil((editingContract.items?.length || 0) / EDIT_PAGE_SIZE) > 1 && (
                <div className="sc-pagination" style={{ border: "1px solid #e2e8f0", borderTop: "none", borderRadius: "0 0 10px 10px", marginBottom: "10px" }}>
                  <div className="sc-pagination-info">
                    Hiển thị <b>{(editItemsPage - 1) * EDIT_PAGE_SIZE + 1} - {Math.min(editItemsPage * EDIT_PAGE_SIZE, editingContract.items.length)}</b> trên tổng số <b>{editingContract.items.length}</b> sản phẩm (Trang {editItemsPage}/{Math.ceil(editingContract.items.length / EDIT_PAGE_SIZE)})
                  </div>
                  <div className="sc-pagination-controls">
                    <button
                      type="button"
                      className="sc-page-btn"
                      disabled={editItemsPage <= 1}
                      onClick={() => setEditItemsPage((p) => p - 1)}
                    >
                      Trước
                    </button>
                    {Array.from({ length: Math.ceil(editingContract.items.length / EDIT_PAGE_SIZE) }, (_, i) => i + 1).map((pg) => (
                      <button
                        type="button"
                        key={pg}
                        className={`sc-page-btn ${pg === editItemsPage ? "active" : ""}`}
                        onClick={() => setEditItemsPage(pg)}
                      >
                        {pg}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="sc-page-btn"
                      disabled={editItemsPage >= Math.ceil(editingContract.items.length / EDIT_PAGE_SIZE)}
                      onClick={() => setEditItemsPage((p) => p + 1)}
                    >
                      Sau
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="sc-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setIsManualModalOpen(false)}
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                className="sbm-btn sc-btn-success"
                onClick={handleSaveManualContract}
              >
                <CheckCircle2 size={16} /> Lưu Hợp Đồng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TRANG CHI TIẾT VĂN BẢN HỢP ĐỒNG NGOẠI THƯƠNG ================= */}
      {isDocViewerOpen && selectedContract && (
        <div className="sc-document-page-view">
          <nav className="workflow-breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={handleCloseDocViewer}>Hợp đồng ngoại thương</button>
            <ChevronRight size={14} />
            <span>{selectedContract.contractNo}</span>
          </nav>
          <div
            className={`sc-document-page-shell sc-doc-viewer-container${pdfContractPending ? " sc-pdf-preparing-modal" : ""}`}
          >
            <div className="sc-document-detail-header">
              <h2 style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <FileText size={20} color="#4f46e5" />
                <span>Văn Bản Hợp Đồng Ngoại Thương: {selectedContract.contractNo}</span>
                <span className={`sc-badge ${getStatusMeta(selectedContract.status).badgeClass}`} style={{ fontSize: "11px", fontWeight: 700 }}>
                  {getStatusMeta(selectedContract.status).label}
                </span>
              </h2>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div className="sc-doc-export-menu">
                  <button
                    type="button"
                    className="sbm-btn sc-btn-primary sbm-btn-sm"
                    onClick={() => setIsDocExportMenuOpen((open) => !open)}
                    aria-expanded={isDocExportMenuOpen}
                  >
                    <Download size={15} /> Xuất file
                    <ChevronDown size={14} />
                  </button>
                  {isDocExportMenuOpen && (
                    <div className="sc-doc-export-dropdown">
                      <button
                        type="button"
                        onClick={() => {
                          setIsDocExportMenuOpen(false);
                          handleOpenOriginalContractPdf(selectedContract);
                        }}
                      >
                        <FileText size={16} /> File PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsDocExportMenuOpen(false);
                          salesContractService.exportToExcel(selectedContract);
                        }}
                      >
                        <FileSpreadsheet size={16} /> File Excel
                      </button>
                    </div>
                  )}
                </div>
                <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" onClick={handleCloseDocViewer}>
                  <ArrowLeft size={16} /> Quay lại
                </button>
              </div>
            </div>

            <div className="sc-document-detail-body">
              {!pdfContractPending && (
                <div className="sc-contract-detail-content">
                  <div className="sc-contract-detail-summary">
                    <div><span>Số hợp đồng</span><strong>{selectedContract.contractNo}</strong></div>
                    <div><span>Ngày ký</span><strong>{selectedContract.contractDate || "—"}</strong></div>
                    <div><span>Nhà cung cấp</span><strong>{selectedContract.sellerName || "EPCO INC."}</strong></div>
                    <div><span>Tổng sản phẩm</span><strong>{selectedContract.totalUnits || (selectedContract.items || []).length} cây</strong></div>
                    <div>
                      <span>Tổng giá trị</span>
                      <strong className="sc-contract-detail-money">
                        ¥{Number(selectedContract.totalAmount || 0).toLocaleString()}
                        {selectedContract.linkedInvoiceFinalAmount && selectedContract.linkedInvoiceFinalAmount !== selectedContract.totalAmount ? (
                          <span style={{ fontSize: "11px", color: "#0369a1", fontWeight: 600, marginLeft: "6px" }}>
                            (Chốt TT theo Invoice: ¥{Number(selectedContract.linkedInvoiceFinalAmount).toLocaleString()})
                          </span>
                        ) : null}
                      </strong>
                    </div>
                  </div>

                  <div className="sc-contract-detail-grid">
                    <section className="sc-contract-detail-card">
                      <h3>Thông tin bên bán</h3>
                      <dl>
                        <div><dt>Tên công ty</dt><dd>{selectedContract.sellerName || "EPCO INC."}</dd></div>
                        <div><dt>Địa chỉ</dt><dd>{selectedContract.sellerAddress || "—"}</dd></div>
                        <div><dt>Điện thoại</dt><dd>{selectedContract.sellerTel || "—"}</dd></div>
                      </dl>
                    </section>
                    <section className="sc-contract-detail-card">
                      <h3>Thông tin vận chuyển</h3>
                      <dl>
                        <div><dt>Điều khoản thanh toán</dt><dd>{selectedContract.termsOfPayment || "—"}</dd></div>
                        <div><dt>Tuyến vận chuyển</dt><dd>{selectedContract.portOfLoading || "YOKOHAMA"} → {selectedContract.portOfDischarge || "CAT LAI"}</dd></div>
                        <div><dt>Ngày giao hàng</dt><dd>{selectedContract.shipmentDate || "—"}</dd></div>
                      </dl>
                    </section>
                  </div>

                  <section className="sc-contract-products-card">
                    <div className="sc-contract-products-toolbar">
                      <div>
                        <h3>
                          {detailProductTab === "accessory"
                            ? "Danh sách phụ kiện"
                            : detailProductTab === "sparePart"
                            ? "Danh sách linh kiện"
                            : "Danh sách đàn Piano"}
                        </h3>
                        <span>{detailVisibleItems.length} sản phẩm</span>
                      </div>
                      <div className="sc-search-input sc-contract-detail-search">
                        <Search className="sc-search-icon" size={15} />
                        <input
                          type="text"
                          placeholder="Tìm Model, Serial, Maker..."
                          value={docSearch}
                          onChange={(e) => setDocSearch(e.target.value)}
                        />
                        {docSearch && <button type="button" onClick={() => setDocSearch("")}><X size={14} /></button>}
                      </div>
                    </div>
                    <div className="sc-contract-product-tabs">
                      <button
                        type="button"
                        className={detailProductTab === "instrument" ? "active" : ""}
                        onClick={() => { setDetailProductTab("instrument"); setDetailProductPage(1); }}
                      >
                        🎹 Đàn Piano <span>{detailCategorizedItems.pianos.length}</span>
                      </button>
                      <button
                        type="button"
                        className={detailProductTab === "accessory" ? "active" : ""}
                        onClick={() => { setDetailProductTab("accessory"); setDetailProductPage(1); }}
                      >
                        🪑 Phụ kiện <span>{detailCategorizedItems.accessories.length}</span>
                      </button>
                      <button
                        type="button"
                        className={detailProductTab === "sparePart" ? "active" : ""}
                        onClick={() => { setDetailProductTab("sparePart"); setDetailProductPage(1); }}
                      >
                        ⚙️ Linh kiện <span>{detailCategorizedItems.spareParts.length}</span>
                      </button>
                    </div>
                    <div className="sc-contract-detail-table-wrap">
                      <table className="sc-contract-detail-table">
                        <thead>
                          {detailProductTab === "accessory" ? (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ width: 95, textAlign: "center" }}>Phân loại</th>
                              <th>Tên Phụ Kiện</th>
                              <th>Hãng / Hiệu</th>
                              <th>Model / Quy cách</th>
                              <th style={{ textAlign: "center", width: 55 }}>SL</th>
                              <th style={{ textAlign: "center", width: 65 }}>Đơn vị</th>
                              <th style={{ textAlign: "center", width: 85 }}>Tình trạng</th>
                              <th style={{ textAlign: "center", width: 65 }}>Xuất xứ</th>
                              <th style={{ textAlign: "right" }}>Đơn giá</th>
                            </tr>
                          ) : detailProductTab === "sparePart" ? (
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ width: 95, textAlign: "center" }}>Phân loại</th>
                              <th>Tên Linh Kiện</th>
                              <th>Nhóm linh kiện</th>
                              <th>Hãng (Maker)</th>
                              <th>Mã / Model</th>
                              <th style={{ textAlign: "center", width: 55 }}>SL</th>
                              <th style={{ textAlign: "center", width: 65 }}>Đơn vị</th>
                              <th style={{ textAlign: "center", width: 85 }}>Tình trạng</th>
                              <th style={{ textAlign: "right" }}>Đơn giá</th>
                            </tr>
                          ) : (
                            /* Danh mục Đàn Piano */
                            <tr>
                              <th style={{ width: 40, textAlign: "center" }}>STT</th>
                              <th style={{ width: 95, textAlign: "center" }}>Phân loại</th>
                              <th style={{ textAlign: "center", width: 95 }}>Tình trạng</th>
                              <th>Loại đàn</th>
                              <th>Hãng</th>
                              <th>Model</th>
                              <th>Serial</th>
                              <th style={{ textAlign: "center", width: 65 }}>Năm</th>
                              <th style={{ textAlign: "center", width: 65 }}>Xuất xứ</th>
                              <th style={{ textAlign: "right" }}>Đơn giá</th>
                            </tr>
                          )}
                        </thead>
                        <tbody>
                          {paginatedDetailItems.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="sc-contract-detail-empty">
                                Không có {detailProductTab === "accessory" ? "phụ kiện" : detailProductTab === "sparePart" ? "linh kiện" : "đàn piano"} phù hợp.
                              </td>
                            </tr>
                          ) : (
                            paginatedDetailItems.map((it, localIdx) => {
                              const actualIdx = (detailProductPage - 1) * DOC_PAGE_SIZE + localIdx + 1;
                              const cat = detectItemCategory(it);
                              const isNew = it.condition === "New";
                              const lineTotal = Number(it.price || 0) * Number(it.quantity || 1);

                              const catBadge =
                                cat === "ACCESSORY" ? (
                                  <span className="sbm-badge" style={{ background: "#f5f3ff", color: "#6d28d9", border: "1px solid #ddd6fe", fontSize: "11px", padding: "2px 6px", borderRadius: "6px" }}>
                                    🪑 Phụ kiện
                                  </span>
                                ) : cat === "SPARE_PART" ? (
                                  <span className="sbm-badge" style={{ background: "#ecfeff", color: "#0e7490", border: "1px solid #a5f3fc", fontSize: "11px", padding: "2px 6px", borderRadius: "6px" }}>
                                    ⚙️ Linh kiện
                                  </span>
                                ) : (
                                  <span className="sbm-badge" style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", fontSize: "11px", padding: "2px 6px", borderRadius: "6px" }}>
                                    🎹 Đàn Piano
                                  </span>
                                );

                              if (detailProductTab === "accessory") {
                                return (
                                  <tr key={`${it.serialNo || it.modelNo || it.usedInstrument}-${actualIdx}`}>
                                    <td style={{ textAlign: "center" }}>{actualIdx}</td>
                                    <td style={{ textAlign: "center" }}>{catBadge}</td>
                                    <td><strong>{it.usedInstrument || it.name || "GHẾ ĐÀN PIANO"}</strong></td>
                                    <td>{it.maker || "—"}</td>
                                    <td><strong style={{ color: "#7c3aed" }}>{it.modelNo || "STANDARD"}</strong></td>
                                    <td style={{ textAlign: "center", fontWeight: 700 }}>{it.quantity || 1}</td>
                                    <td style={{ textAlign: "center", color: "#64748b" }}>{it.unit || "Cái"}</td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`}>
                                        {isNew ? "Mới 100%" : "Đã dùng"}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                    <td className="sc-contract-detail-price">
                                      {it.price ? `¥${Number(it.price).toLocaleString()}` : "Miễn phí"}
                                    </td>
                                  </tr>
                                );
                              }

                              if (detailProductTab === "sparePart") {
                                return (
                                  <tr key={`${it.serialNo || it.modelNo || it.usedInstrument}-${actualIdx}`}>
                                    <td style={{ textAlign: "center" }}>{actualIdx}</td>
                                    <td style={{ textAlign: "center" }}>{catBadge}</td>
                                    <td><strong>{it.usedInstrument || it.partName || "Linh kiện đàn"}</strong></td>
                                    <td>{it.partCategory || "Phụ tùng"}</td>
                                    <td>{it.maker || "—"}</td>
                                    <td><strong style={{ color: "#0891b2" }}>{it.partCode || it.modelNo || "—"}</strong></td>
                                    <td style={{ textAlign: "center", fontWeight: 700 }}>{it.quantity || 1}</td>
                                    <td style={{ textAlign: "center", color: "#64748b" }}>{it.unit || "Cái"}</td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`}>
                                        {isNew ? "Mới 100%" : "Cũ"}
                                      </span>
                                    </td>
                                    <td className="sc-contract-detail-price">¥{Number(it.price || 0).toLocaleString()}</td>
                                  </tr>
                                );
                              }

                              /* Mặc định: Danh mục Đàn Piano (instrument) */
                              return (
                                <tr key={`${it.serialNo || it.modelNo}-${actualIdx}`}>
                                  <td style={{ textAlign: "center" }}>{actualIdx}</td>
                                  <td style={{ textAlign: "center" }}>{catBadge}</td>
                                  <td style={{ textAlign: "center" }}>
                                    <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`}>
                                      {isNew ? "Đàn mới" : "Đàn cũ"}
                                    </span>
                                  </td>
                                  <td>{it.usedInstrument}</td>
                                  <td><strong>{it.maker}</strong></td>
                                  <td><strong style={{ color: "#2563eb" }}>{it.modelNo}</strong></td>
                                  <td style={{ fontFamily: "monospace" }}>{it.serialNo || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.year || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                  <td className="sc-contract-detail-price">¥{Number(it.price || 0).toLocaleString()}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="sc-contract-detail-pagination">
                      <span>Hiển thị {detailVisibleItems.length ? (detailProductPage - 1) * DOC_PAGE_SIZE + 1 : 0} - {Math.min(detailProductPage * DOC_PAGE_SIZE, detailVisibleItems.length)} trên {detailVisibleItems.length} sản phẩm</span>
                      <div>
                        <button type="button" disabled={detailProductPage <= 1} onClick={() => setDetailProductPage((page) => page - 1)}>Trước</button>
                        {Array.from({ length: totalDetailProductPages }, (_, index) => index + 1).map((page) => (
                          <button type="button" key={page} className={page === detailProductPage ? "active" : ""} onClick={() => setDetailProductPage(page)}>{page}</button>
                        ))}
                        <button type="button" disabled={detailProductPage >= totalDetailProductPages} onClick={() => setDetailProductPage((page) => page + 1)}>Sau</button>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* Document Printable View */}
              <div className={`sc-doc-page${!pdfContractPending ? " sc-doc-pdf-source-hidden" : ""}`} ref={docPageRef}>
                {/* Header */}
                <div className="sc-doc-header-seller">
                  <div className="sc-doc-seller-title">{selectedContract.sellerName || "EPCO INC."}</div>
                  <div className="sc-doc-seller-addr">{selectedContract.sellerAddress}</div>
                  <div className="sc-doc-seller-addr">
                    TEL: {selectedContract.sellerTel || "81-48-954-7577"} &nbsp;&nbsp;&nbsp; FAX: {selectedContract.sellerFax || "81-48-954-7584"}
                  </div>
                </div>

                <div className="sc-doc-title-banner">SALES CONTRACT</div>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "bold", marginBottom: "14px" }}>
                  <div>NO: {selectedContract.contractNo}</div>
                  <div>DATE: {selectedContract.contractDate}</div>
                </div>

                {/* Meta Grid */}
                <div className="sc-doc-meta-grid">
                  <div>
                    <div><b>MESSERS:</b> {selectedContract.buyerName}</div>
                    <div style={{ marginTop: "4px" }}><b>ADDRESS:</b> {selectedContract.buyerAddress}</div>
                    <div style={{ marginTop: "4px" }}><b>TEL:</b> {selectedContract.buyerTel}</div>
                    <div style={{ marginTop: "4px" }}>
                      <b>Email:</b> {selectedContract.buyerEmail} &nbsp;&nbsp; <b>Tax code:</b> {selectedContract.buyerTaxCode}
                    </div>
                  </div>

                  <div>
                    <div><b>TERMS OF PAYMENT:</b> {selectedContract.termsOfPayment}</div>
                    <div style={{ marginTop: "4px" }}><b>SHIPPED PER:</b></div>
                    <div style={{ marginTop: "4px" }}><b>FROM:</b> {selectedContract.portOfLoading || "YOKOHAMA"}</div>
                    <div style={{ marginTop: "4px" }}><b>TO:</b> {selectedContract.portOfDischarge || "CAT LAI"}</div>
                    <div style={{ marginTop: "4px" }}><b>DATE OF SHIPMENT:</b> {selectedContract.shipmentDate}</div>
                  </div>
                </div>

                {/* Toolbar Tìm kiếm & Thống kê sản phẩm Hợp đồng */}
                <div className="sc-doc-product-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0 10px", flexWrap: "wrap", gap: "10px" }}>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: "#1e293b", display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>Danh Sách Sản Phẩm</span>
                    <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "999px", background: "#f1f5f9", color: "#475569", fontWeight: 700 }}>
                      {filteredDocItems.length} {docSearch ? `/ ${(selectedContract.items || []).length}` : ""} sản phẩm
                    </span>
                  </div>
                  <div className="sc-search-input" style={{ width: "280px", height: "34px" }}>
                    <Search className="sc-search-icon" size={14} />
                    <input
                      type="text"
                      placeholder="Tìm Model, Serial, Maker..."
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      style={{ fontSize: "12px" }}
                    />
                    {docSearch && (
                      <button
                        type="button"
                        style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}
                        onClick={() => setDocSearch("")}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Product Table */}
                <table className="sc-doc-table">
                  <thead>
                    <tr>
                      <th style={{ width: 35 }}>NO.</th>
                      <th>USED INSTRUMENT</th>
                      <th style={{ width: 85, textAlign: "center" }}>TÌNH TRẠNG</th>
                      <th>MAKER</th>
                      <th>MODEL NO.</th>
                      <th>SERIAL NO.</th>
                      <th style={{ width: 45 }}>QUANTITY</th>
                      <th style={{ width: 45 }}>YEAR</th>
                      <th style={{ width: 45 }}>ORIGIN</th>
                      <th style={{ width: 90 }}>PRICE ({selectedContract.currency === "JPY" ? "JP YEN" : selectedContract.currency})</th>
                    </tr>
                    <tr>
                      <th colSpan={6} style={{ borderRight: "none" }}></th>
                      <th colSpan={4} style={{ borderLeft: "none", textAlign: "right", paddingRight: "10px", fontSize: "11px", fontStyle: "italic" }}>
                        {selectedContract.priceTerm || "C.I.F CAT LAI"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedDocItems.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "28px 14px", color: "#64748b" }}>
                          Không tìm thấy sản phẩm nào khớp với từ khóa "{docSearch}".
                        </td>
                      </tr>
                    ) : (
                      paginatedDocItems.map((it, localIdx) => {
                        const actualIdx = docViewAll ? localIdx + 1 : (docPage - 1) * DOC_PAGE_SIZE + localIdx + 1;
                        const isNew = it.condition === "New";
                        return (
                          <tr key={localIdx}>
                            <td style={{ textAlign: "center" }}>{actualIdx}</td>
                            <td>{it.usedInstrument}</td>
                            <td style={{ textAlign: "center" }}>
                              <span
                                className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`}
                                style={{ fontSize: "11px", padding: "2px 8px" }}
                              >
                                {isNew ? "Đàn mới" : "Đàn cũ"}
                              </span>
                            </td>
                            <td>{it.maker}</td>
                            <td>{it.modelNo}</td>
                            <td style={{ fontFamily: "monospace" }}>{it.serialNo || "—"}</td>
                            <td style={{ textAlign: "center" }}>{it.quantity}</td>
                            <td style={{ textAlign: "center" }}>{it.year || ""}</td>
                            <td style={{ textAlign: "center" }}>{it.origin || ""}</td>
                            <td style={{ textAlign: "right" }}>
                              {selectedContract.currency === "JPY" ? "¥" : "$"}{it.price?.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={6} style={{ fontWeight: "bold" }}>
                        TOTAL: {selectedContract.containerDetails || "1 x 40ftHQ CONTAINER"} {selectedContract.totalUnits}UNITS.
                      </td>
                      <td colSpan={2} style={{ fontWeight: "bold", textAlign: "right" }}>C.I.F. TOTAL:</td>
                      <td colSpan={2} style={{ fontWeight: "bold", textAlign: "right", fontSize: "13px" }}>
                        {selectedContract.currency === "JPY" ? "¥" : "$"}{selectedContract.totalAmount?.toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Pagination 10 for Document Viewer */}
                {!pdfContractPending && filteredDocItems.length > 0 && (
                  <div className="sc-pagination" style={{ margin: "12px 0 16px 0", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                    <div className="sc-pagination-info">
                      {docViewAll ? (
                        <span>Đang hiển thị <b>tất cả {filteredDocItems.length}</b> sản phẩm</span>
                      ) : (
                        <span>
                          Hiển thị <b>{(docPage - 1) * DOC_PAGE_SIZE + 1} - {Math.min(docPage * DOC_PAGE_SIZE, filteredDocItems.length)}</b> trên tổng số <b>{filteredDocItems.length}</b> sản phẩm (Trang {docPage}/{totalDocPages})
                        </span>
                      )}
                    </div>
                    <div className="sc-pagination-controls">
                      <button
                        type="button"
                        className="sc-page-btn"
                        disabled={docPage <= 1 || docViewAll}
                        onClick={() => setDocPage((p) => p - 1)}
                      >
                        Trước
                      </button>
                      {!docViewAll && Array.from({ length: totalDocPages }, (_, i) => i + 1).map((pg) => {
                        if (
                          pg === 1 ||
                          pg === totalDocPages ||
                          (pg >= docPage - 2 && pg <= docPage + 2)
                        ) {
                          return (
                            <button
                              type="button"
                              key={pg}
                              className={`sc-page-btn ${pg === docPage ? "active" : ""}`}
                              onClick={() => setDocPage(pg)}
                            >
                              {pg}
                            </button>
                          );
                        } else if (
                          (pg === docPage - 3 && pg > 1) ||
                          (pg === docPage + 3 && pg < totalDocPages)
                        ) {
                          return <span key={pg} style={{ padding: "0 4px", color: "#94a3b8" }}>...</span>;
                        }
                        return null;
                      })}
                      <button
                        type="button"
                        className="sc-page-btn"
                        disabled={docPage >= totalDocPages || docViewAll}
                        onClick={() => setDocPage((p) => p + 1)}
                      >
                        Sau
                      </button>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        style={{ marginLeft: 8 }}
                        onClick={() => setDocViewAll(!docViewAll)}
                      >
                        {docViewAll ? "Phân trang (10 dòng/trang)" : `Xem tất cả ${filteredDocItems.length} dòng`}
                      </button>
                    </div>
                  </div>
                )}

                <div className="sc-doc-closing-block">
                {/* Bank Details */}
                <div className="sc-doc-bank-box">
                  <div className="sc-doc-bank-title">BANK DETAILS</div>
                  <div className="sc-doc-bank-grid">
                    <div><b>Paying Bank</b></div>
                    <div>{selectedContract.bankDetails?.payingBank || "MUFG BANK, LTD."}</div>
                  </div>
                  <div className="sc-doc-bank-grid">
                    <div><b>Branch</b></div>
                    <div>{selectedContract.bankDetails?.branch || "SOKA BRANCH"}</div>
                  </div>
                  <div className="sc-doc-bank-grid">
                    <div><b>Address</b></div>
                    <div>{selectedContract.bankDetails?.address || "2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN"}</div>
                  </div>
                  <div className="sc-doc-bank-grid">
                    <div><b>SWIFT code</b></div>
                    <div>{selectedContract.bankDetails?.swiftCode || "BOTKJPJT"}</div>
                  </div>
                  <div className="sc-doc-bank-grid">
                    <div><b>Account Number</b></div>
                    <div>{selectedContract.bankDetails?.accountNumber || "291-1496330"}</div>
                  </div>
                  <div className="sc-doc-bank-grid" style={{ borderBottom: "none" }}>
                    <div><b>Beneficiary's Name</b></div>
                    <div>{selectedContract.bankDetails?.beneficiaryName || "EPCO Inc."}</div>
                  </div>
                </div>

                {/* Signatures */}
                <div className="sc-doc-signatures">
                  <div className="sc-doc-sign-col">
                    <div style={{ fontWeight: "bold" }}>THE BUYER</div>
                    <div className="sc-doc-signature-img">Lê Văn Sáu</div>
                    <div>GIÁM ĐỐC</div>
                  </div>

                  <div className="sc-doc-sign-col">
                    <div style={{ fontWeight: "bold" }}>THE SELLER</div>
                    <div style={{ marginTop: "4px" }}>{selectedContract.sellerName || "EPCO INC."}</div>
                    <div className="sc-doc-signature-img">R. Nakamura</div>
                    <div style={{ fontWeight: "bold" }}>{selectedContract.sellerPresident || "RYOTA NAKAMURA"}</div>
                    <div>PRESIDENT</div>
                  </div>
                </div>
                </div>
              </div>
            </div>

            <div className="sc-document-detail-footer">
              {selectedContractInvoice && (
                <div className="workflow-screen-links" aria-label="Liên kết hồ sơ liên quan">
                  <button
                    type="button"
                    className="workflow-screen-link"
                    onClick={() => {
                      const contract = selectedContract;
                      handleCloseDocViewer();
                      handleOpenReconciliationDetail(contract);
                    }}
                  >
                    <ArrowRight size={14} /> Hóa đơn {selectedContractInvoice.invoiceNo} / Mở đối chiếu
                  </button>
                </div>
              )}
              {isContractPaidPhase2OrLater(selectedContract.status) && !selectedContractInvoice && (
                <button
                  type="button"
                  className="sbm-btn sc-btn-primary"
                  disabled={importingContractId === selectedContract.contractId}
                  style={{ background: "#6d28d9", borderColor: "#6d28d9" }}
                  onClick={() => triggerImportInvoice(selectedContract)}
                >
                  {importingContractId === selectedContract.contractId ? (
                    <><Loader2 size={16} className="sc-spin" /> Đang import...</>
                  ) : (
                    <><UploadCloud size={16} /> Import File Invoice</>
                  )}
                </button>
              )}
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={handleCloseDocViewer}
              >
                <ArrowLeft size={16} /> Quay lại danh sách
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 4: CONVERT TO PO / BATCH ================= */}
      {isPoModalOpen && selectedContract && (
        <div className="sc-modal-backdrop" onClick={() => setIsPoModalOpen(false)}>
          <div className="sc-modal-container" style={{ maxWidth: 650 }} onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2>
                <PackageCheck size={22} color="#059669" />
                Tạo Đơn Nhập Hàng (PO) Từ Hợp Đồng {selectedContract.contractNo}
              </h2>
              <button
                type="button"
                className="sc-modal-close"
                onClick={() => setIsPoModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="sc-modal-body">
              <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#64748b" }}>
                Hệ thống sẽ tự động chuyển <b>{selectedContract.items?.length || 0} sản phẩm</b> trong hợp đồng ngoại thương này thành đơn nhập hàng (Purchase Order) chính thức.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div className="sc-form-group">
                  <label>Mã Đơn Nhập Hàng (PO Code) *</label>
                  <input
                    type="text"
                    required
                    value={poForm.batchCode}
                    onChange={(e) => setPoForm({ ...poForm, batchCode: e.target.value })}
                  />
                </div>

                <div className="sc-form-group">
                  <label>Nhà Cung Cấp Trong Hệ Thống *</label>
                  <select
                    value={poForm.supplierId}
                    onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                  >
                    <option value="">-- Chọn Nhà Cung Cấp --</option>
                    {suppliers.map((s) => (
                      <option key={s.supplierId} value={s.supplierId}>
                        {s.supplierName} ({s.contactPerson || "NCC"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sc-form-group">
                  <label>Kho Tiếp Nhận Dự Kiến</label>
                  <select
                    value={poForm.warehouseId}
                    onChange={(e) => setPoForm({ ...poForm, warehouseId: e.target.value })}
                  >
                    <option value="">-- Chọn Kho Hàng --</option>
                    {warehouses.map((w) => (
                      <option key={w.warehouseId} value={w.warehouseId}>
                        {w.warehouseName}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div className="sc-form-group">
                    <label>Ngày Đặt Hàng</label>
                    <input
                      type="date"
                      value={poForm.orderDate}
                      onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })}
                    />
                  </div>
                  <div className="sc-form-group">
                    <label>Ngày Dự Kiến Nhận Hàng</label>
                    <input
                      type="date"
                      value={poForm.expectedShipDate}
                      onChange={(e) => setPoForm({ ...poForm, expectedShipDate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="sc-form-group">
                  <label>Ghi Chú</label>
                  <textarea
                    rows={2}
                    value={poForm.notes}
                    onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="sc-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setIsPoModalOpen(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="sbm-btn sc-btn-success"
                onClick={handleExecuteConvertToPo}
              >
                <PackageCheck size={16} /> Xác Nhận Tạo Đơn Nhập PO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 5: SHORTAGE RESOLUTION CONFIG ================= */}
      {shortageModalContract && (
        <div className="sc-modal-backdrop" onClick={() => setShortageModalContract(null)}>
          <div className="sc-modal-container" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2>
                <AlertCircle size={20} color="#d97706" />
                Xử Lý Thiếu Hàng: {shortageModalContract.contractNo}
              </h2>
              <button
                type="button"
                className="sc-modal-close"
                onClick={() => setShortageModalContract(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="sc-modal-body" style={{ padding: "20px" }}>
              <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#475569", lineHeight: 1.5 }}>
                Hợp đồng đã thanh toán đợt 3 và phát hiện thiếu sản phẩm so với hợp đồng ban đầu. Vui lòng chọn 1 trong 2 phương án giải quyết và lưu biên bản đối chiếu:
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
                <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "12px", border: shortageForm.resolution === "NextBatch" ? "2px solid #d97706" : "1px solid #cbd5e1", borderRadius: "10px", background: shortageForm.resolution === "NextBatch" ? "#fffbeb" : "#ffffff", cursor: "pointer", transition: "all 0.15s ease" }}>
                  <input
                    type="radio"
                    name="shortageRes"
                    checked={shortageForm.resolution === "NextBatch"}
                    onChange={() => setShortageForm({ ...shortageForm, resolution: "NextBatch" })}
                    style={{ marginTop: "3px" }}
                  />
                  <div>
                    <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>Bù Lô Sau (Bổ sung vào container kế tiếp)</strong>
                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "3px", lineHeight: 1.4 }}>
                      Nhà cung cấp <b>{shortageModalContract.sellerName}</b> cam kết gửi bù toàn bộ số lượng sản phẩm thiếu trong chuyến hàng/hợp đồng nhập khẩu tiếp theo.
                    </div>
                  </div>
                </label>

                <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "12px", border: shortageForm.resolution === "Deduct" ? "2px solid #b91c1c" : "1px solid #cbd5e1", borderRadius: "10px", background: shortageForm.resolution === "Deduct" ? "#fef2f2" : "#ffffff", cursor: "pointer", transition: "all 0.15s ease" }}>
                  <input
                    type="radio"
                    name="shortageRes"
                    checked={shortageForm.resolution === "Deduct"}
                    onChange={() => setShortageForm({ ...shortageForm, resolution: "Deduct" })}
                    style={{ marginTop: "3px" }}
                  />
                  <div>
                    <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>Trừ Tiền Thiếu Hàng (Khấu trừ công nợ / Hoàn tiền)</strong>
                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "3px", lineHeight: 1.4 }}>
                      Khấu trừ trực tiếp giá trị hàng thiếu vào công nợ thanh toán hoặc yêu cầu hoàn tiền chuyển khoản qua tài khoản ngân hàng.
                    </div>
                  </div>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                    Số lượng thiếu (cây)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="VD: 2"
                    value={shortageForm.shortageUnits}
                    onChange={(e) => setShortageForm({ ...shortageForm, shortageUnits: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                    Giá trị thiếu ({shortageModalContract.currency || "JPY"})
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="VD: 54000"
                    value={shortageForm.shortageAmount}
                    onChange={(e) => setShortageForm({ ...shortageForm, shortageAmount: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                  Ghi chú / Biên bản kiểm đếm thiếu hàng
                </label>
                <textarea
                  rows={3}
                  placeholder="Ghi rõ chi tiết serial / model đàn bị thiếu hoặc thỏa thuận với NCC..."
                  value={shortageForm.notes}
                  onChange={(e) => setShortageForm({ ...shortageForm, notes: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>
            </div>
            <div className="sc-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setShortageModalContract(null)}
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                onClick={handleSaveShortageModal}
              >
                <Check size={16} /> Lưu &amp; Cập Nhật Trạng Thái
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 6: IMPORT COMMERCIAL INVOICE & RECONCILIATION AFTER PAID PHASE 2 ================= */}
      {invoiceModalContract && (
        <div className={`sc-rec-modal-backdrop ${reconciliationContractNo ? "sc-rec-detail-page" : ""}`} onClick={() => !reconciliationContractNo && closeReconciliationDetail()}>
          <div className="sc-rec-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="sc-rec-modal-header">
              <div className="sc-rec-modal-title">
                <div className="sc-rec-icon-badge">
                  <Receipt size={18} />
                </div>
                <div>
                  <nav className="workflow-breadcrumb workflow-breadcrumb-compact" aria-label="Breadcrumb">
                    <button type="button" onClick={() => {
                      const contract = invoiceModalContract;
                      setInvoiceModalContract(null);
                      onCloseReconciliation?.();
                      handleOpenContractDetail(contract);
                    }}>Hợp đồng {invoiceModalContract.contractNo}</button>
                    <ChevronRight size={13} />
                    <span>Đối chiếu hóa đơn</span>
                  </nav>
                  <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                    Đối Chiếu SALES CONTRACT &amp; Commercial Invoice
                    <span className="sc-rec-contract-badge">{invoiceModalContract.contractNo}</span>
                  </h4>
                </div>
              </div>
              <button
                type="button"
                className="sc-rec-close-btn"
                onClick={closeReconciliationDetail}
                title={reconciliationContractNo ? "Quay lại danh sách" : "Đóng cửa sổ"}
              >
                <X size={18} />
              </button>
            </div>

            <div className="sc-rec-modal-body">
              {/* Contract Meta Strip */}
              <div className="sc-rec-contract-strip">
                <div className="sc-rec-meta-item">
                  <span className="sc-rec-meta-k">HỢP ĐỒNG:</span>
                  <span className="sc-rec-meta-v" style={{ fontFamily: "monospace", fontSize: "13.5px", fontWeight: 700 }}>
                    {invoiceModalContract.contractNo}
                  </span>
                </div>
                <div className="sc-rec-meta-divider" />
                <div className="sc-rec-meta-item">
                  <span className="sc-rec-meta-k">TRẠNG THÁI:</span>
                  <span className={`sc-badge ${getStatusMeta(invoiceModalContract.status).badgeClass}`} style={{ fontSize: "12px", padding: "3px 9px" }}>
                    {getStatusMeta(invoiceModalContract.status).label}
                  </span>
                </div>
                <div className="sc-rec-meta-divider" />
                <div className="sc-rec-meta-item">
                  <span className="sc-rec-meta-k">BÊN BÁN:</span>
                  <span className="sc-rec-meta-v">{invoiceModalContract.sellerName}</span>
                </div>
                <div className="sc-rec-meta-divider" />
                <div className="sc-rec-meta-item">
                  <span className="sc-rec-meta-k">TUYẾN:</span>
                  <span className="sc-rec-meta-v">{invoiceModalContract.portOfLoading || "YOKOHAMA"} ➔ {invoiceModalContract.portOfDischarge || "CAT LAI"}</span>
                </div>
                <div className="sc-rec-meta-divider" />
                <div className="sc-rec-meta-item">
                  <span className="sc-rec-meta-k">TRỊ GIÁ HĐ:</span>
                  <span className="sc-rec-meta-v" style={{ color: "#166534", fontWeight: 700, fontSize: "13.5px" }}>¥{Number(invoiceModalContract.totalAmount || 0).toLocaleString()} JPY</span>
                </div>
              </div>

              {/* Instant Reconciliation View */}
              {invoiceModalPreview && invoiceModalReconcile ? (
                <>
                  {/* Summary Metric Cards */}
                  <div className="sc-rec-metrics-bar">
                    <div className="sc-rec-metric-card">
                      <span className="sc-rec-metric-label">Số lượng HĐ</span>
                      <span className="sc-rec-metric-val">{invoiceModalReconcile.summary.contractUnits} <small>cây</small></span>
                      <span className="sc-rec-metric-sub">¥{Number(invoiceModalReconcile.summary.contractAmount || 0).toLocaleString()}</span>
                    </div>

                    <div className="sc-rec-metric-card">
                      <span className="sc-rec-metric-label">Số lượng Invoice</span>
                      <span className="sc-rec-metric-val" style={{ color: "#0f766e" }}>{invoiceModalReconcile.summary.invoiceUnits} <small>cây</small></span>
                      <span className="sc-rec-metric-sub">¥{Number(invoiceModalReconcile.summary.invoiceAmount || 0).toLocaleString()}</span>
                    </div>

                    <div className="sc-rec-metric-card matched">
                      <span className="sc-rec-metric-label">Trùng khớp 100%</span>
                      <span className="sc-rec-metric-val" style={{ color: "#166534" }}>{invoiceModalReconcile.summary.matchedCount}</span>
                      <span className="sc-rec-metric-sub" style={{ color: "#166534" }}>Đủ Serial &amp; Model</span>
                    </div>

                    <div className={`sc-rec-metric-card ${(invoiceModalReconcile.summary.missingInfoCount || 0) > 0 ? "info" : ""}`}>
                      <span className="sc-rec-metric-label">Thiếu thông tin</span>
                      <span className="sc-rec-metric-val" style={{ color: (invoiceModalReconcile.summary.missingInfoCount || 0) > 0 ? "#0284c7" : "#64748b" }}>
                        {invoiceModalReconcile.summary.missingInfoCount || 0}
                      </span>
                      <span className="sc-rec-metric-sub" style={{ color: (invoiceModalReconcile.summary.missingInfoCount || 0) > 0 ? "#0284c7" : "#94a3b8" }}>
                        Chưa có số Serial
                      </span>
                    </div>

                    <div className={`sc-rec-metric-card ${invoiceModalReconcile.summary.shortageCount > 0 ? "danger" : ""}`}>
                      <span className="sc-rec-metric-label">Thiếu hàng</span>
                      <span className="sc-rec-metric-val" style={{ color: invoiceModalReconcile.summary.shortageCount > 0 ? "#dc2626" : "#64748b" }}>{invoiceModalReconcile.summary.shortageCount}</span>
                      <span className="sc-rec-metric-sub" style={{ color: invoiceModalReconcile.summary.shortageCount > 0 ? "#dc2626" : "#94a3b8" }}>HĐ có, Inv không</span>
                    </div>

                    <div className={`sc-rec-metric-card ${invoiceModalReconcile.summary.excessCount > 0 ? "warning" : ""}`}>
                      <span className="sc-rec-metric-label">Thừa hàng</span>
                      <span className="sc-rec-metric-val" style={{ color: invoiceModalReconcile.summary.excessCount > 0 ? "#7c3aed" : "#64748b" }}>{invoiceModalReconcile.summary.excessCount}</span>
                      <span className="sc-rec-metric-sub" style={{ color: invoiceModalReconcile.summary.excessCount > 0 ? "#7c3aed" : "#94a3b8" }}>Inv có ngoài HĐ</span>
                    </div>

                    <div className={`sc-rec-metric-card ${invoiceModalReconcile.summary.mismatchCount > 0 ? "warning" : ""}`}>
                      <span className="sc-rec-metric-label">Nhầm Serial</span>
                      <span className="sc-rec-metric-val" style={{ color: invoiceModalReconcile.summary.mismatchCount > 0 ? "#ea580c" : "#64748b" }}>{invoiceModalReconcile.summary.mismatchCount}</span>
                      <span className="sc-rec-metric-sub" style={{ color: invoiceModalReconcile.summary.mismatchCount > 0 ? "#ea580c" : "#94a3b8" }}>Giao sai Serial</span>
                    </div>

                    <div className={`sc-rec-metric-card ${invoiceModalReconcile.summary.priceMismatchCount > 0 ? "warning" : ""}`}>
                      <span className="sc-rec-metric-label">Lệch đơn giá</span>
                      <span className="sc-rec-metric-val" style={{ color: invoiceModalReconcile.summary.priceMismatchCount > 0 ? "#b45309" : "#64748b" }}>{invoiceModalReconcile.summary.priceMismatchCount}</span>
                      <span className="sc-rec-metric-sub" style={{ color: invoiceModalReconcile.summary.priceMismatchCount > 0 ? "#b45309" : "#94a3b8" }}>
                        {invoiceModalReconcile.summary.amountDiff !== 0
                          ? `${invoiceModalReconcile.summary.amountDiff > 0 ? "+" : ""}¥${invoiceModalReconcile.summary.amountDiff.toLocaleString()}`
                          : "¥0"}
                      </span>
                    </div>
                  </div>

                  {/* Status Banner */}
                  {(() => {
                    const isPureMatch =
                      invoiceModalReconcile.summary.status === "MATCHED" &&
                      (invoiceModalReconcile.summary.missingInfoCount || 0) === 0 &&
                      (invoiceModalReconcile.summary.shortageCount || 0) === 0 &&
                      (invoiceModalReconcile.summary.excessCount || 0) === 0 &&
                      (invoiceModalReconcile.summary.mismatchCount || 0) === 0 &&
                      (invoiceModalReconcile.summary.priceMismatchCount || 0) === 0;

                    return (
                      <div className={`sc-rec-status-banner ${isPureMatch ? "matched" : "discrepancy"}`}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          {isPureMatch ? (
                            <CheckCircle2 size={16} color="#166534" />
                          ) : (
                            <AlertTriangle size={16} color="#d97706" />
                          )}
                          <span>
                            Kết quả đối chiếu:{" "}
                            <b>
                              {isPureMatch
                                ? "Trùng khớp hoàn toàn 100% với Hợp đồng"
                                : (invoiceModalReconcile.summary.missingInfoCount > 0 && invoiceModalReconcile.summary.status === "MATCHED"
                                    ? `Có thiếu sót thông tin (${invoiceModalReconcile.summary.missingInfoCount} sản phẩm thiếu số Serial)`
                                    : invoiceModalReconcile.summary.statusText)}
                            </b>
                          </span>
                        </div>
                        {!isPureMatch && (
                          <span style={{ fontSize: "11.5px", fontWeight: 500 }}>
                            Vui lòng kiểm tra các dòng có sai lệch hoặc thiếu sót thông tin bên dưới trước khi xác nhận.
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Toolbar: Tabs, Search & Legend */}
                  <div className="sc-rec-toolbar">
                    <div className="sc-rec-tabs">
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "all" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("all");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        Tất cả <span className="sc-rec-tab-pill">{invoiceModalReconcile.rows.length}</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "matched" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("matched");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        <Check size={12} color="#166534" /> Khớp <span className="sc-rec-tab-pill matched">{invoiceModalReconcile.matchedRows.length}</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "missing_info" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("missing_info");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        <AlertCircle size={12} color="#0284c7" /> Thiếu thông tin <span className="sc-rec-tab-pill missing-info">{invoiceModalReconcile.missingInfoRows?.length || 0}</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "shortage" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("shortage");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        <AlertCircle size={12} color="#dc2626" /> Thiếu <span className="sc-rec-tab-pill shortage">{invoiceModalReconcile.shortageRows.length}</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "excess" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("excess");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        <PlusCircle size={12} color="#7c3aed" /> Thừa <span className="sc-rec-tab-pill excess">{invoiceModalReconcile.excessRows.length}</span>
                      </button>
                      <button
                        type="button"
                        className={`sc-rec-tab-btn ${invoiceModalRecTab === "mismatch" ? "active" : ""}`}
                        onClick={() => {
                          setInvoiceModalRecTab("mismatch");
                          setInvoiceModalRecPage(1);
                        }}
                      >
                        <HelpCircle size={12} color="#ea580c" /> Sai lệch <span className="sc-rec-tab-pill mismatch">{invoiceModalReconcile.mismatchRows.length}</span>
                      </button>
                    </div>

                    {/* Search in Middle */}
                    <div className="sc-rec-search">
                      <Search size={14} className="sc-rec-search-icon" />
                      <input
                        type="text"
                        placeholder="Tìm Serial, Model, Hãng..."
                        value={invoiceModalRecSearch}
                        onChange={(e) => {
                          setInvoiceModalRecSearch(e.target.value);
                          setInvoiceModalRecPage(1);
                        }}
                        className="sc-rec-search-input"
                      />
                      {invoiceModalRecSearch && (
                        <button
                          type="button"
                          className="sc-rec-search-clear"
                          onClick={() => {
                            setInvoiceModalRecSearch("");
                            setInvoiceModalRecPage(1);
                          }}
                          title="Xóa tìm kiếm"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    <div className="sc-rec-legend">
                      <span className="sc-rec-legend-pill red">
                        <span className="dot red" /> Thừa / Thiếu
                      </span>
                      <span className="sc-rec-legend-pill yellow">
                        <span className="dot yellow" /> Sai thông tin
                      </span>
                      <span className="sc-rec-legend-pill blue">
                        <span className="dot blue" /> Thiếu thông tin Serial
                      </span>
                      <span className="sc-rec-legend-pill green">
                        <span className="dot green" /> Trùng khớp
                      </span>
                    </div>
                  </div>

                  {/* Table with Dedicated Scroll Wrapper */}
                  <div className="sc-rec-table-wrapper">
                    <table className="sc-rec-table">
                      <thead>
                        <tr style={{ position: "sticky", top: 0, zIndex: 2, background: "#f8fafc" }}>
                          <th
                            rowSpan={2}
                            style={{
                              width: "40px",
                              textAlign: "center",
                              background: "#f1f5f9",
                              borderRight: "1px solid #cbd5e1",
                              borderBottom: "1px solid #cbd5e1",
                            }}
                          >
                            STT
                          </th>
                          <th
                            colSpan={4}
                            style={{
                              textAlign: "center",
                              background: "#eef2ff",
                              color: "#3730a3",
                              fontWeight: 700,
                              fontSize: "13.5px",
                              padding: "8px",
                              borderRight: "2px solid #cbd5e1",
                              borderBottom: "1px solid #c7d2fe",
                              letterSpacing: "0.2px",
                            }}
                          >
                            📄 THÔNG TIN HỢP ĐỒNG (SALES CONTRACT)
                          </th>
                          <th
                            rowSpan={2}
                            style={{
                              width: "36px",
                              textAlign: "center",
                              background: "#f1f5f9",
                              color: "#64748b",
                              fontWeight: 700,
                              borderRight: "1px solid #cbd5e1",
                              borderBottom: "1px solid #cbd5e1",
                            }}
                          >
                            ⟷
                          </th>
                          <th
                            colSpan={4}
                            style={{
                              textAlign: "center",
                              background: "#f0fdf4",
                              color: "#166534",
                              fontWeight: 700,
                              fontSize: "13.5px",
                              padding: "8px",
                              borderBottom: "1px solid #bbf7d0",
                              letterSpacing: "0.2px",
                            }}
                          >
                            🧾 THÔNG TIN COMMERCIAL INVOICE
                          </th>
                        </tr>
                        <tr style={{ position: "sticky", top: "33px", zIndex: 1, background: "#f8fafc" }}>
                          {/* Symmetrical Columns for Contract (A) */}
                          <th style={{ minWidth: "150px", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            Sản phẩm
                          </th>
                          <th style={{ minWidth: "105px", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            Số Serial
                          </th>
                          <th style={{ width: "45px", textAlign: "center", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            SL
                          </th>
                          <th style={{ width: "95px", textAlign: "right", borderRight: "2px solid #cbd5e1", borderBottom: "1px solid #cbd5e1" }}>
                            Đơn Giá
                          </th>

                          {/* Symmetrical Columns for Invoice (A) */}
                          <th style={{ minWidth: "150px", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            Sản phẩm
                          </th>
                          <th style={{ minWidth: "105px", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            Số Serial
                          </th>
                          <th style={{ width: "45px", textAlign: "center", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                            SL
                          </th>
                          <th style={{ width: "95px", textAlign: "right", borderBottom: "1px solid #cbd5e1" }}>
                            Đơn Giá
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedInvoiceModalRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={10}
                              style={{
                                textAlign: "center",
                                padding: "36px 16px",
                                color: "#64748b",
                                fontSize: "13px",
                              }}
                            >
                              {invoiceModalRecSearch
                                ? `Không tìm thấy dòng đối chiếu nào khớp với "${invoiceModalRecSearch}"`
                                : "Không có dòng đối chiếu nào trong danh mục này."}
                            </td>
                          </tr>
                        ) : (
                          paginatedInvoiceModalRows.map((r, idx) => {
                          const realIdx = (invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE + idx + 1;
                          const isShortage = r.status === "SHORTAGE";
                          const isExcess = r.status === "EXCESS";
                          const isSerialMismatch = r.status === "MISMATCH_SERIAL";
                          const isModelMismatch = r.status === "MISMATCH_MODEL";
                          const isPriceMismatch = r.status === "MISMATCH_PRICE";
                          const isMismatch = isSerialMismatch || isModelMismatch || isPriceMismatch;
                          const isMissingInfo = r.status === "MISSING_INFO";

                          // User rule: Thừa hoặc thiếu thì bôi đỏ, sai thông tin thì bôi vàng, thiếu thông tin bôi xanh lam
                          let rowBg = "#ffffff";
                          let borderLeft = "4px solid transparent";

                          if (isShortage || isExcess) {
                            rowBg = "#fee2e2"; // Red background
                            borderLeft = "4px solid #ef4444";
                          } else if (isMismatch) {
                            rowBg = "#fef3c7"; // Yellow background
                            borderLeft = "4px solid #f59e0b";
                          } else if (isMissingInfo) {
                            rowBg = "#f0f9ff"; // Light Blue background for missing info
                            borderLeft = "4px solid #0ea5e9";
                          } else {
                            rowBg = "#ffffff";
                            borderLeft = "4px solid #22c55e";
                          }

                          return (
                            <tr
                              key={r.key || `rec-row-${realIdx}`}
                              style={{
                                background: rowBg,
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td
                                style={{
                                  textAlign: "center",
                                  fontWeight: 700,
                                  color: isShortage || isExcess ? "#991b1b" : isMismatch ? "#92400e" : isMissingInfo ? "#0369a1" : "#64748b",
                                  borderLeft: borderLeft,
                                  borderRight: "1px solid #e2e8f0",
                                }}
                              >
                                {realIdx}
                              </td>

                              {/* CONTRACT COLUMNS (A) */}
                              {isExcess && !r.contractItem ? (
                                <td
                                  colSpan={4}
                                  style={{
                                    textAlign: "center",
                                    color: "#991b1b",
                                    fontStyle: "italic",
                                    fontWeight: 600,
                                    background: "#fee2e2",
                                    borderRight: "2px solid #cbd5e1",
                                  }}
                                >
                                  — Không có trong Hợp đồng (Hàng thừa trên Invoice) —
                                </td>
                              ) : (
                                <>
                                  <td style={{ borderRight: "1px solid #e2e8f0" }}>
                                    <div style={{ fontWeight: 600, color: "#1e293b" }}>
                                      {[r.contractItem?.maker, r.contractItem?.modelNo].filter(Boolean).join(" ")
                                        || [r.maker, r.modelNo].filter(Boolean).join(" ")
                                        || r.contractItem?.usedInstrument
                                        || r.type
                                        || "—"}
                                    </div>
                                    {(() => {
                                      const main = [r.contractItem?.maker, r.contractItem?.modelNo].filter(Boolean).join(" ")
                                        || [r.maker, r.modelNo].filter(Boolean).join(" ");
                                      const sub = r.contractItem?.type || r.contractItem?.usedInstrument || r.type;
                                      if (!main || !sub || sub === main) return null;
                                      return (
                                        <small style={{ color: "#64748b", fontSize: "10.5px" }}>
                                          {sub}
                                        </small>
                                      );
                                    })()}
                                  </td>
                                  <td style={{ borderRight: "1px solid #e2e8f0", fontFamily: "monospace", fontWeight: 600 }}>
                                    {isMissingInfo && !r.contractSerial && !r.contractItem?.serialNo ? (
                                      <span style={{ color: "#0369a1", background: "#e0f2fe", padding: "2px 6px", borderRadius: "4px", fontSize: "11px", fontWeight: 600 }}>
                                        Chưa có Serial
                                      </span>
                                    ) : (
                                      r.contractSerial || r.contractItem?.serialNo || r.serialNo || "—"
                                    )}
                                  </td>
                                  <td style={{ textAlign: "center", fontWeight: 600, borderRight: "1px solid #e2e8f0" }}>
                                    {r.contractQty !== undefined ? r.contractQty : (r.contractItem?.quantity || 1)}
                                  </td>
                                  <td style={{ textAlign: "right", color: "#334155", borderRight: "2px solid #cbd5e1" }}>
                                    {r.contractPrice > 0 ? `¥${r.contractPrice.toLocaleString()}` : "—"}
                                  </td>
                                </>
                              )}

                              {/* COMPARISON ICON ⟷ */}
                              <td
                                style={{
                                  textAlign: "center",
                                  fontWeight: 700,
                                  borderRight: "1px solid #cbd5e1",
                                  fontSize: "14px",
                                }}
                              >
                                {isShortage || isExcess ? (
                                  <span title="Thừa / Thiếu hàng" style={{ color: "#dc2626" }}>✕</span>
                                ) : isMismatch ? (
                                  <span title="Sai lệch thông tin" style={{ color: "#d97706" }}>≠</span>
                                ) : isMissingInfo ? (
                                  <span title="Thiếu thông tin Serial (Trùng khớp Maker, Model & Giá)" style={{ color: "#0284c7", fontWeight: 700 }}>~</span>
                                ) : (
                                  <span title="Khớp hoàn toàn 100%" style={{ color: "#16a34a" }}>✔</span>
                                )}
                              </td>

                              {/* INVOICE COLUMNS (A) */}
                              {isShortage && !r.invoiceItem ? (
                                <td
                                  colSpan={4}
                                  style={{
                                    textAlign: "center",
                                    color: "#dc2626",
                                    fontStyle: "italic",
                                    fontWeight: 600,
                                    background: "#fee2e2",
                                  }}
                                >
                                  — Thiếu trong Invoice (Bên bán chưa xuất hàng) —
                                </td>
                              ) : (
                                <>
                                  <td style={{ borderRight: "1px solid #e2e8f0" }}>
                                    <div
                                      style={{
                                        fontWeight: 600,
                                        color: isModelMismatch ? "#b45309" : "#1e293b",
                                        background: isModelMismatch ? "#fde68a" : "transparent",
                                        padding: isModelMismatch ? "1px 4px" : "0",
                                        borderRadius: "3px",
                                        display: "inline-block",
                                      }}
                                    >
                                      {[r.invoiceItem?.maker, r.invoiceItem?.modelNo].filter(Boolean).join(" ")
                                        || [r.maker, r.modelNo].filter(Boolean).join(" ")
                                        || r.invoiceItem?.usedInstrument
                                        || r.type
                                        || "—"}
                                    </div>
                                    {(() => {
                                      const main = [r.invoiceItem?.maker, r.invoiceItem?.modelNo].filter(Boolean).join(" ")
                                        || [r.maker, r.modelNo].filter(Boolean).join(" ");
                                      const sub = r.invoiceItem?.type || r.invoiceItem?.usedInstrument || r.type;
                                      if (!main || !sub || sub === main) return null;
                                      return (
                                        <small style={{ color: "#64748b", fontSize: "10.5px", display: "block" }}>
                                          {sub}
                                        </small>
                                      );
                                    })()}
                                  </td>
                                  <td
                                    style={{
                                      borderRight: "1px solid #e2e8f0",
                                      fontFamily: "monospace",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {isMissingInfo && !r.invoiceSerial && !r.invoiceItem?.serialNo ? (
                                      <span style={{ color: "#0369a1", background: "#e0f2fe", padding: "2px 6px", borderRadius: "4px", fontSize: "11px", fontWeight: 600 }}>
                                        Chưa có Serial
                                      </span>
                                    ) : (
                                      <span
                                        style={{
                                          color: isSerialMismatch ? "#b45309" : "#0f172a",
                                          background: isSerialMismatch ? "#fde68a" : "transparent",
                                          padding: isSerialMismatch ? "2px 5px" : "0",
                                          borderRadius: "4px",
                                        }}
                                      >
                                        {r.invoiceSerial || r.invoiceItem?.serialNo || r.serialNo || "—"}
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ textAlign: "center", fontWeight: 600, borderRight: "1px solid #e2e8f0" }}>
                                    {r.invoiceQty !== undefined ? r.invoiceQty : (r.invoiceItem?.quantity || 1)}
                                  </td>
                                  <td
                                    style={{
                                      textAlign: "right",
                                      fontWeight: isPriceMismatch ? 700 : 500,
                                      color: isPriceMismatch ? "#b45309" : "#166534",
                                    }}
                                  >
                                    <span
                                      style={{
                                        background: isPriceMismatch ? "#fde68a" : "transparent",
                                        padding: isPriceMismatch ? "2px 5px" : "0",
                                        borderRadius: "4px",
                                      }}
                                    >
                                      {r.invoicePrice > 0 ? `¥${r.invoicePrice.toLocaleString()}` : "—"}
                                    </span>
                                  </td>
                                </>
                              )}
                            </tr>
                          );
                        })
                      )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination for Reconciliation Table */}
                  {totalInvoiceModalRecPages > 1 && (
                    <div className="sc-rec-pagination">
                      <div className="sc-pagination-info" style={{ fontSize: "11.5px", color: "#475569" }}>
                        Hiển thị <b>{(invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE + 1} - {Math.min(invoiceModalRecPage * INVOICE_MODAL_REC_PAGE_SIZE, invoiceModalFilteredRows.length)}</b> / <b>{invoiceModalFilteredRows.length}</b> mục đối chiếu
                      </div>
                      <div className="sc-pagination-controls">
                        <button
                          type="button"
                          className="sc-page-btn"
                          disabled={invoiceModalRecPage <= 1}
                          onClick={() => setInvoiceModalRecPage((p) => Math.max(1, p - 1))}
                        >
                          Trước
                        </button>
                        {Array.from({ length: totalInvoiceModalRecPages }, (_, p) => p + 1).map((pg) => (
                          <button
                            type="button"
                            key={pg}
                            className={`sc-page-btn ${pg === invoiceModalRecPage ? "active" : ""}`}
                            onClick={() => setInvoiceModalRecPage(pg)}
                          >
                            {pg}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="sc-page-btn"
                          disabled={invoiceModalRecPage >= totalInvoiceModalRecPages}
                          onClick={() => setInvoiceModalRecPage((p) => Math.min(totalInvoiceModalRecPages, p + 1))}
                        >
                          Sau
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ textAlign: "center", padding: "30px", background: "#f8fafc", borderRadius: "10px", border: "1px dashed #cbd5e1" }}>
                  <Receipt size={36} color="#94a3b8" style={{ margin: "0 auto 8px auto", display: "block" }} />
                  <strong style={{ color: "#475569" }}>Chưa có file Commercial Invoice nào được nạp cho hợp đồng này</strong>
                  <p style={{ margin: "6px 0 14px 0", fontSize: "12.5px", color: "#64748b" }}>
                    Vui lòng tải lên file Commercial Invoice (.pdf, .xlsx, .csv) để hệ thống tự động đối chiếu với Sales Contract.
                  </p>
                  <button
                    type="button"
                    className="sbm-btn sc-btn-primary"
                    style={{ background: "#4f46e5", borderColor: "#4f46e5", margin: "0 auto" }}
                    onClick={() => triggerImportInvoice(invoiceModalContract)}
                  >
                    <UploadCloud size={14} /> Tải Lên File Commercial Invoice Ngay
                  </button>
                </div>
              )}
            </div>

            <div className="sc-rec-modal-footer">
              <div className="sc-rec-footer-navigation">
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => {
                    const contract = invoiceModalContract;
                    setInvoiceModalContract(null);
                    setInvoiceModalPreview(null);
                    setInvoiceModalReconcile(null);
                    onCloseReconciliation?.();
                    handleOpenContractDetail(contract);
                  }}
                  title="Mở trang chi tiết hợp đồng ngoại thương"
                >
                  <FileText size={14} /> Chi Tiết Sales Contract
                </button>

                {onNavigateToInvoices && invoiceModalPreview && (
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    onClick={() => {
                      const c = invoiceModalContract;
                      const linkedInvoice = invoiceModalPreview
                        || invoiceService.getByContractNo(c.contractNo)[0]
                        || null;
                      setInvoiceModalContract(null);
                      onNavigateToInvoices(c, linkedInvoice);
                    }}
                    title="Xem chi tiết Commercial Invoice"
                  >
                    <Receipt size={14} /> Chi Tiết Invoice
                  </button>
                )}
              </div>

              <div className="sc-rec-footer-actions">
                {/* Sau trạng thái Đơn hàng đã đến cảng [] thì MỚI ĐẾN Tạo phiếu nhập kho */}
                {invoiceModalPreview && onCreateReceiving && (invoiceModalContract.status === "ArrivedAtPort" || invoiceModalPreview?.status === "ArrivedAtPort" || isInvoiceModalAtWarehouse) && (
                  <button
                    type="button"
                    className="sbm-btn sc-btn-primary"
                    style={{ background: "#16a34a", borderColor: "#16a34a" }}
                    onClick={() => {
                      if (!invoiceModalReceivingRecord && !isInvoiceModalAtWarehouse) {
                        handleConfirmWarehouseArrival();
                        return;
                      }
                      const invoice = invoiceModalPreview;
                      setInvoiceModalContract(null);
                      setInvoiceModalPreview(null);
                      setInvoiceModalReconcile(null);
                      onCreateReceiving(invoice, invoiceModalReceivingRecord);
                    }}
                    disabled={isConfirmingWarehouseArrival}
                    title={!invoiceModalReceivingRecord && !isInvoiceModalAtWarehouse
                      ? "Xác nhận hàng của hóa đơn đã đến kho"
                      : invoiceModalReceivingRecord?.status === "Inspecting"
                      ? "Mở lại phiếu nhập kho đang kiểm kê"
                      : invoiceModalReceivingRecord
                        ? "Xem phiếu nhập kho liên kết"
                        : "Tạo phiếu nhập kho từ hóa đơn này"}
                  >
                    <PackageCheck size={15} /> {isConfirmingWarehouseArrival
                      ? "Đang xác nhận..."
                      : !invoiceModalReceivingRecord && !isInvoiceModalAtWarehouse
                        ? "Xác nhận hàng đã đến kho"
                        : invoiceModalReceivingRecord?.status === "Inspecting"
                      ? "Tiếp tục kiểm kê"
                      : invoiceModalReceivingRecord
                        ? "Xem Phiếu Nhập Kho"
                        : "Tạo Phiếu Nhập Kho"}
                  </button>
                )}

                {/* Đã xác nhận thì không được Import Invoice khác */}
                {!isInvoiceModalConfirmed && (
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    onClick={() => triggerImportInvoice(invoiceModalContract)}
                    title="Tải lên file Commercial Invoice khác để đối chiếu lại"
                  >
                    <UploadCloud size={14} /> Import Invoice Khác
                  </button>
                )}

                <button type="button" className="sbm-btn sbm-btn-outline" onClick={closeReconciliationDetail}>
                  {reconciliationContractNo && <ChevronLeft size={16} />} {reconciliationContractNo ? "Quay lại" : "Đóng"}
                </button>

                {(invoiceModalContract.status === "PendingConfirmation_Discrepancy" ||
                  invoiceModalContract.status === "PendingConfirmation_Matched" ||
                  invoiceModalContract.status === "Matched" ||
                  invoiceModalContract.status === "Discrepancy" ||
                  (invoiceModalContract.status === "Confirmed" && invoiceModalPreview)) && (
                  <button
                    type="button"
                    className="sbm-btn sc-btn-primary"
                    style={{ background: "#16a34a", borderColor: "#16a34a" }}
                    onClick={() => handleConfirmToInProgress(invoiceModalContract)}
                    title="Xác nhận đối chiếu và chuyển sang trạng thái Đã xác nhận Invoice"
                  >
                    <Check size={16} /> Xác Nhận
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL XÁC NHẬN CHUYỂN SANG ĐANG THỰC HIỆN ── */}
      {confirmInProgressContract && createPortal((() => {
        const confirmSupplierName =
          confirmInProgressContract.sellerName ||
          confirmInProgressContract.supplierName ||
          suppliers.find(
            (s) =>
              s.supplierId === confirmInProgressContract.supplierId ||
              s.supplierName?.toLowerCase().includes(confirmInProgressContract.sellerName?.toLowerCase())
          )?.supplierName ||
          "—";

        const confirmLinkedInvoice = invoicesList.find(
          (i) =>
            i.contractNo === confirmInProgressContract.contractNo ||
            i.contractId === confirmInProgressContract.contractId
        );
        const confirmInvoiceRec = confirmLinkedInvoice
          ? invoiceService.reconcile(confirmLinkedInvoice, confirmInProgressContract)
          : null;
        const isMatched =
          confirmInvoiceRec?.summary?.status === "MATCHED" &&
          (confirmInvoiceRec?.summary?.missingInfoCount || 0) === 0 &&
          (confirmInvoiceRec?.summary?.shortageCount || 0) === 0 &&
          (confirmInvoiceRec?.summary?.excessCount || 0) === 0 &&
          (confirmInvoiceRec?.summary?.mismatchCount || 0) === 0 &&
          (confirmInvoiceRec?.summary?.priceMismatchCount || 0) === 0;

        return (
          <div
            className="sc-modal-backdrop sc-confirm-modal-backdrop"
            onClick={() => !isConfirmingInProgress && setConfirmInProgressContract(null)}
          >
            <div
              className="sc-modal-container sc-confirm-modal-container"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "500px", width: "92%", borderRadius: "14px", overflow: "hidden" }}
            >
              {/* Header */}
              <div className="sc-confirm-modal-header">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div className="sc-confirm-icon-box">
                    <CheckCircle2 size={22} color="#16a34a" />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700, color: "#0f172a" }}>
                      Xác Nhận Kết Quả Đối Chiếu
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  className="sc-modal-close"
                  onClick={() => !isConfirmingInProgress && setConfirmInProgressContract(null)}
                  disabled={isConfirmingInProgress}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: "18px 22px" }}>
                {/* Summary Box */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "12px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "9px",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#64748b" }}>Hợp đồng:</span>
                    <strong style={{ color: "#1e293b", fontFamily: "monospace", fontSize: "13.5px" }}>
                      {confirmInProgressContract.contractNo}
                    </strong>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#64748b" }}>Nhà cung cấp:</span>
                    <span style={{ color: "#0f172a", fontWeight: 700 }}>
                      {confirmSupplierName}
                    </span>
                  </div>

                  {confirmLinkedInvoice && (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ color: "#64748b" }}>Commercial Invoice:</span>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 600,
                          color: "#0f766e",
                          background: "#ccfbf1",
                          padding: "2px 8px",
                          borderRadius: "5px",
                          fontSize: "12px",
                        }}
                      >
                        <Receipt size={12} /> {confirmLinkedInvoice.invoiceNo}
                      </span>
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#64748b" }}>Kết quả so khớp:</span>
                    {isMatched ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 700,
                          color: "#166534",
                          background: "#dcfce7",
                          padding: "2px 8px",
                          borderRadius: "5px",
                          fontSize: "12px",
                        }}
                      >
                        <Check size={12} /> Trùng khớp hoàn toàn (100%)
                      </span>
                    ) : (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 700,
                          color: "#991b1b",
                          background: "#fee2e2",
                          padding: "2px 8px",
                          borderRadius: "5px",
                          fontSize: "12px",
                        }}
                      >
                        <AlertTriangle size={12} /> Có sai lệch / thiếu thông tin (Chấp nhận duyệt)
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderTop: "1px dashed #cbd5e1",
                      paddingTop: "9px",
                      marginTop: "2px",
                    }}
                  >
                    <span style={{ color: "#64748b" }}>Trạng thái:</span>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                      <span
                        className="sc-badge sc-badge-pending-confirm-discrepancy"
                        style={{ padding: "2px 6px", fontSize: "11px" }}
                      >
                        Chờ xác nhận
                      </span>
                      <ArrowRight size={12} color="#64748b" />
                      <span
                        className="sc-badge sc-badge-in-progress"
                        style={{ padding: "2px 6px", fontSize: "11px" }}
                      >
                        Đang thực hiện
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div
                style={{
                  padding: "12px 22px",
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  disabled={isConfirmingInProgress}
                  onClick={() => setConfirmInProgressContract(null)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="sbm-btn sc-btn-primary"
                  style={{ background: "#16a34a", borderColor: "#16a34a" }}
                  disabled={isConfirmingInProgress}
                  onClick={handleExecuteConfirmToInProgress}
                >
                  {isConfirmingInProgress ? (
                    <>
                      <Loader2 size={15} className="sc-spin" /> Đang xử lý...
                    </>
                  ) : (
                    <>
                      <Check size={16} /> Xác Nhận
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })(), document.body)}
    </div>
  );
}

