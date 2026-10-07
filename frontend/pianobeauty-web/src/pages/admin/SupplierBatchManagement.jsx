import { useState, useEffect } from "react";
import Sidebar from "../../components/sidebar/Sidebar";
import { supplierService, batchService, receivingService } from "../../api/supplyService";
import instrumentService from "../../api/instrumentService";
import { apiErrorMessage } from "../../api/apiError";
import { brandService, instrumentTypeService, instrumentModelService, warehouseService } from "../../api/masterDataService";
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
  X,
  ShieldCheck,
  Save,
  Piano
} from "lucide-react";
import "./PersonnelManagement.css";
import "./SupplierBatchManagement.css";

export default function SupplierBatchManagement() {
  const [suppliers, setSuppliers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [batchDetails, setBatchDetails] = useState({});
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  
  const [supplierFilter, setSupplierFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Modals state
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({ batchCode: "", supplierId: "", orderDate: "", expectedShipDate: "", paymentMethod: "", warehouseId: 1, batchItems: [] });

  const [isReceivingModalOpen, setIsReceivingModalOpen] = useState(false);
  const [receivingBatchId, setReceivingBatchId] = useState(null);
  const [receivingForm, setReceivingForm] = useState({ portOfLoading: "", portOfDischarge: "", containerName: "", cifTotal: "", receivedDate: "", notes: "", warehouseId: 1 });

  const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);
  const [discrepancyBatchId, setDiscrepancyBatchId] = useState(null);
  const [discrepancyNotes, setDiscrepancyNotes] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [nextSuppliers, nextBatches, nextTypes, nextBrands, nextModels, nextWarehouses] = await Promise.all([supplierService.getAll(), batchService.getAll(), instrumentTypeService.getAll(), brandService.getAll(), instrumentModelService.getAll(), warehouseService.getAll()]);
      const details = await Promise.all(nextBatches.map((batch) => batchService.getById(batch.batchId)));
      setSuppliers(nextSuppliers);
      setTypes(nextTypes);
      setBrands(nextBrands);
      setModels(nextModels);
        setWarehouses(nextWarehouses);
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


  const selectedBatch = batchDetails[selectedBatchId];
  const selectedSupplier = suppliers.find((item) => item.supplierId === selectedBatch?.supplierId);
  const instrumentCount = Object.values(batchDetails).reduce((sum, detail) => sum + detail.instrumentCount, 0);

  const createPurchaseOrder = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const totalQuantity = poForm.batchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        
        const mappedItems = poForm.batchItems.map(item => {
          const selectedModel = models.find(m => m.modelId === Number(item.modelId));
          return {
            ...item,
            modelId: Number(item.modelId),
            instrumentTypeId: selectedModel ? selectedModel.instrumentTypeId : 1,
            quantity: Number(item.quantity || 1),
            year: item.year ? Number(item.year) : null,
            proposedPurchasePrice: item.proposedPurchasePrice ? Number(item.proposedPurchasePrice) : 0
          };
        });

        await batchService.create({
          batchCode: poForm.batchCode,
          supplierId: Number(poForm.supplierId),
          orderDate: poForm.orderDate,
          expectedShipDate: poForm.expectedShipDate,
          paymentMethod: poForm.paymentMethod,
          warehouseId: Number(poForm.warehouseId),
          status: "Pending",
          totalQuantity,
          batchItems: mappedItems
        });
      alert("Tạo đơn đặt hàng thành công!");
      setIsPoModalOpen(false);
      setPoForm({ batchCode: "", supplierId: "", orderDate: "", expectedShipDate: "", paymentMethod: "", warehouseId: 1, batchItems: [] });
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };

  const createReceivingRecord = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await receivingService.create({
        batchId: receivingBatchId,
        warehouseId: Number(receivingForm.warehouseId),
        notes: receivingForm.notes,
        portOfLoading: receivingForm.portOfLoading,
        portOfDischarge: receivingForm.portOfDischarge,
        containerName: receivingForm.containerName,
        cifTotal: Number(receivingForm.cifTotal),
        receivedDate: receivingForm.receivedDate
      });
      try {
        if (batchService.update) {
          await batchService.update(receivingBatchId, { status: "Received" });
        }
      } catch (err) {
        console.warn("Could not update batch status", err);
      }
      alert("Tạo phiếu nhập kho thành công!");
      setIsReceivingModalOpen(false);
      setReceivingForm({ portOfLoading: "", portOfDischarge: "", containerName: "", cifTotal: "", receivedDate: "", notes: "", warehouseId: 1 });
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };

  const reportDiscrepancy = (e) => {
    e.preventDefault();
    alert("Đã gửi báo cáo sai lệch thành công tới Quản lý!");
    setIsDiscrepancyModalOpen(false);
    setDiscrepancyNotes("");
  };

  const batchItemsList = batchDetails[selectedBatchId]?.batchItems || [];
  const visibleInstruments = batchItemsList.filter((item) => {
    const model = models.find(m => m.modelId === item.modelId);
    return (!typeFilter || item.instrumentTypeId === Number(typeFilter)) &&
    (!brandFilter || model?.brand?.brandId === Number(brandFilter)) &&
    (!statusFilter || item.condition === statusFilter) &&
    (!query || [item.serialNumber, model?.modelName].some((value) => value?.toLowerCase().includes(query.toLowerCase())));
  });

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="sbm-container" style={{ overflowY: 'auto' }}>
          {error && <p className="login-error" role="alert">{error}</p>}
          {loading && <p>Đang tải dữ liệu...</p>}
          
          <div className="sbm-header">
            <div>
              <h1 className="sbm-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Building2 size={28} style={{ color: "#8f55d9" }} />
                Quản Lý Đơn Đặt Hàng &amp; Nhập Kho
              </h1>
              <p className="sbm-text-muted" style={{ marginTop: "8px", fontSize: "13px", maxWidth: "800px", color: "#64748b" }}>
                Quản lý quy trình đặt hàng (Purchase Order), tiếp nhận tại kho và kiểm soát sai lệch.
              </p>
            </div>
            <div className="sbm-header-actions">
              <button className="sbm-btn sbm-btn-outline" type="button">
                <Download size={18} color="#475569" />
                <span>Xuất Dữ Liệu Lô Hàng (CSV)</span>
              </button>
              <button className="sbm-btn sbm-btn-primary" type="button" onClick={() => setIsPoModalOpen(true)}>
                <Piano size={18} color="#ffffff" />
                <span>Tạo Đơn Đặt Hàng</span>
              </button>
            </div>
          </div>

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
                  <span className="sbm-kpi-label">Đơn Hàng Ghi Nhận</span>
                  <div className="sbm-kpi-value">{batches.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tổng Sản Phẩm Đặt</span>
                  <div className="sbm-kpi-value">{instrumentCount}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Music size={22} /></div>
              </div>
            </div>
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label" style={{ color: '#9333ea' }}>Lô Đang Chọn</span>
                  <div className="sbm-kpi-value">{selectedBatch?.instrumentCount || 0}</div>
                </div>
                <div className="sbm-kpi-icon green" style={{ color: '#9333ea' }}><Archive size={22} /></div>
              </div>
            </div>
          </div>

          <div className="sbm-filter-bar">
            <div className="sbm-filter-item">
              <label>Nhà Cung Cấp</label>
              <div className="sbm-input-wrapper">
                <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
                  <option value="">Tất cả NCC</option>
                  {suppliers.map(s => <option key={s.supplierId} value={s.supplierId}>{s.supplierName}</option>)}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>
            <div className="sbm-filter-item">
              <label>Tìm Kiếm</label>
              <div className="sbm-input-wrapper">
                <Search className="sbm-input-icon left" size={18} />
                <input type="text" placeholder="Tìm kiếm..." value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="sbm-split-view">
            {/* Left Panel */}
            <div className="sbm-panel" style={{ flex: 1 }}>
              <div className="sbm-panel-header">
                <div className="sbm-panel-title">
                  <Database color="#8f55d9" size={20} />
                  <span>Danh Sách Đơn Nhập Hàng (PO)</span>
                </div>
                <span className="sbm-badge sbm-badge-gray">{batches.length}</span>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table">
                  <thead>
                    <tr>
                      <th>Mã PO</th>
                      <th>Nhà Cung Cấp</th>
                      <th>SL</th>
                      <th>Trạng Thái</th>
                      <th style={{ textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.filter((batch) => !supplierFilter || batch.supplierId === Number(supplierFilter)).map((batch) => {
                      const isPending = batch.status === "Pending" || !batch.receivedDate;
                      const isReceived = batch.status === "Received" || batch.receivedDate;
                      return (
                      <tr key={batch.batchId} className={selectedBatchId === batch.batchId ? 'active-row' : ''} onClick={() => setSelectedBatchId(batch.batchId)} style={{ cursor: 'pointer' }}>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <div className={selectedBatchId === batch.batchId ? 'sbm-status-dot active' : 'sbm-status-dot inactive'}></div>
                            <div>
                              <div className="sbm-text-bold">{batch.batchCode}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="sbm-badge sbm-badge-purple">{suppliers.find((s) => s.supplierId === batch.supplierId)?.supplierName || '-'}</span></td>
                        <td className="sbm-text-bold">{batchDetails[batch.batchId]?.instrumentCount || 0}</td>
                        <td><span className="sbm-badge sbm-badge-gray">{batch.status || (isPending ? "Pending" : "Received")}</span></td>
                        <td style={{ textAlign: 'right', minWidth: '220px' }}>
                          <button type="button" className="sbm-btn sbm-btn-outline" style={{ padding: '4px 8px', fontSize: '12px' }} onClick={(e) => { e.stopPropagation(); setSelectedBatchId(batch.batchId); }}>Xem</button>
                          {isPending && (
                            <>
                              <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px' }} onClick={(e) => { e.stopPropagation(); setReceivingBatchId(batch.batchId); setIsReceivingModalOpen(true); }}>Tạo Phiếu Nhập Kho</button>
                              <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px', background: '#dc2626', borderColor: '#dc2626' }} onClick={(e) => { e.stopPropagation(); setDiscrepancyBatchId(batch.batchId); setIsDiscrepancyModalOpen(true); }}>Báo Cáo Sai Lệch</button>
                            </>
                          )}
                          {!isPending && isReceived && (
                            <button type="button" className="sbm-btn sbm-btn-primary" style={{ padding: '4px 8px', fontSize: '12px', marginLeft: '8px', background: '#dc2626', borderColor: '#dc2626' }} onClick={(e) => { e.stopPropagation(); setDiscrepancyBatchId(batch.batchId); setIsDiscrepancyModalOpen(true); }}>Báo Cáo Sai Lệch</button>
                          )}
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>
            </div></div>
        </div>
      </main>

      {/* PO Modal */}
      {isPoModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "900px" }}>
            <div className="sbm-modal-header-dark">
              <h2 className="sbm-modal-title-light">Tạo Đơn Đặt Hàng (Purchase Order)</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsPoModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={createPurchaseOrder}>
              <div className="sbm-form-section">
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
                  <div className="sbm-form-group">
                    <label>Mã PO</label>
                    <input className="sbm-input" required value={poForm.batchCode} onChange={(e) => setPoForm({ ...poForm, batchCode: e.target.value })} />
                  </div>
                  <div className="sbm-form-group">
                    <label>Nhà cung cấp</label>
                    <select className="sbm-input" required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
                      <option value="">Chọn nhà cung cấp</option>
                      {suppliers.map(s => <option key={s.supplierId} value={s.supplierId}>{s.supplierName}</option>)}
                    </select>
                  </div>
                  <div className="sbm-form-group">
                    <label>Kho đích</label>
                    <select className="sbm-input" required value={poForm.warehouseId} onChange={(e) => setPoForm({ ...poForm, warehouseId: e.target.value })}>
                      <option value="">Chọn kho đích</option>
                      {warehouses.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
                    </select>
                  </div>
                  <div className="sbm-form-group">
                    <label>Ngày tạo</label>
                    <input type="date" className="sbm-input" required value={poForm.orderDate} onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })} />
                  </div>
                  <div className="sbm-form-group">
                    <label>Dự kiến Ship</label>
                    <input type="date" className="sbm-input" value={poForm.expectedShipDate} onChange={(e) => setPoForm({ ...poForm, expectedShipDate: e.target.value })} />
                  </div>
                  <div className="sbm-form-group">
                    <label>Phương thức thanh toán</label>
                    <input className="sbm-input" value={poForm.paymentMethod} onChange={(e) => setPoForm({ ...poForm, paymentMethod: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="sbm-form-section" style={{ marginTop: "16px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>
                <h3 style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <span>Chi tiết hàng hóa</span>
                  <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setPoForm({ ...poForm, batchItems: [...poForm.batchItems, { modelId: "", condition: "New", quantity: 1, year: "", origin: "", proposedPurchasePrice: "", serialNumber: "" }]})}>
                    <PlusCircle size={14} /> Thêm dòng
                  </button>
                </h3>
                <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th style={{ width: "30px" }}>No</th>
                        <th>Maker (Brand)</th>
                        <th>Model</th>
                        <th>Tình trạng</th>
                        <th>Số lượng</th>
                        <th>Năm SX</th>
                        <th>Quốc gia</th>
                        <th>Giá nhập (Dự kiến)</th>
                        <th>Serial (Tùy chọn)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {poForm.batchItems.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ textAlign: "center", color: "#64748b" }}>{idx + 1}</td>
                          <td className="sbm-text-bold" style={{ color: "#8f55d9" }}>
                            {models.find(m => m.modelId === Number(item.modelId))?.brand?.brandName || brands.find(b => b.brandId === models.find(m => m.modelId === Number(item.modelId))?.brandId)?.brandName || '-'}
                          </td>
                          <td>
                            <select className="sbm-input" required value={item.modelId} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].modelId = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px" }}>
                              <option value="">Chọn Model...</option>
                              {models.map(m => <option key={m.modelId} value={m.modelId}>{m.modelName}</option>)}
                            </select>
                          </td>
                          <td>
                            <select className="sbm-input" value={item.condition} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].condition = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px" }}>
                              <option value="New">Mới</option>
                              <option value="Used">Cũ</option>
                            </select>
                          </td>
                          <td><input type="number" min="1" className="sbm-input" required value={item.quantity} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].quantity = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px", width: "60px" }} /></td>
                          <td><input type="number" className="sbm-input" placeholder="Năm" value={item.year} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].year = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px", width: "70px" }} /></td>
                          <td><input type="text" className="sbm-input" placeholder="Origin" value={item.origin} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].origin = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px", width: "80px" }} /></td>
                          <td><input type="number" className="sbm-input" value={item.proposedPurchasePrice} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].proposedPurchasePrice = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px", width: "100px" }} /></td>
                          <td><input type="text" className="sbm-input" placeholder="Serial" value={item.serialNumber} onChange={(e) => {
                              const newItems = [...poForm.batchItems]; newItems[idx].serialNumber = e.target.value; setPoForm({ ...poForm, batchItems: newItems });
                            }} style={{ padding: "4px", width: "90px" }} /></td>
                          <td><button type="button" onClick={() => setPoForm({ ...poForm, batchItems: poForm.batchItems.filter((_, i) => i !== idx) })} style={{ color: "red", background: "none", border: "none", cursor: "pointer" }}><X size={16} /></button></td>
                        </tr>
                      ))}
                      <tr>
                        <td colSpan="4" style={{ textAlign: "right", fontWeight: "bold", padding: "12px 8px" }}>Total Quantity:</td>
                        <td style={{ fontWeight: "bold", padding: "12px 8px", color: "#10b981" }}>{poForm.batchItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)}</td>
                        <td colSpan="5"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsPoModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}>Lưu Đơn Đặt Hàng</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receiving Modal */}
      {isReceivingModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "600px" }}>
            <div className="sbm-modal-header-dark">
              <h2 className="sbm-modal-title-light">Tạo Phiếu Nhập Kho</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsReceivingModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={createReceivingRecord}>
              {/* PO Summary */}
              {(() => {
                const po = batchDetails[receivingBatchId];
                if (!po) return null;
                const supplierName = suppliers.find(s => s.supplierId === po.supplierId)?.supplierName || '-';
                const warehouseName = warehouses.find(w => w.warehouseId === po.warehouseId)?.warehouseName || '-';
                return (
                  <div style={{ backgroundColor: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "20px" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#334155", fontSize: "14px", fontWeight: "600" }}>Thông tin Đơn đặt hàng</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                      <div><span style={{ color: "#64748b" }}>Mã PO:</span> <strong style={{ color: "#0f172a" }}>{po.batchCode}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Nhà cung cấp:</span> <strong style={{ color: "#0f172a" }}>{supplierName}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Kho đích:</span> <strong style={{ color: "#0f172a" }}>{warehouseName}</strong></div>
                      <div><span style={{ color: "#64748b" }}>Tổng SL:</span> <strong style={{ color: "#0f172a" }}>{po.totalQuantity || po.instrumentCount || 0}</strong></div>
                    </div>
                  </div>
                );
              })()}
              {(() => {
                const po = batchDetails[receivingBatchId];
                if (!po || !po.batchItems || po.batchItems.length === 0) return null;
                return (
              <div style={{ marginTop: "20px", maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                <table className="sbm-table">
                  <thead style={{ position: "sticky", top: 0, backgroundColor: "#f8fafc" }}>
                    <tr>
                      <th>STT</th>
                      <th>Maker (Brand)</th>
                      <th>Model</th>
                      <th>Tình trạng</th>
                      <th>Số lượng</th>
                      <th>Serial</th>
                      <th>Giá dự kiến</th>
                    </tr>
                  </thead>
                  <tbody>
                    {po?.batchItems?.map((item, index) => {
                      const model = models.find(m => m.modelId === item.modelId);
                      const brand = brands.find(b => b.brandId === model?.brandId);
                      return (
                        <tr key={index}>
                          <td className="sbm-text-muted">{index + 1}</td>
                          <td className="sbm-text-bold" style={{ color: '#8f55d9' }}>{model?.brand?.brandName || brand?.brandName || '-'}</td>
                          <td className="sbm-text-bold" style={{ color: '#9333ea' }}>{model?.modelName || '-'}</td>
                          <td><span className="sbm-badge sbm-badge-gray">{item.condition || '-'}</span></td>
                          <td>{item.quantity || 1}</td>
                          <td><span className="sbm-badge sbm-badge-gray">{item.serialNumber || '-'}</span></td>
                          <td>{item.proposedPurchasePrice ? item.proposedPurchasePrice.toLocaleString() : '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
);
              })()}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div className="sbm-form-group">
                  <label>Cảng xuất (Port of Loading)</label>
                  <input className="sbm-input" required value={receivingForm.portOfLoading} onChange={(e) => setReceivingForm({ ...receivingForm, portOfLoading: e.target.value })} />
                </div>
                <div className="sbm-form-group">
                  <label>Cảng nhập (Port of Discharge)</label>
                  <input className="sbm-input" required value={receivingForm.portOfDischarge} onChange={(e) => setReceivingForm({ ...receivingForm, portOfDischarge: e.target.value })} />
                </div>
                <div className="sbm-form-group">
                  <label>Số Container</label>
                  <input className="sbm-input" required value={receivingForm.containerName} onChange={(e) => setReceivingForm({ ...receivingForm, containerName: e.target.value })} />
                </div>
                <div className="sbm-form-group">
                  <label>Tổng giá trị (CIF Total)</label>
                  <input type="number" className="sbm-input" required value={receivingForm.cifTotal} onChange={(e) => setReceivingForm({ ...receivingForm, cifTotal: e.target.value })} />
                </div>
                <div className="sbm-form-group">
                  <label>Ngày nhập</label>
                  <input type="date" className="sbm-input" required value={receivingForm.receivedDate} onChange={(e) => setReceivingForm({ ...receivingForm, receivedDate: e.target.value })} />
                </div>
                <div className="sbm-form-group">
                  <label>Kho đích</label>
                  <select className="sbm-input" value={receivingForm.warehouseId} onChange={(e) => setReceivingForm({ ...receivingForm, warehouseId: e.target.value })}>
                    <option value="">Chọn kho đích</option>
                    {warehouses.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
                  </select>
                </div>
                <div className="sbm-form-group" style={{ gridColumn: "1 / -1" }}>
                  <label>Ghi chú</label>
                  <textarea className="sbm-input" value={receivingForm.notes} onChange={(e) => setReceivingForm({ ...receivingForm, notes: e.target.value })}></textarea>
                </div>
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsReceivingModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}>Lưu Phiếu Nhập Kho</button>
              </div>
            </form>
          </div>
        </div>
      )}

            {/* Discrepancy Modal */}
      {isDiscrepancyModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "800px" }}>
            <div className="sbm-modal-header-dark" style={{ background: '#dc2626' }}>
              <h2 className="sbm-modal-title-light">Báo Cáo Sai Lệch</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsDiscrepancyModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={reportDiscrepancy}>
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po) return null;
                const supplierName = suppliers.find(s => s.supplierId === po.supplierId)?.supplierName || '-';
                const warehouseName = warehouses.find(w => w.warehouseId === po.warehouseId)?.warehouseName || '-';
                return (
                  <div style={{ backgroundColor: "#fef2f2", padding: "16px", borderRadius: "8px", border: "1px solid #fecaca", marginBottom: "20px" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#991b1b", fontSize: "14px", fontWeight: "600" }}>Thông tin Đơn đặt hàng</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                      <div><span style={{ color: "#b91c1c" }}>Mã PO:</span> <strong style={{ color: "#7f1d1d" }}>{po.batchCode}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Nhà cung cấp:</span> <strong style={{ color: "#7f1d1d" }}>{supplierName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Kho đích:</span> <strong style={{ color: "#7f1d1d" }}>{warehouseName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Tổng SL:</span> <strong style={{ color: "#7f1d1d" }}>{po.totalQuantity || po.instrumentCount || 0}</strong></div>
                    </div>
                  </div>
                );
              })()}
              
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po || !po.batchItems || po.batchItems.length === 0) return null;
                return (
                  <div style={{ marginBottom: "20px", maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    <table className="sbm-table">
                      <thead style={{ position: "sticky", top: 0, backgroundColor: "#f8fafc" }}>
                        <tr>
                          <th>STT</th>
                          <th>Model</th>
                          <th>Số lượng (PO)</th>
                          <th>Số lượng (Thực tế)</th>
                          <th>Lý do sai lệch chi tiết</th>
                        </tr>
                      </thead>
                      <tbody>
                        {po.batchItems.map((item, index) => {
                          const model = models.find(m => m.modelId === item.modelId);
                          return (
                            <tr key={index}>
                              <td className="sbm-text-muted">{index + 1}</td>
                              <td className="sbm-text-bold">{model?.modelName || '-'}</td>
                              <td>{item.quantity || 1}</td>
                              <td><input type="number" className="sbm-input" placeholder="SL Thực" style={{ padding: "4px", width: "80px" }} /></td>
                              <td><input type="text" className="sbm-input" placeholder="Lý do..." style={{ padding: "4px", width: "100%" }} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div className="sbm-form-group">
                <label>Ghi chú chung / Mô tả</label>
                <textarea className="sbm-input" rows="3" required value={discrepancyNotes} onChange={(e) => setDiscrepancyNotes(e.target.value)}></textarea>
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsDiscrepancyModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" style={{ background: '#dc2626', borderColor: '#dc2626' }}>Gửi Báo Cáo</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
