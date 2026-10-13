import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import instrumentService from "../../api/instrumentService";
import repairService from "../../api/repairService";
import { brandService, instrumentModelService, warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { toInstrumentView } from "../../api/instrumentAdapter";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import {
  RefreshCw,
  TrendingUp,
  Package,
  CheckCircle,
  Wrench,
  AlertTriangle,
  Warehouse,
  Search,
  Filter,
  ChevronDown,
  Music,
  MapPin,
  Eye,
  Pencil,
  MoreHorizontal,
  Trash2,
  Download,
  X,
  Camera
} from "lucide-react";
import "./PersonnelManagement.css";
import "./InstrumentManagement.css";

export default function InstrumentManagement() {
  const [data, setData] = useState([]);
  const [catalogs, setCatalogs] = useState({ brands: [], models: [], locations: [] });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const location = useLocation();
  const [search, setSearch] = useState(location.state?.search || "");
  const [filterBrandId, setFilterBrandId] = useState(location.state?.filterBrandId || "");
  const [filterTypeId, setFilterTypeId] = useState(location.state?.filterTypeId || "");
  const [filterModelId, setFilterModelId] = useState(location.state?.filterModelId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCondition, setFilterCondition] = useState("");
  const [filterLocation, setFilterLocation] = useState("");
  const [summaryStats, setSummaryStats] = useState({
    total: 0,
    available: 0,
    outForRepair: 0,
    reserved: 0,
    damaged: 0,
    lost: 0
  });
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);
  const [repairContext, setRepairContext] = useState({ loading: false, error: "", activeOrder: null, completedOrder: null, cost: null });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  const [formData, setFormData] = useState({});
  const navigate = useNavigate();

  const loadData = async (targetPage = page, query = search, overrides = {}) => {
    setLoading(true);
    setError("");
    const brandIdVal = overrides.brandId !== undefined ? overrides.brandId : filterBrandId;
    const typeIdVal = overrides.typeId !== undefined ? overrides.typeId : filterTypeId;
    const modelIdVal = overrides.modelId !== undefined ? overrides.modelId : filterModelId;
    const statusVal = overrides.status !== undefined ? overrides.status : filterStatus;
    const conditionVal = overrides.condition !== undefined ? overrides.condition : filterCondition;
    const locationVal = overrides.locationId !== undefined ? overrides.locationId : filterLocation;
    try {
      const [result, summary, brands, models, locations] = await Promise.all([
        instrumentService.getAll({
          page: targetPage,
          pageSize: 20,
          search: query || undefined,
          brandId: brandIdVal || undefined,
          typeId: typeIdVal || undefined,
          modelId: modelIdVal || undefined,
          status: statusVal || undefined,
          condition: conditionVal || undefined,
          locationId: locationVal || undefined
        }),
        instrumentService.getSummary({
          search: query || undefined,
          brandId: brandIdVal || undefined,
          typeId: typeIdVal || undefined,
          modelId: modelIdVal || undefined,
          locationId: locationVal || undefined
        }).catch(() => null),
        brandService.getAll(),
        instrumentModelService.getAll(),
        warehouseLocationService.getAll(),
      ]);
      const nextCatalogs = { brands, models, locations };
      setCatalogs(nextCatalogs);
      setData(result.items.map((item) => toInstrumentView(item, nextCatalogs)));
      setTotal(result.total);
      setPage(result.page);
      if (summary) {
        setSummaryStats(summary);
      }
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(1, search); }, []);

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData({ condition: "Tốt", status: "CÓ SẴN", id: "", modelId: "", serial: "", locationId: "", purchasePrice: 0, currentCostPrice: 0 });
    setIsFormModalOpen(true);
  };

  const handleEditClick = (item) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsFormModalOpen(true);
    setActiveDropdown(null);
  };

  const handleViewDetails = async (item) => {
    setViewingItem(item);
    setIsDetailModalOpen(true);
    setRepairContext({ loading: false, error: "", activeOrder: null, completedOrder: null, cost: null });

    if (item.raw?.condition?.toLowerCase() !== "used") return;

    setRepairContext({ loading: true, error: "", activeOrder: null, completedOrder: null, cost: null });
    try {
      const orders = await repairService.getOrders({ instrumentId: item.instrumentId });
      const activeOrder = orders.find((order) => ["PENDING", "IN_PROGRESS"].includes(order.status));
      const completedOrder = orders.find((order) => order.status === "COMPLETED");
      const selectedOrder = activeOrder || completedOrder;
      let cost = null;
      let costError = "";
      try {
        cost = selectedOrder
          ? await repairService.getCostByOrder(selectedOrder.repairOrderId)
          : await repairService.getCostByInstrument(item.instrumentId);
      } catch (cause) {
        costError = apiErrorMessage(cause, "Không thể tải chi phí sửa chữa.");
      }
      setRepairContext({
        loading: false,
        error: costError,
        activeOrder: activeOrder || null,
        completedOrder: completedOrder || null,
        cost,
      });
    } catch (cause) {
      setRepairContext({ loading: false, error: apiErrorMessage(cause, "Không thể tải thông tin sửa chữa."), activeOrder: null, completedOrder: null, cost: null });
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setFormData({ ...formData, image: url });
    }
  };

  const handleSave = async () => {
    const model = catalogs.models.find((item) => item.modelId === Number(formData.modelId));
    if (!model || (!editingItem && !formData.id?.trim())) {
      setError("Vui lòng chọn model và nhập mã đàn.");
      return;
    }
    const payload = {
      instrumentTypeId: model.instrumentTypeId,
      modelId: model.modelId,
      serialNumber: formData.serial || null,
      condition: formData.condition === "Tốt" ? "New" : formData.condition === "Trung bình" ? "Used" : formData.condition,
      purchasePrice: Number(formData.purchasePrice) || 0,
      currentCostPrice: Number(formData.currentCostPrice) || 0,
      warehouseId: catalogs.locations.find((item) => item.locationId === Number(formData.locationId))?.warehouseId || formData.raw?.warehouseId || null,
      locationId: Number(formData.locationId) || null,
      notes: formData.raw?.notes || null,
    };
    try {
      if (editingItem) {
        await instrumentService.update(editingItem.instrumentId, {
          ...payload,
          status: { "CÓ SẴN": "Available", "ĐANG LƯU KHO": "Reserved", "CHỜ XUẤT": "Reserved", "CHỜ SỬA CHỮA": "Out-for-repair", "CHƯA SỬA CHỮA": "Out-for-repair" }[formData.status] || formData.raw?.status || "Available",
          color: formData.raw?.color || null,
          size: formData.raw?.size || null,
        });
      } else {
        await instrumentService.create({ ...payload, inventoryNumber: formData.id.trim() });
      }
      setIsFormModalOpen(false);
      await loadData(page);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể lưu nhạc cụ."));
    }
  };

  const handleDelete = async () => {
    if (deletingItem) {
      try {
        await instrumentService.remove(deletingItem.instrumentId);
        setIsDeleteModalOpen(false);
        setDeletingItem(null);
        await loadData(page);
      } catch (cause) {
        setError(apiErrorMessage(cause, "Không thể xóa nhạc cụ."));
      }
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (e.target.closest(".im-dropdown-container")) return;
      setActiveDropdown(null);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  function renderCondition(condition) {
    if (condition === "Tốt") {
      return (
        <span className="im-badge im-badge-success">
          <span className="im-badge-dot im-bg-success"></span>Tốt
        </span>
      );
    } else if (condition === "Trung bình") {
      return (
        <span className="im-badge im-badge-warning">
          <span className="im-badge-dot im-bg-warning"></span>Trung bình
        </span>
      );
    }
    return (
      <span className="im-badge im-badge-danger">
          <span className="im-badge-dot im-bg-danger"></span>{condition || "—"}
      </span>
    );
  }

  function renderStatus(status) {
    if (status === "CÓ SẴN") {
      return <span className="im-status im-status-ready">CÓ SẴN</span>;
    } else if (status === "CHỜ SỬA CHỮA" || status === "CHƯA SỬA CHỮA") {
      return <span className="im-status im-status-repair">CHỜ SỬA CHỮA</span>;
    } else if (status === "CHỜ XUẤT") {
      return <span className="im-status im-status-pending-outbound">CHỜ XUẤT</span>;
    } else if (status === "BỊ MẤT" || status === "Lost" || status === "Bị mất") {
      return <span className="im-status im-status-lost">BỊ MẤT</span>;
    }
    return <span className="im-status im-status-storage">{status}</span>;
  }

  function renderInstrumentType(item) {
    const isUsed = item.raw?.condition?.toLowerCase() === "used";
    return (
      <span className={`im-type-badge ${isUsed ? "im-type-used" : "im-type-new"}`}>
        {isUsed ? "Đàn cũ" : "Đàn mới"}
      </span>
    );
  }

  const formatCurrency = (value) => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} đ`;
  const viewingIsUsed = viewingItem?.raw?.condition?.toLowerCase() === "used";
  const viewingPurchasePrice = Number(viewingItem?.raw?.purchasePrice) || 0;
  const activeRepairPartsCost = Number(repairContext.cost?.repairOrderPartsCost) || 0;
  const completedRepairPartsCost = Number(repairContext.cost?.repairOrderPartsCost)
    || Number(repairContext.cost?.totalRepairPartsCost)
    || Math.max(0, (Number(viewingItem?.raw?.currentCostPrice) || 0) - viewingPurchasePrice);
  const priceAfterRepair = repairContext.activeOrder
    ? (Number(repairContext.cost?.currentCostPrice) || viewingPurchasePrice) + activeRepairPartsCost
    : Number(repairContext.cost?.currentCostPrice) || Number(viewingItem?.raw?.currentCostPrice) || viewingPurchasePrice;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="im-main-content">
          <div className="im-container">
            
            <div className="im-header">
              <h1 className="im-title">Quản Lý Nhạc Cụ Piano</h1>
              <div className="im-header-actions">
                <button className="im-btn im-btn-outline" onClick={() => loadData(1, search)}>
                  <RefreshCw size={14} />
                  Làm mới
                </button>
              </div>
            </div>

            <div className="im-kpi-grid">
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">TỔNG NHẠC CỤ</span>
                  <div className="im-kpi-value">{summaryStats.total || total}</div>
                  <span className="im-kpi-trend im-text-success">
                    <TrendingUp size={12} /> Toàn bộ kho
                  </span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-blue-light im-text-blue">
                  <Package size={20} />
                </div>
              </div>
              
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">CÓ SẴN</span>
                  <div className="im-kpi-value im-text-success">{summaryStats.available}</div>
                  <span className="im-kpi-desc">Sẵn sàng sử dụng</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-success-light im-text-success">
                  <CheckCircle size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">CHỜ SỬA CHỮA</span>
                  <div className="im-kpi-value im-text-warning">{summaryStats.outForRepair}</div>
                  <span className="im-kpi-desc im-text-warning">Đàn cũ chờ sửa chữa</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-warning-light im-text-warning">
                  <Wrench size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">CHỜ XUẤT</span>
                  <div className="im-kpi-value im-text-primary">{summaryStats.reserved}</div>
                  <span className="im-kpi-desc im-text-primary">Đã chọn xuất kho</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-primary-light im-text-primary">
                  <Warehouse size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">HƯ HỎNG</span>
                  <div className="im-kpi-value im-text-amber">{summaryStats.damaged}</div>
                  <span className="im-kpi-desc im-text-amber">Cần thẩm định / sửa</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-amber-light im-text-amber">
                  <AlertTriangle size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">BỊ MẤT</span>
                  <div className="im-kpi-value im-text-danger">{summaryStats.lost}</div>
                  <span className="im-kpi-desc im-text-danger">Ghi nhận thất thoát</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-danger-light im-text-danger">
                  <AlertTriangle size={20} />
                </div>
              </div>
            </div>

            <div className="im-filter-section">
              <div className="im-search-row">
                <div className="im-search-box">
                  <Search className="im-search-icon" size={16} />
                  <input type="text" className="im-search-input" placeholder="Tìm theo tên đàn, model, số serial..." value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") loadData(1, search); }} />
                </div>
                <button className="im-btn im-btn-dark" onClick={() => loadData(1, search)}>
                  <Filter size={14} />
                  LỌC
                </button>
              </div>
              
              <div className="im-filter-grid">
                <div className="im-filter-item">
                  <label>MODEL</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterModelId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterModelId(val);
                        loadData(1, search, { modelId: val });
                      }}
                    >
                      <option value="">Tất cả Model</option>
                      {catalogs.models.map(m => {
                        const brand = catalogs.brands.find(b => b.brandId === m.brandId);
                        return (
                          <option key={m.modelId} value={m.modelId}>
                            {m.modelName}{brand ? ` (${brand.brandName})` : ''}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>TRẠNG THÁI</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterStatus}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterStatus(val);
                        loadData(1, search, { status: val });
                      }}
                    >
                      <option value="">Tất cả Trạng thái</option>
                      <option value="Available">Có sẵn</option>
                      <option value="Out-for-repair">Chờ sửa chữa</option>
                      <option value="Reserved">Chờ xuất</option>
                      <option value="Lost">Bị mất</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>PHÂN LOẠI ĐÀN</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterCondition}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterCondition(val);
                        loadData(1, search, { condition: val });
                      }}
                    >
                      <option value="">Tất cả phân loại</option>
                      <option value="New">Đàn mới</option>
                      <option value="Used">Đàn cũ</option>
                      <option value="Damaged">Hư hỏng</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>VỊ TRÍ</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterLocation}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterLocation(val);
                        loadData(1, search, { locationId: val });
                      }}
                    >
                      <option value="">Tất cả Vị trí</option>
                      {catalogs.locations.map(l => <option key={l.locationId} value={l.locationId}>{l.locationCode}</option>)}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
            </div>

            <div className="im-table-card">
              {error && <p className="login-error" role="alert">{error}</p>}
              {loading && <p>Đang tải nhạc cụ...</p>}
              <div className="im-table-responsive">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th className="text-center"><input type="checkbox" className="im-checkbox" /></th>
                      <th className="text-center">SỐ SERIAL</th>
                      <th>TÊN ĐÀN & THƯƠNG HIỆU</th>
                      <th>MODEL</th>
                      <th className="text-center">PHÂN LOẠI</th>
                      <th className="text-center">TRẠNG THÁI</th>
                      <th className="text-center">THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id}>
                        <td className="text-center"><input type="checkbox" className="im-checkbox" /></td>
                        <td className="text-center">
                          <span className="im-id-badge">{item.serial || "—"}</span>
                        </td>
                        <td>
                          <div className="im-item-info">
                            {item.image ? (
                              <img src={item.image} alt={item.name} className="im-item-img" />
                            ) : (
                              <div className="im-item-img-placeholder">
                                <Music size={14} />
                              </div>
                            )}
                            <div>
                              <div className="im-item-name">{item.name}</div>
                              <div className="im-item-brand">{item.brand}</div>
                            </div>
                          </div>
                        </td>
                        <td className="im-font-mono">{item.model}</td>
                        <td className="text-center">{renderInstrumentType(item)}</td>
                        <td className="text-center">{renderStatus(item.status)}</td>
                        <td className="text-center im-dropdown-container">
                          <div className="im-actions">
                            <button onClick={() => handleViewDetails(item)} className="im-icon-btn" title="Xem chi tiết">
                              <Eye size={16} />
                            </button>
                            <button onClick={() => handleEditClick(item)} className="im-icon-btn" title="Chỉnh sửa">
                              <Pencil size={16} />
                            </button>
                            <div className="im-dropdown-wrapper">
                              <button onClick={() => setActiveDropdown(activeDropdown === item.id ? null : item.id)} className="im-icon-btn" title="Thêm">
                                <MoreHorizontal size={16} />
                              </button>
                              {activeDropdown === item.id && (
                                <div className="im-dropdown-menu">
                                  <button onClick={() => { setDeletingItem(item); setIsDeleteModalOpen(true); setActiveDropdown(null); }} className="im-dropdown-item text-danger">
                                    <Trash2 size={14} />
                                    Xóa đàn
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="im-pagination-bar">
                <div className="im-pagination-info">
                  <span className="im-dot"></span>
                  <span>Hiển thị <strong>{data.length ? (page - 1) * 20 + 1 : 0} - {(page - 1) * 20 + data.length}</strong> trên tổng số <strong>{total}</strong> nhạc cụ</span>
                </div>
                <div className="im-pagination-controls">
                  <button className="im-page-btn" disabled={page <= 1} onClick={() => loadData(page - 1, search)}>‹</button>
                  <button className="im-page-btn active">{page}</button>
                  <button className="im-page-btn" disabled={page * 20 >= total} onClick={() => loadData(page + 1, search)}>›</button>
                </div>
                <button className="im-btn im-btn-outline im-btn-sm">
                  <Download size={14} />
                  Xuất CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {isFormModalOpen && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                <Music size={20} className="im-text-primary" />
                {editingItem ? "Sửa Thông Tin Đàn" : "Thêm Đàn Mới"}
              </h3>
              <button onClick={() => setIsFormModalOpen(false)} className="im-close-btn">
                <X size={20} />
              </button>
            </div>
            <div className="im-modal-body">
              <div className="im-form-img-row">
                <div className="im-form-img-preview">
                  {formData.image ? (
                    <>
                      <img src={formData.image} alt="Preview" />
                      <div className="im-form-img-overlay">
                        <Pencil size={20} />
                        <input type="file" accept="image/*" onChange={handleImageChange} />
                      </div>
                    </>
                  ) : (
                    <>
                      <Camera size={24} color="#94a3b8" />
                      <input type="file" accept="image/*" onChange={handleImageChange} />
                    </>
                  )}
                </div>
                <div className="im-form-img-text">
                  <h4>Ảnh đại diện nhạc cụ</h4>
                  <p>Hỗ trợ JPG, PNG, WEBP. Tối đa 5MB.</p>
                  {formData.image && (
                    <button onClick={() => setFormData({...formData, image: undefined})} className="im-btn-link text-danger">
                      Gỡ ảnh
                    </button>
                  )}
                </div>
              </div>

              <div className="im-form-grid">
                <div className="im-form-group">
                  <label>Mã đàn</label>
                  <input className="im-input" value={formData.id || ""} disabled={Boolean(editingItem)} onChange={(event) => setFormData({ ...formData, id: event.target.value })} />
                </div>
                <div className="im-form-group">
                  <label>Thương hiệu</label>
                  <select className="im-select" value={formData.brand || ""} onChange={(event) => setFormData({ ...formData, brand: event.target.value, modelId: "" })}>
                    <option value="">Chọn thương hiệu</option>
                    {catalogs.brands.map((brand) => <option key={brand.brandId} value={brand.brandName}>{brand.brandName}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Tên Đàn</label>
                  <input type="text" value={formData.name || ""} className="im-input" readOnly placeholder="Chọn model để hiển thị tên đàn" />
                </div>
                <div className="im-form-group">
                  <label>Model</label>
                  <select className="im-select" value={formData.modelId || ""} onChange={(event) => {
                    const model = catalogs.models.find((item) => item.modelId === Number(event.target.value));
                    setFormData({ ...formData, modelId: event.target.value, model: model?.modelName || "", name: [formData.brand, model?.modelName].filter(Boolean).join(" ") });
                  }}>
                    <option value="">Chọn model</option>
                    {catalogs.models.filter((model) => !formData.brand || catalogs.brands.find((brand) => brand.brandId === model.brandId)?.brandName === formData.brand).map((model) => <option key={model.modelId} value={model.modelId}>{model.modelName}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Số Serial</label>
                  <input type="text" value={formData.serial || ""} onChange={(e) => setFormData({ ...formData, serial: e.target.value })} className="im-input" placeholder="VD: YU123456" />
                </div>
                <div className="im-form-group full-width">
                  <label>Vị trí</label>
                  <select className="im-select" value={formData.locationId || ""} onChange={(event) => setFormData({ ...formData, locationId: event.target.value })}>
                    <option value="">Chọn vị trí</option>
                    {catalogs.locations.map((location) => <option key={location.locationId} value={location.locationId}>{location.locationCode}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Tình trạng</label>
                  <div className="im-select-wrapper">
                    <select value={formData.condition || "Tốt"} onChange={(e) => setFormData({ ...formData, condition: e.target.value })} className="im-select">
                      <option value="Tốt">Tốt</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Hư hỏng">Hư hỏng</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-form-group">
                  <label>Trạng thái</label>
                  <div className="im-select-wrapper">
                    <select value={formData.status || "CÓ SẴN"} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="im-select">
                      <option value="CÓ SẴN">CÓ SẴN</option>
                      <option value="CHỜ SỬA CHỮA">CHỜ SỬA CHỮA</option>
                      <option value="ĐANG LƯU KHO">ĐANG LƯU KHO</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
              {error && <p className="login-error" role="alert">{error}</p>}
            </div>
            <div className="im-modal-footer">
              <button onClick={() => setIsFormModalOpen(false)} className="im-btn im-btn-outline">Hủy</button>
              <button onClick={handleSave} className="im-btn im-btn-primary">{editingItem ? "Lưu Thay Đổi" : "Tạo Mới"}</button>
            </div>
          </div>
        </div>
      )}

      {isDetailModalOpen && viewingItem && (
        <div className="im-modal-overlay">
          <div className="im-modal im-detail-modal">
            <button onClick={() => setIsDetailModalOpen(false)} className="im-close-btn absolute">
              <X size={20} />
            </button>
            <div className="im-detail-header">
              {viewingItem.image ? (
                <img src={viewingItem.image} alt={viewingItem.name} className="im-detail-img" />
              ) : (
                <div className="im-detail-img-placeholder">
                  <Music size={32} />
                </div>
              )}
              <h2 className="im-detail-name">{viewingItem.name}</h2>
              <p className="im-detail-brand">{viewingItem.brand} • {viewingItem.model}</p>
              <div className="im-detail-header-badges">
                <span className="im-detail-id">{viewingItem.id}</span>
                {renderInstrumentType(viewingItem)}
              </div>
            </div>

            <div className="im-detail-list">
              <div className="im-detail-row">
                <span>Số Serial</span>
                <strong>{viewingItem.serial}</strong>
              </div>
              <div className="im-detail-row">
                <span>Tình trạng</span>
                {renderCondition(viewingItem.condition)}
              </div>
              <div className="im-detail-row">
                <span>Trạng thái</span>
                {renderStatus(viewingItem.status)}
              </div>
              <div className="im-detail-row">
                <span>Vị trí</span>
                <strong><MapPin size={16} style={{marginRight: '4px'}}/> {viewingItem.location}</strong>
              </div>
              <div className="im-detail-row border-top">
                <span>Giá nhập</span>
                <strong className="im-price-value">{formatCurrency(viewingPurchasePrice)}</strong>
              </div>

              {viewingIsUsed && repairContext.loading && (
                <div className="im-repair-loading"><RefreshCw size={15} className="im-spin" /> Đang tải thông tin sửa chữa...</div>
              )}

              {viewingIsUsed && repairContext.error && (
                <div className="im-repair-error">{repairContext.error}</div>
              )}

              {viewingIsUsed && !repairContext.loading && repairContext.activeOrder && (
                <div className="im-active-repair-card">
                  <div className="im-active-repair-heading">
                    <div>
                      <span className="im-active-repair-label">Đơn sửa chữa đang thực hiện</span>
                      <strong>#{repairContext.activeOrder.repairOrderId}</strong>
                    </div>
                    <span className="im-repair-status-badge">
                      {repairContext.activeOrder.status === "IN_PROGRESS" ? "Đang sửa chữa" : "Chờ sửa chữa"}
                    </span>
                  </div>
                  <div className="im-repair-meta-grid">
                    <div><span>Kỹ thuật viên</span><strong>{repairContext.activeOrder.technicianUsername || "Chưa phân công"}</strong></div>
                    <div><span>Ngày bắt đầu</span><strong>{repairContext.activeOrder.startDate ? new Date(repairContext.activeOrder.startDate).toLocaleDateString("vi-VN") : "Chưa bắt đầu"}</strong></div>
                    <div><span>Chi phí linh kiện</span><strong>{formatCurrency(activeRepairPartsCost)}</strong></div>
                    <div><span>Giá dự kiến sau sửa</span><strong className="im-price-value">{formatCurrency(priceAfterRepair)}</strong></div>
                  </div>
                  <button
                    type="button"
                    className="im-view-repair-button"
                    onClick={() => navigate(`/repair/${repairContext.activeOrder.repairOrderId}`, {
                      state: {
                        repairOrderId: repairContext.activeOrder.repairOrderId,
                        instrumentId: viewingItem.instrumentId,
                      },
                    })}
                  >
                    <Wrench size={15} /> Xem chi tiết trên trang Sửa chữa
                  </button>
                </div>
              )}

              {viewingIsUsed && !repairContext.loading && !repairContext.activeOrder && repairContext.completedOrder && (
                <div className="im-active-repair-card im-completed-repair-card">
                  <div className="im-active-repair-heading">
                    <div>
                      <span className="im-active-repair-label">Lần sửa chữa gần nhất</span>
                      <strong>#{repairContext.completedOrder.repairOrderId}</strong>
                    </div>
                    <span className="im-repair-status-badge im-repair-status-completed">Đã sửa chữa</span>
                  </div>
                  <div className="im-repair-meta-grid">
                    <div><span>Kỹ thuật viên</span><strong>{repairContext.completedOrder.technicianUsername || "Chưa cập nhật"}</strong></div>
                    <div><span>Ngày hoàn thành</span><strong>{repairContext.completedOrder.completionDate ? new Date(repairContext.completedOrder.completionDate).toLocaleDateString("vi-VN") : "Chưa cập nhật"}</strong></div>
                    <div><span>Chi phí phụ tùng</span><strong>{formatCurrency(completedRepairPartsCost)}</strong></div>
                    <div><span>Giá sau sửa chữa</span><strong className="im-price-value">{formatCurrency(priceAfterRepair)}</strong></div>
                  </div>
                  <button
                    type="button"
                    className="im-view-repair-button"
                    onClick={() => navigate(`/repair/${repairContext.completedOrder.repairOrderId}`, {
                      state: {
                        repairOrderId: repairContext.completedOrder.repairOrderId,
                        instrumentId: viewingItem.instrumentId,
                      },
                    })}
                  >
                    <Wrench size={15} /> Xem hạng mục và phụ tùng đã sửa chữa
                  </button>
                </div>
              )}

              {viewingIsUsed && !repairContext.loading && !repairContext.activeOrder && !repairContext.completedOrder && (
                <div className="im-detail-row">
                  <span>Sửa chữa</span>
                  <strong>Chờ sửa chữa</strong>
                </div>
              )}

              <div className="im-detail-row border-top">
                <span>Cập nhật cuối</span>
                <span>{viewingItem.updatedAt}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && deletingItem && (
        <div className="im-modal-overlay">
          <div className="im-modal im-modal-sm text-center">
            <div className="im-warning-icon">
              <AlertTriangle size={32} />
            </div>
            <h3 className="im-modal-title center">Xóa {deletingItem.id}?</h3>
            <p className="im-modal-desc">Bạn có chắc chắn muốn xóa đàn <b>{deletingItem.name}</b> khỏi hệ thống? Hành động này không thể hoàn tác.</p>
            <div className="im-modal-actions-flex">
              <button onClick={() => setIsDeleteModalOpen(false)} className="im-btn im-btn-outline flex-1">Hủy bỏ</button>
              <button onClick={handleDelete} className="im-btn im-btn-danger flex-1">Xóa ngay</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
