import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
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
} from "lucide-react";
import { invoiceService, EPCO_INVOICE_INITIAL, generateDemoDiscrepancyInvoice } from "../../services/invoiceService";
import { salesContractService } from "../../services/salesContractService";
import "./InvoiceManagement.css";

export const createEmptyPaymentNote = () => ({
  title: "Ghi chú thanh toán",
  groups: [
    {
      id: "invoice",
      category: "Invoice",
      items: [
        {
          id: `inv_${Date.now()}_1`,
          content: "Tiền hàng",
          yen: "",
          source: "TK Công Ty",
          vnd: "",
        },
      ],
    },
    {
      id: "ngoai_invoice",
      category: "Ngoài Invoice",
      items: [
        {
          id: `out_${Date.now()}_1`,
          content: "",
          yen: "",
          source: "Tiền mặt",
          vnd: "",
        },
      ],
    },
    {
      id: "thue_phi",
      category: "Thuế + Phí",
      items: [
        {
          id: `tax_${Date.now()}_1`,
          content: "",
          yen: "",
          source: "TK Công Ty",
          vnd: "",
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
}) {
  const [invoices, setInvoices] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState({ type: "", text: "", id: 0 });
  const notificationTimerRef = useRef(null);

  // Pagination for main table
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // Modals state
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [viewingDocPage, setViewingDocPage] = useState(1);
  const [viewDocAll, setViewDocAll] = useState(false);
  const [isExportingOriginal, setIsExportingOriginal] = useState(false);
  const DOC_PAGE_SIZE = 10;

  useEffect(() => {
    if (initialInvoiceToView) {
      setViewingInvoice(initialInvoiceToView);
    }
  }, [initialInvoiceToView]);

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
      const res = await fetch("https://open.er-api.com/v6/latest/JPY");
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
      console.warn("Direct exchange rate fetch failed, trying backend:", e);
    }

    try {
      const res = await fetch("/api/v1/invoices/exchange-rate?baseCur=JPY&targetCur=VND");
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
      console.warn("Backend exchange rate fetch failed:", e);
    } finally {
      setIsLoadingRate(false);
    }
    return 163.32;
  };

  useEffect(() => {
    fetchLiveRate();
  }, []);

  const handleOpenPaymentNote = (invoice) => {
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
        console.warn("Could not parse paymentNoteJson from invoice:", e);
      }
    }
    try {
      const saved = localStorage.getItem(`payment_note_${invoice.invoiceId || invoice.invoiceNo}`);
      if (saved) {
        setPaymentNoteData(JSON.parse(saved));
        return;
      }
    } catch (e) {
      console.warn("Could not read saved payment note:", e);
    }
    setPaymentNoteData(createEmptyPaymentNote());
  };

  const handleSavePaymentNote = async () => {
    if (!paymentNoteModalInvoice) return;
    try {
      await invoiceService.savePaymentNote(
        paymentNoteModalInvoice.invoiceId || paymentNoteModalInvoice.invoiceNo,
        paymentNoteData
      );

      // Synchronize in-memory invoice state
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.invoiceId === paymentNoteModalInvoice.invoiceId || inv.invoiceNo === paymentNoteModalInvoice.invoiceNo
            ? {
                ...inv,
                paymentNote: paymentNoteData,
                paymentNoteJson: JSON.stringify(paymentNoteData),
              }
            : inv
        )
      );

      notify("success", "Đã lưu thông tin Ghi chú thanh toán vào cơ sở dữ liệu thành công!");
    } catch (e) {
      notify("error", "Lỗi lưu ghi chú: " + e.message);
    }
  };

  const handleAddRow = (groupIdx) => {
    const newGroups = [...paymentNoteData.groups];
    newGroups[groupIdx].items.push({
      id: `row_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      content: "",
      yen: "",
      source: groupIdx === 1 ? "Tiền mặt" : "TK Công Ty",
      vnd: "",
    });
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

    const rawNum = parseFloat(String(value).replace(/[^\d.-]/g, ""));
    if (!isNaN(rawNum) && rawNum > 0) {
      const convertedVnd = Math.round(rawNum * exchangeRate);
      item.vnd = convertedVnd.toLocaleString("vi-VN") + " ₫";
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

  const renderInvoiceStatus = (inv, contract) => {
    const rawStatus = inv.status || contract?.status || "Confirmed";
    const statusMap = {
      Confirmed: { label: "Đã xác nhận", bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe", icon: FileCheck },
      Departed: { label: "Tàu đã khởi hành", bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0", icon: Ship },
      ArrivedAtPort: { label: "Tàu đến cảng VN", bg: "#fffbeb", color: "#b45309", border: "#fde68a", icon: Anchor },
      ContainerAtWarehouse: { label: "Container đã đến kho", bg: "#ecfdf5", color: "#047857", border: "#a7f3d0", icon: Truck },
      Completed: { label: "Hoàn tất", bg: "#dcfce7", color: "#166534", border: "#bbf7d0", icon: CheckCircle2 },
      Paid: { label: "Đã thanh toán", bg: "#dcfce7", color: "#166534", border: "#bbf7d0", icon: CheckCircle2 },
      InProgress: { label: "Đang thực hiện", bg: "#ede9fe", color: "#6b21a8", border: "#ddd6fe", icon: Clock },
      PendingConfirmation_Matched: { label: "Chờ xác nhận (Khớp)", bg: "#fef3c7", color: "#92400e", border: "#fde68a", icon: Clock },
      PendingConfirmation_Discrepancy: { label: "Chờ xác nhận (Sai lệch)", bg: "#fee2e2", color: "#991b1b", border: "#fecaca", icon: AlertTriangle },
      Draft: { label: "Bản nháp", bg: "#f1f5f9", color: "#475569", border: "#e2e8f0", icon: FileText },
      Cancelled: { label: "Đã hủy", bg: "#fef2f2", color: "#991b1b", border: "#fecaca", icon: Ban },
    };
    const cfg = statusMap[rawStatus] || {
      label: rawStatus === "Active" ? "Đang thực hiện" : rawStatus,
      bg: "#eff6ff",
      color: "#1d4ed8",
      border: "#bfdbfe",
      icon: CheckCircle2,
    };
    const Icon = cfg.icon;
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 10px",
            borderRadius: "9999px",
            fontSize: "12px",
            fontWeight: 600,
            background: cfg.bg,
            color: cfg.color,
            border: `1px solid ${cfg.border}`,
            whiteSpace: "nowrap",
          }}
          title={`Trạng thái: ${cfg.label}`}
        >
          <Icon size={12} />
          {cfg.label}
        </span>

        {rawStatus === "ArrivedAtPort" && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "3px",
              fontSize: "11px",
              fontWeight: 700,
              color: "#d97706",
              background: "#fffbeb",
              padding: "2px 6px",
              borderRadius: "4px",
              border: "1px dashed #f59e0b",
              whiteSpace: "nowrap",
            }}
            title="Tàu đã cập cảng! Vui lòng sắp xếp lại kho trước khi container về."
          >
            <AlertCircle size={11} />
            Hãy sắp xếp lại kho
          </span>
        )}

        {(inv.compensationStatus === "PendingCompensation" || (inv.pendingCompensationItems && inv.pendingCompensationItems.length > 0)) && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "3px",
              fontSize: "11px",
              fontWeight: 700,
              color: "#b45309",
              background: "#fffbeb",
              padding: "2px 6px",
              borderRadius: "4px",
              border: "1px dashed #f59e0b",
              whiteSpace: "nowrap",
            }}
            title={`Nhà cung cấp giao thiếu ${inv.pendingCompensationItems?.length || 1} cây. Đã ghi nhận chuyển sang lần nhập sau để giao bù.`}
          >
            <AlertCircle size={11} />
            Chờ giao bù ({inv.pendingCompensationItems?.length || 1} cây)
          </span>
        )}

        {inv.shortageResolution === "deduct" && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "3px",
              fontSize: "11px",
              fontWeight: 700,
              color: "#047857",
              background: "#f0fdf4",
              padding: "2px 6px",
              borderRadius: "4px",
              border: "1px dashed #86efac",
              whiteSpace: "nowrap",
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
  const [recActiveTab, setRecActiveTab] = useState("all"); // "all" | "matched" | "shortage" | "excess" | "mismatch"
  const [recPage, setRecPage] = useState(1);
  const REC_PAGE_SIZE = 10;

  // Import Modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [targetContract, setTargetContract] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importReconciliation, setImportReconciliation] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const originalImportFileRef = useRef(null);

  const notify = (type, text) => {
    if (notificationTimerRef.current) {
      window.clearTimeout(notificationTimerRef.current);
    }
    setMessage({ type, text, id: Date.now() });
    notificationTimerRef.current = window.setTimeout(() => {
      setMessage({ type: "", text: "", id: 0 });
      notificationTimerRef.current = null;
    }, 5000);
  };

  useEffect(() => () => {
    if (notificationTimerRef.current) {
      window.clearTimeout(notificationTimerRef.current);
    }
  }, []);

  const closeNotification = () => {
    if (notificationTimerRef.current) {
      window.clearTimeout(notificationTimerRef.current);
      notificationTimerRef.current = null;
    }
    setMessage({ type: "", text: "", id: 0 });
  };

  const loadData = async () => {
    const invList = invoiceService.getAll();
    const scList = salesContractService.getAll();
    setInvoices(invList);
    setContracts(scList);

    try {
      const remoteInvoices = await invoiceService.fetchAll();
      if (remoteInvoices && remoteInvoices.length > 0) {
        setInvoices(remoteInvoices);
      }
    } catch (err) {
      console.warn("Could not fetch remote invoices from DB:", err);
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
      setIsImportModalOpen(false);
      setImportPreview(null);
      setImportReconciliation(null);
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
      const contract = contracts.find((c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId);
      const rec = invoiceService.reconcile(inv, contract || { items: inv.items });
      if (rec.summary.status === "MATCHED") {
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

      const contract = contracts.find((c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId);
      const invStatus = inv.status || contract?.status || "Confirmed";
      const matchStatus =
        !statusFilter ||
        invStatus === statusFilter ||
        (statusFilter === "Confirmed" && (!inv.status || inv.status === "Confirmed"));

      return matchQuery && matchStatus;
    });
  }, [invoices, contracts, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredInvoices.length / PAGE_SIZE) || 1;
  const paginatedInvoices = useMemo(() => {
    return filteredInvoices.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  }, [filteredInvoices, currentPage]);

  // Cancel invoice transaction & linked Sales Contract
  const handleConfirmCancel = async () => {
    if (!cancellingInvoice) return;
    setIsSubmittingCancel(true);
    try {
      const invNo = cancellingInvoice.invoiceNo;
      const invId = cancellingInvoice.invoiceId || invNo;

      // 1. Update invoice status to Cancelled in database & local storage
      await invoiceService.updateStatus(invId, "Cancelled");

      // 2. Cascade cancel to linked Sales Contract in database & local storage
      const linkedContract = contracts.find(
        (c) =>
          (cancellingInvoice.contractId && String(c.contractId) === String(cancellingInvoice.contractId)) ||
          (cancellingInvoice.contractNo && c.contractNo && c.contractNo.toLowerCase() === cancellingInvoice.contractNo.toLowerCase())
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, "Cancelled");
      }

      await loadData();
      notify("warning", `Đã hủy giao dịch Commercial Invoice "${invNo}" và Sales Contract liên kết "${cancellingInvoice.contractNo || ""}".`);
      setCancellingInvoice(null);
    } catch (err) {
      console.error("Error cancelling invoice transaction:", err);
      notify("error", "Lỗi khi hủy giao dịch: " + (err?.message || ""));
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  // Handle Stage Transition: Confirmed -> Departed -> ArrivedAtPort -> ContainerAtWarehouse
  const handleUpdateStage = async (inv, nextStage) => {
    try {
      const stageLabels = {
        Departed: "Tàu đã khởi hành",
        ArrivedAtPort: "Tàu đến cảng Việt Nam",
        ContainerAtWarehouse: "Container đã đến kho",
      };
      const label = stageLabels[nextStage] || nextStage;

      // 1. Update invoice status in database & local cache
      await invoiceService.updateStatus(inv.invoiceId || inv.invoiceNo, nextStage);

      // 2. Cascade update to linked Sales Contract if any
      const linkedContract = contracts.find(
        (c) =>
          (inv.contractId && String(c.contractId) === String(inv.contractId)) ||
          (inv.contractNo && c.contractNo && c.contractNo.toLowerCase() === inv.contractNo.toLowerCase())
      );
      if (linkedContract) {
        await salesContractService.updateStatus(linkedContract.contractId, nextStage);
      }

      await loadData();

      if (nextStage === "ArrivedAtPort") {
        notify("warning", `Invoice ${inv.invoiceNo}: Tàu đã đến cảng Việt Nam! Hãy sắp xếp lại kho trước khi container về.`);
      } else {
        notify("success", `Invoice ${inv.invoiceNo}: Đã chuyển sang giai đoạn "${label}".`);
      }
    } catch (err) {
      console.error("Error updating invoice stage:", err);
      notify("error", "Lỗi khi chuyển giai đoạn: " + (err?.message || ""));
    }
  };

  // Handle Create Receiving Record
  const handleCreateReceivingRecord = (inv) => {
    if (onSelectReceiving) {
      onSelectReceiving(inv);
    } else {
      notify("info", `Đang chuyển sang tạo Phiếu Nhập Kho cho hóa đơn ${inv.invoiceNo}...`);
    }
  };

  const getReceivingRecord = (inv) => {
    const invoiceNo = String(inv?.invoiceNo || "");
    const invoiceId = inv?.invoiceId || inv?.id;

    return receivingRecords.find((record) =>
      (invoiceNo && String(record.invoiceNo || "") === invoiceNo)
      || (invoiceId != null && String(record.sourceInvoiceId || "") === String(invoiceId))
    );
  };

  const hasReceivingRecord = (inv) => Boolean(getReceivingRecord(inv));

  // Delete invoice
  const handleDeleteInvoice = (id, no) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa Invoice số "${no}"?`)) {
      invoiceService.remove(id);
      loadData();
      notify("success", `Đã xóa Invoice "${no}".`);
    }
  };

  // Reset default
  const handleResetDefaults = () => {
    if (window.confirm("Khôi phục danh sách Invoice mẫu từ EPCO INC.?")) {
      invoiceService.resetDefaults();
      loadData();
      notify("success", "Đã khôi phục dữ liệu Invoice mẫu.");
    }
  };

  // Open Reconciliation Viewer
  const handleOpenReconcile = (invoice) => {
    let contract = contracts.find((c) => c.contractNo === invoice.contractNo || c.contractId === invoice.contractId);
    if (!contract && contracts.length > 0) {
      contract = contracts[0];
    }
    const result = invoiceService.reconcile(invoice, contract);
    setReconcileData({
      invoice,
      contract,
      result,
    });
    setRecActiveTab("all");
    setRecPage(1);
  };

  const handleOpenContractReconciliation = (invoice) => {
    const linkedContract = contracts.find(
      (contract) =>
        (invoice.contractId != null && String(contract.contractId) === String(invoice.contractId)) ||
        (invoice.contractNo && String(contract.contractNo).toLowerCase() === String(invoice.contractNo).toLowerCase())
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
    if (!file) return;
    setImportLoading(true);
    try {
      let parsed;
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
        parsed = await invoiceService.parsePdf(file);
      } else if (lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
        const text = await file.text();
        parsed = invoiceService.parseCsv(text, file.name);
      } else {
        parsed = await invoiceService.parseExcel(file);
      }
      originalImportFileRef.current = file;

      // Link to target contract if available
      if (targetContract) {
        parsed.contractNo = targetContract.contractNo;
        parsed.contractId = targetContract.contractId;
      }

      setImportPreview(parsed);
      const rec = invoiceService.reconcile(parsed, targetContract || contracts[0]);
      setImportReconciliation(rec);
      notify("success", `Đã đọc file: ${file.name} với ${parsed.items?.length || 0} sản phẩm. Đối chiếu tự động đã sẵn sàng.`);
    } catch (err) {
      console.error(err);
      notify("error", "Lỗi đọc file Invoice: " + err.message);
    } finally {
      setImportLoading(false);
    }
  };

  // Quick Demo: Load Standard 100% Matching Invoice
  const handleLoadSampleEpcoInvoice = () => {
    originalImportFileRef.current = null;
    const sample = JSON.parse(JSON.stringify(EPCO_INVOICE_INITIAL));
    if (targetContract) {
      sample.contractNo = targetContract.contractNo;
      sample.contractId = targetContract.contractId;
    }
    setImportPreview(sample);
    const rec = invoiceService.reconcile(sample, targetContract || contracts[0]);
    setImportReconciliation(rec);
    notify("success", "Đã nạp Commercial Invoice mẫu chuẩn EPCO (EP-260707).");
  };

  // Quick Demo: Load Discrepancy Invoice (demonstrates Thừa / Thiếu / Nhầm lẫn)
  const handleLoadDiscrepancyInvoice = () => {
    originalImportFileRef.current = null;
    const demoDiff = generateDemoDiscrepancyInvoice(targetContract || contracts[0]);
    setImportPreview(demoDiff);
    const rec = invoiceService.reconcile(demoDiff, targetContract || contracts[0]);
    setImportReconciliation(rec);
    notify("success", "Đã tạo Invoice thử nghiệm có sai lệch (1 thiếu, 1 thừa, 1 nhầm Serial, 1 lệch giá, thiếu 10 ghế).");
  };

  // Save imported invoice
  const handleSaveImportedInvoice = async () => {
    if (!importPreview) return;
    if (targetContract && targetContract.status === "Cancelled") {
      notify("error", `Hợp đồng ${targetContract.contractNo} đã bị hủy.`);
      return;
    }
    try {
      const isMatched = importReconciliation?.summary?.status === "MATCHED";
      const invoiceToSave = {
        ...importPreview,
        reconciliationStatus: isMatched ? "MATCHED" : "DISCREPANCY",
        reconciliationSummary: importReconciliation?.summary || null,
      };

      const saved = await invoiceService.save(invoiceToSave);
      if (originalImportFileRef.current) {
        await invoiceService.saveOriginalFile(saved.invoiceNo, originalImportFileRef.current);
      }

      if (targetContract) {
        const nextStatus = isMatched ? "PendingConfirmation_Matched" : "PendingConfirmation_Discrepancy";
        await salesContractService.updateStatus(targetContract.contractId, nextStatus, {
          shortageNotes: isMatched
            ? `Đối chiếu Invoice [${saved.invoiceNo}]: Trùng khớp hoàn toàn 100%`
            : `Đối chiếu Invoice [${saved.invoiceNo}]: ${importReconciliation?.summary?.statusText || "Có sai lệch"}`,
          shortageUnits: importReconciliation?.summary?.shortageCount || 0,
        });
      }

      loadData();
      setIsImportModalOpen(false);
      setImportPreview(null);
      setImportReconciliation(null);
      originalImportFileRef.current = null;
      notify("success", `Đã lưu Commercial Invoice số ${saved.invoiceNo} thành công! Hợp đồng tự động cập nhật sang trạng thái "Chờ xác nhận".`);

      if (onImportComplete) {
        onImportComplete(saved);
      }
    } catch (err) {
      notify("error", "Lỗi lưu Invoice: " + err.message);
    }
  };

  const handleExportOriginalInvoice = async (invoice) => {
    if (!invoice || isExportingOriginal) return;
    setIsExportingOriginal(true);
    try {
      const original = await invoiceService.getOriginalFile(invoice.invoiceNo);
      if (!original?.blob) {
        notify("warning", `Không tìm thấy file gốc đã import của hóa đơn ${invoice.invoiceNo}.`);
        return;
      }
      const blobUrl = URL.createObjectURL(original.blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = original.fileName || `${invoice.invoiceNo}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (error) {
      notify("error", `Không thể xuất file hóa đơn gốc: ${error?.message || "Lỗi không xác định"}`);
    } finally {
      setIsExportingOriginal(false);
    }
  };

  // Filter reconciliation rows in modal
  const currentRecRows = useMemo(() => {
    if (!reconcileData?.result) return [];
    const { rows, matchedRows, shortageRows, excessRows, mismatchRows, missingInfoRows } = reconcileData.result;
    if (recActiveTab === "matched") return matchedRows;
    if (recActiveTab === "missing_info") return missingInfoRows || rows.filter((r) => r.status === "MISSING_INFO");
    if (recActiveTab === "shortage") return shortageRows;
    if (recActiveTab === "excess") return excessRows;
    if (recActiveTab === "mismatch") return mismatchRows;
    return rows;
  }, [reconcileData, recActiveTab]);

  const totalRecPages = Math.ceil(currentRecRows.length / REC_PAGE_SIZE) || 1;
  const paginatedRecRows = useMemo(() => {
    return currentRecRows.slice((recPage - 1) * REC_PAGE_SIZE, recPage * REC_PAGE_SIZE);
  }, [currentRecRows, recPage]);

  // Invoice Doc Viewer Paginated Items
  const docItems = viewingInvoice?.items || [];
  const totalDocPages = Math.ceil(docItems.length / DOC_PAGE_SIZE) || 1;
  const paginatedDocItems = useMemo(() => {
    if (viewDocAll) return docItems;
    return docItems.slice((viewingDocPage - 1) * DOC_PAGE_SIZE, viewingDocPage * DOC_PAGE_SIZE);
  }, [docItems, viewingDocPage, viewDocAll]);

  return (
    <div className={`inv-container ${viewingInvoice ? "inv-commercial-document-view" : ""}`}>
      {/* System toast notification */}
      {message.text && createPortal(
        <div
          key={message.id}
          className={`inv-toast inv-toast-${message.type || "info"}`}
          role={message.type === "error" ? "alert" : "status"}
          aria-live={message.type === "error" ? "assertive" : "polite"}
        >
          <div className="inv-toast-icon">
            {message.type === "error" && <AlertCircle size={21} />}
            {message.type === "warning" && <AlertTriangle size={21} />}
            {message.type === "success" && <CheckCircle2 size={21} />}
            {(message.type === "info" || !message.type) && <HelpCircle size={21} />}
          </div>
          <div className="inv-toast-content">
            <div className="inv-toast-heading">
              {message.type === "error" && "Đã xảy ra lỗi"}
              {message.type === "warning" && "Cần chú ý"}
              {message.type === "success" && "Thao tác thành công"}
              {(message.type === "info" || !message.type) && "Thông báo"}
            </div>
            <div className="inv-toast-message">{message.text}</div>
          </div>
          <button type="button" className="inv-toast-close" onClick={closeNotification} aria-label="Đóng thông báo">
            <X size={17} />
          </button>
          <span className="inv-toast-progress" aria-hidden="true" />
        </div>,
        document.body
      )}

      {/* Header Bar */}
      <div className="inv-header-bar">
        <div className="inv-header-info">
          <h3>
            <Receipt size={24} color="#7c3aed" />
            Hóa Đơn Thương Mại (Commercial Invoice)
          </h3>
          <p>
            Tiếp nhận hóa đơn từ nhà cung cấp khi tàu cập cảng, tự động đối chiếu chi tiết <strong>Khớp - Thừa - Thiếu - Nhầm lẫn</strong> với Hợp đồng ngoại thương (Sales Contract).
          </p>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="inv-toolbar">
        <div className="inv-search-box">
          <Search size={16} color="#94a3b8" />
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
              style={{ background: "none", border: "none", cursor: "pointer" }}
              onClick={() => setSearchQuery("")}
            >
              <X size={14} color="#94a3b8" />
            </button>
          )}
        </div>

        <div className="inv-filters-group">
          <select
            className="inv-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="Confirmed">1. Đã xác nhận</option>
            <option value="Departed">2. Tàu đã khởi hành</option>
            <option value="ArrivedAtPort">3. Tàu đến cảng VN</option>
            <option value="ContainerAtWarehouse">4. Container đã đến kho</option>
            <option value="Completed">Hoàn tất</option>
            <option value="Cancelled">Đã hủy</option>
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

      {/* Invoices Table */}
      <div className="inv-table-card">
        <table className="inv-table">
          <thead>
            <tr>
              <th style={{ width: "50px", textAlign: "center" }}>STT</th>
              <th>Mã Commercial Invoice</th>
              <th>Hợp Đồng Ngoại Thương</th>
              <th>Nhà Cung Cấp (Bên bán)</th>
              <th>Tuyến Vận Chuyển</th>
              <th>Ngày Invoice</th>
              <th style={{ textAlign: "center" }}>Số Lượng</th>
              <th style={{ textAlign: "right" }}>Tổng Trị Giá</th>
              <th style={{ textAlign: "center" }}>Trạng thái</th>
              <th style={{ textAlign: "center" }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {paginatedInvoices.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: "40px 20px", color: "#64748b" }}>
                  <Receipt size={36} color="#cbd5e1" style={{ margin: "0 auto 10px auto", display: "block" }} />
                  <strong>Chưa có Commercial Invoice nào.</strong>
                  <p style={{ margin: "6px 0 0 0", fontSize: "13px", color: "#64748b" }}>
                    Nhấp nút "Import Commercial Invoice" ở góc trên bên phải để tải file PDF / Excel hóa đơn thương mại từ nhà cung cấp.
                  </p>
                </td>
              </tr>
            ) : (
              paginatedInvoices.map((inv, idx) => {
                const globalIndex = (currentPage - 1) * PAGE_SIZE + idx + 1;
                const contract = contracts.find((c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId);

                return (
                  <tr key={inv.invoiceId}>
                    <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600 }}>{globalIndex}</td>
                    <td>
                      <b style={{ color: "#7c3aed", fontSize: "14px" }}>{inv.invoiceNo}</b>
                      {inv.items?.length > 0 && (
                        <div style={{ fontSize: "11px", color: "#94a3b8" }}>{inv.items.length} dòng sản phẩm</div>
                      )}
                    </td>
                    <td>
                      <span className="inv-badge inv-badge-contract" title="Số hợp đồng liên kết">
                        <FileText size={12} />
                        {inv.contractNo || "Chưa gán"}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: "#0f172a" }}>{inv.sellerName}</div>
                      <div style={{ fontSize: "11px", color: "#64748b" }}>{inv.sellerAddress?.slice(0, 32)}...</div>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px" }}>
                        <span style={{ color: "#475569" }}>{inv.portOfLoading || "YOKOHAMA"}</span>
                        <ArrowRight size={13} color="#94a3b8" />
                        <span style={{ fontWeight: 600, color: "#0f172a" }}>{inv.portOfDischarge || "CAT LAI"}</span>
                      </div>
                      <div style={{ fontSize: "11px", color: "#94a3b8" }}>{inv.containerDetails || "1 x 40ftHQ"}</div>
                    </td>
                    <td>{inv.invoiceDate}</td>
                    <td style={{ textAlign: "center", fontWeight: 700, color: "#0f172a" }}>
                      {inv.totalUnits} <span style={{ fontWeight: 400, fontSize: "12px", color: "#64748b" }}>cây</span>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: "#166534" }}>
                      ¥{Number(inv.finalTotalAmount || inv.totalAmount || 0).toLocaleString()}
                      {inv.finalTotalAmount && Number(inv.finalTotalAmount) !== Number(inv.totalAmount) && (
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 400 }}>
                          (Gốc: ¥{Number(inv.totalAmount || 0).toLocaleString()})
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {renderInvoiceStatus(inv, contract)}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div style={{ display: "flex", gap: "6px", justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                        {/* ================= CÁC BUTTON CHUYỂN STAGE ================= */}
                        {inv.status !== "Cancelled" && contract?.status !== "Cancelled" && (
                          <>
                            {/* Luôn cho phép xem chi tiết hóa đơn ở mọi giai đoạn */}
                            <button
                              type="button"
                              className="sc-btn-icon view"
                              onClick={() => {
                                setViewingInvoice(inv);
                                setViewingDocPage(1);
                                setViewDocAll(false);
                              }}
                              title="Xem chi tiết hóa đơn thương mại"
                            >
                              <Eye size={16} />
                            </button>

                            {/* Trước khi nhập kho -> Xác nhận hàng đã đến kho */}
                            {(!inv.status || ["Confirmed", "Active", "Departed", "ArrivedAtPort"].includes(inv.status)) && (
                              <button
                                type="button"
                                className="sbm-btn sbm-btn-sm"
                                style={{
                                  padding: "4px 10px",
                                  fontSize: "12px",
                                  color: "#ffffff",
                                  background: "#059669",
                                  borderColor: "#059669",
                                  fontWeight: 700,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                }}
                                onClick={() => handleUpdateStage(inv, "ContainerAtWarehouse")}
                                title="Xác nhận hàng hóa đã được vận chuyển đến kho công ty"
                              >
                                <Truck size={13} /> Xác nhận hàng đã đến kho
                              </button>
                            )}

                            {/* STAGE 4: Container đã đến kho -> Button Tạo Phiếu Nhập Kho */}
                            {inv.status === "ContainerAtWarehouse" && !hasReceivingRecord(inv) && (
                              <button
                                type="button"
                                className="sbm-btn sbm-btn-sm"
                                style={{
                                  padding: "4px 10px",
                                  fontSize: "12px",
                                  color: "#ffffff",
                                  background: "#16a34a",
                                  borderColor: "#16a34a",
                                  fontWeight: 700,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                  boxShadow: "0 2px 6px rgba(22, 163, 74, 0.35)",
                                }}
                                onClick={() => handleCreateReceivingRecord(inv)}
                                title="Mở biểu mẫu Tạo Phiếu Nhập Kho để kiểm đếm thực nhận"
                              >
                                <FilePlus size={13} /> Tạo Phiếu Nhập Kho
                              </button>
                            )}
                          </>
                        )}

                        {/* Nút HỦY hoặc Badge ĐÃ HỦY */}
                        {inv.status === "Cancelled" || contract?.status === "Cancelled" ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "12px",
                              color: "#991b1b",
                              padding: "4px 8px",
                              background: "#fef2f2",
                              borderRadius: "4px",
                              border: "1px solid #fecaca",
                              fontWeight: 600,
                            }}
                            title="Giao dịch này đã bị hủy"
                          >
                            <Ban size={13} /> Đã hủy
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                            style={{
                              padding: "4px 9px",
                              fontSize: "12px",
                              color: "#dc2626",
                              borderColor: "#fca5a5",
                              background: "#fff5f5",
                              fontWeight: 600,
                            }}
                            onClick={() => setCancellingInvoice(inv)}
                            title="Hủy giao dịch (hủy Invoice và Sales Contract liên kết)"
                          >
                            <Ban size={13} /> Hủy
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 20px",
              borderTop: "1px solid #e2e8f0",
              background: "#ffffff",
            }}
          >
            <span style={{ fontSize: "13px", color: "#64748b" }}>
              Trang {currentPage} / {totalPages} (Tổng số {filteredInvoices.length} Invoice)
            </span>
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft size={14} /> Trước
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`sbm-btn sbm-btn-sm ${p === currentPage ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                  style={{ minWidth: "30px", padding: "4px 8px" }}
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Sau <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= MODAL 1: RECONCILIATION MATRIX (BẢNG ĐỐI CHIẾU THỪA THIẾU NHẦM LẪN) ================= */}
      {reconcileData && (
        <div className="inv-modal-overlay" onClick={() => setReconcileData(null)}>
          <div className="inv-modal-container" style={{ width: "min(1280px, 98vw)", maxWidth: "98vw" }} onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-header">
              <h4>
                <GitCompare size={18} color="#4f46e5" />
                Bảng Đối Chiếu: Invoice [{reconcileData.invoice.invoiceNo}] ⟷ Hợp Đồng [{reconcileData.contract?.contractNo || "HĐ Gốc"}]
              </h4>
              <button
                type="button"
                style={{ background: "none", border: "none", cursor: "pointer" }}
                onClick={() => setReconcileData(null)}
              >
                <X size={18} color="#64748b" />
              </button>
            </div>

            <div className="inv-modal-body">
              {/* Summary Metrics Bar */}
              <div className="inv-rec-summary-bar">
                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Hợp đồng đã ký</span>
                  <span className="inv-rec-metric-val" style={{ color: "#0f172a" }}>
                    {reconcileData.result.summary.contractUnits} <small style={{ fontSize: "12px", fontWeight: 400 }}>cây</small>
                  </span>
                  <small style={{ color: "#64748b" }}>¥{reconcileData.result.summary.contractAmount.toLocaleString()}</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Invoice thực nhận</span>
                  <span className="inv-rec-metric-val" style={{ color: "#4f46e5" }}>
                    {reconcileData.result.summary.invoiceUnits} <small style={{ fontSize: "12px", fontWeight: 400 }}>cây</small>
                  </span>
                  <small style={{ color: "#64748b" }}>¥{reconcileData.result.summary.invoiceAmount.toLocaleString()}</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Khớp hoàn toàn 100%</span>
                  <span className="inv-rec-metric-val" style={{ color: "#166534" }}>
                    {reconcileData.result.summary.matchedCount}
                  </span>
                  <small style={{ color: "#166534" }}>Đúng Serial &amp; Model</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thiếu thông tin</span>
                  <span className="inv-rec-metric-val" style={{ color: "#0284c7" }}>
                    {reconcileData.result.summary.missingInfoCount || 0}
                  </span>
                  <small style={{ color: "#0284c7" }}>Chưa có số Serial</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thiếu hàng</span>
                  <span className="inv-rec-metric-val" style={{ color: "#dc2626" }}>
                    {reconcileData.result.summary.shortageCount}
                  </span>
                  <small style={{ color: "#dc2626" }}>HĐ có, Invoice không</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Thừa hàng</span>
                  <span className="inv-rec-metric-val" style={{ color: "#7c3aed" }}>
                    {reconcileData.result.summary.excessCount}
                  </span>
                  <small style={{ color: "#7c3aed" }}>Invoice có ngoài HĐ</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Nhầm lẫn Serial/Model</span>
                  <span className="inv-rec-metric-val" style={{ color: "#ea580c" }}>
                    {reconcileData.result.summary.mismatchCount}
                  </span>
                  <small style={{ color: "#ea580c" }}>Giao sai số Serial</small>
                </div>

                <div className="inv-rec-metric-item">
                  <span className="inv-rec-metric-label">Sai lệch đơn giá</span>
                  <span className="inv-rec-metric-val" style={{ color: "#b45309" }}>
                    {reconcileData.result.summary.priceMismatchCount}
                  </span>
                  <small style={{ color: "#b45309" }}>
                    {reconcileData.result.summary.amountDiff !== 0
                      ? `${reconcileData.result.summary.amountDiff > 0 ? "+" : ""}¥${reconcileData.result.summary.amountDiff.toLocaleString()}`
                      : "¥0"}
                  </small>
                </div>
              </div>

              {/* Status Banner */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  background: reconcileData.result.summary.status === "MATCHED" ? "#f0fdf4" : "#fffbeb",
                  border: `1px solid ${reconcileData.result.summary.status === "MATCHED" ? "#bbf7d0" : "#fef08a"}`,
                  color: reconcileData.result.summary.status === "MATCHED" ? "#166534" : "#92400e",
                  fontSize: "13px",
                  fontWeight: 600,
                  marginBottom: "16px",
                }}
              >
                {reconcileData.result.summary.status === "MATCHED" ? (
                  <CheckCircle2 size={18} color="#166534" />
                ) : (
                  <AlertTriangle size={18} color="#d97706" />
                )}
                <span>Kết luận đối chiếu: {reconcileData.result.summary.statusText}</span>
              </div>

              {/* Filter Tabs inside Modal */}
              <div className="inv-rec-tabs">
                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "all" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("all");
                    setRecPage(1);
                  }}
                >
                  Tất cả hạng mục
                  <span className="inv-rec-tab-count">{reconcileData.result.rows.length}</span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "matched" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("matched");
                    setRecPage(1);
                  }}
                >
                  <Check size={14} color="#166534" /> Khớp hoàn toàn
                  <span className="inv-rec-tab-count">{reconcileData.result.matchedRows.length}</span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "missing_info" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("missing_info");
                    setRecPage(1);
                  }}
                >
                  <AlertCircle size={14} color="#0284c7" /> Thiếu thông tin
                  <span className="inv-rec-tab-count" style={{ background: "#e0f2fe", color: "#0369a1" }}>
                    {reconcileData.result.missingInfoRows?.length || 0}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "shortage" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("shortage");
                    setRecPage(1);
                  }}
                >
                  <AlertCircle size={14} color="#dc2626" /> Thiếu hàng
                  <span className="inv-rec-tab-count" style={{ background: "#fee2e2", color: "#991b1b" }}>
                    {reconcileData.result.shortageRows.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "excess" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("excess");
                    setRecPage(1);
                  }}
                >
                  <PlusCircle size={14} color="#7c3aed" /> Thừa hàng
                  <span className="inv-rec-tab-count" style={{ background: "#ede9fe", color: "#6d28d9" }}>
                    {reconcileData.result.excessRows.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`inv-rec-tab-btn ${recActiveTab === "mismatch" ? "active" : ""}`}
                  onClick={() => {
                    setRecActiveTab("mismatch");
                    setRecPage(1);
                  }}
                >
                  <HelpCircle size={14} color="#ea580c" /> Nhầm lẫn / Sai lệch
                  <span className="inv-rec-tab-count" style={{ background: "#ffedd5", color: "#9a3412" }}>
                    {reconcileData.result.mismatchRows.length}
                  </span>
                </button>
              </div>

              {/* Color Guide Legend */}
              <div style={{ display: "flex", gap: "16px", alignItems: "center", fontSize: "12px", marginBottom: "10px", flexWrap: "wrap" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#fee2e2", border: "1px solid #ef4444", display: "inline-block" }}></span>
                  <span style={{ color: "#991b1b", fontWeight: 600 }}>Bôi đỏ: Thừa hoặc thiếu hàng</span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#fef3c7", border: "1px solid #f59e0b", display: "inline-block" }}></span>
                  <span style={{ color: "#92400e", fontWeight: 600 }}>Bôi vàng: Sai lệch thông tin (Serial, Model, Đơn giá)</span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#f0f9ff", border: "1px solid #0ea5e9", display: "inline-block" }}></span>
                  <span style={{ color: "#0369a1", fontWeight: 600 }}>Bôi xanh lam: Thiếu thông tin (chưa có Serial)</span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#ffffff", border: "1px solid #22c55e", display: "inline-block" }}></span>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Trắng: Khớp hoàn toàn</span>
                </span>
              </div>

              {/* Reconciliation Comparison Table with 2 Information Columns (A <-> A) */}
              <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "10px", background: "#ffffff" }}>
                <table className="inv-table" style={{ fontSize: "12px", borderCollapse: "separate", borderSpacing: 0, width: "100%" }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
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
                          fontSize: "12.5px",
                          padding: "8px",
                          borderRight: "2px solid #cbd5e1",
                          borderBottom: "1px solid #c7d2fe",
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
                          fontSize: "12.5px",
                          padding: "8px",
                          borderBottom: "1px solid #bbf7d0",
                        }}
                      >
                        🧾 THÔNG TIN COMMERCIAL INVOICE
                      </th>
                    </tr>
                    <tr style={{ background: "#f8fafc" }}>
                      {/* Symmetrical Columns for Contract (A) */}
                      <th style={{ minWidth: "150px", borderRight: "1px solid #e2e8f0", borderBottom: "1px solid #cbd5e1" }}>
                        Model &amp; Chủng Loại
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
                        Model &amp; Chủng Loại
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
                    {paginatedRecRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                          Không có hạng mục nào thuộc tab này.
                        </td>
                      </tr>
                    ) : (
                      paginatedRecRows.map((r, idx) => {
                        const rowIdx = (recPage - 1) * REC_PAGE_SIZE + idx + 1;
                        const isShortage = r.status === "SHORTAGE";
                        const isExcess = r.status === "EXCESS";
                        const isSerialMismatch = r.status === "MISMATCH_SERIAL";
                        const isModelMismatch = r.status === "MISMATCH_MODEL";
                        const isPriceMismatch = r.status === "MISMATCH_PRICE";
                        const isMismatch = isSerialMismatch || isModelMismatch || isPriceMismatch;
                        const isMissingInfo = r.status === "MISSING_INFO";

                        // Rule: Thừa hoặc thiếu thì bôi đỏ, sai thông tin thì bôi vàng, thiếu thông tin bôi xanh lam
                        let rowBg = "#ffffff";
                        let borderLeft = "4px solid transparent";

                        if (isShortage || isExcess) {
                          rowBg = "#fee2e2";
                          borderLeft = "4px solid #ef4444";
                        } else if (isMismatch) {
                          rowBg = "#fef3c7";
                          borderLeft = "4px solid #f59e0b";
                        } else if (isMissingInfo) {
                          rowBg = "#f0f9ff";
                          borderLeft = "4px solid #0ea5e9";
                        } else {
                          rowBg = "#ffffff";
                          borderLeft = "4px solid #22c55e";
                        }

                        return (
                          <tr
                            key={r.key || `rec-inv-row-${rowIdx}`}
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
                              {rowIdx}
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

              {/* Modal Pagination */}
              {totalRecPages > 1 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: "12px",
                    padding: "6px 0",
                  }}
                >
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    Trang {recPage} / {totalRecPages} ({currentRecRows.length} mục)
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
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
        <div className="inv-modal-overlay" onClick={() => setIsImportModalOpen(false)}>
          <div className="inv-modal-container" style={{ maxWidth: "1050px" }} onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-header">
              <h4>
                <Upload size={18} color="#7c3aed" />
                Tiếp Nhận Commercial Invoice &amp; Tự Động Đối Chiếu Với Hợp Đồng
              </h4>
              <button
                type="button"
                style={{ background: "none", border: "none", cursor: "pointer" }}
                onClick={() => setIsImportModalOpen(false)}
              >
                <X size={18} color="#64748b" />
              </button>
            </div>

            <div className="inv-modal-body">
              {/* Target Contract Selector */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                  padding: "14px 18px",
                  background: "#f8fafc",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>HỢP ĐỒNG ĐỐI CHIẾU MỤC TIÊU:</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                    <FileText size={18} color="#4f46e5" />
                    <select
                      className="inv-select"
                      style={{ fontWeight: 700, color: "#1e1b4b" }}
                      value={targetContract?.contractId || ""}
                      onChange={(e) => {
                        const sel = contracts.find((c) => c.contractId === e.target.value);
                        setTargetContract(sel);
                        if (importPreview) {
                          const rec = invoiceService.reconcile(importPreview, sel);
                          setImportReconciliation(rec);
                        }
                      }}
                    >
                      {contracts.map((c) => {
                        const isEligible = ["PaidPhase2", "PaidPhase3_Completed", "PaidPhase3_Shortage_NextBatch", "PaidPhase3_Shortage_Deduct"].includes(c.status);
                        return (
                          <option key={c.contractId} value={c.contractId}>
                            {c.contractNo} — {c.sellerName} ({c.totalUnits} cây đàn) {isEligible ? "— [Đã TT Đợt 2: Hợp lệ]" : "— [Chưa TT Đợt 2]"}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  {targetContract && !["PaidPhase2", "PaidPhase3_Completed", "PaidPhase3_Shortage_NextBatch", "PaidPhase3_Shortage_Deduct"].includes(targetContract.status) && (
                    <div
                      style={{
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                        color: "#b45309",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        marginTop: "10px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <AlertTriangle size={16} color="#d97706" style={{ flexShrink: 0 }} />
                      <span>
                        Hợp đồng <b>{targetContract.contractNo}</b> hiện chưa thanh toán đợt 2. Theo quy định, chỉ sau khi thanh toán đợt 2 mới được tiếp nhận và đối chiếu Commercial Invoice.
                      </span>
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{ background: "#ffffff", borderColor: "#7c3aed", color: "#7c3aed", fontWeight: 600 }}
                    onClick={handleLoadSampleEpcoInvoice}
                    title="Nạp ngay hóa đơn chuẩn từ file EPCO INC. EP-260707"
                  >
                    ⚡ Nạp mẫu chuẩn EPCO (EP-260707)
                  </button>

                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{ background: "#ffffff", borderColor: "#ea580c", color: "#ea580c", fontWeight: 600 }}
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
                  border: isDragging ? "2px dashed #7c3aed" : "2px dashed #cbd5e1",
                  background: isDragging ? "#f5f3ff" : "#faf5ff",
                  borderRadius: "12px",
                  padding: "24px",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  marginBottom: "20px",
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
                  if (files && files.length > 0) handleFileSelected(files[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  accept=".pdf,.xlsx,.xls,.csv,.txt"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFileSelected(e.target.files[0]);
                    }
                  }}
                />
                <Upload size={32} color="#7c3aed" style={{ margin: "0 auto 8px auto", display: "block" }} />
                <strong style={{ color: "#4c1d95", fontSize: "14px" }}>
                  Kéo thả file Commercial Invoice (PDF, Excel, CSV) vào đây hoặc nhấp để chọn file
                </strong>
                <p style={{ margin: "6px 0 0 0", fontSize: "12px", color: "#64748b" }}>
                  Hệ thống hỗ trợ đọc trực tiếp file PDF Hóa đơn gốc của EPCO INC., trích xuất tự động danh sách số Serial, Model, Đơn giá và so khớp tức thì.
                </p>
                {importLoading && (
                  <div style={{ marginTop: "10px", color: "#7c3aed", fontWeight: 600, fontSize: "13px" }}>
                    Đang đọc và phân tích file hóa đơn...
                  </div>
                )}
              </div>

              {/* Instant Reconciliation Preview */}
              {importPreview && importReconciliation && (
                <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", padding: "16px", background: "#ffffff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <FileCheck size={20} color="#166534" />
                      <strong style={{ fontSize: "15px", color: "#0f172a" }}>
                        Kết quả đọc file &amp; Đối chiếu sơ bộ: Invoice [{importPreview.invoiceNo}]
                      </strong>
                    </div>

                    <span
                      className={`inv-badge ${
                        importReconciliation.summary.status === "MATCHED" ? "inv-badge-matched" : "inv-badge-discrepancy"
                      }`}
                    >
                      {importReconciliation.summary.statusText}
                    </span>
                  </div>

                  {/* Comparison Summary KPIs */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                      gap: "10px",
                      background: "#f8fafc",
                      padding: "12px",
                      borderRadius: "8px",
                      marginBottom: "14px",
                    }}
                  >
                    <div>
                      <span style={{ fontSize: "11px", color: "#64748b" }}>TỔNG ĐÀN HĐ</span>
                      <div style={{ fontSize: "17px", fontWeight: 700 }}>{importReconciliation.summary.contractUnits} cây</div>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "#64748b" }}>TỔNG ĐÀN INVOICE</span>
                      <div style={{ fontSize: "17px", fontWeight: 700, color: "#4f46e5" }}>
                        {importReconciliation.summary.invoiceUnits} cây
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "#166534" }}>TRÙNG KHỚP 100%</span>
                      <div style={{ fontSize: "17px", fontWeight: 700, color: "#166534" }}>
                        {importReconciliation.summary.matchedCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "#dc2626" }}>THIẾU HÀNG</span>
                      <div style={{ fontSize: "17px", fontWeight: 700, color: "#dc2626" }}>
                        {importReconciliation.summary.shortageCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "#7c3aed" }}>THỪA HÀNG</span>
                      <div style={{ fontSize: "17px", fontWeight: 700, color: "#7c3aed" }}>
                        {importReconciliation.summary.excessCount}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "#ea580c" }}>NHẦM LẪN SERIAL</span>
                      <div style={{ fontSize: "17px", fontWeight: 700, color: "#ea580c" }}>
                        {importReconciliation.summary.mismatchCount}
                      </div>
                    </div>
                  </div>

                  {/* First 5 Preview Rows */}
                  <div style={{ maxHeight: "200px", overflowY: "auto", border: "1px solid #f1f5f9", borderRadius: "8px" }}>
                    <table className="inv-table" style={{ fontSize: "12px" }}>
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          <th>STT</th>
                          <th>Model</th>
                          <th>Serial No</th>
                          <th>Số Lượng</th>
                          <th>Đơn Giá</th>
                          <th>Trạng Thái Đối Chiếu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importReconciliation.rows.slice(0, 10).map((r, i) => (
                          <tr key={r.key}>
                            <td>{i + 1}</td>
                            <td><b>{r.maker} {r.modelNo}</b></td>
                            <td style={{ fontFamily: "monospace" }}>{r.serialNo || "—"}</td>
                            <td>{r.invoiceQty}</td>
                            <td>¥{Number(r.invoicePrice || 0).toLocaleString()}</td>
                            <td>
                              <span
                                className={`inv-badge ${
                                  r.status === "MATCHED"
                                    ? "inv-badge-matched"
                                    : r.status === "SHORTAGE"
                                    ? "inv-badge-shortage"
                                    : r.status === "EXCESS"
                                    ? "inv-badge-excess"
                                    : "inv-badge-mismatch"
                                }`}
                                style={{ fontSize: "11px", padding: "2px 8px" }}
                              >
                                {r.statusLabel}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importReconciliation.rows.length > 10 && (
                    <div style={{ textAlign: "center", fontSize: "11.5px", color: "#64748b", marginTop: "6px" }}>
                      ... và {importReconciliation.rows.length - 10} hạng mục khác sẽ hiển thị đầy đủ trong Bảng Đối Chiếu sau khi lưu.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="inv-modal-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setIsImportModalOpen(false)}
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                style={{ background: "#7c3aed", borderColor: "#7c3aed" }}
                disabled={!importPreview}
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
          <nav className="workflow-breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={() => setViewingInvoice(null)}>Hóa đơn thương mại</button>
            <ChevronRight size={14} />
            <span>{viewingInvoice.invoiceNo}</span>
          </nav>
          <div className="inv-document-page-shell">
            <div className="inv-document-detail-header">
              <h2>
                <Receipt size={20} color="#7c3aed" />
                Văn Bản Hóa Đơn Thương Mại (Commercial Invoice): {viewingInvoice.invoiceNo}
              </h2>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                  style={{ color: "#7c3aed", borderColor: "#c4b5fd", background: "#faf5ff" }}
                  onClick={() => handleOpenPaymentNote(viewingInvoice)}
                  title="Ghi chú thanh toán"
                >
                  <Receipt size={14} /> Ghi chú thanh toán
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                  onClick={() => handleExportOriginalInvoice(viewingInvoice)}
                  title="Xuất file hóa đơn gốc đã import"
                  disabled={isExportingOriginal}
                >
                  <Download size={14} /> {isExportingOriginal ? "Đang tải..." : "Xuất file"}
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                  onClick={() => setViewingInvoice(null)}
                >
                  <ArrowLeft size={16} /> Quay lại
                </button>
              </div>
            </div>

            <div className="inv-document-detail-body">
              <div className="inv-invoice-detail-content">
                <div className="inv-invoice-detail-summary">
                  <div><span>Số hóa đơn</span><strong>{viewingInvoice.invoiceNo}</strong></div>
                  <div><span>Ngày hóa đơn</span><strong>{viewingInvoice.invoiceDate || "—"}</strong></div>
                  <div><span>Hợp đồng liên kết</span><strong>{viewingInvoice.contractNo || "—"}</strong></div>
                  <div><span>Tổng sản phẩm</span><strong>{viewingInvoice.totalUnits || 0} cây</strong></div>
                  <div><span>Tổng giá trị</span><strong className="inv-invoice-detail-money">¥{Number(viewingInvoice.totalAmount || 0).toLocaleString()}</strong></div>
                </div>

                <div className="inv-invoice-detail-grid">
                  <section className="inv-invoice-detail-card">
                    <h3>Thông tin bên bán</h3>
                    <dl>
                      <div><dt>Tên công ty</dt><dd>{viewingInvoice.sellerName || "EPCO INC."}</dd></div>
                      <div><dt>Địa chỉ</dt><dd>{viewingInvoice.sellerAddress || "—"}</dd></div>
                      <div><dt>Điện thoại</dt><dd>{viewingInvoice.sellerTel || "—"}</dd></div>
                    </dl>
                  </section>
                  <section className="inv-invoice-detail-card">
                    <h3>Thông tin bên mua và vận chuyển</h3>
                    <dl>
                      <div><dt>Bên mua</dt><dd>{viewingInvoice.buyerName || "—"}</dd></div>
                      <div><dt>Tuyến vận chuyển</dt><dd>{viewingInvoice.portOfLoading || "YOKOHAMA"} → {viewingInvoice.portOfDischarge || "CAT LAI"}</dd></div>
                      <div><dt>Ngày giao hàng</dt><dd>{viewingInvoice.shipmentDate || "—"}</dd></div>
                      <div><dt>Thanh toán</dt><dd>{viewingInvoice.termsOfPayment || "—"}</dd></div>
                    </dl>
                  </section>
                </div>

                <div className="inv-invoice-products-heading">
                  <div><h3>Danh sách sản phẩm</h3><span>{docItems.length} sản phẩm</span></div>
                </div>

                {/* Items Table */}
                <table className="inv-doc-items-table">
                  <thead>
                    <tr>
                      <th style={{ width: "35px" }}>NO.</th>
                      <th>USED INSTRUMENT</th>
                      <th>MAKER</th>
                      <th>MODEL NO.</th>
                      <th>SERIAL NO.</th>
                      <th style={{ width: "50px" }}>QUANTITY</th>
                      <th style={{ width: "50px" }}>YEAR</th>
                      <th style={{ width: "50px" }}>ORIGIN</th>
                      <th style={{ width: "85px" }}>PRICE (JP YEN)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedDocItems.map((item, i) => {
                      const itemIdx = viewDocAll ? i + 1 : (viewingDocPage - 1) * DOC_PAGE_SIZE + i + 1;
                      return (
                        <tr key={i}>
                          <td style={{ textAlign: "center" }}>{item.no || itemIdx}</td>
                          <td>{item.usedInstrument}</td>
                          <td>{item.maker}</td>
                          <td>{item.modelNo}</td>
                          <td style={{ fontFamily: "monospace" }}>{item.serialNo || ""}</td>
                          <td style={{ textAlign: "center" }}>{item.quantity}</td>
                          <td style={{ textAlign: "center" }}>{item.year || ""}</td>
                          <td style={{ textAlign: "center" }}>{item.origin || ""}</td>
                          <td style={{ textAlign: "right" }}>¥{Number(item.price || 0).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ fontWeight: 800 }}>
                      <td colSpan={5} style={{ textAlign: "right" }}>
                        TOTAL: {viewingInvoice.containerDetails || "1 x 40ftHQ CONTAINER"}
                      </td>
                      <td style={{ textAlign: "center" }}>{viewingInvoice.totalUnits} UNITS.</td>
                      <td colSpan={2} style={{ textAlign: "right" }}>C.I.F. TOTAL:</td>
                      <td style={{ textAlign: "right", color: "#166534" }}>
                        ¥{Number(viewingInvoice.totalAmount || 0).toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Doc Pagination Controls */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    onClick={() => setViewDocAll(!viewDocAll)}
                  >
                    {viewDocAll ? "Xem phân trang (10 mục/trang)" : `Xem toàn bộ tất cả ${docItems.length} sản phẩm`}
                  </button>

                  {!viewDocAll && totalDocPages > 1 && (
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={viewingDocPage <= 1}
                        onClick={() => setViewingDocPage((p) => p - 1)}
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span style={{ fontSize: "12px", color: "#64748b" }}>
                        Trang {viewingDocPage} / {totalDocPages}
                      </span>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={viewingDocPage >= totalDocPages}
                        onClick={() => setViewingDocPage((p) => p + 1)}
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <section className="inv-invoice-detail-card inv-invoice-bank-card">
                  <h3>Thông tin ngân hàng</h3>
                  <dl>
                    <div><dt>Ngân hàng</dt><dd>{viewingInvoice.bankDetails?.payingBank || "MUFG BANK, LTD."}</dd></div>
                    <div><dt>Chi nhánh</dt><dd>{viewingInvoice.bankDetails?.branch || "SOKA BRANCH"}</dd></div>
                    <div><dt>SWIFT</dt><dd>{viewingInvoice.bankDetails?.swiftCode || "BOTKJPJT"}</dd></div>
                    <div><dt>Số tài khoản</dt><dd>{viewingInvoice.bankDetails?.accountNumber || "291-1496330"}</dd></div>
                    <div><dt>Người thụ hưởng</dt><dd>{viewingInvoice.bankDetails?.beneficiaryName || "EPCO Inc."}</dd></div>
                  </dl>
                </section>
              </div>
            </div>

            <div className="inv-document-detail-footer">
              <div className="workflow-screen-links" aria-label="Liên kết hồ sơ liên quan">
                <button
                  type="button"
                  className="workflow-screen-link"
                  onClick={() => handleOpenContractReconciliation(viewingInvoice)}
                >
                  <ExternalLink size={14} /> Hợp đồng {viewingInvoice.contractNo || "liên kết"} / Đối chiếu hóa đơn
                </button>
                {getReceivingRecord(viewingInvoice) && (
                  <button
                    type="button"
                    className="workflow-screen-link"
                    onClick={() => onOpenReceivingRecord?.(getReceivingRecord(viewingInvoice), viewingInvoice)}
                  >
                    <ExternalLink size={14} /> Phiếu nhập kho {getReceivingRecord(viewingInvoice).receivingCode}
                  </button>
                )}
              </div>

              {viewingInvoice.status === "ContainerAtWarehouse" && !hasReceivingRecord(viewingInvoice) && (
                <button
                  type="button"
                  className="sbm-btn"
                  style={{
                    background: "#16a34a",
                    borderColor: "#16a34a",
                    color: "#fff",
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
                className="sbm-btn sbm-btn-outline"
                onClick={() => setViewingInvoice(null)}
              >
                <ArrowLeft size={16} /> Quay lại danh sách
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 4: GHI CHÚ THANH TOÁN (PAYMENT NOTE) ================= */}
      {paymentNoteModalInvoice && createPortal(
        <div className="inv-modal-overlay inv-payment-note-overlay" onClick={() => setPaymentNoteModalInvoice(null)}>
          <div className="inv-pn-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-header" style={{ padding: "14px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Receipt size={20} color="#7c3aed" />
                <div>
                  <h4 style={{ margin: 0, fontSize: "16px", color: "#0f172a", fontWeight: 700 }}>
                    Biểu Mẫu Ghi Chú Thanh Toán
                  </h4>
                  <small style={{ color: "#64748b" }}>
                    Invoice: <strong style={{ color: "#7c3aed" }}>{paymentNoteModalInvoice.invoiceNo}</strong> • Hợp đồng: <strong>{paymentNoteModalInvoice.contractNo || "EP-260707"}</strong>
                  </small>
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "8px",
                    padding: "5px 12px",
                    fontSize: "12.5px",
                    color: "#166534",
                  }}
                  title="Tỷ giá JPY/VNĐ được cập nhật tự động theo thời gian thực"
                >
                  <span
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: "#22c55e",
                      display: "inline-block",
                      boxShadow: "0 0 0 2px rgba(34, 197, 94, 0.25)",
                    }}
                  />
                  <span>
                    Tỷ giá thời gian thực:{" "}
                    <strong style={{ color: "#15803d" }}>1 JPY ≈ {Number(exchangeRate).toFixed(2)} VNĐ</strong>
                  </span>
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: "2px",
                      color: "#16a34a",
                      display: "flex",
                      alignItems: "center",
                    }}
                    onClick={fetchLiveRate}
                    title="Làm mới tỷ giá thời gian thực"
                  >
                    <RotateCcw
                      size={12}
                      style={{
                        animation: isLoadingRate ? "spin 1s linear infinite" : "none",
                      }}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  className="sbm-btn sc-btn-primary sbm-btn-sm"
                  style={{ background: "#16a34a", borderColor: "#16a34a" }}
                  onClick={handleSavePaymentNote}
                >
                  <Save size={13} /> Lưu Ghi Chú
                </button>

                <button
                  type="button"
                  style={{ background: "none", border: "none", cursor: "pointer", marginLeft: "4px" }}
                  onClick={() => setPaymentNoteModalInvoice(null)}
                >
                  <X size={18} color="#64748b" />
                </button>
              </div>
            </div>

            <div className="inv-pn-table-wrapper">
              {(() => {
                const invoiceGroup = paymentNoteData?.groups?.find((g) => g.id === "invoice");
                const invoiceSubtotal = (invoiceGroup?.items || []).reduce((sum, item) => {
                  const num = parseFloat(String(item.vnd || "").replace(/[^\d]/g, ""));
                  return sum + (isNaN(num) ? 0 : num);
                }, 0);

                const grandTotal = (paymentNoteData?.groups || []).reduce((total, group) => {
                  return total + (group.items || []).reduce((sub, item) => {
                    const num = parseFloat(String(item.vnd || "").replace(/[^\d]/g, ""));
                    return sub + (isNaN(num) ? 0 : num);
                  }, 0);
                }, 0);

                return (
                  <table className="inv-pn-table">
                    <thead>
                      <tr>
                        <th colSpan={6} className="inv-pn-banner">
                          Ghi chú thanh toán
                        </th>
                      </tr>
                      <tr className="inv-pn-header-row">
                        <th colSpan={2} style={{ textAlign: "center" }}>Nội dung</th>
                        <th style={{ width: "150px", textAlign: "center" }}>Yên</th>
                        <th style={{ width: "155px", textAlign: "center" }}>Nguồn</th>
                        <th style={{ width: "185px", textAlign: "center" }}>Quy đổi VNĐ</th>
                        <th style={{ width: "45px", textAlign: "center" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {paymentNoteData.groups.map((group, groupIdx) => {
                        if (!group.items || group.items.length === 0) {
                          return (
                            <tr key={group.id || groupIdx}>
                              <td
                                className="inv-pn-cat-cell"
                                style={{ width: "135px", verticalAlign: "middle", textAlign: "center" }}
                              >
                                <div style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a", marginBottom: "8px" }}>
                                  {group.category}
                                </div>
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                  style={{
                                    padding: "3px 8px",
                                    fontSize: "11.5px",
                                    color: "#0055d4",
                                    borderColor: "#bfdbfe",
                                    background: "#eff6ff",
                                    fontWeight: 600,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                  }}
                                  onClick={() => handleAddRow(groupIdx)}
                                >
                                  <Plus size={12} /> Thêm hàng
                                </button>
                              </td>
                              <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", fontStyle: "italic", padding: "14px" }}>
                                Chưa có dòng nào trong nhóm {group.category}. Nhấn "Thêm hàng" để bắt đầu.
                              </td>
                            </tr>
                          );
                        }

                        return group.items.map((item, itemIdx) => (
                          <tr key={item.id || `${groupIdx}-${itemIdx}`}>
                            {itemIdx === 0 && (
                              <td
                                rowSpan={group.items.length}
                                className="inv-pn-cat-cell"
                                style={{ width: "135px", verticalAlign: "middle", textAlign: "center" }}
                              >
                                <div style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a", marginBottom: "8px" }}>
                                  {group.category}
                                </div>
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                  style={{
                                    padding: "4px 8px",
                                    fontSize: "11.5px",
                                    color: "#0055d4",
                                    borderColor: "#bfdbfe",
                                    background: "#eff6ff",
                                    fontWeight: 600,
                                    borderRadius: "6px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                  }}
                                  onClick={() => handleAddRow(groupIdx)}
                                  title={`Thêm hàng vào nhóm ${group.category}`}
                                >
                                  <Plus size={12} /> Thêm hàng
                                </button>
                              </td>
                            )}

                            <td className="inv-pn-content-cell">
                              <input
                                type="text"
                                className="inv-pn-cell-input"
                                placeholder="Nhập nội dung chi phí..."
                                value={item.content || ""}
                                onChange={(e) => handleContentChange(groupIdx, itemIdx, e.target.value)}
                              />
                            </td>

                            <td className="inv-pn-jpy-cell">
                              <input
                                type="text"
                                className="inv-pn-cell-input"
                                style={{ textAlign: "center" }}
                                placeholder="Nhập số Yên (hoặc cty, Chưa tt...)"
                                value={item.yen || ""}
                                onChange={(e) => handleYenChange(groupIdx, itemIdx, e.target.value)}
                              />
                            </td>

                            <td className="inv-pn-source-cell">
                              <select
                                className="inv-pn-cell-select"
                                value={item.source || ""}
                                onChange={(e) => handleSourceChange(groupIdx, itemIdx, e.target.value)}
                              >
                                <option value="">-- Chọn nguồn --</option>
                                <option value="TK Công Ty">TK Công Ty</option>
                                <option value="Tiền mặt">Tiền mặt</option>
                              </select>
                            </td>

                            <td className="inv-pn-vnd-cell">
                              <input
                                type="text"
                                className="inv-pn-cell-input"
                                style={{ textAlign: "right", fontWeight: 600 }}
                                placeholder="0 ₫"
                                value={item.vnd || ""}
                                onChange={(e) => handleVndChange(groupIdx, itemIdx, e.target.value)}
                              />
                            </td>

                            <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                              <button
                                type="button"
                                className="inv-pn-del-btn"
                                onClick={() => handleDeleteRow(groupIdx, itemIdx)}
                                title="Xóa dòng này"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ));
                      })}

                      {/* Tổng Invoice */}
                      <tr className="inv-pn-summary-row">
                        <td colSpan={2} style={{ fontWeight: 700, paddingLeft: "16px" }}>
                          Tổng Invoice
                        </td>
                        <td></td>
                        <td></td>
                        <td style={{ textAlign: "right", fontWeight: 700, paddingRight: "16px", color: "#166534" }}>
                          {invoiceSubtotal > 0 ? invoiceSubtotal.toLocaleString("vi-VN") + " ₫" : "—"}
                        </td>
                        <td></td>
                      </tr>

                      {/* Tổng tiền thực */}
                      <tr className="inv-pn-summary-row" style={{ background: "#f8fafc" }}>
                        <td colSpan={2} style={{ fontWeight: 800, paddingLeft: "16px", fontSize: "14.5px" }}>
                          Tổng tiền thực
                        </td>
                        <td></td>
                        <td></td>
                        <td style={{ textAlign: "right", fontWeight: 800, paddingRight: "16px", fontSize: "15px", color: "#0055d4" }}>
                          {grandTotal > 0 ? grandTotal.toLocaleString("vi-VN") + " ₫" : "0 ₫"}
                        </td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                );
              })()}
            </div>

            <div
              style={{
                padding: "12px 24px",
                borderTop: "1px solid #e2e8f0",
                background: "#ffffff",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ fontSize: "12px", color: "#64748b" }}>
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
        document.body
      )}
      {/* ================= MODAL XÁC NHẬN HỦY GIAO DỊCH ================= */}
      {cancellingInvoice && (
        <div
          className="inv-modal-overlay"
          onClick={() => !isSubmittingCancel && setCancellingInvoice(null)}
          style={{ background: "transparent", backdropFilter: "none" }}
        >
          <div
            className="inv-modal-container"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "520px",
              height: "auto",
              maxHeight: "90vh",
              borderRadius: "16px",
              boxShadow: "0 25px 60px -15px rgba(0,0,0,0.3), 0 0 0 1px #cbd5e1",
            }}
          >
            <div
              className="inv-modal-header"
              style={{
                background: "#fef2f2",
                borderBottom: "1px solid #fee2e2",
                padding: "16px 20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    background: "#fee2e2",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#dc2626",
                  }}
                >
                  <Ban size={20} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#991b1b" }}>
                    Xác Nhận Hủy Giao Dịch
                  </h4>
                  <div style={{ fontSize: "12px", color: "#b91c1c" }}>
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

            <div className="inv-modal-body" style={{ padding: "20px 24px" }}>
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: "8px",
                  background: "#fff1f2",
                  border: "1px solid #fecdd3",
                  color: "#9f1239",
                  fontSize: "13px",
                  lineHeight: 1.5,
                  marginBottom: "16px",
                  display: "flex",
                  gap: "10px",
                  alignItems: "flex-start",
                }}
              >
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "2px", color: "#e11d48" }} />
                <div>
                  <strong>Cảnh báo quan trọng:</strong> Bạn đang thao tác hủy giao dịch nhập khẩu. Cả hóa đơn thương mại (Invoice) và Hợp đồng mua bán (Sales Contract) liên kết sẽ được chuyển sang trạng thái <strong>"Đã hủy"</strong>.
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  padding: "14px 16px",
                  fontSize: "13px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Số Commercial Invoice:</span>
                  <strong style={{ color: "#0f172a" }}>{cancellingInvoice.invoiceNo}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Số Sales Contract liên kết:</span>
                  <strong style={{ color: "#2563eb" }}>{cancellingInvoice.contractNo || "Chưa gán"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Nhà cung cấp:</span>
                  <span style={{ fontWeight: 600, color: "#334155" }}>{cancellingInvoice.sellerName || "EPCO INC."}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Quy mô hàng hóa:</span>
                  <span style={{ fontWeight: 600, color: "#334155" }}>{cancellingInvoice.totalUnits} cây</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Tổng giá trị:</span>
                  <strong style={{ color: "#166534" }}>¥{Number(cancellingInvoice.totalAmount || 0).toLocaleString()}</strong>
                </div>
              </div>
            </div>

            <div
              className="inv-modal-footer"
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                padding: "14px 20px",
                borderTop: "1px solid #e2e8f0",
                background: "#f8fafc",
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
                  background: "#dc2626",
                  color: "#ffffff",
                  borderColor: "#dc2626",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontWeight: 600,
                }}
                onClick={handleConfirmCancel}
                disabled={isSubmittingCancel}
              >
                <Ban size={15} />
                {isSubmittingCancel ? "Đang xử lý..." : "Xác nhận Hủy Giao Dịch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InvoiceManagement;

