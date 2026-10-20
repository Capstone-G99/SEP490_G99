import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import {
  FileText,
  Upload,
  PlusCircle,
  Download,
  Eye,
  Trash2,
  Edit2,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Search,
  RotateCcw,
  X,
  ArrowRight,
  ClipboardPaste,
  Copy,
  PackageCheck,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Check,
  Ship,
  XCircle,
  AlertTriangle,
  Anchor,
  Receipt,
  GitCompare,
  HelpCircle,
} from "lucide-react";
import { salesContractService } from "../../services/salesContractService";
import { invoiceService, EPCO_INVOICE_INITIAL, generateDemoDiscrepancyInvoice } from "../../services/invoiceService";
import { batchService } from "../../api/supplyService";
import "./SalesContractManagement.css";

export const SALES_CONTRACT_STATUSES = [
  {
    value: "Active",
    label: "Đã ký kết / Hiệu lực",
    shortLabel: "Đã ký kết",
    badgeClass: "sc-badge-active",
  },
  {
    value: "PaidPhase1_InTransit",
    label: "Đã thanh toán đợt 1 & Đang vận chuyển",
    shortLabel: "TT Đợt 1 • Vận chuyển",
    badgeClass: "sc-badge-phase1-transit",
  },
  {
    value: "PortArrived",
    label: "Đã nhập cảng",
    shortLabel: "Đã nhập cảng",
    badgeClass: "sc-badge-port-arrived",
  },
  {
    value: "PaidPhase2",
    label: "Đã thanh toán đợt 2",
    shortLabel: "Đã TT đợt 2",
    badgeClass: "sc-badge-phase2",
  },
  {
    value: "PaidPhase3_Completed",
    label: "Đã thanh toán đợt 3 & Hoàn tất",
    shortLabel: "TT Đợt 3 • Hoàn tất",
    badgeClass: "sc-badge-phase3-completed",
  },
  {
    value: "PaidPhase3_Shortage_NextBatch",
    label: "Đã thanh toán đợt 3 & Thiếu hàng (Bù lô sau)",
    shortLabel: "Thiếu hàng • Bù lô sau",
    badgeClass: "sc-badge-shortage-batch",
  },
  {
    value: "PaidPhase3_Shortage_Deduct",
    label: "Đã thanh toán đợt 3 & Thiếu hàng (Trừ tiền thiếu hàng)",
    shortLabel: "Thiếu hàng • Trừ tiền",
    badgeClass: "sc-badge-shortage-deduct",
  },
  {
    value: "Cancelled",
    label: "Đã hủy",
    shortLabel: "Đã hủy",
    badgeClass: "sc-badge-cancelled",
  },
];

export const isContractPaidPhase2OrLater = (status) => {
  return [
    "PaidPhase2",
    "PaidPhase3_Completed",
    "PaidPhase3_Shortage_NextBatch",
    "PaidPhase3_Shortage_Deduct",
  ].includes(status);
};

export const getStatusMeta = (status) => {
  let normalized = status || "Active";
  if (normalized === "Draft") normalized = "Active";
  else if (normalized === "InTransit" || normalized === "PaidPhase1") normalized = "PaidPhase1_InTransit";
  else if (normalized === "Completed" || normalized === "PaidPhase3") normalized = "PaidPhase3_Completed";
  else if (normalized === "PaidPhase3_Shortage") normalized = "PaidPhase3_Shortage_NextBatch";

  return SALES_CONTRACT_STATUSES.find((s) => s.value === normalized) || {
    value: normalized,
    label: normalized,
    shortLabel: normalized,
    badgeClass: "sc-badge-active",
  };
};

