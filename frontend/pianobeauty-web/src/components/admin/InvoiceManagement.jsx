import React, { useState, useEffect, useMemo, useRef } from "react";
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
  GitCompare,
  TrendingUp,
} from "lucide-react";
import { invoiceService, EPCO_INVOICE_INITIAL, generateDemoDiscrepancyInvoice } from "../../services/invoiceService";
import { salesContractService } from "../../services/salesContractService";
import "./InvoiceManagement.css";

export function InvoiceManagement({
  onSelectReceiving,
  initialContractForImport = null,
  onImportComplete = null,
}) {
  const [invoices, setInvoices] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  // Pagination for main table
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  // Modals state
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [viewingDocPage, setViewingDocPage] = useState(1);
  const [viewDocAll, setViewDocAll] = useState(false);
  const DOC_PAGE_SIZE = 10;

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

  const notify = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 5000);
  };

  const loadData = () => {
    const invList = invoiceService.getAll();
    const scList = salesContractService.getAll();
    setInvoices(invList);
    setContracts(scList);
  };

  useEffect(() => {
    loadData();
  }, []);

  // When initialContractForImport is provided, auto-open the import modal for this contract
  useEffect(() => {
    if (initialContractForImport) {
      setTargetContract(initialContractForImport);
      setIsImportModalOpen(true);
      // Pre-run reconciliation if matching invoice found
      const matching = invoiceService.getByContractNo(initialContractForImport.contractNo);
      if (matching.length > 0) {
        setImportPreview(matching[0]);
        const rec = invoiceService.reconcile(matching[0], initialContractForImport);
        setImportReconciliation(rec);
      }
    }
  }, [initialContractForImport]);

  // Compute KPI statistics
  const kpiStats = useMemo(() => {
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
      const rec = invoiceService.reconcile(inv, contract || { items: inv.items });
      const matchStatus = !statusFilter || rec.summary.status === statusFilter;

      return matchQuery && matchStatus;
    });
  }, [invoices, contracts, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredInvoices.length / PAGE_SIZE) || 1;
  const paginatedInvoices = useMemo(() => {
    return filteredInvoices.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  }, [filteredInvoices, currentPage]);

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
    const demoDiff = generateDemoDiscrepancyInvoice(targetContract || contracts[0]);
    setImportPreview(demoDiff);
    const rec = invoiceService.reconcile(demoDiff, targetContract || contracts[0]);
    setImportReconciliation(rec);
    notify("success", "Đã tạo Invoice thử nghiệm có sai lệch (1 thiếu, 1 thừa, 1 nhầm Serial, 1 lệch giá, thiếu 10 ghế).");
  };

  // Save imported invoice
  const handleSaveImportedInvoice = () => {
    if (!importPreview) return;
    const isPaidPhase2 = ["PaidPhase2", "PaidPhase3_Completed", "PaidPhase3_Shortage_NextBatch", "PaidPhase3_Shortage_Deduct"].includes(targetContract?.status);
    if (targetContract && !isPaidPhase2) {
      notify("error", `Hợp đồng ${targetContract.contractNo} chưa thanh toán đợt 2. Theo quy định, chỉ sau khi thanh toán đợt 2 mới được import Commercial Invoice.`);
      return;
    }
    try {
      const saved = invoiceService.save(importPreview);
      loadData();
      setIsImportModalOpen(false);
      setImportPreview(null);
      setImportReconciliation(null);
      notify("success", `Đã lưu Commercial Invoice số ${saved.invoiceNo} thành công!`);

      if (onImportComplete) {
        onImportComplete(saved);
      }
    } catch (err) {
      notify("error", "Lỗi lưu Invoice: " + err.message);
    }
  };

  // Filter reconciliation rows in modal
  const currentRecRows = useMemo(() => {
    if (!reconcileData?.result) return [];
    const { rows, matchedRows, shortageRows, excessRows, mismatchRows } = reconcileData.result;
    if (recActiveTab === "matched") return matchedRows;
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
    <div className="inv-container">
      {/* Alert Message */}
      {message.text && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "12px 16px",
            borderRadius: "10px",
            background: message.type === "error" ? "#fef2f2" : "#f0fdf4",
            color: message.type === "error" ? "#991b1b" : "#166534",
            border: `1px solid ${message.type === "error" ? "#fecaca" : "#bbf7d0"}`,
          }}
        >
          {message.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{message.text}</span>
        </div>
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

        <div className="inv-actions-group">
          <button
            type="button"
            className="sbm-btn sc-btn-primary"
            style={{ background: "#7c3aed", borderColor: "#7c3aed", color: "#ffffff" }}
            onClick={() => {
              setTargetContract(contracts[0] || null);
              setImportPreview(null);
              setImportReconciliation(null);
              setIsImportModalOpen(true);
            }}
          >
            <Upload size={16} /> Import Commercial Invoice
          </button>

          <button
            type="button"
            className="sbm-btn sbm-btn-outline"
            onClick={handleResetDefaults}
            title="Khôi phục lại dữ liệu hóa đơn mẫu ban đầu"
          >
            <RotateCcw size={15} /> Khôi phục mẫu EPCO
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="inv-kpi-grid">
        <div className="inv-kpi-card">
          <div className="inv-kpi-icon" style={{ background: "#ede9fe", color: "#7c3aed" }}>
            <Layers size={24} />
          </div>
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Tổng số Invoice tiếp nhận</span>
            <span className="inv-kpi-value">{kpiStats.total}</span>
            <span className="inv-kpi-sub" style={{ color: "#7c3aed" }}>Hóa đơn đường biển</span>
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-icon" style={{ background: "#dcfce7", color: "#166534" }}>
            <CheckCircle2 size={24} />
          </div>
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Khớp hoàn toàn 100%</span>
            <span className="inv-kpi-value" style={{ color: "#166534" }}>{kpiStats.matchedCount}</span>
            <span className="inv-kpi-sub" style={{ color: "#166534" }}>Đủ số lượng &amp; đúng Serial</span>
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-icon" style={{ background: "#fef3c7", color: "#b45309" }}>
            <AlertTriangle size={24} />
          </div>
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Có sai lệch (Thừa/Thiếu/Nhầm)</span>
            <span className="inv-kpi-value" style={{ color: "#b45309" }}>{kpiStats.discrepancyCount}</span>
            <span className="inv-kpi-sub" style={{ color: "#b45309" }}>Cần xử lý bù trừ/khấu trừ</span>
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-icon" style={{ background: "#e0f2fe", color: "#0369a1" }}>
            <TrendingUp size={24} />
          </div>
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Tổng giá trị Invoice</span>
            <span className="inv-kpi-value" style={{ color: "#0369a1", fontSize: "19px" }}>
              ¥{kpiStats.totalValueJpy.toLocaleString()}
            </span>
            <span className="inv-kpi-sub" style={{ color: "#0369a1" }}>Ngoại tệ thanh toán</span>
          </div>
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
            <option value="">Tất cả kết quả đối chiếu</option>
            <option value="MATCHED">Khớp hoàn toàn 100%</option>
            <option value="DISCREPANCY">Có sai lệch (Thừa / Thiếu / Nhầm)</option>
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
              <th style={{ textAlign: "center" }}>Kết Quả Đối Chiếu</th>
              <th style={{ textAlign: "center" }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {paginatedInvoices.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: "40px 20px", color: "#64748b" }}>
                  <Receipt size={36} color="#cbd5e1" style={{ margin: "0 auto 10px auto", display: "block" }} />
                  <strong>Không tìm thấy Commercial Invoice nào.</strong>
                  <p style={{ margin: "6px 0 0 0", fontSize: "13px" }}>
                    Nhấp nút <strong>"Import Commercial Invoice"</strong> hoặc vào tab Hợp đồng và chọn <strong>"Import Invoice"</strong> khi tàu ở trạng thái <em>Đã nhập cảng</em>.
                  </p>
                </td>
              </tr>
            ) : (
              paginatedInvoices.map((inv, idx) => {
                const globalIndex = (currentPage - 1) * PAGE_SIZE + idx + 1;
                const contract = contracts.find((c) => c.contractNo === inv.contractNo || c.contractId === inv.contractId);
                const rec = invoiceService.reconcile(inv, contract || { items: inv.items });
                const isMatched = rec.summary.status === "MATCHED";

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
                      ¥{Number(inv.totalAmount || 0).toLocaleString()}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {isMatched ? (
                        <span className="inv-badge inv-badge-matched" title={rec.summary.statusText}>
                          <CheckCircle2 size={13} />
                          Khớp hoàn toàn 100%
                        </span>
                      ) : (
                        <span className="inv-badge inv-badge-discrepancy" title={rec.summary.statusText}>
                          <AlertTriangle size={13} />
                          Có sai lệch (
                          {rec.summary.shortageCount > 0 ? `-${rec.summary.shortageCount} thiếu` : ""}
                          {rec.summary.excessCount > 0 ? ` +${rec.summary.excessCount} thừa` : ""}
                          {rec.summary.mismatchCount > 0 ? ` ${rec.summary.mismatchCount} nhầm` : ""}
                          )
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div style={{ display: "flex", gap: "6px", justifyContent: "center", alignItems: "center" }}>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          style={{ padding: "4px 8px", fontSize: "12px" }}
                          onClick={() => {
                            setViewingInvoice(inv);
                            setViewingDocPage(1);
                            setViewDocAll(false);
                          }}
                          title="Xem bản in Hóa đơn thương mại (Commercial Invoice)"
                        >
                          <Eye size={13} /> Xem Invoice
                        </button>

                        <button
                          type="button"
                          className="sbm-btn sc-btn-primary sbm-btn-sm"
                          style={{ padding: "4px 8px", fontSize: "12px", background: "#4f46e5", borderColor: "#4f46e5" }}
                          onClick={() => handleOpenReconcile(inv)}
                          title="Xem ma trận đối chiếu chi tiết thừa thiếu nhầm lẫn với Hợp đồng"
                        >
                          <GitCompare size={13} /> Bảng Đối Chiếu
                        </button>

                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          style={{ padding: "4px 6px", color: "#ef4444", borderColor: "#fca5a5" }}
                          onClick={() => handleDeleteInvoice(inv.invoiceId, inv.invoiceNo)}
                          title="Xóa Invoice"
                        >
                          <Trash2 size={13} />
                        </button>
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
          <div className="inv-modal-container" style={{ maxWidth: "1150px" }} onClick={(e) => e.stopPropagation()}>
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

                        // Rule: Thừa hoặc thiếu thì bôi đỏ, sai thông tin thì bôi vàng
                        let rowBg = "#ffffff";
                        let borderLeft = "4px solid transparent";

                        if (isShortage || isExcess) {
                          rowBg = "#fee2e2";
                          borderLeft = "4px solid #ef4444";
                        } else if (isMismatch) {
                          rowBg = "#fef3c7";
                          borderLeft = "4px solid #f59e0b";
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
                                color: isShortage || isExcess ? "#991b1b" : isMismatch ? "#92400e" : "#64748b",
                                borderLeft: borderLeft,
                                borderRight: "1px solid #e2e8f0",
                              }}
                            >
                              {rowIdx}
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
        <div className="inv-modal-overlay" onClick={() => setViewingInvoice(null)}>
          <div className="inv-modal-container" style={{ maxWidth: "980px" }} onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-header">
              <h4>
                <Receipt size={18} color="#7c3aed" />
                Văn Bản Hóa Đơn Thương Mại (Commercial Invoice): {viewingInvoice.invoiceNo}
              </h4>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline sbm-btn-sm"
                  onClick={() => window.print()}
                  title="In văn bản"
                >
                  <Printer size={14} /> In
                </button>
                <button
                  type="button"
                  style={{ background: "none", border: "none", cursor: "pointer" }}
                  onClick={() => setViewingInvoice(null)}
                >
                  <X size={18} color="#64748b" />
                </button>
              </div>
            </div>

            <div className="inv-modal-body" style={{ background: "#f1f5f9", padding: "20px" }}>
              <div className="inv-doc-paper">
                {/* Header */}
                <div className="inv-doc-title-block">
                  <h2 className="inv-doc-company-name">{viewingInvoice.sellerName || "EPCO INC."}</h2>
                  <div className="inv-doc-company-address">
                    {viewingInvoice.sellerAddress || "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN"}
                  </div>
                  <div className="inv-doc-company-address">
                    TEL: {viewingInvoice.sellerTel || "81-48-954-7577"} &nbsp;&nbsp;&nbsp;&nbsp; FAX: {viewingInvoice.sellerFax || "81-48-954-7584"}
                  </div>
                  <div className="inv-doc-title-banner">COMMERCIAL INVOICE</div>
                </div>

                {/* Meta details */}
                <table className="inv-doc-meta-table">
                  <tbody>
                    <tr>
                      <td style={{ width: "60%" }}>
                        <strong>MESSERS:</strong> {viewingInvoice.buyerName}
                      </td>
                      <td style={{ width: "40%" }}>
                        <strong>INVOICE NO:</strong> {viewingInvoice.invoiceNo}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>ADDRESS:</strong> {viewingInvoice.buyerAddress}
                      </td>
                      <td>
                        <strong>DATE:</strong> {viewingInvoice.invoiceDate}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>TEL:</strong> {viewingInvoice.buyerTel || "+84-0326630975"} &nbsp;&nbsp;
                        <strong>Email:</strong> {viewingInvoice.buyerEmail || "sunrise.ieco@gmail.com"}
                      </td>
                      <td>
                        <strong>TERMS OF PAYMENT:</strong> {viewingInvoice.termsOfPayment || "100% TT ADVANCED PAYMENT"}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>FROM:</strong> {viewingInvoice.portOfLoading || "YOKOHAMA"} &nbsp;&nbsp;
                        <strong>TO:</strong> {viewingInvoice.portOfDischarge || "CAT LAI"}
                      </td>
                      <td>
                        <strong>DATE OF SHIPMENT:</strong> {viewingInvoice.shipmentDate || "August , 2026"}
                      </td>
                    </tr>
                  </tbody>
                </table>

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

                {/* Bank Details & Signature */}
                <div style={{ display: "flex", justifyContent: "space-between", gap: "30px", marginTop: "24px" }}>
                  <div style={{ fontSize: "11px", border: "1px solid #000", padding: "10px", width: "60%" }}>
                    <strong>BANK DETAILS</strong>
                    <div>Paying Bank: {viewingInvoice.bankDetails?.payingBank || "MUFG BANK, LTD."}</div>
                    <div>Branch: {viewingInvoice.bankDetails?.branch || "SOKA BRANCH"}</div>
                    <div>Address: {viewingInvoice.bankDetails?.address || "2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, JAPAN"}</div>
                    <div>SWIFT code: {viewingInvoice.bankDetails?.swiftCode || "BOTKJPJT"}</div>
                    <div>Account Number: {viewingInvoice.bankDetails?.accountNumber || "291-1496330"}</div>
                    <div>Beneficiary: {viewingInvoice.bankDetails?.beneficiaryName || "EPCO Inc."}</div>
                  </div>

                  <div className="inv-doc-sign-box">
                    <div>EPCO INC.</div>
                    <div style={{ height: "45px", fontStyle: "italic", fontFamily: "cursive", fontSize: "18px", color: "#1e293b", paddingTop: "10px" }}>
                      R. Nakamura
                    </div>
                    <div>RYOTA NAKAMURA</div>
                    <div style={{ fontWeight: 400, fontSize: "11px" }}>PRESIDENT</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="inv-modal-footer">
              <button
                type="button"
                className="sbm-btn sc-btn-primary"
                onClick={() => {
                  setViewingInvoice(null);
                  handleOpenReconcile(viewingInvoice);
                }}
              >
                <GitCompare size={14} /> Chuyển Sang Bảng Đối Chiếu
              </button>

              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                onClick={() => setViewingInvoice(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InvoiceManagement;

