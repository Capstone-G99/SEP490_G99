import { useState } from "react";
import Sidebar from "../../components/sidebar/Sidebar";
import { useEffect } from "react";
import { supplierService, batchService } from "../../api/supplyService";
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
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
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
  const createBatch = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await batchService.create({
        batchCode: batchForm.batchCode.trim(),
        supplierId: Number(batchForm.supplierId) || null,
        source: batchForm.source.trim() || null,
        notes: batchForm.notes.trim() || null,
      });
      setIsBatchModalOpen(false);
      setBatchForm({ batchCode: "", supplierId: "", source: "", notes: "" });
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo lô hàng."));
    }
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
                <span>Xuáº¥t Dá»¯ Liá»‡u LÃ´ HÃ ng (CSV)</span>
              </button>
              <button
                disabled
                title="Backend chưa có API nhập Excel"
                className="sbm-btn sbm-btn-outline" type="button">
                <span className="sbm-animate-ping" style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d8b4fe' }}></span>
                <Table size={18} color="#9333ea" />
                <span>Nháº­p Dá»¯ Liá»‡u Excel ThÃ´ng Minh</span>
              </button>
              <button
                disabled
                title="Biểu mẫu tiếp nhận chi tiết chưa được nối với API"
                className="sbm-btn sbm-btn-outline" type="button">
                <Piano size={18} color="#0f172a" />
                <span>Tiáº¿p Nháº­n Nháº¡c Cá»¥ (Má»›i/CÅ©)</span>
              </button>
              <button className="sbm-btn sbm-btn-primary" type="button" onClick={() => setIsBatchModalOpen(true)}>
                <PlusCircle size={18} />
                <span>+ Táº¡o LÃ´ HÃ ng Má»›i</span>
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="sbm-kpi-grid">
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Äá»‘i TÃ¡c Xuáº¥t XÆ°á»Ÿng</span>
                  <div className="sbm-kpi-value">{suppliers.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Building2 size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">LÃ´ ÄÃ£ Ghi Danh VÃ o Há»‡ Thá»‘ng</span>
                  <div className="sbm-kpi-value">{batches.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tá»•ng Sá»‘ LÆ°á»£ng Tiáº¿p Nháº­n</span>
                  <div className="sbm-kpi-value">{instrumentCount}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Music size={22} /></div>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <span className="sbm-badge sbm-badge-gray">{instrumentCount} nhac cu</span>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label" style={{ color: '#9333ea' }}>ChÆ°a Má»Ÿ ThÃ¹ng (NguyÃªn Kiá»‡n)</span>
                  <div className="sbm-kpi-value">{selectedBatch?.instrumentCount || 0}</div>
                </div>
                <div className="sbm-kpi-icon green" style={{ color: '#9333ea' }}><Archive size={22} /></div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="sbm-filter-bar">
            <div className="sbm-filter-item">
              <label>NhÃ  Cung Cáº¥p</label>
              <div className="sbm-input-wrapper">
                <select value={supplierFilter} onChange={(event) => setSupplierFilter(event.target.value)}>
                  <option value="">Tat ca NCC</option>
                  {suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>MÃ£ LÃ´ HÃ ng</label>
              <div className="sbm-input-wrapper">
                <select value={selectedBatchId || ''} onChange={(event) => setSelectedBatchId(Number(event.target.value))}>
                  <option value="">Tat ca Ma Lo</option>
                  {batches.map((batch) => <option key={batch.batchId} value={batch.batchId}>{batch.batchCode}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>PhÃ¢n Loáº¡i Nháº¡c Cá»¥</label>
              <div className="sbm-input-wrapper">
                <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                  <option value="">Tat ca phan loai</option>
                  {types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>ThÆ°Æ¡ng Hiá»‡u</label>
              <div className="sbm-input-wrapper">
                <select value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
                  <option value="">Tat ca thuong hieu</option>
                  {brands.map((brand) => <option key={brand.brandId} value={brand.brandId}>{brand.brandName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>TÃ¬nh Tráº¡ng</label>
              <div className="sbm-input-wrapper">
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="">Tat ca trang thai</option>
                  {Array.from(new Set(selectedInstruments.map((item) => item.status))).map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>TÃ¬m Kiáº¿m</label>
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
                  <span>Danh SÃ¡ch LÃ´ HÃ ng</span>
                </div>
                <span className="sbm-badge sbm-badge-gray">{batches.length}</span>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table">
                  <thead>
                    <tr>
                      <th>MÃ£ LÃ´</th>
                      <th>NhÃ  Cung Cáº¥p</th>
                      <th>SL</th>
                      <th>TÃ¬nh Tráº¡ng</th>
                      <th style={{ textAlign: 'right' }}>Thao TÃ¡c</th>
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
                  LÃ´ Ä‘ang chá»n: <strong>{selectedBatch?.batchCode || "-"} ({selectedSupplier?.supplierName || "-"})</strong>
                </span>
              </div>
            </div>

            {/* Right Panel - Details */}
            <div className="sbm-panel">
              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div>
                  <div className="sbm-panel-title">
                    <Table color="#9333ea" size={22} />
                    <span>Chi Tiáº¿t LÃ´ HÃ ng & VÃ²ng Äá»i Nháº¡c Cá»¥</span>
                    <span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Batch: {selectedBatch?.batchCode || "-"}</span>
                  </div>
                  <div className="sbm-subtitle" style={{ fontSize: '13px', marginTop: '4px' }}>
                    NCC: {selectedSupplier?.supplierName || "-"} - {selectedBatch?.instrumentCount || 0} nhac cu
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button className="sbm-btn-outline" style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
                </div>
              </div>

              <div className="sbm-table-wrapper">
                <table className="sbm-table" style={{ whiteSpace: 'nowrap' }}>
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Maker</th>
                      <th>Model</th>
                      <th>Serial</th>
                      <th>Tráº¡ng ThÃ¡i Kho</th>
                      <th style={{ textAlign: 'right' }}>Thao TÃ¡c</th>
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
                        <td style={{ textAlign: 'right' }}><button type="button" className="sbm-badge sbm-badge-purple" onClick={() => window.location.assign('/instrument-management')}>Chi tiet</button></td>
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
                  <span>Xuáº¥t Excel CÃ¢y ÄÃ n NÃ y</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Modal - Import Excel */}
      {isBatchModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "480px" }}>
            <div className="sbm-modal-header-dark">
              <h2 className="sbm-modal-title-light">Tạo lô hàng mới</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsBatchModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={createBatch}>
              <div className="sbm-form-group"><label>Mã lô</label><input className="sbm-input" required value={batchForm.batchCode} onChange={(event) => setBatchForm({ ...batchForm, batchCode: event.target.value })} /></div>
              <div className="sbm-form-group"><label>Nhà cung cấp</label><select className="sbm-input" value={batchForm.supplierId} onChange={(event) => setBatchForm({ ...batchForm, supplierId: event.target.value })}><option value="">Chọn nhà cung cấp</option>{suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}</select></div>
              <div className="sbm-form-group"><label>Nguồn</label><input className="sbm-input" value={batchForm.source} onChange={(event) => setBatchForm({ ...batchForm, source: event.target.value })} /></div>
              <div className="sbm-form-group"><label>Ghi chú</label><input className="sbm-input" value={batchForm.notes} onChange={(event) => setBatchForm({ ...batchForm, notes: event.target.value })} /></div>
              <div className="sbm-modal-footer"><button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsBatchModalOpen(false)}>Hủy</button><button type="submit" className="sbm-btn sbm-btn-primary">Lưu</button></div>
            </form>
          </div>
        </div>
      )}


      {/* Modal - Receive Instrument (IN_SCR_002) */}


    </div>
  );
}


