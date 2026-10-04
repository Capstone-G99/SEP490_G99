import { useState, useEffect } from "react";
import { Header } from "../../components/header/Header";
import { Footer } from "../../components/footer/Footer";
import Sidebar from "../../components/sidebar/Sidebar";
import {
  RefreshCw,
  Plus,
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

const mockData = [
  { id: "PB-1024", brand: "Yamaha", name: "YAMAHA U1", model: "U1", serial: "YU123456", condition: "Tốt", status: "CÓ SẴN", location: "A1-2", updatedAt: "19/05/2024" },
  { id: "PB-1025", brand: "Steinway & Sons", name: "STEINWAY & SONS MODEL D", model: "Model D", serial: "SS598231", condition: "Hư hỏng", status: "ĐANG SỬA CHỮA", location: "B4-3", updatedAt: "18/05/2024" },
  { id: "PB-1026", brand: "Kawai", name: "KAWAI K-300", model: "K-300", serial: "KW271822", condition: "Tốt", status: "ĐANG LƯU KHO", location: "A6-5", updatedAt: "20/05/2024" },
  { id: "PB-1027", brand: "Bösendorfer", name: "BÖSENDORFER 214VC", model: "214VC", serial: "BD51092", condition: "Trung bình", status: "CÓ SẴN", location: "B1-6", updatedAt: "21/05/2024" },
  { id: "PB-1028", brand: "Yamaha", name: "YAMAHA C7X", model: "C7X", serial: "YU998877", condition: "Tốt", status: "CÓ SẴN", location: "A8-1", updatedAt: "22/05/2024" },
];

export default function InstrumentManagement() {
  const [data, setData] = useState(mockData);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  const [formData, setFormData] = useState({});

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData({ condition: "Tốt", status: "CÓ SẴN", name: "", brand: "", model: "", serial: "", location: "", image: undefined });
    setIsFormModalOpen(true);
  };

  const handleEditClick = (item) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsFormModalOpen(true);
    setActiveDropdown(null);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setFormData({ ...formData, image: url });
    }
  };

  const handleSave = () => {
    const dateStr = new Date().toLocaleDateString("vi-VN");
    if (editingItem) {
      setData(data.map((i) => (i.id === editingItem.id ? { ...i, ...formData, updatedAt: dateStr } : i)));
    } else {
      const newItem = {
        ...formData,
        id: `PB-${Math.floor(Math.random() * 9000) + 1000}`,
        updatedAt: dateStr,
      };
      setData([newItem, ...data]);
    }
    setIsFormModalOpen(false);
  };

  const handleDelete = () => {
    if (deletingItem) {
      setData(data.filter((i) => i.id !== deletingItem.id));
      setIsDeleteModalOpen(false);
      setDeletingItem(null);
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
        <span className="im-badge-dot im-bg-danger"></span>Hư hỏng
      </span>
    );
  }

  function renderStatus(status) {
    if (status === "CÓ SẴN") {
      return <span className="im-status im-status-ready">CÓ SẴN</span>;
    } else if (status === "ĐANG SỬA CHỮA") {
      return <span className="im-status im-status-repair">ĐANG SỬA CHỮA</span>;
    }
    return <span className="im-status im-status-storage">ĐANG LƯU KHO</span>;
  }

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
                <button className="im-btn im-btn-outline">
                  <RefreshCw size={14} />
                  Làm mới
                </button>
                <button onClick={handleAddClick} className="im-btn im-btn-primary">
                  <Plus size={16} />
                  Thêm Đàn Mới
                </button>
              </div>
            </div>

            <div className="im-kpi-grid">
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">TỔNG NHẠC CỤ</span>
                  <div className="im-kpi-value">{data.length}</div>
                  <span className="im-kpi-trend im-text-success">
                    <TrendingUp size={12} /> +1 tuần này
                  </span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-blue-light im-text-blue">
                  <Package size={20} />
                </div>
              </div>
              
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">CÓ SẴN</span>
                  <div className="im-kpi-value im-text-success">{data.filter(i => i.status === "CÓ SẴN").length}</div>
                  <span className="im-kpi-desc">Sẵn sàng sử dụng</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-success-light im-text-success">
                  <CheckCircle size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">ĐANG SỬA CHỮA</span>
                  <div className="im-kpi-value im-text-warning">{data.filter(i => i.status === "ĐANG SỬA CHỮA").length}</div>
                  <span className="im-kpi-desc im-text-warning">Tiến độ 60%</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-warning-light im-text-warning">
                  <Wrench size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">HƯ HỎNG</span>
                  <div className="im-kpi-value im-text-danger">{data.filter(i => i.condition === "Hư hỏng").length}</div>
                  <span className="im-kpi-desc im-text-danger">Chờ linh kiện</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-danger-light im-text-danger">
                  <AlertTriangle size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">ĐANG LƯU KHO</span>
                  <div className="im-kpi-value im-text-primary">{data.filter(i => i.status === "ĐANG LƯU KHO").length}</div>
                  <span className="im-kpi-desc im-text-primary">Lưu kho định kỳ</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-primary-light im-text-primary">
                  <Warehouse size={20} />
                </div>
              </div>
            </div>

            <div className="im-filter-section">
              <div className="im-search-row">
                <div className="im-search-box">
                  <Search className="im-search-icon" size={16} />
                  <input type="text" className="im-search-input" placeholder="Tìm theo tên đàn, model, số serial..." />
                </div>
                <button className="im-btn im-btn-dark">
                  <Filter size={14} />
                  LỌC
                </button>
              </div>
              
              <div className="im-filter-grid">
                <div className="im-filter-item">
                  <label>LOẠI ĐÀN</label>
                  <div className="im-select-wrapper">
                    <select className="im-select">
                      <option>Tất cả Loại đàn</option>
                      <option>Grand Piano</option>
                      <option>Upright Piano</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>THƯƠNG HIỆU</label>
                  <div className="im-select-wrapper">
                    <select className="im-select">
                      <option>Tất cả Thương hiệu</option>
                      <option>Yamaha</option>
                      <option>Steinway & Sons</option>
                      <option>Kawai</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>TÌNH TRẠNG</label>
                  <div className="im-select-wrapper">
                    <select className="im-select">
                      <option>Tất cả Tình trạng</option>
                      <option>Tốt</option>
                      <option>Trung bình</option>
                      <option>Hư hỏng</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>TRẠNG THÁI</label>
                  <div className="im-select-wrapper">
                    <select className="im-select">
                      <option>Tất cả Trạng thái</option>
                      <option>Có sẵn</option>
                      <option>Đang sửa chữa</option>
                      <option>Đang lưu kho</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>VỊ TRÍ</label>
                  <div className="im-select-wrapper">
                    <select className="im-select">
                      <option>Tất cả Vị trí</option>
                      <option>Block A</option>
                      <option>Block B</option>
                      <option>Khu sửa chữa</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
            </div>

            <div className="im-table-card">
              <div className="im-table-responsive">
                <table className="im-table">
                  <thead>
                    <tr>
                      <th className="text-center"><input type="checkbox" className="im-checkbox" /></th>
                      <th className="text-center">MÃ ĐÀN</th>
                      <th>TÊN ĐÀN & THƯƠNG HIỆU</th>
                      <th>MODEL</th>
                      <th>SỐ SERIAL</th>
                      <th className="text-center">TÌNH TRẠNG</th>
                      <th className="text-center">TRẠNG THÁI</th>
                      <th>VỊ TRÍ</th>
                      <th className="text-center">CẬP NHẬT</th>
                      <th className="text-center">THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id}>
                        <td className="text-center"><input type="checkbox" className="im-checkbox" /></td>
                        <td className="text-center">
                          <span className="im-id-badge">{item.id}</span>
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
                        <td className="im-font-mono im-font-bold">{item.serial}</td>
                        <td className="text-center">{renderCondition(item.condition)}</td>
                        <td className="text-center">{renderStatus(item.status)}</td>
                        <td>
                          <span className="im-location-badge">
                            <MapPin size={12} style={{marginRight: '2px'}}/> {item.location}
                          </span>
                        </td>
                        <td className="text-center im-text-muted">{item.updatedAt}</td>
                        <td className="text-center im-dropdown-container">
                          <div className="im-actions">
                            <button onClick={() => { setViewingItem(item); setIsDetailModalOpen(true); }} className="im-icon-btn" title="Xem chi tiết">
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
                  <span>Hiển thị <strong>1 - {data.length}</strong> trên tổng số <strong>{data.length}</strong> nhạc cụ</span>
                </div>
                <div className="im-pagination-controls">
                  <button className="im-page-btn">‹</button>
                  <button className="im-page-btn active">1</button>
                  <button className="im-page-btn">2</button>
                  <button className="im-page-btn">›</button>
                </div>
                <button className="im-btn im-btn-outline im-btn-sm">
                  <Download size={14} />
                  Xuất CSV
                </button>
              </div>
            </div>
          </div>
        </div>
        <Footer />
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
                  <label>Thương hiệu</label>
                  <input type="text" value={formData.brand || ""} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="im-input" placeholder="VD: Yamaha" />
                </div>
                <div className="im-form-group">
                  <label>Tên Đàn</label>
                  <input type="text" value={formData.name || ""} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="im-input" placeholder="VD: YAMAHA U1" />
                </div>
                <div className="im-form-group">
                  <label>Model</label>
                  <input type="text" value={formData.model || ""} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="im-input" placeholder="VD: U1" />
                </div>
                <div className="im-form-group">
                  <label>Số Serial</label>
                  <input type="text" value={formData.serial || ""} onChange={(e) => setFormData({ ...formData, serial: e.target.value })} className="im-input" placeholder="VD: YU123456" />
                </div>
                <div className="im-form-group full-width">
                  <label>Vị trí</label>
                  <input type="text" value={formData.location || ""} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="im-input" placeholder="VD: A1-6" />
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
                      <option value="ĐANG SỬA CHỮA">ĐANG SỬA CHỮA</option>
                      <option value="ĐANG LƯU KHO">ĐANG LƯU KHO</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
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
          <div className="im-modal im-modal-sm">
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
              <span className="im-detail-id">{viewingItem.id}</span>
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