export default function SalesContractManagement({
  suppliers = [],
  warehouses = [],
  brands = [],
  types = [],
  models = [],
  onConvertToBatchSuccess,
  onNavigateToInvoices,
}) {
  const [contracts, setContracts] = useState([]);
  const [invoicesList, setInvoicesList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  const [openStatusDropdownId, setOpenStatusDropdownId] = useState(null);
  const [shortageModalContract, setShortageModalContract] = useState(null);
  const [shortageForm, setShortageForm] = useState({
    resolution: "NextBatch",
    notes: "",
    shortageUnits: "",
    shortageAmount: "",
  });

  // Modal Import & Reconcile Invoice for PortArrived Contract
  const [invoiceModalContract, setInvoiceModalContract] = useState(null);
  const [invoiceModalPreview, setInvoiceModalPreview] = useState(null);
  const [invoiceModalReconcile, setInvoiceModalReconcile] = useState(null);
  const [invoiceModalLoading, setInvoiceModalLoading] = useState(false);
  const [invoiceModalRecTab, setInvoiceModalRecTab] = useState("all");
  const [invoiceModalRecPage, setInvoiceModalRecPage] = useState(1);
  const INVOICE_MODAL_REC_PAGE_SIZE = 10;
  const invoiceModalFileInputRef = useRef(null);

  const invoiceModalFilteredRows = useMemo(() => {
    if (!invoiceModalReconcile) return [];
    if (invoiceModalRecTab === "matched") return invoiceModalReconcile.matchedRows || [];
    if (invoiceModalRecTab === "shortage") return invoiceModalReconcile.shortageRows || [];
    if (invoiceModalRecTab === "excess") return invoiceModalReconcile.excessRows || [];
    if (invoiceModalRecTab === "mismatch") return invoiceModalReconcile.mismatchRows || [];
    return invoiceModalReconcile.rows || [];
  }, [invoiceModalReconcile, invoiceModalRecTab]);

  const totalInvoiceModalRecPages = Math.ceil((invoiceModalFilteredRows?.length || 0) / INVOICE_MODAL_REC_PAGE_SIZE) || 1;

  const paginatedInvoiceModalRows = useMemo(() => {
    const list = invoiceModalFilteredRows || [];
    return list.slice(
      (invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE,
      invoiceModalRecPage * INVOICE_MODAL_REC_PAGE_SIZE
    );
  }, [invoiceModalFilteredRows, invoiceModalRecPage]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".sc-status-droplist-wrapper") && !e.target.closest(".sc-modal-container")) {
        setOpenStatusDropdownId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectStatus = (contract, newStatus, resolution = null) => {
    const meta = getStatusMeta(newStatus);
    salesContractService.updateStatus(contract.contractId, newStatus, {
      shortageResolution: resolution || (newStatus.includes("Deduct") ? "Deduct" : newStatus.includes("NextBatch") ? "NextBatch" : null),
    });
    setOpenStatusDropdownId(null);
    loadContracts();
    notify("success", `Đã cập nhật trạng thái hợp đồng ${contract.contractNo} thành "${meta.label}".`);
  };

  const handleOpenShortageModal = (contract, defaultResolution = "NextBatch") => {
    setOpenStatusDropdownId(null);
    setShortageModalContract(contract);
    setShortageForm({
      resolution: defaultResolution,
      notes: contract.shortageNotes || "",
      shortageUnits: contract.shortageUnits || "",
      shortageAmount: contract.shortageAmount || "",
    });
  };

  const handleSaveShortageModal = () => {
    if (!shortageModalContract) return;
    const newStatus = shortageForm.resolution === "Deduct" ? "PaidPhase3_Shortage_Deduct" : "PaidPhase3_Shortage_NextBatch";
    salesContractService.updateStatus(shortageModalContract.contractId, newStatus, {
      shortageResolution: shortageForm.resolution,
      shortageNotes: shortageForm.notes,
      shortageUnits: shortageForm.shortageUnits,
      shortageAmount: shortageForm.shortageAmount,
    });
    setShortageModalContract(null);
    loadContracts();
    notify("success", `Đã lưu phương án xử lý thiếu hàng (${shortageForm.resolution === "Deduct" ? "Trừ tiền thiếu hàng" : "Bù lô sau"}).`);
  };

  // ================= INVOICE IMPORT & RECONCILIATION (ONLY AFTER PAID PHASE 2) =================
  const handleOpenImportInvoice = (contract) => {
    if (!contract) return;
    if (!isContractPaidPhase2OrLater(contract.status)) {
      notify("error", "Chỉ sau khi thanh toán đợt 2 mới được import Commercial Invoice và đối chiếu sai lệch.");
      return;
    }
    setInvoiceModalContract(contract);
    setInvoiceModalRecTab("all");
    setInvoiceModalRecPage(1);
    const matching = invoiceService.getByContractNo(contract.contractNo);
    if (matching.length > 0) {
      setInvoiceModalPreview(matching[0]);
      const rec = invoiceService.reconcile(matching[0], contract);
      setInvoiceModalReconcile(rec);
    } else {
      if (contract.contractNo?.includes("EP-260707") || contract.sellerName?.includes("EPCO")) {
        const sample = JSON.parse(JSON.stringify(EPCO_INVOICE_INITIAL));
        sample.contractNo = contract.contractNo;
        sample.contractId = contract.contractId;
        setInvoiceModalPreview(sample);
        const rec = invoiceService.reconcile(sample, contract);
        setInvoiceModalReconcile(rec);
      } else {
        const cItems = contract.items || [];
        const invItems = cItems.map((it, idx) => ({
          id: `INV-AUTO-${idx + 1}`,
          model: it.modelNo || it.model || "Unknown",
          type: it.type || "Grand Piano",
          maker: it.maker || "Yamaha",
          serial: it.serialNo || it.serial || `SER-${1000 + idx}`,
          quantity: it.quantity || 1,
          price: it.price || it.unitPrice || 0,
        }));
        const autoInv = {
          invoiceId: `INV-${contract.contractNo || Date.now()}`,
          invoiceNo: `INV-${contract.contractNo || "AUTO"}`,
          contractNo: contract.contractNo,
          contractId: contract.contractId,
          sellerName: contract.sellerName || "Supplier",
          invoiceDate: contract.contractDate || new Date().toISOString().slice(0, 10),
          currency: contract.currency || "JPY",
          totalAmount: contract.totalAmount || invItems.reduce((s, x) => s + (x.price * x.quantity), 0),
          items: invItems,
        };
        setInvoiceModalPreview(autoInv);
        const rec = invoiceService.reconcile(autoInv, contract);
        setInvoiceModalReconcile(rec);
      }
    }
  };

  const handleInvoiceFileSelected = async (file) => {
    if (!file || !invoiceModalContract) return;
    setInvoiceModalLoading(true);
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
      parsed.contractNo = invoiceModalContract.contractNo;
      parsed.contractId = invoiceModalContract.contractId;
      setInvoiceModalPreview(parsed);
      const rec = invoiceService.reconcile(parsed, invoiceModalContract);
      setInvoiceModalReconcile(rec);
      notify("success", `Đã đọc file "${file.name}" và đối chiếu tức thì với Hợp đồng ${invoiceModalContract.contractNo}.`);
    } catch (err) {
      notify("error", "Lỗi đọc file Invoice: " + err.message);
    } finally {
      setInvoiceModalLoading(false);
    }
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

  const handleSaveInvoiceFromModal = () => {
    if (!invoiceModalPreview || !invoiceModalContract) return;
    try {
      const saved = invoiceService.save(invoiceModalPreview);
      if (invoiceModalReconcile?.summary?.status === "DISCREPANCY") {
        salesContractService.updateStatus(invoiceModalContract.contractId, invoiceModalContract.status, {
          shortageNotes: `Đối chiếu Invoice [${saved.invoiceNo}]: ${invoiceModalReconcile.summary.statusText}`,
          shortageUnits: invoiceModalReconcile.summary.shortageCount,
        });
      }
      loadContracts();
      setInvoiceModalContract(null);
      setInvoiceModalPreview(null);
      setInvoiceModalReconcile(null);
      notify("success", `Đã lưu Commercial Invoice số ${saved.invoiceNo} và cập nhật kết quả đối chiếu!`);
    } catch (err) {
      notify("error", "Lỗi lưu Invoice: " + err.message);
    }
  };

  // Main table pagination & expand
  const [contractPage, setContractPage] = useState(1);
  const [expandedContractIds, setExpandedContractIds] = useState({});
  const [contractItemPages, setContractItemPages] = useState({});
  const CONTRACTS_PAGE_SIZE = 10;
  const CONTRACT_ITEMS_PAGE_SIZE = 10;

  // Modals state
  const [selectedContract, setSelectedContract] = useState(null);
  const [isDocViewerOpen, setIsDocViewerOpen] = useState(false);
  const [docPage, setDocPage] = useState(1);
  const [docViewAll, setDocViewAll] = useState(false);
  const DOC_PAGE_SIZE = 10;

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const PREVIEW_PAGE_SIZE = 10;

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editItemsPage, setEditItemsPage] = useState(1);
  const EDIT_PAGE_SIZE = 10;

  const [isPoModalOpen, setIsPoModalOpen] = useState(false);

  // Import state
  const [importMode, setImportMode] = useState("file"); // "file" | "clipboard"
  const [isDragging, setIsDragging] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const fileInputRef = useRef(null);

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

  // Load contracts & invoices from localStorage
  const loadContracts = () => {
    const list = salesContractService.getAll();
    setContracts(list);
    setInvoicesList(invoiceService.getAll());
  };

  useEffect(() => {
    loadContracts();
  }, []);

  const notify = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 5000);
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

      const matchStatus = !statusFilter || c.status === statusFilter;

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

  const toggleExpandContract = (contractId) => {
    setExpandedContractIds((prev) => ({ ...prev, [contractId]: !prev[contractId] }));
  };

  const getContractItemPage = (contractId) => {
    return contractItemPages[contractId] || 1;
  };

  const setContractItemPage = (contractId, page) => {
    setContractItemPages((prev) => ({ ...prev, [contractId]: page }));
  };

  // ================= IMPORT HANDLING =================
  const handleFileSelected = async (file) => {
    if (!file) return;
    setImportLoading(true);
    try {
      let parsed;
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
        parsed = await salesContractService.parsePdf(file);
      } else if (lowerName.endsWith(".json")) {
        const text = await file.text();
        parsed = JSON.parse(text);
      } else if (lowerName.endsWith(".csv") || lowerName.endsWith(".tsv") || lowerName.endsWith(".txt")) {
        const text = await file.text();
        parsed = salesContractService.parseCsv(text, file.name);
      } else {
        // Excel (.xlsx, .xls)
        parsed = await salesContractService.parseExcel(file);
      }
      setImportPreview(parsed);
      notify("success", `Đã đọc thành công file: ${file.name} với ${parsed.items?.length || 0} sản phẩm.`);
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

  const handleParseClipboard = () => {
    if (!pastedText.trim()) return notify("error", "Vui lòng dán nội dung bảng trước.");
    try {
      const parsed = salesContractService.parseClipboardText(pastedText);
      if (!parsed || !parsed.items || parsed.items.length === 0) {
        throw new Error("Không tìm thấy dòng sản phẩm nào trong nội dung dán.");
      }
      setImportPreview(parsed);
      notify("success", `Trích xuất thành công ${parsed.items.length} sản phẩm từ nội dung dán.`);
    } catch (err) {
      notify("error", "Lỗi phân tích văn bản: " + err.message);
    }
  };

  const handleSaveImportedContract = () => {
    if (!importPreview) return;
    try {
      const saved = salesContractService.save(importPreview);
      loadContracts();
      setIsImportModalOpen(false);
      setImportPreview(null);
      setPastedText("");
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
      containerDetails: "1 x 40ftHQ CONTAINER",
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

  const handleSaveManualContract = () => {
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
      const saved = salesContractService.save(editingContract);
      loadContracts();
      setIsManualModalOpen(false);
      setEditingContract(null);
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

  // Delete contract
  const handleDeleteContract = (id, contractNo) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa hợp đồng số "${contractNo}" không?`)) {
      salesContractService.remove(id);
      loadContracts();
      notify("success", `Đã xóa hợp đồng "${contractNo}".`);
    }
  };

  // Reset defaults
  const handleResetDefaults = () => {
    if (window.confirm("Khôi phục danh sách hợp đồng mẫu (gồm hợp đồng EPCO INC. EP-260707)?")) {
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

      // Update contract status to Completed / InTransit
      selectedContract.status = "InTransit";
      salesContractService.save(selectedContract);
      loadContracts();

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

  return (
    <div className="sc-container">
      {/* Alert Message */}
      {message.text && (
        <div className={`sbm-alert ${message.type === "error" ? "sbm-alert-error" : "sbm-alert-success"}`} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px 16px", borderRadius: "10px", background: message.type === "error" ? "#fef2f2" : "#f0fdf4", color: message.type === "error" ? "#991b1b" : "#166534", border: `1px solid ${message.type === "error" ? "#fecaca" : "#bbf7d0"}` }}>
          {message.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Header and Quick Action Bar */}
      <div className="sc-header-bar">
        <div className="sc-header-info">
          <h3>
            <FileText size={22} color="#4f46e5" />
            Quản Lý Hợp Đồng Ngoại Thương (Sales Contract)
          </h3>
          <p>
            Quản lý hợp đồng thương mại quốc tế, tiếp nhận container đàn nhập khẩu, ưu tiên import nhanh từ file Excel/CSV/PDF.
          </p>
        </div>

        <div className="sc-actions-group">
          {/* Main Priority: Import File */}
          <button
            type="button"
            className="sbm-btn sc-btn-primary"
            onClick={() => {
              setImportPreview(null);
              setIsImportModalOpen(true);
            }}
            title="Tải lên file Excel, CSV hoặc JSON hợp đồng ngoại thương"
          >
            <Upload size={16} /> Import File Hợp Đồng
          </button>

          {/* Secondary: Manual Creation */}
          <button
            type="button"
            className="sbm-btn sc-btn-success"
            onClick={handleOpenManualCreate}
            title="Tạo mới và nhập chi tiết hợp đồng thủ công từng dòng"
          >
            <PlusCircle size={16} /> Nhập Thủ Công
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
        <table className="sc-table">
          <thead>
            <tr>
              <th style={{ width: 35, textAlign: "center" }}></th>
              <th style={{ width: 45, textAlign: "center" }}>STT</th>
              <th>Số Hợp Đồng</th>
              <th>Ngày Ký</th>
              <th>Nhà Cung Cấp (Bên Bán)</th>
              <th>Hành Trình (Cảng)</th>
              <th>Container / Quy Cách</th>
              <th style={{ textAlign: "center" }}>Tổng Số Lượng</th>
              <th style={{ textAlign: "right" }}>Tổng Tiền (CIF)</th>
              <th style={{ width: 195, textAlign: "center" }}>Trạng Thái</th>
              <th style={{ textAlign: "right" }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredContracts.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8" }}>
                  <FileText size={36} style={{ margin: "0 auto 8px auto", display: "block", color: "#cbd5e1" }} />
                  Không tìm thấy hợp đồng nào phù hợp. Bạn có thể nhấn <b>"Import File Hợp Đồng"</b> hoặc <b>"Nhập Thủ Công"</b> để thêm mới.
                </td>
              </tr>
            ) : (
              paginatedContracts.map((contract, index) => {
                const globalIndex = (contractPage - 1) * CONTRACTS_PAGE_SIZE + index + 1;
                const isExpanded = Boolean(expandedContractIds[contract.contractId]);
                const itemPage = getContractItemPage(contract.contractId);
                const contractItems = contract.items || [];
                const totalItemPages = Math.ceil(contractItems.length / CONTRACT_ITEMS_PAGE_SIZE) || 1;
                const paginatedItems = contractItems.slice(
                  (itemPage - 1) * CONTRACT_ITEMS_PAGE_SIZE,
                  itemPage * CONTRACT_ITEMS_PAGE_SIZE
                );

                const statusMeta = getStatusMeta(contract.status);
                const currencySymbol = contract.currency === "JPY" ? "¥" : contract.currency === "USD" ? "$" : contract.currency === "EUR" ? "€" : "₫";
                const linkedInvoice = invoicesList.find((i) => i.contractNo === contract.contractNo || i.contractId === contract.contractId);
                const linkedInvoiceRec = linkedInvoice ? invoiceService.reconcile(linkedInvoice, contract) : null;

                return (
                  <Fragment key={contract.contractId}>
                    <tr style={{ position: openStatusDropdownId === contract.contractId ? "relative" : undefined, zIndex: openStatusDropdownId === contract.contractId ? 90 : undefined }}>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="sc-expand-btn"
                          title={isExpanded ? "Thu gọn danh mục đàn" : "Xem nhanh danh mục đàn"}
                          onClick={() => toggleExpandContract(contract.contractId)}
                        >
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                      </td>
                      <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{globalIndex}</td>
                      <td>
                        <b style={{ color: "#4f46e5", fontSize: "14px" }}>{contract.contractNo}</b>
                        {contract.items?.length > 0 && (
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>{contract.items.length} hạng mục</div>
                        )}
                        {/* Chỉ sau khi thanh toán đợt 2 mới hiển thị thông tin invoice & sai lệch */}
                        {isContractPaidPhase2OrLater(contract.status) && linkedInvoice && (
                          <div>
                            <span
                              className={`sc-invoice-linked-tag ${linkedInvoiceRec?.summary?.status === "MATCHED" ? "matched" : "discrepancy"}`}
                              onClick={() => handleOpenImportInvoice(contract)}
                              title="Nhấp để xem bảng đối chiếu chi tiết giữa Commercial Invoice và Sales Contract"
                            >
                              <Receipt size={11} /> {linkedInvoice.invoiceNo} (
                              {linkedInvoiceRec?.summary?.status === "MATCHED" ? (
                                <span style={{ fontWeight: 700 }}>✓ Khớp 100%</span>
                              ) : (
                                <span style={{ fontWeight: 700, color: "#b91c1c" }}>
                                  ⚠️ Sai lệch:{" "}
                                  {[
                                    linkedInvoiceRec?.summary?.shortageCount > 0 && `Thiếu ${linkedInvoiceRec.summary.shortageCount}`,
                                    linkedInvoiceRec?.summary?.excessCount > 0 && `Thừa ${linkedInvoiceRec.summary.excessCount}`,
                                    linkedInvoiceRec?.summary?.mismatchCount > 0 && `Nhầm ${linkedInvoiceRec.summary.mismatchCount}`,
                                    linkedInvoiceRec?.summary?.priceMismatchCount > 0 && `Lệch giá ${linkedInvoiceRec.summary.priceMismatchCount}`,
                                  ].filter(Boolean).join(", ") || "Có lệch"}
                                </span>
                              )}
                              )
                            </span>
                          </div>
                        )}
                        {isContractPaidPhase2OrLater(contract.status) && !linkedInvoice && (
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
                                background: "#f8fafc",
                                color: "#64748b",
                                border: "1px dashed #cbd5e1",
                                cursor: "pointer",
                                marginTop: "3px",
                              }}
                              onClick={() => handleOpenImportInvoice(contract)}
                              title="Đã thanh toán đợt 2: Nhấp để import Commercial Invoice & đối chiếu"
                            >
                              <Receipt size={11} /> Chưa đối chiếu Invoice
                            </span>
                          </div>
                        )}
                      </td>
                      <td>{contract.contractDate}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{contract.sellerName}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{contract.sellerAddress?.slice(0, 35)}...</div>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px" }}>
                          <span style={{ color: "#475569" }}>{contract.portOfLoading || "YOKOHAMA"}</span>
                          <ArrowRight size={13} color="#94a3b8" />
                          <span style={{ fontWeight: 600, color: "#0f172a" }}>{contract.portOfDischarge || "CAT LAI"}</span>
                        </div>
                      </td>
                      <td>{contract.containerDetails || "1 x 40ftHQ CONTAINER"}</td>
                      <td style={{ textAlign: "center", fontWeight: 700, color: "#0f172a" }}>
                        {contract.totalUnits} <span style={{ fontWeight: 400, fontSize: "12px", color: "#64748b" }}>cây</span>
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700, color: "#166534" }}>
                        {currencySymbol}{Number(contract.totalAmount || 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: "center", position: "relative", zIndex: openStatusDropdownId === contract.contractId ? 100 : 1 }}>
                        <div className="sc-status-droplist-wrapper">
                          <button
                            type="button"
                            className={`sc-status-trigger-btn ${statusMeta.badgeClass}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenStatusDropdownId(openStatusDropdownId === contract.contractId ? null : contract.contractId);
                            }}
                            title="Nhấp để thay đổi nhanh trạng thái hợp đồng"
                          >
                            <span className="sc-status-dot" />
                            <span>{statusMeta.shortLabel || statusMeta.label}</span>
                            <ChevronDown
                              size={12}
                              className={`sc-status-arrow ${openStatusDropdownId === contract.contractId ? "open" : ""}`}
                            />
                          </button>

                          {openStatusDropdownId === contract.contractId && (
                            <div
                              className={`sc-status-popover ${index >= 3 && index >= paginatedContracts.length - 2 ? "drop-up" : "drop-down"}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="sc-popover-header">
                                <span>Tiến Độ Hợp Đồng &amp; Thanh Toán</span>
                                <button
                                  type="button"
                                  className="sc-popover-close"
                                  onClick={() => setOpenStatusDropdownId(null)}
                                >
                                  <X size={14} />
                                </button>
                              </div>

                              <div className="sc-popover-body">
                                <div className="sc-popover-group-title">Giai đoạn 1 &amp; 2: Vận chuyển &amp; Ký kết</div>

                                {/* Active */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "Active" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "Active")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#dcfce7", color: "#166534" }}>
                                    <CheckCircle2 size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã ký kết / Hiệu lực</span>
                                      {contract.status === "Active" && <Check size={14} color="#166534" />}
                                    </div>
                                    <span className="sc-item-desc">Hợp đồng đã có chữ ký 2 bên, sẵn sàng giải ngân</span>
                                  </div>
                                </button>

                                {/* PaidPhase1_InTransit */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "PaidPhase1_InTransit" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "PaidPhase1_InTransit")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#e0f2fe", color: "#0284c7" }}>
                                    <Ship size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã thanh toán đợt 1 &amp; Đang vận chuyển</span>
                                      {contract.status === "PaidPhase1_InTransit" && <Check size={14} color="#0284c7" />}
                                    </div>
                                    <span className="sc-item-desc">Đã cọc/thanh toán đợt 1, container đang trên đường biển</span>
                                  </div>
                                </button>

                                {/* PortArrived */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "PortArrived" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "PortArrived")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#ccfbf1", color: "#0f766e" }}>
                                    <Anchor size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã nhập cảng</span>
                                      {contract.status === "PortArrived" && <Check size={14} color="#0f766e" />}
                                    </div>
                                    <span className="sc-item-desc">Container đã cập cảng đích, sẵn sàng thông quan &amp; tiếp nhận</span>
                                  </div>
                                </button>

                                {/* PaidPhase2 */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "PaidPhase2" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "PaidPhase2")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#ede9fe", color: "#6d28d9" }}>
                                    <PackageCheck size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã thanh toán đợt 2</span>
                                      {contract.status === "PaidPhase2" && <Check size={14} color="#6d28d9" />}
                                    </div>
                                    <span className="sc-item-desc">Đã thanh toán đợt 2, sẵn sàng tiếp nhận Commercial Invoice &amp; đối chiếu</span>
                                  </div>
                                </button>

                                {contract.status === "PaidPhase2" && (
                                  <div style={{ padding: "6px 12px 10px 12px", background: "#f5f3ff", borderTop: "1px dashed #c4b5fd", margin: "4px 0", borderRadius: "0 0 8px 8px" }}>
                                    <button
                                      type="button"
                                      className="sbm-btn sbm-btn-sm"
                                      style={{ width: "100%", background: "#6d28d9", color: "#ffffff", border: "none", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "6px 10px", borderRadius: "6px", cursor: "pointer" }}
                                      onClick={() => {
                                        setOpenStatusDropdownId(null);
                                        handleOpenImportInvoice(contract);
                                      }}
                                    >
                                      <Receipt size={14} /> Import Commercial Invoice &amp; Đối chiếu
                                    </button>
                                  </div>
                                )}

                                <div className="sc-popover-group-title">Giai đoạn 3: Nghiệm thu &amp; Nhận kho</div>

                                {/* PaidPhase3_Completed */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "PaidPhase3_Completed" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "PaidPhase3_Completed")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#d1fae5", color: "#047857" }}>
                                    <CheckCircle2 size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã thanh toán đợt 3 &amp; Hoàn tất</span>
                                      {contract.status === "PaidPhase3_Completed" && <Check size={14} color="#047857" />}
                                    </div>
                                    <span className="sc-item-desc">Đã thanh toán đủ đợt 3, kiểm đếm đủ 100% hàng</span>
                                  </div>
                                </button>

                                {/* Shortage Card with the 2 choices */}
                                <div className="sc-popover-shortage-card">
                                  <div className="sc-shortage-card-title">
                                    <AlertCircle size={15} color="#d97706" />
                                    <span>Đã thanh toán đợt 3 &amp; Thiếu hàng</span>
                                  </div>
                                  <p className="sc-shortage-card-desc">Chọn 1 trong 2 phương án giải quyết:</p>

                                  <div className="sc-shortage-options">
                                    {/* Option A: Bù lô sau */}
                                    <button
                                      type="button"
                                      className={`sc-shortage-btn ${contract.status === "PaidPhase3_Shortage_NextBatch" ? "active" : ""}`}
                                      onClick={() => handleSelectStatus(contract, "PaidPhase3_Shortage_NextBatch", "NextBatch")}
                                    >
                                      <span className="sc-shortage-btn-icon">📦</span>
                                      <div style={{ flex: 1 }}>
                                        <strong>Bù Lô Sau</strong>
                                        <small>Bù số lượng thiếu vào lô hàng kế tiếp</small>
                                      </div>
                                      {contract.status === "PaidPhase3_Shortage_NextBatch" && <Check size={14} color="#d97706" />}
                                    </button>

                                    {/* Option B: Trừ tiền thiếu hàng */}
                                    <button
                                      type="button"
                                      className={`sc-shortage-btn ${contract.status === "PaidPhase3_Shortage_Deduct" ? "active" : ""}`}
                                      onClick={() => handleSelectStatus(contract, "PaidPhase3_Shortage_Deduct", "Deduct")}
                                    >
                                      <span className="sc-shortage-btn-icon">💵</span>
                                      <div style={{ flex: 1 }}>
                                        <strong>Trừ Tiền Thiếu Hàng</strong>
                                        <small>Khấu trừ công nợ / hoàn tiền hàng thiếu</small>
                                      </div>
                                      {contract.status === "PaidPhase3_Shortage_Deduct" && <Check size={14} color="#b91c1c" />}
                                    </button>
                                  </div>

                                  <div style={{ marginTop: "8px", textAlign: "right" }}>
                                    <button
                                      type="button"
                                      style={{ background: "none", border: "none", color: "#b45309", fontSize: "11px", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
                                      onClick={() => handleOpenShortageModal(contract, contract.status === "PaidPhase3_Shortage_Deduct" ? "Deduct" : "NextBatch")}
                                    >
                                      Chi tiết biên bản thiếu hàng...
                                    </button>
                                  </div>
                                </div>

                                <div className="sc-popover-divider" />

                                {/* Cancelled */}
                                <button
                                  type="button"
                                  className={`sc-popover-item ${contract.status === "Cancelled" ? "active" : ""}`}
                                  onClick={() => handleSelectStatus(contract, "Cancelled")}
                                >
                                  <div className="sc-item-icon" style={{ background: "#fee2e2", color: "#b91c1c" }}>
                                    <XCircle size={16} />
                                  </div>
                                  <div className="sc-item-text">
                                    <div className="sc-item-title">
                                      <span>Đã hủy</span>
                                      {contract.status === "Cancelled" && <Check size={14} color="#b91c1c" />}
                                    </div>
                                    <span className="sc-item-desc">Hủy bỏ hợp đồng</span>
                                  </div>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="sc-actions-cell">
                          {/* Chỉ sau khi thanh toán đợt 2 mới được import invoice */}
                          {isContractPaidPhase2OrLater(contract.status) && (
                            <button
                              type="button"
                              className="sc-btn-import-inv"
                              style={{
                                background: linkedInvoice
                                  ? "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)"
                                  : "linear-gradient(135deg, #0d9488 0%, #0f766e 100%)",
                                borderColor: linkedInvoice ? "#4338ca" : "#0f766e",
                              }}
                              title={
                                linkedInvoice
                                  ? "Xem đối chiếu Commercial Invoice với Sales Contract"
                                  : "Đã thanh toán đợt 2: Tiếp nhận Commercial Invoice từ NCC và đối chiếu thừa/thiếu"
                              }
                              onClick={() => handleOpenImportInvoice(contract)}
                            >
                              <Receipt size={14} /> {linkedInvoice ? "Đối chiếu Invoice" : "Import Invoice"}
                            </button>
                          )}

                          {/* View document (like PDF) */}
                          <button
                            type="button"
                            className="sc-btn-icon view"
                            title="Xem Hợp Đồng Gốc (Chuẩn PDF / In)"
                            onClick={() => {
                              setSelectedContract(contract);
                              setDocPage(1);
                              setDocViewAll(false);
                              setIsDocViewerOpen(true);
                            }}
                          >
                            <Eye size={16} />
                          </button>

                          {/* Export Excel */}
                          <button
                            type="button"
                            className="sc-btn-icon"
                            title="Xuất file Excel hợp đồng"
                            onClick={() => salesContractService.exportToExcel(contract)}
                          >
                            <FileSpreadsheet size={16} />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            className="sc-btn-icon"
                            title="Chỉnh sửa hợp đồng"
                            onClick={() => handleOpenManualEdit(contract)}
                          >
                            <Edit2 size={16} />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            className="sc-btn-icon delete"
                            title="Xóa hợp đồng"
                            onClick={() => handleDeleteContract(contract.contractId, contract.contractNo)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* EXPANDED INLINE ITEMS TABLE */}
                    {isExpanded && (
                      <tr className="sc-expanded-row">
                        <td colSpan={11} style={{ padding: 0 }}>
                          <div className="sc-expanded-content">
                            {/* Hiển thị sai lệch giữa invoice và sales contract: CHỈ sau khi thanh toán đợt 2 */}
                            {isContractPaidPhase2OrLater(contract.status) && linkedInvoice && (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  flexWrap: "wrap",
                                  gap: "10px",
                                  padding: "10px 14px",
                                  marginBottom: "12px",
                                  borderRadius: "8px",
                                  border:
                                    linkedInvoiceRec?.summary?.status === "MATCHED"
                                      ? "1px solid #bbf7d0"
                                      : "1px solid #fed7aa",
                                  background:
                                    linkedInvoiceRec?.summary?.status === "MATCHED"
                                      ? "#f0fdf4"
                                      : "#fff7ed",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  {linkedInvoiceRec?.summary?.status === "MATCHED" ? (
                                    <CheckCircle2 size={18} color="#16a34a" />
                                  ) : (
                                    <AlertTriangle size={18} color="#ea580c" />
                                  )}
                                  <div>
                                    <strong
                                      style={{
                                        fontSize: "13px",
                                        color:
                                          linkedInvoiceRec?.summary?.status === "MATCHED"
                                            ? "#166534"
                                            : "#9a3412",
                                      }}
                                    >
                                      Đối Chiếu Commercial Invoice [{linkedInvoice.invoiceNo}]:{" "}
                                      {linkedInvoiceRec?.summary?.statusText}
                                    </strong>
                                    <div style={{ fontSize: "11.5px", color: "#64748b", marginTop: "2px" }}>
                                      Hợp đồng: {linkedInvoiceRec?.summary?.contractUnits} cây (
                                      {currencySymbol}
                                      {Number(linkedInvoiceRec?.summary?.contractAmount || 0).toLocaleString()})
                                      {" ➔ "}Invoice: {linkedInvoiceRec?.summary?.invoiceUnits} cây (
                                      {currencySymbol}
                                      {Number(linkedInvoiceRec?.summary?.invoiceAmount || 0).toLocaleString()})
                                      {linkedInvoiceRec?.summary?.shortageCount > 0 && (
                                        <b style={{ color: "#dc2626", marginLeft: "8px" }}>
                                          • Thiếu {linkedInvoiceRec.summary.shortageCount} cây
                                        </b>
                                      )}
                                      {linkedInvoiceRec?.summary?.excessCount > 0 && (
                                        <b style={{ color: "#7c3aed", marginLeft: "8px" }}>
                                          • Thừa {linkedInvoiceRec.summary.excessCount} cây
                                        </b>
                                      )}
                                      {linkedInvoiceRec?.summary?.mismatchCount > 0 && (
                                        <b style={{ color: "#ea580c", marginLeft: "8px" }}>
                                          • Nhầm {linkedInvoiceRec.summary.mismatchCount} serial
                                        </b>
                                      )}
                                      {linkedInvoiceRec?.summary?.priceMismatchCount > 0 && (
                                        <b style={{ color: "#d97706", marginLeft: "8px" }}>
                                          • Lệch giá {linkedInvoiceRec.summary.priceMismatchCount} dòng
                                        </b>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-sm"
                                  style={{
                                    background: "#ffffff",
                                    border: "1px solid #cbd5e1",
                                    color: "#334155",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                  }}
                                  onClick={() => handleOpenImportInvoice(contract)}
                                >
                                  <Receipt size={13} /> Xem Bảng Đối Chiếu Chi Tiết
                                </button>
                              </div>
                            )}

                            {isContractPaidPhase2OrLater(contract.status) && !linkedInvoice && (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  flexWrap: "wrap",
                                  gap: "10px",
                                  padding: "9px 14px",
                                  marginBottom: "12px",
                                  borderRadius: "8px",
                                  border: "1px dashed #c4b5fd",
                                  background: "#f5f3ff",
                                }}
                              >
                                <div style={{ fontSize: "12.5px", color: "#6d28d9" }}>
                                  💡 <b>Đã thanh toán đợt 2:</b> Hợp đồng này chưa có Commercial Invoice đi kèm. Nhấn nút để tải lên hóa đơn thương mại từ NCC và chạy đối soát tự động.
                                </div>
                                <button
                                  type="button"
                                  className="sbm-btn sbm-btn-sm"
                                  style={{ background: "#6d28d9", color: "#ffffff", border: "none", fontSize: "12px" }}
                                  onClick={() => handleOpenImportInvoice(contract)}
                                >
                                  <Receipt size={13} /> Import Commercial Invoice
                                </button>
                              </div>
                            )}

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                              <h5 style={{ margin: 0, fontSize: "14px", color: "#1e293b", display: "flex", alignItems: "center", gap: "8px" }}>
                                <PackageCheck size={16} color="#4f46e5" />
                                Danh mục sản phẩm hợp đồng {contract.contractNo} ({contractItems.length} sản phẩm)
                              </h5>
                              <span style={{ fontSize: "12px", color: "#64748b" }}>
                                Đang xem trang {itemPage} / {totalItemPages} (10 sản phẩm / trang)
                              </span>
                            </div>

                            <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px", background: "#ffffff" }}>
                              <table className="sc-table" style={{ fontSize: "12px", margin: 0 }}>
                                <thead>
                                  <tr style={{ background: "#f8fafc" }}>
                                    <th style={{ width: 40, textAlign: "center" }}>STT</th>
                                    <th style={{ textAlign: "center", width: 110 }}>Đàn cũ / Đàn mới</th>
                                    <th>Loại Nhạc Cụ</th>
                                    <th>Hãng (Maker)</th>
                                    <th>Model No.</th>
                                    <th>Serial No.</th>
                                    <th style={{ textAlign: "center", width: 50 }}>SL</th>
                                    <th style={{ textAlign: "center", width: 65 }}>Năm SX</th>
                                    <th style={{ textAlign: "center", width: 65 }}>Xuất Xứ</th>
                                    <th style={{ textAlign: "right" }}>Đơn Giá ({contract.currency})</th>
                                    <th style={{ textAlign: "right" }}>Thành Tiền</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {paginatedItems.map((item, itIdx) => {
                                    const actualNum = (itemPage - 1) * CONTRACT_ITEMS_PAGE_SIZE + itIdx + 1;
                                    const isNew = item.condition === "New";
                                    return (
                                      <tr key={itIdx}>
                                        <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualNum}</td>
                                        <td style={{ textAlign: "center" }}>
                                          <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                            {isNew ? "Đàn mới" : "Đàn cũ"}
                                          </span>
                                        </td>
                                        <td>{item.usedInstrument}</td>
                                        <td><b>{item.maker || "—"}</b></td>
                                        <td>{item.modelNo || "—"}</td>
                                        <td style={{ fontFamily: "monospace" }}>{item.serialNo || "—"}</td>
                                        <td style={{ textAlign: "center" }}>{item.quantity}</td>
                                        <td style={{ textAlign: "center" }}>{item.year || "—"}</td>
                                        <td style={{ textAlign: "center" }}>{item.origin || "—"}</td>
                                        <td style={{ textAlign: "right", fontWeight: 600 }}>{item.price?.toLocaleString()}</td>
                                        <td style={{ textAlign: "right", fontWeight: 700, color: "#166534" }}>{(item.quantity * item.price)?.toLocaleString()}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Pagination 10 for Expanded Items */}
                            {totalItemPages > 1 && (
                              <div className="sc-pagination" style={{ padding: "8px 12px", background: "#f8fafc" }}>
                                <div className="sc-pagination-info">
                                  Hiển thị <b>{(itemPage - 1) * CONTRACT_ITEMS_PAGE_SIZE + 1} - {Math.min(itemPage * CONTRACT_ITEMS_PAGE_SIZE, contractItems.length)}</b> trên tổng số <b>{contractItems.length}</b> sản phẩm
                                </div>
                                <div className="sc-pagination-controls">
                                  <button
                                    type="button"
                                    className="sc-page-btn"
                                    disabled={itemPage <= 1}
                                    onClick={() => setContractItemPage(contract.contractId, itemPage - 1)}
                                  >
                                    Trước
                                  </button>
                                  {Array.from({ length: totalItemPages }, (_, p) => p + 1).map((pg) => (
                                    <button
                                      type="button"
                                      key={pg}
                                      className={`sc-page-btn ${pg === itemPage ? "active" : ""}`}
                                      onClick={() => setContractItemPage(contract.contractId, pg)}
                                    >
                                      {pg}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    className="sc-page-btn"
                                    disabled={itemPage >= totalItemPages}
                                    onClick={() => setContractItemPage(contract.contractId, itemPage + 1)}
                                  >
                                    Sau
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>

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
      {isImportModalOpen && (
        <div className="sc-modal-backdrop" onClick={() => !importLoading && setIsImportModalOpen(false)}>
          <div className="sc-modal-container" onClick={(e) => e.stopPropagation()}>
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
              {/* Mode switch */}
              <div className="sc-import-modes">
                <button
                  type="button"
                  className={`sc-mode-btn ${importMode === "file" ? "active" : ""}`}
                  onClick={() => setImportMode("file")}
                >
                  <FileSpreadsheet size={16} /> Tải Lên File (PDF / Excel / CSV / JSON)
                </button>
                <button
                  type="button"
                  className={`sc-mode-btn ${importMode === "clipboard" ? "active" : ""}`}
                  onClick={() => setImportMode("clipboard")}
                >
                  <ClipboardPaste size={16} /> Dán Dữ Liệu Bảng (Clipboard / Text)
                </button>
              </div>

              {!importPreview ? (
                <>
                  {importMode === "file" ? (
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
                        <span style={{ fontSize: "12px", color: "#6366f1", background: "#eef2ff", padding: "4px 12px", borderRadius: "20px" }}>
                          Tự động nhận diện STT, Tên nhạc cụ, Hãng sản xuất, Model, Serial, Năm SX, Đơn giá...
                        </span>
                      </div>

                      <div style={{ marginTop: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "13px", color: "#64748b" }}>
                          Chưa có file mẫu? Tải mẫu Excel để nhập nhanh:
                        </span>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          onClick={() => salesContractService.downloadBlankTemplate()}
                        >
                          <Download size={14} /> Tải file mẫu Excel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p style={{ margin: "0 0 8px 0", fontSize: "13px", color: "#64748b" }}>
                        Sao chép và dán trực tiếp dữ liệu bảng từ file PDF, bảng tính Excel, hoặc kết quả nhận diện OCR vào khung dưới đây:
                      </p>
                      <textarea
                        rows={10}
                        style={{ width: "100%", padding: "12px", border: "1px solid #cbd5e1", borderRadius: "10px", fontSize: "12px", fontFamily: "monospace" }}
                        placeholder={`Dán bảng dữ liệu, ví dụ:
NO. USED INSTRUMENT MAKER MODEL NO. SERIAL NO. QUANTITY YEAR ORIGIN PRICE
1 UPRIGHT PIANO DIAPASON 132SW 90892 1 JPN ¥7,000
2 UPRIGHT PIANO ETERNA 10 28426 1 JPN ¥7,000
...`}
                        value={pastedText}
                        onChange={(e) => setPastedText(e.target.value)}
                      />
                      <div style={{ marginTop: "10px", textAlign: "right" }}>
                        <button
                          type="button"
                          className="sbm-btn sc-btn-primary"
                          onClick={handleParseClipboard}
                        >
                          <CheckCircle2 size={16} /> Phân Tích Dữ Liệu Dán
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Preview Extracted Contract */
                <div>
                  <div style={{ background: "#f8fafc", padding: "14px 18px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <h4 style={{ margin: 0, color: "#0f172a", fontSize: "15px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <CheckCircle2 size={18} color="#16a34a" /> Xem Trước Dữ Liệu Trích Xuất
                      </h4>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        onClick={() => setImportPreview(null)}
                      >
                        Chọn file khác
                      </button>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", fontSize: "13px" }}>
                      <div><b>Số HĐ:</b> <span style={{ color: "#4f46e5" }}>{importPreview.contractNo}</span></div>
                      <div><b>Ngày ký:</b> {importPreview.contractDate}</div>
                      <div><b>Bên bán (NCC):</b> {importPreview.sellerName}</div>
                      <div><b>Bên mua:</b> {importPreview.buyerName?.slice(0, 30)}...</div>
                      <div><b>Hành trình cảng:</b> {importPreview.portOfLoading} → {importPreview.portOfDischarge}</div>
                      <div><b>Tổng số sản phẩm:</b> <span style={{ color: "#166534", fontWeight: 700 }}>{importPreview.items?.length || 0} dòng ({importPreview.totalUnits} cây)</span></div>
                      <div><b>Tổng giá trị CIF:</b> <span style={{ color: "#166534", fontWeight: 700 }}>{importPreview.currency === "JPY" ? "¥" : "$"}{importPreview.totalAmount?.toLocaleString()}</span></div>
                    </div>
                  </div>

                  {/* Items Preview Table */}
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
                    <div style={{ maxHeight: "380px", overflowY: "auto" }}>
                      <table className="sc-table" style={{ fontSize: "12px" }}>
                        <thead>
                          <tr>
                            <th style={{ width: 40, textAlign: "center" }}>STT</th>
                            <th style={{ textAlign: "center", width: 100 }}>Đàn cũ / Đàn mới</th>
                            <th>Loại Đàn</th>
                            <th>Hãng (Maker)</th>
                            <th>Model</th>
                            <th>Serial No</th>
                            <th style={{ textAlign: "center", width: 50 }}>SL</th>
                            <th style={{ textAlign: "center", width: 65 }}>Năm</th>
                            <th style={{ textAlign: "center", width: 65 }}>Xuất Xứ</th>
                            <th style={{ textAlign: "right" }}>Đơn Giá ({importPreview.currency})</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const pItems = importPreview.items || [];
                            const pPaginated = pItems.slice((previewPage - 1) * PREVIEW_PAGE_SIZE, previewPage * PREVIEW_PAGE_SIZE);
                            return pPaginated.map((it, idx) => {
                              const actualIdx = (previewPage - 1) * PREVIEW_PAGE_SIZE + idx + 1;
                              const isNew = it.condition === "New";
                              return (
                                <tr key={idx}>
                                  <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b" }}>{actualIdx}</td>
                                  <td style={{ textAlign: "center" }}>
                                    <span className={`sc-badge ${isNew ? "sc-badge-new" : "sc-badge-used"}`} style={{ fontSize: "11px", padding: "2px 8px" }}>
                                      {isNew ? "Đàn mới" : "Đàn cũ"}
                                    </span>
                                  </td>
                                  <td>{it.usedInstrument}</td>
                                  <td><b>{it.maker}</b></td>
                                  <td>{it.modelNo}</td>
                                  <td style={{ fontFamily: "monospace" }}>{it.serialNo || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.quantity}</td>
                                  <td style={{ textAlign: "center" }}>{it.year || "—"}</td>
                                  <td style={{ textAlign: "center" }}>{it.origin || "—"}</td>
                                  <td style={{ textAlign: "right", fontWeight: 600 }}>{it.price?.toLocaleString()}</td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination 10 for Import Preview */}
                    {Math.ceil((importPreview.items?.length || 0) / PREVIEW_PAGE_SIZE) > 1 && (
                      <div className="sc-pagination" style={{ borderTop: "1px solid #e2e8f0" }}>
                        <div className="sc-pagination-info">
                          Hiển thị <b>{(previewPage - 1) * PREVIEW_PAGE_SIZE + 1} - {Math.min(previewPage * PREVIEW_PAGE_SIZE, importPreview.items.length)}</b> trên tổng số <b>{importPreview.items.length}</b> sản phẩm (Trang {previewPage}/{Math.ceil(importPreview.items.length / PREVIEW_PAGE_SIZE)})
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
                          {Array.from({ length: Math.ceil(importPreview.items.length / PREVIEW_PAGE_SIZE) }, (_, i) => i + 1).map((pg) => (
                            <button
                              type="button"
                              key={pg}
                              className={`sc-page-btn ${pg === previewPage ? "active" : ""}`}
                              onClick={() => setPreviewPage(pg)}
                            >
                              {pg}
                            </button>
                          ))}
                          <button
                            type="button"
                            className="sc-page-btn"
                            disabled={previewPage >= Math.ceil(importPreview.items.length / PREVIEW_PAGE_SIZE)}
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
                  <CheckCircle2 size={16} /> Xác Nhận Lưu Hợp Đồng ({importPreview.items?.length || 0} sản phẩm)
                </button>
              )}
            </div>
          </div>
        </div>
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
                    value={editingContract.status || "Active"}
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
                  <label>Quy Cách Container</label>
                  <input
                    type="text"
                    value={editingContract.containerDetails}
                    onChange={(e) => setEditingContract({ ...editingContract, containerDetails: e.target.value })}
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

      {/* ================= MODAL 3: XEM & IN HỢP ĐỒNG GỐC (DOCUMENT VIEWER) ================= */}
      {isDocViewerOpen && selectedContract && (
        <div className="sc-modal-backdrop" onClick={() => setIsDocViewerOpen(false)}>
          <div className="sc-modal-container" style={{ maxWidth: 960 }} onClick={(e) => e.stopPropagation()}>
            <div className="sc-modal-header">
              <h2 style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <FileText size={20} color="#4f46e5" />
                <span>Văn Bản Hợp Đồng Ngoại Thương: {selectedContract.contractNo}</span>
                <span className={`sc-badge ${getStatusMeta(selectedContract.status).badgeClass}`} style={{ fontSize: "11px", fontWeight: 700 }}>
                  {getStatusMeta(selectedContract.status).label}
                </span>
              </h2>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={15} /> In / Xuất PDF
                </button>
                <button
                  type="button"
                  className="sbm-btn sc-btn-primary sbm-btn-sm"
                  onClick={() => salesContractService.exportToExcel(selectedContract)}
                >
                  <FileSpreadsheet size={15} /> Xuất Excel
                </button>
                <button
                  type="button"
                  className="sc-modal-close"
                  onClick={() => setIsDocViewerOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="sc-modal-body" style={{ background: "#e2e8f0", padding: "24px" }}>
              {/* Document Printable View */}
              <div className="sc-doc-page">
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
                    {(() => {
                      const dItems = selectedContract.items || [];
                      const dPaginated = docViewAll
                        ? dItems
                        : dItems.slice((docPage - 1) * DOC_PAGE_SIZE, docPage * DOC_PAGE_SIZE);

                      return dPaginated.map((it, localIdx) => {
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
                      });
                    })()}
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
                {Math.ceil((selectedContract.items?.length || 0) / DOC_PAGE_SIZE) > 1 && (
                  <div className="sc-pagination" style={{ margin: "12px 0 16px 0", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                    <div className="sc-pagination-info">
                      {docViewAll ? (
                        <span>Đang hiển thị <b>tất cả {(selectedContract.items || []).length}</b> sản phẩm</span>
                      ) : (
                        <span>
                          Hiển thị <b>{(docPage - 1) * DOC_PAGE_SIZE + 1} - {Math.min(docPage * DOC_PAGE_SIZE, (selectedContract.items || []).length)}</b> trên tổng số <b>{(selectedContract.items || []).length}</b> sản phẩm (Trang {docPage}/{Math.ceil((selectedContract.items || []).length / DOC_PAGE_SIZE)})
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
                      {!docViewAll && Array.from({ length: Math.ceil((selectedContract.items || []).length / DOC_PAGE_SIZE) }, (_, i) => i + 1).map((pg) => (
                        <button
                          type="button"
                          key={pg}
                          className={`sc-page-btn ${pg === docPage ? "active" : ""}`}
                          onClick={() => setDocPage(pg)}
                        >
                          {pg}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="sc-page-btn"
                        disabled={docPage >= Math.ceil((selectedContract.items || []).length / DOC_PAGE_SIZE) || docViewAll}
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
                        {docViewAll ? "Phân trang (10 dòng/trang)" : "Xem tất cả 99 dòng"}
                      </button>
                    </div>
                  </div>
                )}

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

            <div className="sc-modal-footer">
              {isContractPaidPhase2OrLater(selectedContract.status) && (
                <button
                  type="button"
                  className="sbm-btn sc-btn-primary"
                  style={{ background: "#6d28d9", borderColor: "#6d28d9" }}
                  onClick={() => {
                    const c = selectedContract;
                    setIsDocViewerOpen(false);
                    handleOpenImportInvoice(c);
                  }}
                >
                  <Receipt size={16} /> Tiếp Nhận Commercial Invoice &amp; Đối Chiếu
                </button>
              )}
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setIsDocViewerOpen(false)}
              >
                Đóng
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
        <div className="inv-modal-overlay" onClick={() => setInvoiceModalContract(null)}>
          <div className="inv-modal-container" style={{ maxWidth: "1100px" }} onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-header">
              <h4>
                <Receipt size={20} color="#6d28d9" />
                Đối Chiếu Commercial Invoice Sau Thanh Toán Đợt 2: Hợp Đồng [{invoiceModalContract.contractNo}]
              </h4>
              <button
                type="button"
                style={{ background: "none", border: "none", cursor: "pointer" }}
                onClick={() => setInvoiceModalContract(null)}
              >
                <X size={18} color="#64748b" />
              </button>
            </div>

            <div className="inv-modal-body">
              {/* Target Contract Header Summary */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: "12px",
                  padding: "14px 18px",
                  background: "#f5f3ff",
                  borderRadius: "10px",
                  border: "1px solid #ddd6fe",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>HỢP ĐỒNG GỐC:</span>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
                    {invoiceModalContract.contractNo}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>TRẠNG THÁI HỢP ĐỒNG:</span>
                  <div style={{ marginTop: "2px" }}>
                    <span className={`sc-badge ${getStatusMeta(invoiceModalContract.status).badgeClass}`}>
                      {getStatusMeta(invoiceModalContract.status).label}
                    </span>
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>NHÀ CUNG CẤP (BÊN BÁN):</span>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a" }}>
                    {invoiceModalContract.sellerName}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>TUYẾN VẬN CHUYỂN:</span>
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                    {invoiceModalContract.portOfLoading || "YOKOHAMA"} ➔ {invoiceModalContract.portOfDischarge || "CAT LAI"}
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>SỐ LƯỢNG HỢP ĐỒNG:</span>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
                    {invoiceModalContract.totalUnits} cây đàn
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: "11px", color: "#6d28d9", fontWeight: 700 }}>TRỊ GIÁ HỢP ĐỒNG:</span>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#166534" }}>
                    ¥{Number(invoiceModalContract.totalAmount || 0).toLocaleString()} JPY
                  </div>
                </div>
              </div>

              {/* Instant Reconciliation View */}
              {invoiceModalPreview && invoiceModalReconcile ? (
                <div>
                  {/* Summary Metric Cards */}
                  <div className="inv-rec-summary-bar">
                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Số lượng HĐ</span>
                      <span className="inv-rec-metric-val">{invoiceModalReconcile.summary.contractUnits} cây</span>
                      <small style={{ color: "#64748b" }}>¥{invoiceModalReconcile.summary.contractAmount.toLocaleString()}</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Số lượng Invoice</span>
                      <span className="inv-rec-metric-val" style={{ color: "#0f766e" }}>
                        {invoiceModalReconcile.summary.invoiceUnits} cây
                      </span>
                      <small style={{ color: "#64748b" }}>¥{invoiceModalReconcile.summary.invoiceAmount.toLocaleString()}</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Trùng khớp 100%</span>
                      <span className="inv-rec-metric-val" style={{ color: "#166534" }}>
                        {invoiceModalReconcile.summary.matchedCount}
                      </span>
                      <small style={{ color: "#166534" }}>Đủ Serial &amp; Model</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Thiếu hàng</span>
                      <span className="inv-rec-metric-val" style={{ color: "#dc2626" }}>
                        {invoiceModalReconcile.summary.shortageCount}
                      </span>
                      <small style={{ color: "#dc2626" }}>HĐ có, Invoice không</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Thừa hàng</span>
                      <span className="inv-rec-metric-val" style={{ color: "#7c3aed" }}>
                        {invoiceModalReconcile.summary.excessCount}
                      </span>
                      <small style={{ color: "#7c3aed" }}>Invoice có ngoài HĐ</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Nhầm lẫn Serial</span>
                      <span className="inv-rec-metric-val" style={{ color: "#ea580c" }}>
                        {invoiceModalReconcile.summary.mismatchCount}
                      </span>
                      <small style={{ color: "#ea580c" }}>Giao sai số Serial</small>
                    </div>

                    <div className="inv-rec-metric-item">
                      <span className="inv-rec-metric-label">Lệch đơn giá</span>
                      <span className="inv-rec-metric-val" style={{ color: "#b45309" }}>
                        {invoiceModalReconcile.summary.priceMismatchCount}
                      </span>
                      <small style={{ color: "#b45309" }}>
                        {invoiceModalReconcile.summary.amountDiff !== 0
                          ? `${invoiceModalReconcile.summary.amountDiff > 0 ? "+" : ""}¥${invoiceModalReconcile.summary.amountDiff.toLocaleString()}`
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
                      background: invoiceModalReconcile.summary.status === "MATCHED" ? "#f0fdf4" : "#fffbeb",
                      border: `1px solid ${invoiceModalReconcile.summary.status === "MATCHED" ? "#bbf7d0" : "#fef08a"}`,
                      color: invoiceModalReconcile.summary.status === "MATCHED" ? "#166534" : "#92400e",
                      fontSize: "13px",
                      fontWeight: 600,
                      marginBottom: "16px",
                    }}
                  >
                    {invoiceModalReconcile.summary.status === "MATCHED" ? (
                      <CheckCircle2 size={18} color="#166534" />
                    ) : (
                      <AlertTriangle size={18} color="#d97706" />
                    )}
                    <span>Kết quả đối chiếu: {invoiceModalReconcile.summary.statusText}</span>
                  </div>

                  {/* Filter Tabs in Modal */}
                  <div className="inv-rec-tabs">
                    <button
                      type="button"
                      className={`inv-rec-tab-btn ${invoiceModalRecTab === "all" ? "active" : ""}`}
                      onClick={() => {
                        setInvoiceModalRecTab("all");
                        setInvoiceModalRecPage(1);
                      }}
                    >
                      Tất cả ({invoiceModalReconcile.rows.length})
                    </button>
                    <button
                      type="button"
                      className={`inv-rec-tab-btn ${invoiceModalRecTab === "matched" ? "active" : ""}`}
                      onClick={() => {
                        setInvoiceModalRecTab("matched");
                        setInvoiceModalRecPage(1);
                      }}
                    >
                      <Check size={14} color="#166534" /> Khớp hoàn toàn ({invoiceModalReconcile.matchedRows.length})
                    </button>
                    <button
                      type="button"
                      className={`inv-rec-tab-btn ${invoiceModalRecTab === "shortage" ? "active" : ""}`}
                      onClick={() => {
                        setInvoiceModalRecTab("shortage");
                        setInvoiceModalRecPage(1);
                      }}
                    >
                      <AlertCircle size={14} color="#dc2626" /> Thiếu hàng ({invoiceModalReconcile.shortageRows.length})
                    </button>
                    <button
                      type="button"
                      className={`inv-rec-tab-btn ${invoiceModalRecTab === "excess" ? "active" : ""}`}
                      onClick={() => {
                        setInvoiceModalRecTab("excess");
                        setInvoiceModalRecPage(1);
                      }}
                    >
                      <PlusCircle size={14} color="#7c3aed" /> Thừa hàng ({invoiceModalReconcile.excessRows.length})
                    </button>
                    <button
                      type="button"
                      className={`inv-rec-tab-btn ${invoiceModalRecTab === "mismatch" ? "active" : ""}`}
                      onClick={() => {
                        setInvoiceModalRecTab("mismatch");
                        setInvoiceModalRecPage(1);
                      }}
                    >
                      <HelpCircle size={14} color="#ea580c" /> Nhầm lẫn / Sai lệch ({invoiceModalReconcile.mismatchRows.length})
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
                      <span style={{ width: "14px", height: "14px", borderRadius: "3px", background: "#ffffff", border: "1px solid #22c55e", display: "inline-block" }}></span>
                      <span style={{ color: "#166534", fontWeight: 600 }}>Trắng: Khớp hoàn toàn</span>
                    </span>
                  </div>

                  {/* Reconciliation Table with 2 Information Columns (A <-> A) */}
                  <div style={{ maxHeight: "380px", overflowY: "auto", border: "1px solid #cbd5e1", borderRadius: "10px", background: "#ffffff" }}>
                    <table className="inv-table" style={{ fontSize: "12px", borderCollapse: "separate", borderSpacing: 0, width: "100%" }}>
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
                        <tr style={{ position: "sticky", top: "33px", zIndex: 1, background: "#f8fafc" }}>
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
                        {paginatedInvoiceModalRows.map((r, idx) => {
                          const realIdx = (invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE + idx + 1;
                          const isShortage = r.status === "SHORTAGE";
                          const isExcess = r.status === "EXCESS";
                          const isSerialMismatch = r.status === "MISMATCH_SERIAL";
                          const isModelMismatch = r.status === "MISMATCH_MODEL";
                          const isPriceMismatch = r.status === "MISMATCH_PRICE";
                          const isMismatch = isSerialMismatch || isModelMismatch || isPriceMismatch;

                          // User rule: Thừa hoặc thiếu thì bôi đỏ, sai thông tin thì bôi vàng
                          let rowBg = "#ffffff";
                          let borderLeft = "4px solid transparent";

                          if (isShortage || isExcess) {
                            rowBg = "#fee2e2"; // Red background
                            borderLeft = "4px solid #ef4444";
                          } else if (isMismatch) {
                            rowBg = "#fef3c7"; // Yellow background
                            borderLeft = "4px solid #f59e0b";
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
                                  color: isShortage || isExcess ? "#991b1b" : isMismatch ? "#92400e" : "#64748b",
                                  borderLeft: borderLeft,
                                  borderRight: "1px solid #e2e8f0",
                                }}
                              >
                                {realIdx}
                              </td>

                              {/* CONTRACT COLUMNS (A) */}
                              {isExcess ? (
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
                                      {r.contractItem?.maker || r.maker} {r.contractItem?.modelNo || r.modelNo}
                                    </div>
                                    <small style={{ color: "#64748b", fontSize: "10.5px" }}>
                                      {r.contractItem?.type || r.contractItem?.usedInstrument || r.type}
                                    </small>
                                  </td>
                                  <td style={{ borderRight: "1px solid #e2e8f0", fontFamily: "monospace", fontWeight: 600 }}>
                                    {r.contractSerial || r.contractItem?.serialNo || r.serialNo || "—"}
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
                                ) : (
                                  <span title="Khớp hoàn toàn 100%" style={{ color: "#16a34a" }}>✔</span>
                                )}
                              </td>

                              {/* INVOICE COLUMNS (A) */}
                              {isShortage ? (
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
                                      {r.invoiceItem?.maker || r.maker} {r.invoiceItem?.modelNo || r.modelNo}
                                    </div>
                                    <small style={{ color: "#64748b", fontSize: "10.5px", display: "block" }}>
                                      {r.invoiceItem?.type || r.invoiceItem?.usedInstrument || r.type}
                                    </small>
                                  </td>
                                  <td
                                    style={{
                                      borderRight: "1px solid #e2e8f0",
                                      fontFamily: "monospace",
                                      fontWeight: 700,
                                    }}
                                  >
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
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination for Reconciliation Table */}
                  {totalInvoiceModalRecPages > 1 && (
                    <div
                      className="sc-pagination"
                      style={{
                        padding: "10px 14px",
                        marginTop: "12px",
                        border: "1px solid #e2e8f0",
                        borderRadius: "8px",
                        background: "#f8fafc",
                      }}
                    >
                      <div className="sc-pagination-info" style={{ fontSize: "12.5px" }}>
                        Hiển thị dòng <b>{(invoiceModalRecPage - 1) * INVOICE_MODAL_REC_PAGE_SIZE + 1} - {Math.min(invoiceModalRecPage * INVOICE_MODAL_REC_PAGE_SIZE, invoiceModalFilteredRows.length)}</b> trên tổng số <b>{invoiceModalFilteredRows.length}</b> mục đối chiếu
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
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "30px", background: "#f8fafc", borderRadius: "10px", border: "1px dashed #cbd5e1" }}>
                  <Receipt size={36} color="#94a3b8" style={{ margin: "0 auto 8px auto", display: "block" }} />
                  <strong style={{ color: "#475569" }}>Chưa có file Commercial Invoice nào được nạp</strong>
                  <p style={{ margin: "6px 0 0 0", fontSize: "12.5px", color: "#64748b" }}>
                    Vui lòng qua tab <strong>"Quản lý Hóa đơn (Invoice)"</strong> để nạp hóa đơn cho hợp đồng này.
                  </p>
                </div>
              )}
            </div>

            <div className="inv-modal-footer">
              {onNavigateToInvoices && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => {
                    const c = invoiceModalContract;
                    setInvoiceModalContract(null);
                    onNavigateToInvoices(c);
                  }}
                  title="Mở tab Quản lý Invoice (Bước 2)"
                >
                  <Receipt size={14} /> Đi Đến Màn Hình Invoice
                </button>
              )}

              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setInvoiceModalContract(null)}
              >
                Đóng
              </button>

              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                style={{ background: "#0f766e", borderColor: "#0f766e" }}
                disabled={!invoiceModalPreview}
                onClick={handleSaveInvoiceFromModal}
              >
                <Check size={16} /> Lưu Commercial Invoice &amp; Xác Nhận Đối Chiếu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

