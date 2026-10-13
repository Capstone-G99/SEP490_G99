import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import instrumentService from "../../api/instrumentService";
import sparePartService from "../../api/sparePartService";
import { warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { 
  Music, Boxes, Package, Plus, Trash2, Edit3,
  Layers, Search, CheckCircle2,
  AlertCircle, X, ChevronRight, RefreshCw,
  FolderTree, Grid, Calendar, FileText
} from "lucide-react";
import "./WarehouseLocation.css";

export default function WarehouseLocation() {
  const [activeTab, setActiveTab] = useState('INSTRUMENT'); // 'INSTRUMENT' | 'SPARE_PART'
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedZoneFilter, setSelectedZoneFilter] = useState("");

  // Create Form State: For spare parts, location is configured up to Rack (Zone -> Aisle -> Rack)
  const initialForm = {
    locationType: 'INSTRUMENT',
    zone: '',
    aisle: '',
    rack: '',
    quantityBox: '',
    locationCode: '',
    locationName: '',
    description: '',
  };
  const [form, setForm] = useState(initialForm);

  // Edit Form State
  const initialEditForm = {
    locationId: null,
    locationCode: '',
    locationName: '',
    description: '',
    locationType: 'INSTRUMENT',
    zone: '',
    aisle: '',
    rack: '',
    quantityBox: '',
  };
  const [editForm, setEditForm] = useState(initialEditForm);

  // Load all warehouse data
  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [locResult, instResult, spResult] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
      ]);
      setLocations(Array.isArray(locResult) ? locResult : []);
      setInstruments(Array.isArray(instResult) ? instResult : []);
      setSpareParts(Array.isArray(spResult) ? spResult : []);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải dữ liệu vị trí kho."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Split locations by type (only active locations)
  const instrumentLocations = useMemo(() => {
    return locations
      .filter(l => l.isActive !== false)
      .filter(l => (l.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT');
  }, [locations]);

  const sparePartLocations = useMemo(() => {
    return locations
      .filter(l => l.isActive !== false)
      .filter(l => (l.locationType || '').toUpperCase() === 'SPARE_PART');
  }, [locations]);

  // Current list based on active tab
  const currentLocations = activeTab === 'INSTRUMENT' ? instrumentLocations : sparePartLocations;

  // Filtered by search and zone
  const filteredLocations = useMemo(() => {
    return currentLocations.filter(loc => {
      const matchSearch = 
        !searchTerm.trim() ||
        (loc.locationCode && loc.locationCode.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.locationName && loc.locationName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.rack && loc.rack.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.aisle && loc.aisle.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.zone && loc.zone.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchZone = !selectedZoneFilter || loc.zone === selectedZoneFilter;
      return matchSearch && matchZone;
    });
  }, [currentLocations, searchTerm, selectedZoneFilter]);

  // Distinct zones for filtering dropdown
  const availableZones = useMemo(() => {
    const set = new Set();
    currentLocations.forEach(l => {
      if (l.zone) set.add(l.zone);
    });
    return Array.from(set);
  }, [currentLocations]);

  // Helpers to get items associated with a location
  const getInstrumentsAtLocation = (locId) => {
    return instruments.filter(i => i.locationId === locId);
  };

  const getSparePartsAtLocation = (locId) => {
    return spareParts.filter(sp => sp.locationId === locId);
  };

  // Selected Location & its stored items
  const selectedLocation = useMemo(() => {
    if (!selectedLocationId) return null;
    return locations.find(l => l.locationId === selectedLocationId) || null;
  }, [selectedLocationId, locations]);

  const selectedLocationInstruments = useMemo(() => {
    if (!selectedLocation) return [];
    return getInstrumentsAtLocation(selectedLocation.locationId);
  }, [selectedLocation, instruments]);

  const selectedLocationSpareParts = useMemo(() => {
    if (!selectedLocation) return [];
    return getSparePartsAtLocation(selectedLocation.locationId);
  }, [selectedLocation, spareParts]);

  // Containers (thùng hàng) placed on the selected location from receiving records
  const selectedLocationContainers = useMemo(() => {
    if (!selectedLocation || !Array.isArray(selectedLocation.containers)) return [];
    return selectedLocation.containers;
  }, [selectedLocation]);

  // Handle slot/rack click
  const handleSelectLocation = (locId) => {
    setSelectedLocationId(locId);
    setIsModalOpen(true);
  };

  // KPI Calculations
  const instrumentKpis = useMemo(() => {
    const total = instrumentLocations.length;
    const occupied = instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
    const empty = total - occupied;
    const totalStored = instrumentLocations.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0);
    const zonesCount = new Set(instrumentLocations.map(l => l.zone || "Chưa phân khu")).size;
    return { total, occupied, empty, totalStored, zonesCount };
  }, [instrumentLocations, instruments]);

  const sparePartKpis = useMemo(() => {
    const totalRacks = sparePartLocations.length;
    const occupiedRacks = sparePartLocations.filter(l => {
      const parts = getSparePartsAtLocation(l.locationId);
      const containers = Array.isArray(l.containers) ? l.containers : [];
      return parts.length > 0 || containers.length > 0;
    }).length;
    const emptyRacks = totalRacks - occupiedRacks;
    const totalContainers = sparePartLocations.reduce((sum, l) => {
      return sum + (Array.isArray(l.containers) ? l.containers.length : 0);
    }, 0);
    const storedPartsCount = spareParts.filter(sp => sp.locationId != null).length;
    const totalUnits = spareParts.reduce((sum, sp) => sp.locationId ? sum + (sp.stockQuantity || 0) : sum, 0);
    const zonesCount = new Set(sparePartLocations.map(l => l.zone || "Chưa phân khu")).size;
    const aislesCount = new Set(sparePartLocations.map(l => `${l.zone}_${l.aisle}`)).size;
    return { totalRacks, occupiedRacks, emptyRacks, totalContainers, storedPartsCount, totalUnits, zonesCount, aislesCount };
  }, [sparePartLocations, spareParts]);

  // Grouping for Instrument view: purely by Zone
  const instrumentGroupedByZone = useMemo(() => {
    const map = {};
    filteredLocations.forEach(loc => {
      const zoneKey = loc.zone || "Khu vực chung";
      if (!map[zoneKey]) map[zoneKey] = [];
      map[zoneKey].push(loc);
    });
    return map;
  }, [filteredLocations]);

  // Grouping for Spare Part view: Zone -> Aisle -> Racks (Locations)
  const sparePartHierarchy = useMemo(() => {
    const tree = {};
    filteredLocations.forEach(loc => {
      const zoneKey = loc.zone || "Khu vực chung";
      const aisleKey = loc.aisle || "Dãy chung";

      if (!tree[zoneKey]) tree[zoneKey] = {};
      if (!tree[zoneKey][aisleKey]) tree[zoneKey][aisleKey] = [];

      tree[zoneKey][aisleKey].push(loc);
    });
    return tree;
  }, [filteredLocations]);

  // Open modal with specific type
  const openCreateModal = (type = activeTab) => {
    setForm({
      ...initialForm,
      locationType: type,
    });
    setIsCreateOpen(true);
  };

  // Auto-generate suggested location code and name when fields change for spare parts
  const handleFormChange = (field, value) => {
    const updated = { ...form, [field]: value };

    if (updated.locationType === 'SPARE_PART') {
      if (['aisle', 'rack'].includes(field)) {
        const cleanAisle = (updated.aisle || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const cleanRack = (updated.rack || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (cleanAisle || cleanRack) {
          const parts = ['LK'];
          if (cleanAisle) parts.push(`A${cleanAisle}`);
          if (cleanRack) parts.push(`R${cleanRack}`);
          updated.locationCode = parts.join('-');
        }
        if (updated.rack && !updated.locationName) {
          updated.locationName = `Kệ ${updated.rack}${updated.aisle ? ` - ${updated.aisle}` : ''}`;
        }
      }
    }
    setForm(updated);
  };

  // Submit Create Location
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      if (!form.locationCode.trim()) {
        setError("Vui lòng nhập mã vị trí.");
        return;
      }

      const payload = {
        locationCode: form.locationCode.trim(),
        locationName: form.locationName.trim() || null,
        description: form.description.trim() || null,
        locationType: form.locationType,
        zone: form.zone.trim() || null,
        aisle: form.locationType === 'SPARE_PART' ? (form.aisle.trim() || null) : null,
        rack: form.locationType === 'SPARE_PART' ? (form.rack.trim() || null) : null,
        quantityBox: form.locationType === 'SPARE_PART' && form.quantityBox ? parseInt(form.quantityBox, 10) : null,
      };

      await warehouseLocationService.create(payload);
      setSuccessMessage(`Đã tạo thành công vị trí "${payload.locationCode}".`);
      setIsCreateOpen(false);
      setForm(initialForm);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo vị trí mới."));
    }
  };

  // Open Edit Modal with selected location
  const openEditModal = (loc) => {
    if (!loc) return;
    setEditForm({
      locationId: loc.locationId,
      locationCode: loc.locationCode || '',
      locationName: loc.locationName || '',
      description: loc.description || '',
      locationType: (loc.locationType || 'INSTRUMENT').toUpperCase(),
      zone: loc.zone || '',
      aisle: loc.aisle || '',
      rack: loc.rack || '',
      quantityBox: loc.quantityBox != null ? String(loc.quantityBox) : '',
    });
    setIsEditOpen(true);
  };

  const handleEditChange = (field, value) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
  };

  // Submit Edit Location
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      const isSp = editForm.locationType === 'SPARE_PART';
      if (!editForm.zone.trim()) {
        setError("Vui lòng nhập khu vực (Zone).");
        return;
      }
      if (isSp && (!editForm.aisle.trim() || !editForm.rack.trim())) {
        setError("Vui lòng nhập đầy đủ Dãy (Aisle) và Kệ (Rack) cho vị trí linh kiện.");
        return;
      }

      const payload = {
        locationName: editForm.locationName.trim() || null,
        description: editForm.description.trim() || null,
        locationType: editForm.locationType,
        zone: editForm.zone.trim() || null,
        aisle: isSp ? (editForm.aisle.trim() || null) : null,
        rack: isSp ? (editForm.rack.trim() || null) : null,
        quantityBox: isSp && editForm.quantityBox !== '' ? parseInt(editForm.quantityBox, 10) : null,
        isActive: true,
      };

      await warehouseLocationService.update(editForm.locationId, payload);
      setSuccessMessage(`Đã cập nhật thành công vị trí "${editForm.locationCode}".`);
      setIsEditOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể cập nhật thông tin vị trí."));
    }
  };

  // Handle Delete Location
  const handleDeleteLocation = async (loc) => {
    if (!loc) return;
    const isInst = (loc.locationType || 'INSTRUMENT') === 'INSTRUMENT';
    const hasItems = isInst 
      ? getInstrumentsAtLocation(loc.locationId).length > 0
      : (getSparePartsAtLocation(loc.locationId).length > 0 || (Array.isArray(loc.containers) && loc.containers.length > 0));

    const confirmPrompt = hasItems
      ? `CẢNH BÁO: Vị trí "${loc.locationCode}" đang có hàng lưu trữ (hoặc thùng từ phiếu nhập kho)! Bạn có chắc chắn muốn xóa không?`
      : `Bạn có chắc chắn muốn xóa vị trí "${loc.locationCode}"?`;

    if (!window.confirm(confirmPrompt)) return;

    setError("");
    try {
      await warehouseLocationService.remove(loc.locationId);
      // Ngay lập tức loại bỏ khỏi danh sách trên giao diện
      setLocations(prev => prev.filter(l => l.locationId !== loc.locationId));
      if (selectedLocationId === loc.locationId) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa vị trí "${loc.locationCode}".`);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa vị trí này."));
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="personnel-content">
          {error && (
            <div className="wl-alert wl-alert-error">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button className="wl-alert-close" onClick={() => setError("")}><X size={16} /></button>
            </div>
          )}

          {successMessage && (
            <div className="wl-alert wl-alert-success">
              <CheckCircle2 size={18} />
              <span>{successMessage}</span>
              <button className="wl-alert-close" onClick={() => setSuccessMessage("")}><X size={16} /></button>
            </div>
          )}

          {/* Top Page Header */}
          <div className="wl-header">
            <div className="wl-title-wrapper">
              <div className="wl-title-mark" />
              <div className="wl-title-content">
                <h1>Sơ Đồ Kho & Quản Lý Vị Trí Lưu Kho</h1>
              </div>
            </div>
            <div className="wl-actions">
              <button className="wl-btn wl-btn-outline" onClick={loadData} disabled={loading} title="Tải lại dữ liệu">
                <RefreshCw size={16} className={loading ? "wl-spin" : ""} />
                Làm Mới
              </button>
              <button className="wl-btn wl-btn-accent" onClick={() => openCreateModal(activeTab)}>
                <Plus size={18} />
                {activeTab === 'INSTRUMENT' ? 'Thêm Ô Vị Trí Nhạc Cụ' : 'Thêm Kệ Lưu Trữ Linh Kiện'}
              </button>
            </div>
          </div>

          {/* Location Type Tab Switcher */}
          <div className="wl-tabs-container">
            <button 
              className={`wl-tab-item ${activeTab === 'INSTRUMENT' ? 'active' : ''}`}
              onClick={() => { setActiveTab('INSTRUMENT'); setSelectedLocationId(null); setSelectedZoneFilter(""); }}
            >
              <Music size={18} />
              <span>Vị Trí Lưu Trữ Nhạc Cụ (Theo Zone)</span>
            </button>
            <button 
              className={`wl-tab-item ${activeTab === 'SPARE_PART' ? 'active' : ''}`}
              onClick={() => { setActiveTab('SPARE_PART'); setSelectedLocationId(null); setSelectedZoneFilter(""); }}
            >
              <Boxes size={18} />
              <span>Vị Trí Lưu Trữ Linh Kiện</span>
            </button>
          </div>

          {/* Main Layout Container */}
          <div className="wl-map-container">
            {/* Filter & Subheader Bar */}
            <div className="wl-map-header">
              <div className="wl-map-title-wrapper">
                <div>
                  <div className="wl-map-title-inner">
                    <div className="wl-map-title-dot" />
                    {activeTab === 'INSTRUMENT' 
                      ? 'Sơ Đồ Vị Trí Nhạc Cụ (Phân Khu Zone)' 
                      : 'Sơ Đồ Kệ Lưu Trữ Linh Kiện (Zone → Dãy → Kệ)'}
                  </div>
                  <div className="wl-map-desc">
                    {activeTab === 'INSTRUMENT'
                      ? 'Nhạc cụ được đặt tại các ô lưu trữ trực tiếp trong từng Zone.'
                      : 'Vị trí kho linh kiện được thiết lập đến cấp Kệ. Thùng hàng đi theo từng phiếu nhập kho và được xếp vào các kệ này.'}
                  </div>
                </div>
              </div>

              <div className="wl-filter-actions">
                <div className="wl-search-box">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder={activeTab === 'INSTRUMENT' ? "Tìm mã vị trí, zone..." : "Tìm mã kệ, dãy, zone..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button className="wl-clear-search" onClick={() => setSearchTerm("")}>
                      <X size={14} />
                    </button>
                  )}
                </div>

                {availableZones.length > 0 && (
                  <select
                    className="wl-select-filter"
                    value={selectedZoneFilter}
                    onChange={(e) => setSelectedZoneFilter(e.target.value)}
                  >
                    <option value="">-- Tất cả khu vực (Zone) --</option>
                    {availableZones.map(z => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                )}

                <div className="wl-legend">
                  <div className="wl-legend-item">
                    <div className="wl-legend-color" style={{ background: '#6fc276' }} /> 
                    {activeTab === 'INSTRUMENT' ? 'Còn trống' : 'Kệ trống'}
                  </div>
                  <div className="wl-legend-item">
                    <div className="wl-legend-color" style={{ background: '#7c3aed' }} /> 
                    {activeTab === 'INSTRUMENT' ? 'Đang có đàn' : 'Đang chứa hàng / thùng'}
                  </div>
                </div>
              </div>
            </div>

            {/* Layout Main Grid: Canvas + Sidebar Inspector */}
            <div className="wl-main-grid">
              
              {/* Left / Center Canvas Area */}
              <div className="wl-canvas">
                {filteredLocations.length === 0 ? (
                  <div className="wl-empty-state">
                    <FolderTree size={48} className="wl-empty-icon" />
                    <h4>Không tìm thấy vị trí lưu trữ nào</h4>
                    <p>Chưa có dữ liệu vị trí phù hợp với tiêu chí lọc hoặc loại vị trí đang chọn.</p>
                    <button className="wl-btn wl-btn-accent" onClick={() => openCreateModal(activeTab)}>
                      <Plus size={16} /> Thiết lập vị trí mới ngay
                    </button>
                  </div>
                ) : activeTab === 'INSTRUMENT' ? (
                  /* ===== INSTRUMENT VIEW: GROUPED SOLELY BY ZONE ===== */
                  <div className="wl-instrument-zones-list">
                    {Object.entries(instrumentGroupedByZone).map(([zoneName, zoneLocs]) => {
                      const zoneOccupied = zoneLocs.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
                      return (
                        <div key={zoneName} className="wl-zone-card">
                          <div className="wl-zone-header">
                            <div className="wl-zone-title-area">
                              <span className="wl-zone-tag">ZONE</span>
                              <h3 className="wl-zone-heading">{zoneName}</h3>
                            </div>
                            <div className="wl-zone-meta">
                              <span className="wl-zone-stat">
                                Có đàn: <strong>{zoneOccupied} / {zoneLocs.length}</strong>
                              </span>
                              <span className="wl-zone-badge-count">{zoneLocs.length} ô</span>
                            </div>
                          </div>

                          <div className="wl-piano-grid">
                            {zoneLocs.map(loc => {
                              const items = getInstrumentsAtLocation(loc.locationId);
                              const isOccupied = items.length > 0;
                              const isSelected = selectedLocationId === loc.locationId;

                              return (
                                <div
                                  key={loc.locationId}
                                  className={`wl-piano-slot ${isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''}`}
                                  onClick={() => handleSelectLocation(loc.locationId)}
                                  title={`${loc.locationCode}: ${isOccupied ? `Đang có ${items.length} đàn` : 'Còn trống'}`}
                                >
                                  <div className="wl-piano-slot-code">{loc.locationCode}</div>
                                  <div className="wl-piano-slot-icon">
                                    <Music size={20} />
                                  </div>
                                  <div className="wl-piano-slot-status">
                                    {isOccupied ? (
                                      <span className="wl-status-pill occupied">
                                        {items[0]?.inventoryNumber || `${items.length} đàn`}
                                      </span>
                                    ) : (
                                      <span className="wl-status-pill empty">Còn trống</span>
                                    )}
                                  </div>
                                  {loc.locationName && (
                                    <div className="wl-piano-slot-name" title={loc.locationName}>
                                      {loc.locationName}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* ===== SPARE PART VIEW: ZONE -> AISLE -> RACKS (LOCATIONS) ===== */
                  <div className="wl-sparepart-hierarchy">
                    {Object.entries(sparePartHierarchy).map(([zoneName, aisles]) => (
                      <div key={zoneName} className="wl-sp-zone-block">
                        <div className="wl-sp-zone-header">
                          <div className="wl-zone-title-area">
                            <span className="wl-zone-tag">ZONE</span>
                            <h3 className="wl-zone-heading">{zoneName}</h3>
                          </div>
                          <span className="wl-sp-zone-subtitle">Khu vực lưu trữ phụ tùng & linh kiện</span>
                        </div>

                        {/* Aisles inside Zone */}
                        <div className="wl-sp-aisles-container">
                          {Object.entries(aisles).map(([aisleName, rackLocs]) => (
                            <div key={aisleName} className="wl-sp-aisle-block">
                              <div className="wl-sp-aisle-header">
                                <div className="wl-aisle-badge">
                                  <span>DÃY (AISLE)</span>
                                  <strong>{aisleName}</strong>
                                </div>
                                <span className="wl-aisle-racks-count">
                                  {rackLocs.length} Kệ
                                </span>
                              </div>

                              {/* Racks inside Aisle - Each is a WarehouseLocation */}
                              <div className="wl-sp-racks-grid">
                                {rackLocs.map(rackLoc => {
                                  const parts = getSparePartsAtLocation(rackLoc.locationId);
                                  const containers = Array.isArray(rackLoc.containers) ? rackLoc.containers : [];
                                  const isOccupied = parts.length > 0 || containers.length > 0;
                                  const isSelected = selectedLocationId === rackLoc.locationId;
                                  const totalQty = parts.reduce((s, p) => s + (p.stockQuantity || 0), 0);

                                  return (
                                    <div 
                                      key={rackLoc.locationId} 
                                      className={`wl-rack-frame ${isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''}`}
                                      onClick={() => handleSelectLocation(rackLoc.locationId)}
                                    >
                                      {/* Rack Header */}
                                      <div className="wl-rack-header">
                                        <div className="wl-rack-title">
                                          <Layers size={16} />
                                          <span>Kệ: <strong>{rackLoc.rack || rackLoc.locationCode}</strong></span>
                                        </div>
                                        <span className={`wl-rack-status-tag ${isOccupied ? 'occupied' : 'empty'}`}>
                                          {isOccupied ? 'Đang có hàng' : 'Kệ trống'}
                                        </span>
                                      </div>

                                      {/* Rack Body: Shows metadata and containers placed from receiving records */}
                                      <div className="wl-rack-content">
                                        <div className="wl-rack-submeta">
                                          <span className="wl-rack-code-badge">{rackLoc.locationCode}</span>
                                          <span className="wl-rack-loc-name" title={rackLoc.locationName}>
                                            {rackLoc.locationName || 'Kệ lưu trữ'}
                                          </span>
                                        </div>

                                        {/* Physical Shelves Visualization with Boxes from Receiving */}
                                        <div className="wl-rack-shelves-visual">
                                          {containers.length > 0 ? (
                                            <div className="wl-rack-containers-list">
                                              {containers.map((c, idx) => (
                                                <div key={idx} className="wl-rack-box-chip" title={`Thùng ${c.containerName} từ phiếu ${c.receivingCode || c.receivingRecordId}`}>
                                                  <Package size={13} />
                                                  <span className="wl-box-chip-name">{c.containerName}</span>
                                                  {c.quantity > 0 && <span className="wl-box-chip-qty">{c.quantity}</span>}
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <div className="wl-rack-empty-shelf">
                                              <span>Kệ đang trống (sẵn sàng xếp thùng)</span>
                                            </div>
                                          )}
                                          <div className="wl-rack-shelf-rail" />
                                        </div>

                                        {/* Rack Footer Stats */}
                                        <div className="wl-rack-footer">
                                          {isOccupied ? (
                                            <div className="wl-rack-footer-stats">
                                              <span className="wl-rf-badge containers">
                                                📦 {containers.length}{rackLoc.quantityBox ? ` / ${rackLoc.quantityBox}` : ''} thùng
                                              </span>
                                              <span className="wl-rf-badge parts">
                                                🔩 {parts.length} loại ({totalQty} cái)
                                              </span>
                                            </div>
                                          ) : (
                                            <span className="wl-rf-empty-label">
                                              Kệ trống {rackLoc.quantityBox ? `(Sức chứa ${rackLoc.quantityBox} thùng)` : '(Chưa xếp thùng)'}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Sidebar: Inspector Panel */}
              <div className="wl-sidebar">
                <div className={`wl-inspector-wrapper ${isModalOpen ? 'open' : ''}`}>
                  <div className="wl-inspector-modal-overlay" onClick={() => setIsModalOpen(false)} />
                  <div className="wl-inspector-card">
                    <button className="wl-inspector-close-btn" onClick={() => setIsModalOpen(false)}>
                      <X size={16} />
                    </button>

                    {selectedLocation ? (
                      <>
                        <div className="wl-inspector-header">
                          <div className="wl-inspector-title">
                            {selectedLocation.locationType === 'SPARE_PART' ? (
                              <><Layers size={18} /> Chi Tiết Kệ Lưu Trữ Linh Kiện</>
                            ) : (
                              <><Music size={18} /> Chi Tiết Vị Trí Nhạc Cụ</>
                            )}
                          </div>
                          <span className={`wl-inspector-status ${
                            selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'occupied' : 'empty')
                              : (selectedLocationInstruments.length > 0 ? 'occupied' : 'empty')
                          }`}>
                            {selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'Đang chứa hàng' : 'Kệ trống')
                              : (selectedLocationInstruments.length > 0 ? 'Có đàn' : 'Còn trống')}
                          </span>
                        </div>

                        {/* Hierarchical breadcrumb for Spare Parts */}
                        {selectedLocation.locationType === 'SPARE_PART' && (
                          <div className="wl-inspector-breadcrumb">
                            <span className="wl-bc-item">{selectedLocation.zone || 'Zone'}</span>
                            <ChevronRight size={12} />
                            <span className="wl-bc-item">Dãy {selectedLocation.aisle || '—'}</span>
                            <ChevronRight size={12} />
                            <span className="wl-bc-highlight">Kệ {selectedLocation.rack || selectedLocation.locationCode}</span>
                          </div>
                        )}

                        <div className="wl-detail-list">
                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mã vị trí (LocationCode):</span>
                            <span className="wl-detail-value">{selectedLocation.locationCode}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Tên vị trí:</span>
                            <span className="wl-detail-value">{selectedLocation.locationName || "—"}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Khu vực (Zone):</span>
                            <span className="wl-detail-value">{selectedLocation.zone || "—"}</span>
                          </div>

                          {selectedLocation.locationType === 'SPARE_PART' && (
                            <>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Dãy (Aisle):</span>
                                <span className="wl-detail-value">{selectedLocation.aisle || "—"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Kệ (Rack):</span>
                                <span className="wl-detail-value">{selectedLocation.rack || "—"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Sức chứa thùng (QuantityBox):</span>
                                <span className="wl-detail-value">
                                  {selectedLocation.quantityBox ? `${selectedLocation.quantityBox} thùng` : "Không giới hạn"}
                                </span>
                              </div>
                            </>
                          )}

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mô tả:</span>
                            <span className="wl-detail-value">{selectedLocation.description || "—"}</span>
                          </div>
                        </div>

                        {/* Stored items content */}
                        {selectedLocation.locationType === 'SPARE_PART' ? (
                          <>
                            {/* Containers / Thùng hàng từ phiếu nhập kho xếp lên kệ */}
                            <div className="wl-inspector-items-section">
                              <h4 className="wl-items-section-title">
                                📦 Thùng hàng từ phiếu nhập kho ({selectedLocationContainers.length})
                              </h4>
                              {selectedLocationContainers.length === 0 ? (
                                <p className="wl-empty-items-text">
                                  Chưa có thùng hàng nào được xếp vào kệ này. Thùng sẽ tự động xuất hiện khi hoàn tất xếp hàng từ phiếu nhập kho.
                                </p>
                              ) : (
                                <div className="wl-containers-table-wrapper">
                                  <table className="wl-items-mini-table">
                                    <thead>
                                      <tr>
                                        <th>Mã thùng</th>
                                        <th>Phiếu nhập</th>
                                        <th>Số lượng</th>
                                        <th>Mặt hàng</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {selectedLocationContainers.map((c, i) => (
                                        <tr key={i}>
                                          <td className="wl-code-col">{c.containerName}</td>
                                          <td>
                                            <span className="wl-rec-code-tag">{c.receivingCode || `#${c.receivingRecordId}`}</span>
                                          </td>
                                          <td className="wl-qty-col">{c.quantity}</td>
                                          <td className="wl-item-col" title={c.itemName}>{c.itemName || '—'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>

                            {/* Linh kiện đang lưu trữ */}
                            <div className="wl-inspector-items-section">
                              <h4 className="wl-items-section-title">
                                🔩 Linh kiện lưu trữ tại kệ ({selectedLocationSpareParts.length})
                              </h4>
                              {selectedLocationSpareParts.length === 0 ? (
                                <p className="wl-empty-items-text">
                                  Chưa có linh kiện nào lưu trữ tại kệ này.
                                </p>
                              ) : (
                                <div className="wl-items-table-wrapper">
                                  <table className="wl-items-mini-table">
                                    <thead>
                                      <tr>
                                        <th>Mã LK</th>
                                        <th>Tên linh kiện</th>
                                        <th>Tồn</th>
                                        <th>ĐVT</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {selectedLocationSpareParts.map(sp => (
                                        <tr key={sp.sparePartId}>
                                          <td className="wl-code-col">{sp.partCode}</td>
                                          <td>{sp.partName}</td>
                                          <td className="wl-qty-col">{sp.stockQuantity}</td>
                                          <td>{sp.unit}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          /* Instrument stored items */
                          <div className="wl-inspector-items-section">
                            <h4 className="wl-items-section-title">
                              Nhạc cụ tại vị trí ({selectedLocationInstruments.length})
                            </h4>
                            {selectedLocationInstruments.length === 0 ? (
                              <p className="wl-empty-items-text">
                                Vị trí ô này đang còn trống. Sẵn sàng tiếp nhận đàn lưu kho.
                              </p>
                            ) : (
                              <div className="wl-inspector-inst-list">
                                {selectedLocationInstruments.map(inst => (
                                  <div key={inst.instrumentId} className="wl-inst-mini-card">
                                    <div className="wl-inst-mini-code">{inst.inventoryNumber}</div>
                                    <div className="wl-inst-mini-name">{inst.instrumentName || inst.modelName || "Piano"}</div>
                                    {inst.serialNumber && (
                                      <div className="wl-inst-mini-serial">Serial: {inst.serialNumber}</div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="wl-inspector-actions">
                          <button 
                            type="button"
                            className="wl-btn wl-btn-primary wl-btn-full"
                            onClick={() => openEditModal(selectedLocation)}
                          >
                            <Edit3 size={16} /> Chỉnh Sửa Thông Tin Vị Trí
                          </button>
                          <button 
                            type="button"
                            className="wl-btn wl-btn-danger wl-btn-full"
                            onClick={() => handleDeleteLocation(selectedLocation)}
                          >
                            <Trash2 size={16} /> Xóa Vị Trí Này
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="wl-inspector-placeholder">
                        <Layers size={40} className="wl-placeholder-icon" />
                        <h4>Chọn một vị trí trên sơ đồ</h4>
                        <p>Nhấp vào ô nhạc cụ hoặc kệ linh kiện để xem thông tin chi tiết và danh sách hàng hóa/thùng hàng đang lưu trữ.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Summary Card */}
                <div className="wl-stats-card">
                  <div className="wl-stats-header">
                    <span>Tổng quan hệ thống</span>
                    <span className="wl-stats-meta">{locations.length} vị trí</span>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Vị trí Nhạc cụ (Zone)</span>
                      <span className="wl-stat-val">
                        {instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length} / {instrumentLocations.length}
                      </span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div 
                        className="wl-stat-bar-fill-1" 
                        style={{ 
                          width: instrumentLocations.length 
                            ? `${(instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length / instrumentLocations.length) * 100}%` 
                            : '0%' 
                        }} 
                      />
                    </div>
                  </div>

                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Kệ Linh kiện (Zone-Aisle-Rack)</span>
                      <span className="wl-stat-val">
                        {sparePartLocations.filter(l => {
                          const parts = getSparePartsAtLocation(l.locationId);
                          const containers = Array.isArray(l.containers) ? l.containers : [];
                          return parts.length > 0 || containers.length > 0;
                        }).length} / {sparePartLocations.length}
                      </span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div 
                        className="wl-stat-bar-fill-2" 
                        style={{ 
                          width: sparePartLocations.length 
                            ? `${(sparePartLocations.filter(l => {
                                const parts = getSparePartsAtLocation(l.locationId);
                                const containers = Array.isArray(l.containers) ? l.containers : [];
                                return parts.length > 0 || containers.length > 0;
                              }).length / sparePartLocations.length) * 100}%` 
                            : '0%' 
                        }} 
                      />
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </main>

      {/* Modal: Thiết Lập Vị Trí Mới */}
      {isCreateOpen && (
        <div className="im-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleCreateSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">Thiết Lập Vị Trí Kho Mới</h3>
              <button type="button" className="im-close-btn" onClick={() => setIsCreateOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Switcher */}
              <div className="wl-form-type-picker">
                <label className="wl-form-type-label">Loại vị trí cần thiết lập:</label>
                <div className="wl-type-options">
                  <label className={`wl-type-option ${form.locationType === 'INSTRUMENT' ? 'selected' : ''}`}>
                    <input 
                      type="radio" 
                      name="locationType" 
                      value="INSTRUMENT" 
                      checked={form.locationType === 'INSTRUMENT'} 
                      onChange={() => handleFormChange('locationType', 'INSTRUMENT')}
                    />
                    <div className="wl-type-option-content">
                      <Music size={18} />
                      <div>
                        <strong>Vị trí Nhạc cụ</strong>
                        <span>Chỉ sắp xếp theo Khu vực (Zone)</span>
                      </div>
                    </div>
                  </label>

                  <label className={`wl-type-option ${form.locationType === 'SPARE_PART' ? 'selected' : ''}`}>
                    <input 
                      type="radio" 
                      name="locationType" 
                      value="SPARE_PART" 
                      checked={form.locationType === 'SPARE_PART'} 
                      onChange={() => handleFormChange('locationType', 'SPARE_PART')}
                    />
                    <div className="wl-type-option-content">
                      <Layers size={18} />
                      <div>
                        <strong>Kệ Linh kiện (Rack)</strong>
                        <span>Sắp xếp theo Zone → Dãy → Kệ</span>
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Conditional Fields: Nhạc cụ vs Linh kiện */}
              {form.locationType === 'INSTRUMENT' ? (
                /* === INSTRUMENT: ONLY ZONE === */
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={form.zone}
                      onChange={(e) => handleFormChange('zone', e.target.value)}
                      placeholder="VD: Khu vực A (Grand Piano), Khu vực B..."
                      list="existing-zones"
                    />
                    <datalist id="existing-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                    <span className="wl-form-hint">Nhạc cụ chỉ phân loại theo khu vực (Zone).</span>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Mã ô vị trí <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: LOC-A-01, P-01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Tên ô vị trí</label>
                      <input
                        className="im-input"
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Ô số 1 khu Grand Piano"
                      />
                    </div>
                  </div>
                </>
              ) : (
                /* === SPARE PART: ZONE + AISLE + RACK (NO BOXCODE) === */
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={form.zone}
                      onChange={(e) => handleFormChange('zone', e.target.value)}
                      placeholder="VD: Khu vực LK A, Khu LK Phụ kiện..."
                      list="existing-sp-zones"
                    />
                    <datalist id="existing-sp-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Dãy (Aisle) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.aisle}
                        onChange={(e) => handleFormChange('aisle', e.target.value)}
                        placeholder="VD: Dãy 1, Dãy A, D01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.rack}
                        onChange={(e) => handleFormChange('rack', e.target.value)}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                    </div>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Mã vị trí / Mã kệ <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: LK-A1-K1"
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Tên kệ lưu trữ</label>
                      <input
                        className="im-input"
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Kệ 1 - Dãy 1"
                      />
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label>Sức chứa thùng tối đa (QuantityBox)</label>
                    <input
                      type="number"
                      min="0"
                      className="im-input"
                      value={form.quantityBox}
                      onChange={(e) => handleFormChange('quantityBox', e.target.value)}
                      placeholder="VD: 15, 20, 30... (để trống nếu không giới hạn)"
                    />
                    <span className="wl-form-hint">Số lượng thùng/kiện hàng tối đa mà kệ có thể chứa.</span>
                  </div>

                  <div className="wl-notice-box">
                    💡 <strong>Lưu ý:</strong> Vị trí lưu trữ linh kiện chỉ quản lý đến cấp <strong>Kệ</strong>. Các thùng chứa linh kiện sẽ đi theo phiếu nhập kho và được xếp vào kệ này khi làm thủ tục nhập kho.
                  </div>
                </>
              )}

              <div className="im-form-group">
                <label>Mô tả bổ sung</label>
                <textarea
                  className="im-input wl-textarea"
                  rows={2}
                  value={form.description}
                  onChange={(e) => handleFormChange('description', e.target.value)}
                  placeholder="Ghi chú về kích thước hoặc loại hàng hóa lưu trữ..."
                />
              </div>
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setIsCreateOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary">
                Lưu Vị Trí
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Chỉnh Sửa Thông Tin Vị Trí */}
      {isEditOpen && (
        <div className="im-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleEditSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                Chỉnh Sửa Vị Trí: {editForm.locationCode}
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setIsEditOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Badge / Info */}
              <div className="wl-form-type-picker" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {editForm.locationType === 'SPARE_PART' ? (
                  <>
                    <Boxes size={20} style={{ color: '#2563eb' }} />
                    <div>
                      <strong style={{ fontSize: '13px', display: 'block' }}>Kệ Lưu Trữ Linh Kiện</strong>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Phân cấp theo Khu vực (Zone) → Dãy (Aisle) → Kệ (Rack)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Music size={20} style={{ color: '#7c3aed' }} />
                    <div>
                      <strong style={{ fontSize: '13px', display: 'block' }}>Vị Trí Lưu Trữ Nhạc Cụ</strong>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Phân loại theo Khu vực (Zone)</span>
                    </div>
                  </>
                )}
              </div>

              {/* LocationCode (Disabled/Read-only) */}
              <div className="im-form-group">
                <label>Mã vị trí (Định danh kho)</label>
                <input
                  className="im-input"
                  value={editForm.locationCode}
                  disabled
                  style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b' }}
                />
                <span className="wl-form-hint">Mã vị trí là mã định danh duy nhất của kho.</span>
              </div>

              {/* Conditional Fields based on locationType */}
              {editForm.locationType === 'INSTRUMENT' ? (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={editForm.zone}
                      onChange={(e) => handleEditChange('zone', e.target.value)}
                      placeholder="VD: Khu vực A (Grand Piano), Khu vực B..."
                      list="existing-zones"
                    />
                    <datalist id="existing-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                    <span className="wl-form-hint">Nhạc cụ chỉ phân loại theo khu vực (Zone).</span>
                  </div>

                  <div className="im-form-group">
                    <label>Tên ô vị trí</label>
                    <input
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Ô số 1 khu Grand Piano"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={editForm.zone}
                      onChange={(e) => handleEditChange('zone', e.target.value)}
                      placeholder="VD: Khu vực LK A, Khu LK Phụ kiện..."
                      list="existing-sp-zones"
                    />
                    <datalist id="existing-sp-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Dãy (Aisle) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.aisle}
                        onChange={(e) => handleEditChange('aisle', e.target.value)}
                        placeholder="VD: Dãy 1, Dãy A, D01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.rack}
                        onChange={(e) => handleEditChange('rack', e.target.value)}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label>Tên kệ lưu trữ</label>
                    <input
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Kệ 1 - Dãy 1"
                    />
                  </div>

                  <div className="im-form-group">
                    <label>Sức chứa thùng tối đa (QuantityBox)</label>
                    <input
                      type="number"
                      min="0"
                      className="im-input"
                      value={editForm.quantityBox}
                      onChange={(e) => handleEditChange('quantityBox', e.target.value)}
                      placeholder="VD: 15, 20, 30... (để trống nếu không giới hạn)"
                    />
                    <span className="wl-form-hint">Số lượng thùng/kiện hàng tối đa mà kệ có thể chứa.</span>
                  </div>

                  <div className="wl-notice-box">
                    💡 <strong>Lưu ý:</strong> Vị trí lưu trữ linh kiện quản lý theo cấp <strong>Kệ</strong>. Các thùng linh kiện xếp lên kệ sẽ được cập nhật thông qua phiếu nhập kho.
                  </div>
                </>
              )}

              <div className="im-form-group">
                <label>Mô tả bổ sung</label>
                <textarea
                  className="im-input wl-textarea"
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => handleEditChange('description', e.target.value)}
                  placeholder="Ghi chú về kích thước hoặc loại hàng hóa lưu trữ..."
                />
              </div>
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setIsEditOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary">
                Lưu Thay Đổi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

