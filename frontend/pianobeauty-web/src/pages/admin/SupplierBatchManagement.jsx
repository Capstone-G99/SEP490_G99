import { useState } from "react";
import Sidebar from "../../components/sidebar/Sidebar";
import { useEffect } from "react";
import { supplierService, batchService, receivingService } from "../../api/supplyService";
import instrumentService from "../../api/instrumentService";
import { apiErrorMessage } from "../../api/apiError";
import { brandService, instrumentTypeService } from "../../api/masterDataService";
import { Header } from "../../components/header/Header";
import { Footer } from "../../components/footer/Footer";
import {
  Download,
  Table,
  PlusCircle,
  Building2,
  Warehouse,
  Music,
  Archive,
  ChevronDown,
  Search,
  Database,
  ArrowRight,
  CheckCircle,
  X,
  ShieldCheck,
  Save,
  Upload,
  RefreshCw,
  Check,
  Piano
} from "lucide-react";
import "./PersonnelManagement.css";
import "./SupplierBatchManagement.css";

export default function SupplierBatchManagement() {
  const [suppliers, setSuppliers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [batchDetails, setBatchDetails] = useState({});
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [supplierFilter, setSupplierFilter] = useState("");
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [selectedInstruments, setSelectedInstruments] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isReceivingModalOpen, setIsReceivingModalOpen] = useState(false);
const [receivingForm, setReceivingForm] = useState({ supplierId: "", warehouseId: 1, notes: "" });
  const [batchForm, setBatchForm] = useState({ batchCode: "", supplierId: "", source: "", notes: "" });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [nextSuppliers, nextBatches, nextTypes, nextBrands] = await Promise.all([supplierService.getAll(), batchService.getAll(), instrumentTypeService.getAll(), brandService.getAll()]);
      const details = await Promise.all(nextBatches.map((batch) => batchService.getById(batch.batchId)));
      setSuppliers(nextSuppliers);
      setTypes(nextTypes);
      setBrands(nextBrands);
      setBatches(nextBatches);
      setBatchDetails(Object.fromEntries(details.map((detail) => [detail.batchId, detail])));
      setSelectedBatchId((current) => current || nextBatches[0]?.batchId || null);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);
  useEffect(() => {
    const detail = batchDetails[selectedBatchId];
    if (!detail) { setSelectedInstruments([]); return; }
    Promise.all(detail.instruments.map((item) => instrumentService.getById(item.instrumentId)))
      .then(setSelectedInstruments)
      .catch((cause) => setError(apiErrorMessage(cause)));
  }, [selectedBatchId, batchDetails]);
  const selectedBatch = batchDetails[selectedBatchId];
  const selectedSupplier = suppliers.find((item) => item.supplierId === selectedBatch?.supplierId);
  const instrumentCount = Object.values(batchDetails).reduce((sum, detail) => sum + detail.instrumentCount, 0);
  const createReceiving = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await receivingService.create({
        supplierId: Number(receivingForm.supplierId) || null,
        warehouseId: Number(receivingForm.warehouseId),
        notes: receivingForm.notes.trim() || null,
      });
      setIsReceivingModalOpen(false);
      setReceivingForm({ supplierId: "", warehouseId: 1, notes: "" });
      alert("Tạo phiếu tiếp nhận thành công. Vui lòng chuyển sang module Kho để nhập chi tiết đàn (sẽ được mở rộng trong phiên bản tiếp theo).");
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };
  const visibleInstruments = selectedInstruments.filter((item) =>
    (!typeFilter || item.instrumentTypeId === Number(typeFilter)) &&
    (!brandFilter || item.model?.brand?.brandId === Number(brandFilter)) &&
    (!statusFilter || item.status === statusFilter) &&
    (!query || [item.inventoryNumber, item.serialNumber, item.model?.modelName].some((value) => value?.toLowerCase().includes(query.toLowerCase())))
  );

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="sbm-container" style={{ overflowY: 'auto' }}>
          {error && <p className="login-error" role="alert">{error}</p>}
          {loading && <p>Đang tải lô hàng...</p>}
          {/* Header */}
          <div className="sbm-header">
            <div>
              <h1 className="sbm-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}><Building2 size={28} style={{ color: "#8f55d9" }} />Quản Lý Nhà Cung Cấp &amp; Lô Hàng</h1><p className="sbm-text-muted" style={{ marginTop: "8px", fontSize: "13px", maxWidth: "800px", color: "#64748b" }}>Quản lý danh sách nhà cung cấp, thông tin liên hệ và theo dõi các đợt tiếp nhận nhạc cụ nguyên lô từ đối tác.</p>

            </div>
            <div className="sbm-header-actions">
              <button className="sbm-btn sbm-btn-outline" type="button">
                <Download size={18} color="#475569" />
                <span>Xuất Dữ Liệu Lô Hàng (CSV)</span>
              </button>
              <button
                disabled
                title="Backend chưa có API nhập Excel"
                className="sbm-btn sbm-btn-outline" type="button">
                <span className="sbm-animate-ping" style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d8b4fe' }}></span>
                <Table size={18} color="#9333ea" />
                <span>Nhập Dữ Liệu Excel Thông Minh</span>
              </button>
              <button className="sbm-btn sbm-btn-primary" type="button" onClick={() => setIsReceivingModalOpen(true)}>
                <Piano size={18} color="#ffffff" />
                <span>Tiếp Nhận Nhạc Cụ (Mới/Cũ)</span>
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="sbm-kpi-grid">
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Đối Tác Xuất Xưởng</span>
                  <div className="sbm-kpi-value">{suppliers.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Building2 size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Lô Đã Ghi Danh Vào Hệ Thống</span>
                  <div className="sbm-kpi-value">{batches.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tổng Số Lượng Tiếp Nhận</span>
                  <div className="sbm-kpi-value">{instrumentCount}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Music size={22} /></div>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <span className="sbm-badge sbm-badge-gray">{instrumentCount} nhạc cụ</span>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label" style={{ color: '#9333ea' }}>Chưa Mở Thùng (Nguyên Kiện)</span>
                  <div className="sbm-kpi-value">{selectedBatch?.instrumentCount || 0}</div>
                </div>
                <div className="sbm-kpi-icon green" style={{ color: '#9333ea' }}><Archive size={22} /></div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="sbm-filter-bar">
            <div className="sbm-filter-item">
              <label>Nhà Cung Cấp</label>
              <div className="sbm-input-wrapper">
                <select value={supplierFilter} onChange={(event) => setSupplierFilter(event.target.value)}>
                  <option value="">Tất cả NCC</option>
                  {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Mã Lô Hàng</label>
              <div className="sbm-input-wrapper">
                <select value={selectedBatchId || ''} onChange={(event) => setSelectedBatchId(Number(event.target.value))}>
                  <option value="">Tất cả Mã Lô</option>
                  {batches.map((batch) => <option key={batch.batchId} value={batch.batchId}>{batch.batchCode}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Phân Loại Nhạc Cụ</label>
              <div className="sbm-input-wrapper">
                <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                  <option value="">Tất cả phân loại</option>
                  {types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Thương Hiệu</label>
              <div className="sbm-input-wrapper">
                <select value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
                  <option value="">Tất cả thương hiệu</option>
                  {brands.map((brand) => <option key={brand.brandId} value={brand.brandId}>{brand.brandName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Tình Trạng</label>
              <div className="sbm-input-wrapper">
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  {Array.from(new Set(selectedInstruments.map((item) => item.status))).map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Tìm Kiếm</label>
              <div className="sbm-input-wrapper">
                <Search className="sbm-input-icon left" size={18} />
                <input type="text" placeholder="Serial, model..." value={query} onChange={(event) => setQuery(event.target.value)} />
              </div>
            </div>
          </div>

          {/* Split View */}
          <div className="sbm-split-view">

            {/* Left Panel - Batches */}
            <div className="sbm-panel">
              <div className="sbm-panel-header">
                <div className="sbm-panel-title">
                  <Database color="#8f55d9" size={20} />
                  <span>Danh Sách Lô Hàng</span>
                </div>
                <span className="sbm-badge sbm-badge-gray">{batches.length}</span>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table">
                  <thead>
                    <tr>
                      <th>Mã Lô</th>
                      <th>Nhà Cung Cấp</th>
                      <th>SL</th>
                      <th>Tình Trạng</th>
                      <th style={{ textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.filter((batch) => !supplierFilter || batch.supplierId === Number(supplierFilter)).map((batch) => (
                      <tr key={batch.batchId} className={selectedBatchId === batch.batchId ? 'active-row' : ''} style={{ cursor: 'pointer' }} onClick={() => setSelectedBatchId(batch.batchId)}>
                        <td><div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><div className={selectedBatchId === batch.batchId ? 'sbm-status-dot active' : 'sbm-status-dot inactive'}></div><div><div className="sbm-text-bold">{batch.batchCode}</div><div className="sbm-text-muted">{batch.source || '-'}</div></div></div></td>
                        <td><span className="sbm-badge sbm-badge-purple">{suppliers.find((supplier) => supplier.supplierId === batch.supplierId)?.supplierName || '-'}</span></td>
                        <td className="sbm-text-bold">{batchDetails[batch.batchId]?.instrumentCount || 0}</td>
                        <td><span className="sbm-badge sbm-badge-gray">{batch.receivedDate ? new Date(batch.receivedDate).toLocaleDateString('vi-VN') : '-'}</span></td>
                        <td style={{ textAlign: 'right' }}><button type="button" className="sbm-badge sbm-badge-purple" onClick={() => setSelectedBatchId(batch.batchId)}>Xem</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '8px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={16} color="#9333ea" />
                  Lô đang chọn: <strong>{selectedBatch?.batchCode || "-"} ({selectedSupplier?.supplierName || "-"})</strong>
                </span>
              </div>
            </div>

            {/* Right Panel - Details */}
            <div className="sbm-panel">
              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div>
                  <div className="sbm-panel-title">
                    <Table color="#9333ea" size={22} />
                    <span>Chi Tiết Lô Hàng & Vòng Đời Nhạc Cụ</span>
                    <span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Batch: {selectedBatch?.batchCode || "-"}</span>
                  </div>
                  <div className="sbm-subtitle" style={{ fontSize: '13px', marginTop: '4px' }}>
                    NCC: {selectedSupplier?.supplierName || "-"} - {selectedBatch?.instrumentCount || 0} nhạc cụ
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button className="sbm-btn-outline" style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
                </div>
              </div>

              <div className="sbm-table-wrapper">
                <table className="sbm-table" >
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Maker</th>
                      <th>Model</th>
                      <th>Serial</th>
                      <th>Trạng Thái Kho</th>
                      <th style={{ textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleInstruments.map((item) => (
                      <tr key={item.instrumentId}>
                        <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>{item.inventoryNumber}</td>
                        <td className="sbm-text-bold">{item.model?.brand?.brandName || '-'}</td>
                        <td className="sbm-text-bold" style={{ color: '#9333ea' }}>{item.model?.modelName || '-'}</td>
                        <td><span className="sbm-badge sbm-badge-gray">{item.serialNumber || '-'}</span></td>
                        <td><span className="sbm-badge sbm-badge-gray">{item.status}</span></td>
                        <td style={{ textAlign: 'right' }}><button type="button" className="sbm-badge sbm-badge-purple" onClick={() => window.location.assign('/instrument-management')}>Chi tiết</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: "12px", color: "#475569", fontFamily: "monospace" }}>{visibleInstruments.length} / {selectedBatch?.instrumentCount || 0}</span>
                </div>
                <button className="sbm-btn sbm-btn-outline" style={{ padding: '6px 12px' }}>
                  <Save size={16} />
                  <span>Xuất Excel Cây Đàn Này</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Modal - Import Excel */}
      {isReceivingModalOpen && (
        <div className="sbm-modal-backdrop">
          <div className="sbm-modal-container" style={{ maxWidth: "580px" }}>
            <div className="sbm-modal-header-dark">
              <h2 className="sbm-modal-title-light">Tiếp nhận nhạc cụ</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsReceivingModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={createReceiving}>
              <div className="sbm-form-group">
                <label>Nhà cung cấp</label>
                <select className="sbm-input" required value={receivingForm.supplierId} onChange={(event) => setReceivingForm({ ...receivingForm, supplierId: event.target.value })}>
                  <option value="">Chọn nhà cung cấp</option>
                  {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                </select>
              </div>
              <div className="sbm-form-group">
                <label>Kho hàng</label>
                <select className="sbm-input" required value={receivingForm.warehouseId} onChange={(event) => setReceivingForm({ ...receivingForm, warehouseId: event.target.value })}>
                  <option value="1">Kho Chính (Q7)</option>
                  <option value="2">Kho Trưng Bày</option>
                </select>
              </div>
              <div className="sbm-form-group">
                <label>Ghi chú lô hàng</label>
                <input className="sbm-input" value={receivingForm.notes} onChange={(event) => setReceivingForm({ ...receivingForm, notes: event.target.value })} />
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsReceivingModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}>{loading ? "Đang xử lý..." : "Tạo Phiếu Nhập"}</button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Modal - Receive Instrument (IN_SCR_002) */}


    </div>
  );
}


