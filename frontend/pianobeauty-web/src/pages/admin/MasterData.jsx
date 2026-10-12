import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  brandService,
  instrumentModelService,
  instrumentTypeService,
} from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import instrumentService from "../../api/instrumentService";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import {
  Database,
  Plus,
  Upload,
  Download,
  Music,
  CheckCircle,
  TableProperties,
  Shapes,
  Building2,
  Ruler,
  Search,
  PlusCircle,
  Building,
  FilePlus,
  X,
  RefreshCw,
  Check,
  Save,
  Trash2
} from "lucide-react";
import "./PersonnelManagement.css"; 
import "./InstrumentManagement.css"; 
import "./MasterData.css"; 

export default function MasterData() {
  const navigate = useNavigate();
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", description: "", brandId: "", instrumentTypeId: "", typeCode: "", brandCode: "" });
  const [editingItem, setEditingItem] = useState(null);
  const [activeTab, setActiveTab] = useState("types");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("type");
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const openModalWith = (type, item = null) => {
    setError("");
    setModalType(type);
    setEditingItem(item);
    setForm({
      name: item?.typeName || item?.brandName || item?.modelName || "",
      description: item?.description || "",
      brandId: item?.brandId || "",
      instrumentTypeId: item?.instrumentTypeId || "",
      typeCode: item?.typeCode || "",
        brandCode: item?.brandCode || "",
    });
    setIsModalOpen(true);
  };

  const loadData = async () => {
    setError("");
    try {
      const [typeResult, brandResult, modelResult, instrumentResult] = await Promise.all([
        instrumentTypeService.getAll(),
        brandService.getAll(),
        instrumentModelService.getAll(),
        instrumentService.getEveryItem(),
      ]);
      setTypes(typeResult);
      setBrands(brandResult);
      setModels(modelResult);
      setInstruments(instrumentResult);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
  };

  useEffect(() => { loadData(); }, []);

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const handleToggleActive = async () => {
    if (!editingItem) return;
    const isCurrentlyActive = editingItem.isActive !== false; // handle case where it's undefined (meaning active)
    const actionText = isCurrentlyActive ? 'NGỪNG HOẠT ĐỘNG' : 'KÍCH HOẠT';

    if (isCurrentlyActive) {
      let hasLinkedInventory = false;
      if (modalType === 'type') {
        hasLinkedInventory = instruments.some((item) => item.instrumentTypeId === editingItem.instrumentTypeId);
      } else if (modalType === 'brand') {
        hasLinkedInventory = instruments.some((item) => models.find((model) => model.modelId === item.modelId)?.brandId === editingItem.brandId);
      } else if (modalType === 'model') {
        hasLinkedInventory = instruments.some((item) => item.modelId === editingItem.modelId);
      }

      if (hasLinkedInventory) {
        window.alert("Không thể xóa / ngừng hoạt động vì đang có tồn kho liên kết.");
        return;
      }
    }
    
    if (!window.confirm(`Bạn có chắc chắn muốn chuyển ${modalType === 'type' ? 'phân loại' : modalType === 'brand' ? 'thương hiệu' : 'dòng model'} này sang trạng thái ${actionText}?`)) return;
    
    setIsSaving(true);
    setError("");
    try {
      if (modalType === "type") {
        if (isCurrentlyActive) {
          await instrumentTypeService.remove(editingItem.instrumentTypeId);
        } else {
          await instrumentTypeService.update(editingItem.instrumentTypeId, { 
            typeName: editingItem.typeName, 
            description: editingItem.description, 
            typeCode: editingItem.typeCode, 
            isActive: true 
          });
        }
      } else if (modalType === "brand") {
        if (isCurrentlyActive) {
          await brandService.remove(editingItem.brandId);
        } else {
          await brandService.update(editingItem.brandId, {
            brandName: editingItem.brandName,
            description: editingItem.description,
            brandCode: editingItem.brandCode,
            isActive: true
          });
        }
      } else {
        if (isCurrentlyActive) {
          await instrumentModelService.remove(editingItem.modelId);
        } else {
          await instrumentModelService.update(editingItem.modelId, {
            modelName: editingItem.modelName,
            brandId: editingItem.brandId,
            instrumentTypeId: editingItem.instrumentTypeId,
            description: editingItem.description,
            isActive: true
          });
        }
      }
      
      await loadData();
      setIsSaving(false);
      closeModal();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể chuyển trạng thái dữ liệu."));
      setIsSaving(false);
    }
  };

  const saveMasterData = async () => {
    setIsSaving(true);
    setError("");
    try {
      const inputName = form.name.trim();
      if (!inputName) throw new Error("Vui lòng nhập tên dữ liệu.");
      
      if (modalType === "type") {
        const nameExists = types.find(t => t.typeName.toLowerCase() === inputName.toLowerCase() && t.instrumentTypeId !== editingItem?.instrumentTypeId);
        if (nameExists) throw new Error("Tên phân loại đã tồn tại.");

        let finalCode = (form.typeCode || "").trim();
        if (!finalCode) {
          finalCode = inputName.split(/\s+/).map(word => word[0].toUpperCase()).join('');
        }
        
        const codeExists = types.find(t => t.typeCode?.toLowerCase() === finalCode.toLowerCase() && t.instrumentTypeId !== editingItem?.instrumentTypeId);
        if (codeExists) {
           if (!(form.typeCode || "").trim()) {
              throw new Error(`Mã phân loại tự động tạo "${finalCode}" đã tồn tại. Vui lòng tự nhập mã khác.`);
           } else {
              throw new Error("Mã phân loại đã tồn tại.");
           }
        }

        const payload = { typeName: inputName, description: form.description, typeCode: finalCode };
        if (editingItem) await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, isActive: editingItem.isActive });
        else await instrumentTypeService.create(payload);
      } else if (modalType === "brand") {
        const nameExists = brands.find(b => b.brandName.toLowerCase() === inputName.toLowerCase() && b.brandId !== editingItem?.brandId);
        if (nameExists) throw new Error("Tên hãng đã tồn tại.");

        let finalCode = (form.brandCode || "").trim();
        if (!finalCode) {
          finalCode = inputName.split(/\s+/).map(word => word[0].toUpperCase()).join('');
        }
        
        const codeExists = brands.find(b => b.brandCode?.toLowerCase() === finalCode.toLowerCase() && b.brandId !== editingItem?.brandId);
        if (codeExists) {
           if (!(form.brandCode || "").trim()) {
              throw new Error(`Mã hãng tự động tạo "${finalCode}" đã tồn tại. Vui lòng tự nhập mã khác.`);
           } else {
              throw new Error("Mã hãng đã tồn tại.");
           }
        }

        const payload = { brandName: inputName, description: form.description, brandCode: finalCode };
        if (editingItem) await brandService.update(editingItem.brandId, { ...payload, isActive: editingItem.isActive });
        else await brandService.create(payload);
      } else {
        const nameExists = models.find(m => m.modelName.toLowerCase() === inputName.toLowerCase() && m.modelId !== editingItem?.modelId);
        if (nameExists) throw new Error("Tên dòng model đã tồn tại.");
        
        if (!form.brandId || !form.instrumentTypeId) throw new Error("Vui lòng chọn hãng và phân loại.");
        const payload = {
          modelName: inputName,
          brandId: Number(form.brandId),
          instrumentTypeId: Number(form.instrumentTypeId),
          description: form.description,
        };
        if (editingItem) await instrumentModelService.update(editingItem.modelId, { ...payload, isActive: editingItem.isActive });
        else await instrumentModelService.create(payload);
      }
      await loadData();
      setIsSaving(false);
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
        closeModal();
      }, 600);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể lưu dữ liệu."));
      setIsSaving(false);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, brandFilter, typeFilter, activeTab]);

  const renderPagination = (totalItems) => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (totalPages <= 1) return null;
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '16px', gap: '8px', borderTop: '1px solid #e2e8f0' }}>
        <button 
          className="im-btn im-btn-outline" 
          disabled={currentPage === 1} 
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
        >
          Trước
        </button>
        <span className="im-text-muted" style={{ fontSize: '13px' }}>
          Trang {currentPage} / {totalPages}
        </span>
        <button 
          className="im-btn im-btn-outline" 
          disabled={currentPage === totalPages} 
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
        >
          Sau
        </button>
      </div>
    );
  };

  const filteredTypes = types.filter((type) => (!statusFilter || type.isActive === (statusFilter === "active")) && [type.typeName, type.typeCode, type.description].some((value) => value?.toLowerCase().includes(search.toLowerCase())));
  const filteredBrands = brands.filter((brand) => (!statusFilter || brand.isActive === (statusFilter === "active")) && [brand.brandName, brand.brandCode].some((value) => value?.toLowerCase().includes(search.toLowerCase())));
  const filteredModels = models.filter((model) => (!brandFilter || model.brandId === Number(brandFilter)) && (!typeFilter || model.instrumentTypeId === Number(typeFilter)) && model.modelName.toLowerCase().includes(search.toLowerCase()));

  const paginatedTypes = filteredTypes.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const paginatedBrands = filteredBrands.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const paginatedModels = filteredModels.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="im-main-content">
          <div className="im-container">
            
            {/* 1. PAGE TITLE & ACTION HEADER GROUP */}
            <div className="im-header">
              <div>
                <h1 className="im-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Database size={28} className="im-text-primary" />
                  Quản Lý Danh Mục & Dữ Liệu Gốc
                </h1>
                <p className="im-text-muted" style={{ marginTop: '8px', fontSize: '13px', maxWidth: '800px' }}>
                  Thiết lập và quản lý từ điển danh mục hệ thống: Phân loại nhạc cụ, Hãng sản xuất/Maker, và Quy chuẩn kỹ thuật dòng Model (Tuân thủ nghiêm ngặt quy tắc kiểm soát trùng lặp).
                </p>
              </div>
              <div className="im-header-actions">
                <button className="im-btn im-btn-outline">
                  <Download size={16} />
                  Xuất Từ Điển (CSV)
                </button>
                <button className="im-btn im-btn-outline">
                  <Upload size={16} />
                  Nạp Dữ Liệu
                </button>
                
              </div>
            </div>

            {/* 2. TOP METRIC SUMMARY CARDS */}
            <div className="im-kpi-grid">
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">PHÂN LOẠI NHẠC CỤ</span>
                  <div className="im-kpi-value">{types.length}</div>
                  <span className="im-kpi-desc">Phân loại đang kích hoạt</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-primary-light im-text-primary">
                  <Music size={20} />
                </div>
              </div>
              
              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">THƯƠNG HIỆU (MAKERS)</span>
                  <div className="im-kpi-value im-text-success">{brands.length}</div>
                  <span className="im-kpi-desc">Thương hiệu chính hãng</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-success-light im-text-success">
                  <CheckCircle size={20} />
                </div>
              </div>

              <div className="im-kpi-card">
                <div className="im-kpi-info">
                  <span className="im-kpi-label">CƠ SỞ DỮ LIỆU MODEL</span>
                  <div className="im-kpi-value im-text-warning">{models.length}</div>
                  <span className="im-kpi-desc">Dòng model quy chuẩn</span>
                </div>
                <div className="im-kpi-icon-wrap im-bg-warning-light im-text-warning">
                  <TableProperties size={20} />
                </div>
              </div>
            </div>

            {/* 3. CATEGORY SEGMENTED TABS */}
            <div className="md-tabs-wrapper">
              <button 
                onClick={() => { setActiveTab('types'); setSearch(""); setStatusFilter(""); }}
                className={`md-tab-btn ${activeTab === 'types' ? 'active' : ''}`}
              >
                <Shapes size={16} />
                Phân Loại Nhạc Cụ
                <span className="md-tab-badge">{types.length}</span>
              </button>
              <button 
                onClick={() => { setActiveTab('brands'); setSearch(""); setStatusFilter(""); }}
                className={`md-tab-btn ${activeTab === 'brands' ? 'active' : ''}`}
              >
                <Building2 size={16} />
                Thương Hiệu & Hãng Sản Xuất
                <span className="md-tab-badge">{brands.length}</span>
              </button>
              <button 
                onClick={() => { setActiveTab('models'); setSearch(""); setStatusFilter(""); }}
                className={`md-tab-btn ${activeTab === 'models' ? 'active' : ''}`}
              >
                <Ruler size={16} />
                Dòng Model & Thông Số
                <span className="md-tab-badge">{models.length}</span>
              </button>
            </div>

            {error && <p className="login-error" role="alert">{error}</p>}
            {/* 4. TAB CONTENTS */}
            
            {/* TAB 1: PHÂN LOẠI NHẠC CỤ */}
            {activeTab === 'types' && (
              <div className="im-table-card">
                <div className="im-filter-section" style={{ borderBottom: '1px solid #f1f5f9', borderRadius: '12px 12px 0 0', boxShadow: 'none' }}>
                  <div className="im-search-row">
                    <div className="im-search-box">
                      <Search className="im-search-icon" size={16} />
                      <input type="text" className="im-search-input" placeholder="Tìm kiếm tên phân loại, mã hoặc mô tả..." value={search} onChange={(event) => setSearch(event.target.value)} />
                    </div>
                    <div className="im-select-wrapper">
                      <select className="im-select" style={{ minWidth: '150px' }} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                        <option value="">Tất cả trạng thái</option>
                        <option value="active">Hoạt động</option>
                        <option value="inactive">Tạm ngưng</option>
                      </select>
                    </div>
                    <button onClick={() => openModalWith('type')} className="im-btn im-btn-dark" style={{ marginLeft: 'auto' }}>
                      <PlusCircle size={14} />
                      Thêm Loại Nhạc Cụ
                    </button>
                  </div>
                </div>
                
                <div className="im-table-responsive">
                  <table className="im-table">
                    <thead>
                      <tr>
                        <th className="text-center">MÃ PHÂN LOẠI</th>
                        <th>TÊN LOẠI NHẠC CỤ</th>
                        <th className="text-center">TỒN KHO LIÊN KẾT</th>
                        <th className="text-center">TRẠNG THÁI</th>
                        <th>MÔ TẢ / GHI CHÚ</th>
                        <th className="text-center">THAO TÁC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedTypes.map((type) => (
                        <tr key={type.instrumentTypeId}>
                          <td className="text-center"><span className="im-id-badge">{type.typeCode || type.instrumentTypeId}</span></td>
                          <td><strong style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Music size={14} className="im-text-primary" /> {type.typeName}</strong></td>
                          <td className="text-center"><button className="im-btn im-btn-outline" style={{ padding: '4px 12px', fontSize: '12px', minHeight: 'unset', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px', margin: '0 auto' }} onClick={() => navigate('/warehouse-management/instruments', { state: { filterTypeId: type.instrumentTypeId } })} title="Xem các đàn"><Search size={12} /> {instruments.filter((item) => item.instrumentTypeId === type.instrumentTypeId).length} cây</button></td>
                          <td className="text-center"><span className={`im-status ${type.isActive ? 'im-status-ready' : 'im-status-inactive'}`}>{type.isActive ? 'Hoạt động' : 'Tạm ngưng'}</span></td>
                          <td className="im-text-muted">{type.description || '—'}</td>
                          <td className="text-center"><button className="im-icon-btn" onClick={() => openModalWith('type', type)} title="Xem và chỉnh sửa phân loại"><Search size={14}/></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {renderPagination(filteredTypes.length)}
              </div>
            )}

            {/* TAB 2: THƯƠNG HIỆU */}
            {activeTab === 'brands' && (
              <div className="im-table-card">
                <div className="im-filter-section" style={{ borderBottom: '1px solid #f1f5f9', borderRadius: '12px 12px 0 0', boxShadow: 'none' }}>
                  <div className="im-search-row">
                    <div className="im-search-box">
                      <Search className="im-search-icon" size={16} />
                      <input type="text" className="im-search-input" placeholder="Tìm kiếm thương hiệu..." value={search} onChange={(event) => setSearch(event.target.value)} />
                    </div>
                    <div className="im-select-wrapper">
                      <select className="im-select" style={{ minWidth: '150px' }} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                        <option value="">Tất cả trạng thái</option>
                        <option value="active">Kích hoạt</option>
                        <option value="inactive">Tạm ngưng</option>
                      </select>
                    </div>
                    <button onClick={() => openModalWith('brand')} className="im-btn im-btn-dark" style={{ marginLeft: 'auto' }}>
                      <Building size={14} />
                      Thêm Hãng Sản Xuất
                    </button>
                  </div>
                </div>
                
                <div className="im-table-responsive">
                  <table className="im-table">
                    <thead>
                      <tr>
                        <th className="text-center">MÃ HÃNG</th>
                        <th>TÊN THƯƠNG HIỆU</th>
                        <th>QUỐC GIA XUẤT XỨ</th>
                        <th className="text-center">TỒN KHO LIÊN KẾT</th>
                        <th className="text-center">TRẠNG THÁI</th>
                        <th className="text-center">THAO TÁC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedBrands.map((brand) => (
                        <tr key={brand.brandId}>
                          <td className="text-center"><span className="im-id-badge">{brand.brandCode || brand.brandId}</span></td>
                          <td><strong>{brand.brandName}</strong></td>
                          <td>—</td>
                          <td className="text-center"><button className="im-btn im-btn-outline" style={{ padding: '4px 12px', fontSize: '12px', minHeight: 'unset', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px', margin: '0 auto' }} onClick={() => navigate('/warehouse-management/instruments', { state: { filterBrandId: brand.brandId } })} title="Xem các đàn"><Search size={12} /> {instruments.filter((item) => models.find((model) => model.modelId === item.modelId)?.brandId === brand.brandId).length} cây</button></td>
                          <td className="text-center"><span className={`im-status ${brand.isActive ? 'im-status-ready' : 'im-status-inactive'}`}>{brand.isActive ? 'Kích hoạt' : 'Tạm ngưng'}</span></td>
                          <td className="text-center"><button className="im-icon-btn" onClick={() => openModalWith('brand', brand)}><Search size={14}/></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {renderPagination(filteredBrands.length)}
              </div>
            )}

            {/* TAB 3: DÒNG MODEL */}
            {activeTab === 'models' && (
              <div className="im-table-card">
                <div className="im-filter-section" style={{ borderBottom: '1px solid #f1f5f9', borderRadius: '12px 12px 0 0', boxShadow: 'none' }}>
                  <div className="im-search-row">
                    <div className="im-search-box">
                      <Search className="im-search-icon" size={16} />
                      <input type="text" className="im-search-input" placeholder="Tìm theo Model (U3H, LP380...)" value={search} onChange={(event) => setSearch(event.target.value)} />
                    </div>
                    <div className="im-select-wrapper">
                      <select className="im-select" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
                        <option value="">Tất cả Hãng</option>
                        {brands.map((brand) => <option key={brand.brandId} value={brand.brandId}>{brand.brandName}</option>)}
                      </select>
                    </div>
                    <div className="im-select-wrapper">
                      <select className="im-select" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                        <option value="">Tất cả Phân Loại</option>
                        {types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}
                      </select>
                    </div>
                    <button onClick={() => openModalWith('model')} className="im-btn im-btn-dark" style={{ marginLeft: 'auto' }}>
                      <FilePlus size={14} />
                      Thêm Dòng Model
                    </button>
                  </div>
                </div>
                
                <div className="im-table-responsive">
                  <table className="im-table">
                    <thead>
                      <tr>
                        <th>DÒNG MODEL</th>
                        <th>HÃNG • LOẠI</th>
                        <th className="text-center">TRẠNG THÁI</th>
                        <th className="text-center">TỒN KHO</th>
                        <th className="text-center">THAO TÁC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedModels.map((model) => (
                        <tr key={model.modelId}>
                          <td><strong>{model.modelName}</strong></td>
                          <td><span className="im-text-primary">{brands.find((brand) => brand.brandId === model.brandId)?.brandName || '—'}</span><br/><small className="im-text-muted">{types.find((type) => type.instrumentTypeId === model.instrumentTypeId)?.typeName || '—'}</small></td>
                          <td className="text-center"><span className={`im-status ${model.isActive ? 'im-status-ready' : 'im-status-inactive'}`}>{model.isActive ? 'Kích hoạt' : 'Tạm ngưng'}</span></td>
                          <td className="text-center"><button className="im-btn im-btn-outline" style={{ padding: '4px 12px', fontSize: '12px', minHeight: 'unset', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px', margin: '0 auto' }} onClick={() => navigate('/warehouse-management/instruments', { state: { filterModelId: model.modelId } })} title="Xem các đàn"><Search size={12} /> {instruments.filter((item) => item.modelId === model.modelId).length} cây</button></td>
                          <td className="text-center"><button className="im-icon-btn" onClick={() => openModalWith('model', model)} title="Xem và chỉnh sửa thông tin model"><Search size={14}/></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {renderPagination(filteredModels.length)}
              </div>
            )}

          </div>
        </div>
      </main>

      {/* MODAL */}
      {isModalOpen && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                {modalType === 'type' ? <Shapes size={20} className="im-text-primary"/> : 
                 modalType === 'brand' ? <Building size={20} className="im-text-primary"/> : 
                 <FilePlus size={20} className="im-text-primary"/>}
                {editingItem ? 'Chỉnh sửa dữ liệu' : modalType === 'type' ? 'Thêm Phân Loại Nhạc Cụ' :
                 modalType === 'brand' ? 'Thêm Hãng Sản Xuất' :
                 'Thêm Dòng Model Chuẩn'}
              </h3>
              <button onClick={closeModal} className="im-close-btn">
                <X size={20} />
              </button>
            </div>
            
            <div className="im-modal-body">
              <p className="im-text-muted" style={{ fontSize: '13px', marginBottom: '16px' }}>
                Sử dụng form này để chuẩn hóa dữ liệu Master Data. Vui lòng nhập thông tin chính xác.
              </p>
              
              {error && (
                <div style={{ padding: '10px', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: '6px', marginBottom: '16px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <strong>Lỗi:</strong> {error}
                </div>
              )}
              
              <div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>{modalType === 'brand' ? 'Tên hãng (BrandName)' : 'Tên / Mã Dữ Liệu'}</label>
                  <input type="text" className="im-input" placeholder="Nhập tên..." value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </div>
                {modalType === 'brand' && (
                  <div className="im-form-group" style={{ marginBottom: '16px' }}>
                    <label>Mã hãng (Tùy chọn)</label>
                    <input type="text" className="im-input" placeholder="VD: YAM, KAW..." value={form.brandCode || ""} onChange={(event) => setForm({ ...form, brandCode: event.target.value })} />
                  </div>
                )}
              {modalType === 'type' && (
                <div className="im-form-group" style={{ marginBottom: '16px' }}>
                  <label>Mã Phân Loại (Tùy chọn)</label>
                  <input type="text" className="im-input" placeholder="VD: U, UX, CF..." value={form.typeCode || ""} onChange={(event) => setForm({ ...form, typeCode: event.target.value })} />
                </div>
              )}
              
              <div className="im-form-group">
                  <label>{modalType === 'brand' ? 'Mô tả (Description)' : 'Mô tả / Ghi chú'}</label>
                  <textarea className="im-input" rows="3" placeholder="Ghi chú kỹ thuật..." value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}></textarea>
                </div>
              {modalType === "model" && <>
                <div className="im-form-group"><label>Thương hiệu</label><select className="im-select" value={form.brandId} onChange={(event) => setForm({ ...form, brandId: event.target.value })}><option value="">Chọn thương hiệu</option>{brands.map((brand) => <option key={brand.brandId} value={brand.brandId}>{brand.brandName}</option>)}</select></div>
                <div className="im-form-group"><label>Phân loại</label><select className="im-select" value={form.instrumentTypeId} onChange={(event) => setForm({ ...form, instrumentTypeId: event.target.value })}><option value="">Chọn phân loại</option>{types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}</select></div>
              </>}
            </div>
            
            <div className="im-modal-footer" style={{ display: 'flex', justifyContent: editingItem ? 'space-between' : 'flex-end', width: '100%' }}>
              {editingItem && (() => {
                let hasLinkedInventory = false;
                if (modalType === 'type') {
                  hasLinkedInventory = instruments.some((item) => item.instrumentTypeId === editingItem.instrumentTypeId);
                } else if (modalType === 'brand') {
                  hasLinkedInventory = instruments.some((item) => models.find((model) => model.modelId === item.modelId)?.brandId === editingItem.brandId);
                } else if (modalType === 'model') {
                  hasLinkedInventory = instruments.some((item) => item.modelId === editingItem.modelId);
                }
                const isCurrentlyActive = editingItem.isActive !== false;
                
                return (
                  <button 
                    onClick={handleToggleActive} 
                    disabled={isSaving || (isCurrentlyActive && hasLinkedInventory)} 
                    className="im-btn" 
                    style={{ 
                      background: isCurrentlyActive ? (hasLinkedInventory ? '#f3f4f6' : '#fee2e2') : '#dcfce3', 
                      color: isCurrentlyActive ? (hasLinkedInventory ? '#9ca3af' : '#ef4444') : '#16a34a', 
                      border: 'none',
                      cursor: (isCurrentlyActive && hasLinkedInventory) ? 'not-allowed' : 'pointer'
                    }}
                    title={isCurrentlyActive && hasLinkedInventory ? "Không thể xóa / ngừng hoạt động vì đang có tồn kho liên kết" : ""}
                  >
                    <Trash2 size={16} style={{ display: isCurrentlyActive ? 'inline' : 'none' }} /> 
                    <Check size={16} style={{ display: isCurrentlyActive ? 'none' : 'inline' }} /> 
                    {isCurrentlyActive ? ' Xóa / Ngừng hoạt động' : ' Kích hoạt lại'}
                  </button>
                );
              })()}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={closeModal} className="im-btn im-btn-outline">
                  Hủy bỏ
                </button>
                <button 
                  onClick={saveMasterData} 
                  disabled={isSaving || isSaved}
                  className="im-btn im-btn-primary"
                >
                  {isSaving ? (
                    <><RefreshCw size={16} className="animate-spin" /> Đang thẩm định...</>
                  ) : isSaved ? (
                    <><Check size={16} /> Đã Lưu Chuẩn Hóa!</>
                  ) : (
                    <><Save size={16} /> Lưu Dữ Liệu Master</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
