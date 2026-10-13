import { useEffect, useMemo, useState } from 'react';
import { Boxes, ChevronDown, ChevronRight, Eye, MapPinned, Package, Piano, Plus, Search, Warehouse, X } from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar.jsx';
import { Header } from '../../components/header/Header.jsx';
import instrumentService from '../../api/instrumentService';
import sparePartService from '../../api/sparePartService';
import { brandService, instrumentModelService, instrumentTypeService, warehouseLocationService, warehouseService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import './WarehouseLocation.css';

const EMPTY_FORM = { warehouseId: '', level: 'Zone', areaType: 'Instrument', zoneCode: '', aisleCode: '', rackCode: '', binCode: '', locationName: '' };
const fullCode = (item) => [item.zoneCode, item.aisleCode, item.rackCode, item.binCode].filter(Boolean).join('-');
const normalizeAisle = (value) => /^\d+$/.test(value.trim()) ? value.trim().padStart(2, '0') : value.trim().toUpperCase();
const normalizePrefixed = (value, prefix) => {
  const raw = value.trim().toUpperCase().replace(new RegExp(`^${prefix}`), '');
  return raw ? `${prefix}${/^\d+$/.test(raw) ? raw.padStart(2, '0') : raw}` : '';
};
const instrumentReceivedTime = (instrument) => {
  const value = instrument.receivedAt || instrument.receivedDate || instrument.createdAt;
  const timestamp = value ? new Date(value).getTime() : Number.MAX_SAFE_INTEGER;
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
};
const formatInstrumentReceivedAt = (instrument) => {
  const value = instrument.receivedAt || instrument.receivedDate || instrument.createdAt;
  if (!value || Number.isNaN(new Date(value).getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
  }).format(new Date(value));
};
const withHierarchyFields = (location) => {
  const locationCode = String(location.locationCode || '').trim().toUpperCase();
  const isLegacyPlaceholder = location.zoneCode === 'LEGACY' || location.aisleCode === '00';
  const structuredCode = locationCode.match(/^([A-Z0-9]+)-(\d+)(?:-(R[A-Z0-9]+))?(?:-(B[A-Z0-9]+))?$/);

  if (location.zoneCode && !isLegacyPlaceholder) return location;
  if (!structuredCode) return location;

  const [, zoneCode = '', rawAisle = '', rackCode = '', binCode = ''] = structuredCode;
  return {
    ...location,
    zoneCode,
    aisleCode: normalizeAisle(rawAisle),
    rackCode: rackCode || null,
    binCode: binCode || null,
  };
};

export default function WarehouseLocation() {
  const [warehouses, setWarehouses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [instrumentModels, setInstrumentModels] = useState([]);
  const [instrumentTypes, setInstrumentTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [areaType, setAreaType] = useState('Instrument');
  const [form, setForm] = useState(EMPTY_FORM);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [partCategory, setPartCategory] = useState('');
  const [instrumentSearch, setInstrumentSearch] = useState('');
  const [instrumentCondition, setInstrumentCondition] = useState('');
  const [expandedZones, setExpandedZones] = useState(() => new Set());
  const [expandedAisles, setExpandedAisles] = useState(() => new Set());
  const [expandedRacks, setExpandedRacks] = useState(() => new Set());
  const [locationDetail, setLocationDetail] = useState(null);
  const [detailSearch, setDetailSearch] = useState('');
  const [detailFilter, setDetailFilter] = useState('');

  const loadData = async () => {
    setError('');
    try {
      const [warehouseData, locationData, instrumentData, sparePartData, modelData, typeData, brandData] = await Promise.all([
        warehouseService.getAll(), warehouseLocationService.getAll(), instrumentService.getEveryItem(), sparePartService.getAll().catch(() => []),
        instrumentModelService.getAll(), instrumentTypeService.getAll(), brandService.getAll(),
      ]);
      setWarehouses(warehouseData || []);
      setLocations((locationData || []).map(withHierarchyFields));
      setInstruments(instrumentData || []);
      setSpareParts(Array.isArray(sparePartData) ? sparePartData : sparePartData?.items || []);
      setInstrumentModels(Array.isArray(modelData) ? modelData : modelData?.items || []);
      setInstrumentTypes(Array.isArray(typeData) ? typeData : typeData?.items || []);
      setBrands(Array.isArray(brandData) ? brandData : brandData?.items || []);
      setWarehouseId((value) => value || String(warehouseData?.[0]?.warehouseId || ''));
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể tải dữ liệu vị trí lưu kho.')); }
  };
  useEffect(() => { loadData(); }, []);

  const currentLocations = useMemo(() => locations.filter((item) => String(item.warehouseId) === String(warehouseId)), [locations, warehouseId]);
  const zones = useMemo(() => {
    const all = [...new Set(currentLocations.map((item) => item.zoneCode).filter(Boolean))].sort().map((zoneCode) => {
      const children = currentLocations.filter((item) => item.zoneCode === zoneCode);
      const markedForParts = children.some((item) => item.description === 'Khu vực lưu linh kiện');
      const markedForPianos = children.some((item) => item.description === 'Khu vực lưu nhạc cụ');
      return {
        zoneCode, children,
        hasParts: markedForParts || children.some((item) => item.rackCode || item.binCode || item.storageType === 'SparePart'),
        hasPianos: markedForPianos || children.some((item) => item.aisleCode && !item.rackCode && item.storageType === 'Instrument' && item.description !== 'Khu vực lưu linh kiện'),
      };
    });
    // Mọi Zone đều có thể chứa nhánh linh kiện. Điều này cũng giúp các Zone/Dãy
    // được tạo từ thiết kế cũ vẫn hiện ra để tiếp tục tạo Kệ và Ngăn.
    return areaType === 'SparePart'
      ? all
      : all.filter((zone) => zone.hasPianos || !zone.hasParts);
  }, [currentLocations, areaType]);

  const openCreate = (level, parent = {}) => {
    setForm({ ...EMPTY_FORM, warehouseId, level, areaType, zoneCode: parent.zoneCode || '', aisleCode: parent.aisleCode || '', rackCode: parent.rackCode || '' });
    setIsCreateOpen(true); setError(''); setSuccess('');
  };
  const toggleZone = (zoneCode) => setExpandedZones((current) => {
    const next = new Set(current);
    if (next.has(zoneCode)) next.delete(zoneCode);
    else next.add(zoneCode);
    return next;
  });
  const toggleExpandedKey = (setter, key) => setter((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const openLocationDetail = (detail) => {
    setDetailSearch('');
    setDetailFilter('');
    setLocationDetail(detail);
  };
  const previewCode = fullCode(form);

  const createLocation = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      const normalizedForm = {
        ...form,
        zoneCode: form.zoneCode.trim().toUpperCase(),
        aisleCode: normalizeAisle(form.aisleCode),
        rackCode: normalizePrefixed(form.rackCode, 'R'),
        binCode: normalizePrefixed(form.binCode, 'B'),
      };
      const requestedCode = fullCode(normalizedForm);
      const existingLocation = currentLocations.find((item) => item.locationCode.toUpperCase() === requestedCode);

      // Dữ liệu từ thiết kế cũ có thể đã có Dãy A-02 dành cho đàn. Dãy là cấp
      // cấu trúc dùng chung, vì vậy khu vực linh kiện tái sử dụng nó để tạo Kệ.
      if (existingLocation && form.areaType === 'SparePart' && form.level === 'Aisle') {
        await loadData();
        setIsCreateOpen(false);
        setSuccess(`Dãy ${requestedCode} đã tồn tại và đã được hiển thị trong Zone ${normalizedForm.zoneCode}. Bạn có thể tạo Kệ trong Dãy này.`);
        return;
      }

      const createdLocation = await warehouseLocationService.create({
        warehouseId: Number(form.warehouseId),
        storageType: form.level === 'Zone' && form.areaType === 'Instrument' ? 'Instrument' : form.level === 'Bin' ? 'SparePart' : 'Structure',
        zoneCode: normalizedForm.zoneCode, aisleCode: form.level === 'Zone' ? '' : normalizedForm.aisleCode,
        rackCode: ['Rack', 'Bin'].includes(form.level) ? normalizedForm.rackCode : null,
        binCode: form.level === 'Bin' ? normalizedForm.binCode : null,
        locationName: form.locationName.trim() || null,
        description: form.areaType === 'Instrument' ? 'Khu vực lưu nhạc cụ' : 'Khu vực lưu linh kiện',
      });
      // Hiển thị cấp vừa tạo ngay lập tức, không phụ thuộc độ trễ của lần tải lại.
      setLocations((current) => current.some((item) => item.locationId === createdLocation.locationId)
        ? current
        : [...current, withHierarchyFields(createdLocation)]);
      setIsCreateOpen(false);
      setSuccess(`Đã tạo ${form.level === 'Aisle' ? 'Dãy' : form.level === 'Rack' ? 'Kệ' : form.level === 'Bin' ? 'Ngăn' : 'Zone'} ${requestedCode} thành công.`);
      await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể tạo vị trí lưu kho.')); }
    finally { setSaving(false); }
  };

  const itemCount = (locationId) => areaType === 'Instrument'
    ? instruments.filter((item) => Number(item.locationId) === Number(locationId)).length
    : spareParts.filter((item) => Number(item.locationId) === Number(locationId)).reduce((sum, item) => sum + Number(item.quantity || item.stockQuantity || 0), 0);

  const partCategories = useMemo(() => [...new Set(spareParts.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [spareParts]);
  const instrumentConditions = useMemo(() => [...new Set(instruments.map((item) => item.condition).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [instruments]);
  const filteredInstruments = useMemo(() => {
    const keyword = instrumentSearch.trim().toLocaleLowerCase('vi');
    return instruments.filter((item) => {
      const model = instrumentModels.find((value) => Number(value.modelId) === Number(item.modelId));
      const type = instrumentTypes.find((value) => Number(value.instrumentTypeId) === Number(item.instrumentTypeId));
      const brand = brands.find((value) => Number(value.brandId) === Number(model?.brandId));
      const matchesKeyword = !keyword || [item.inventoryNumber, item.serialNumber, model?.modelName, type?.typeName, brand?.brandName]
        .some((value) => String(value || '').toLocaleLowerCase('vi').includes(keyword));
      return matchesKeyword && (!instrumentCondition || item.condition === instrumentCondition);
    });
  }, [instruments, instrumentModels, instrumentTypes, brands, instrumentSearch, instrumentCondition]);
  const isInstrumentFilterActive = Boolean(instrumentSearch.trim() || instrumentCondition);
  const matchedInstrumentLocationIds = useMemo(() => new Set(filteredInstruments.map((item) => Number(item.locationId)).filter(Boolean)), [filteredInstruments]);
  const filteredSpareParts = useMemo(() => {
    const keyword = partSearch.trim().toLocaleLowerCase('vi');
    return spareParts.filter((item) => {
      const matchesKeyword = !keyword || [item.partName, item.partCode, item.serialNumber, item.serial, item.description]
        .some((value) => String(value || '').toLocaleLowerCase('vi').includes(keyword));
      return matchesKeyword && (!partCategory || item.category === partCategory);
    });
  }, [spareParts, partSearch, partCategory]);
  const isPartFilterActive = Boolean(partSearch.trim() || partCategory);
  const matchedPartLocationIds = useMemo(() => new Set(filteredSpareParts.map((item) => Number(item.locationId)).filter(Boolean)), [filteredSpareParts]);
  const visibleZones = useMemo(() => {
    if (areaType === 'SparePart') {
      return !isPartFilterActive ? zones : zones.filter((zone) => zone.children.some((item) => matchedPartLocationIds.has(Number(item.locationId))));
    }
    return !isInstrumentFilterActive ? zones : zones.filter((zone) => zone.children.some((item) => matchedInstrumentLocationIds.has(Number(item.locationId))));
  }, [zones, areaType, isPartFilterActive, matchedPartLocationIds, isInstrumentFilterActive, matchedInstrumentLocationIds]);

  const instrumentTree = (zone) => {
    const zoneLocation = zone.children.find((item) => !item.aisleCode)
      || zone.children.find((item) => item.storageType === 'Instrument');
    const locationIds = zone.children.map((item) => Number(item.locationId));
    const zoneInstruments = instruments.filter((item) => locationIds.includes(Number(item.locationId)));
    const typeSummary = [...zoneInstruments.reduce((summary, item) => {
      const type = instrumentTypes.find((value) => Number(value.instrumentTypeId) === Number(item.instrumentTypeId));
      const typeName = type?.typeName || 'Chưa phân loại';
      summary.set(typeName, (summary.get(typeName) || 0) + 1);
      return summary;
    }, new Map()).entries()].sort(([left], [right]) => left.localeCompare(right, 'vi'));
    return <div className="wl-tree-children"><article className="wl-location-node wl-aisle-node wl-instrument-zone-node"><div className="wl-node-icon"><Piano size={19} /></div><div className="wl-node-content"><div className="wl-node-heading"><strong>Vị trí lưu đàn Zone {zone.zoneCode}</strong><code>{zone.zoneCode}</code></div><span>{zoneLocation?.locationName || 'Khu vực lưu nhạc cụ'}</span><div className="wl-zone-instrument-stats"><span><small>TỔNG SỐ ĐÀN</small><b>{zoneInstruments.length}</b></span><span><small>TỔNG SỐ LOẠI ĐÀN</small><b>{typeSummary.length}</b></span></div><div className="wl-zone-instrument-types">{typeSummary.length ? typeSummary.map(([typeName, quantity]) => <span key={typeName}><b>{typeName}</b><em>{quantity} đàn</em></span>) : <small>Zone này chưa có đàn.</small>}</div></div><button type="button" className="wl-detail-button" onClick={() => openLocationDetail({ type: 'Instrument', title: `Zone ${zone.zoneCode}`, code: zone.zoneCode, locationIds })}><Eye size={14} /> Xem chi tiết</button></article></div>;
  };

  const sparePartTree = (zone) => {
    const aisleCodes = [...new Set(zone.children.filter((item) => item.aisleCode).map((item) => item.aisleCode))].sort()
      .filter((aisleCode) => !isPartFilterActive || zone.children.some((item) => item.aisleCode === aisleCode && matchedPartLocationIds.has(Number(item.locationId))));
    return <div className="wl-tree-children">
      {aisleCodes.map((aisleCode) => {
        const aisle = { zoneCode: zone.zoneCode, aisleCode };
        const aisleKey = `${zone.zoneCode}-${aisleCode}`;
        const isAisleExpanded = expandedAisles.has(aisleKey) || isPartFilterActive;
        const racks = zone.children.filter((item) => item.aisleCode === aisleCode && item.rackCode && !item.binCode)
          .filter((rack) => !isPartFilterActive || zone.children.some((item) => item.aisleCode === aisleCode && item.rackCode === rack.rackCode && item.binCode && matchedPartLocationIds.has(Number(item.locationId))))
          .sort((a, b) => a.rackCode.localeCompare(b.rackCode));
        return <article className={`wl-location-node wl-branch-node ${isAisleExpanded ? 'expanded' : ''}`} key={aisleCode}>
          <div className="wl-node-row"><button type="button" className="wl-node-toggle" onClick={() => toggleExpandedKey(setExpandedAisles, aisleKey)} aria-expanded={isAisleExpanded}><div className="wl-node-icon"><ChevronRight size={19} /></div><div className="wl-node-content"><div className="wl-node-heading"><strong>Dãy {aisleCode}</strong><code>{fullCode(aisle)}</code></div><span>{racks.length} kệ</span></div><ChevronDown className="wl-expand-icon" size={17} /></button><button type="button" className="wl-node-action" onClick={() => openCreate('Rack', aisle)}><Plus size={14} /> Tạo kệ</button></div>
          {isAisleExpanded && <div className="wl-rack-grid">{racks.map((rack) => {
            const rackKey = `${zone.zoneCode}-${aisleCode}-${rack.rackCode}`;
            const isRackExpanded = expandedRacks.has(rackKey) || isPartFilterActive;
            const bins = zone.children.filter((item) => item.aisleCode === aisleCode && item.rackCode === rack.rackCode && item.binCode)
              .filter((bin) => !isPartFilterActive || matchedPartLocationIds.has(Number(bin.locationId)))
              .sort((a, b) => a.binCode.localeCompare(b.binCode));
            return <section className={`wl-rack ${isRackExpanded ? 'expanded' : ''}`} key={rack.locationId}><div className="wl-rack-heading"><button type="button" className="wl-rack-toggle" onClick={() => toggleExpandedKey(setExpandedRacks, rackKey)} aria-expanded={isRackExpanded}><span><strong>Kệ {rack.rackCode}</strong><code>{fullCode(rack)}</code></span><ChevronDown className="wl-expand-icon" size={16} /></button><button type="button" className="wl-rack-action" onClick={() => openCreate('Bin', rack)}><Plus size={14} /> Tạo ngăn</button></div>{isRackExpanded && <div className="wl-bin-grid">{bins.map((bin) => {
              const binParts = (isPartFilterActive ? filteredSpareParts : spareParts).filter((item) => Number(item.locationId) === Number(bin.locationId));
              return <button type="button" className="wl-storage-bin" key={bin.locationId} onClick={() => openLocationDetail({ type: 'SparePart', title: `Ngăn ${bin.binCode}`, code: bin.locationCode, locationIds: [Number(bin.locationId)] })}><Package size={16} /><strong>{bin.binCode}</strong><span>{itemCount(bin.locationId)} linh kiện</span><small>{bin.locationCode}</small>{binParts.slice(0, 3).map((part) => <em key={part.sparePartId}>{part.partName} · {part.partCode}</em>)}<i><Eye size={12} /> Xem chi tiết</i></button>;
            })}{!bins.length && <span className="wl-empty-child">Chưa có ngăn</span>}</div>}</section>;
          })}</div>}
        </article>;
      })}
      <button className="wl-add-child" type="button" onClick={() => openCreate('Aisle', zone)}><Plus size={15} /> Tạo dãy trong Zone {zone.zoneCode}</button>
    </div>;
  };

  return <div className="personnel-layout"><Sidebar /><main className="personnel-main"><Header /><div className="personnel-content wl-location-page">
    <header className="wl-header"><div className="wl-title-wrapper"><div className="wl-title-mark" /><div className="wl-title-content"><h1>Quản lý vị trí lưu kho</h1><p>Một kho được tổ chức theo Zone → Dãy → Kệ → Ngăn.</p></div></div><div className="wl-actions">{warehouses.length > 1 && <select className="wl-warehouse-select" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>{warehouses.map((item) => <option key={item.warehouseId} value={item.warehouseId}>{item.warehouseName}</option>)}</select>}<button className="wl-btn wl-btn-accent" type="button" onClick={() => openCreate('Zone')}><Plus size={18} /> Tạo Zone</button></div></header>
    {error && <p className="login-error" role="alert">{error}</p>}
    {success && <div className="wl-success" role="status"><span>{success}</span><button type="button" onClick={() => setSuccess('')}><X size={16} /></button></div>}
    <div className="wl-storage-tabs"><button type="button" className={areaType === 'Instrument' ? 'active' : ''} onClick={() => setAreaType('Instrument')}><Piano size={20} /><span><strong>Vị trí nhạc cụ</strong><small>Zone</small></span></button><button type="button" className={areaType === 'SparePart' ? 'active' : ''} onClick={() => setAreaType('SparePart')}><Boxes size={20} /><span><strong>Vị trí linh kiện</strong><small>Zone → Dãy → Kệ → Ngăn</small></span></button></div>
    {areaType === 'Instrument' && <div className="wl-part-filters"><label><Search size={17} /><input value={instrumentSearch} onChange={(event) => setInstrumentSearch(event.target.value)} placeholder="Tìm tên đàn, mã đàn, serial, model hoặc loại đàn..." /></label><select value={instrumentCondition} onChange={(event) => setInstrumentCondition(event.target.value)}><option value="">Tất cả tình trạng</option>{instrumentConditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}</select><button type="button" disabled={!isInstrumentFilterActive} onClick={() => { setInstrumentSearch(''); setInstrumentCondition(''); }}>Xóa bộ lọc</button><span>{filteredInstruments.length} kết quả</span></div>}
    {areaType === 'SparePart' && <div className="wl-part-filters"><label><Search size={17} /><input value={partSearch} onChange={(event) => setPartSearch(event.target.value)} placeholder="Tìm theo tên, mã hoặc serial linh kiện..." /></label><select value={partCategory} onChange={(event) => setPartCategory(event.target.value)}><option value="">Tất cả loại linh kiện</option>{partCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select><button type="button" disabled={!isPartFilterActive} onClick={() => { setPartSearch(''); setPartCategory(''); }}>Xóa bộ lọc</button><span>{filteredSpareParts.length} kết quả</span></div>}
    <section className="wl-hierarchy-panel"><div className="wl-hierarchy-header"><div><Warehouse size={20} /><span><strong>{warehouses.find((item) => String(item.warehouseId) === String(warehouseId))?.warehouseName || 'Kho'}</strong><small>{areaType === 'Instrument' ? 'Khu vực lưu nhạc cụ' : 'Khu vực lưu linh kiện'}</small></span></div><b>{visibleZones.length} Zone</b></div><div className="wl-zone-list">{visibleZones.map((zone) => {
      const isExpanded = expandedZones.has(zone.zoneCode) || isPartFilterActive || isInstrumentFilterActive;
      return <article className={`wl-zone-card ${isExpanded ? 'expanded' : ''}`} key={zone.zoneCode}><button type="button" className="wl-zone-heading" onClick={() => toggleZone(zone.zoneCode)} aria-expanded={isExpanded}><div className="wl-zone-code"><MapPinned size={20} /><span><small>ZONE</small><strong>{zone.zoneCode}</strong></span></div><div className="wl-zone-summary"><span>{zone.children.filter((item) => item.aisleCode && !item.rackCode).length} dãy</span><code>{zone.zoneCode}</code><ChevronDown size={18} /></div></button>{isExpanded && <div className="wl-zone-content">{areaType === 'Instrument' ? instrumentTree(zone) : sparePartTree(zone)}</div>}</article>;
    })}{!visibleZones.length && <div className="wl-empty-state"><MapPinned size={34} /><strong>{isPartFilterActive ? 'Không tìm thấy linh kiện phù hợp' : isInstrumentFilterActive ? 'Không tìm thấy đàn phù hợp' : 'Chưa có Zone cho khu vực này'}</strong><span>{isPartFilterActive || isInstrumentFilterActive ? 'Hãy thử từ khóa hoặc bộ lọc khác.' : 'Hãy tạo Zone trước, sau đó tạo lần lượt các cấp con.'}</span>{!isPartFilterActive && !isInstrumentFilterActive && <button type="button" className="wl-btn wl-btn-accent" onClick={() => openCreate('Zone')}><Plus size={16} /> Tạo Zone đầu tiên</button>}</div>}</div></section>
  </div></main>
  {isCreateOpen && <div className="wl-create-overlay"><form className="wl-create-modal" onSubmit={createLocation}><div className="wl-create-header"><div><h3>Tạo {form.level === 'Zone' ? 'Zone' : form.level === 'Aisle' ? 'dãy' : form.level === 'Rack' ? 'kệ' : 'ngăn'} mới</h3><p>{form.areaType === 'Instrument' ? 'Vị trí lưu nhạc cụ' : 'Vị trí lưu linh kiện'}</p></div><button type="button" onClick={() => setIsCreateOpen(false)}><X size={20} /></button></div><div className="wl-create-path"><Warehouse size={16} /> Kho <ChevronRight size={14} /> {previewCode || 'Zone mới'}</div><div className="wl-create-body">
    {form.level === 'Zone' ? <label><span>Zone Code <b>*</b></span><input required autoFocus placeholder="Ví dụ: A" value={form.zoneCode} onChange={(e) => setForm({ ...form, zoneCode: e.target.value.toUpperCase() })} /></label> : <label><span>Zone</span><input disabled value={form.zoneCode} /></label>}
    {form.level === 'Aisle' && <label><span>Aisle Code (Dãy) <b>*</b></span><input required autoFocus placeholder="Ví dụ: 02" value={form.aisleCode} onChange={(e) => setForm({ ...form, aisleCode: e.target.value })} /></label>}
    {['Rack', 'Bin'].includes(form.level) && <label><span>Dãy</span><input disabled value={form.aisleCode} /></label>}
    {form.level === 'Rack' && <label><span>Rack Code (Kệ) <b>*</b></span><input required autoFocus placeholder="Ví dụ: R03" value={form.rackCode} onChange={(e) => setForm({ ...form, rackCode: e.target.value.toUpperCase() })} /></label>}
    {form.level === 'Bin' && <><label><span>Kệ</span><input disabled value={form.rackCode} /></label><label><span>Bin Code (Ngăn) <b>*</b></span><input required autoFocus placeholder="Ví dụ: B05" value={form.binCode} onChange={(e) => setForm({ ...form, binCode: e.target.value.toUpperCase() })} /></label></>}
    <label><span>Tên vị trí</span><input placeholder="Không bắt buộc" value={form.locationName} onChange={(e) => setForm({ ...form, locationName: e.target.value })} /></label><label><span>Mã đầy đủ</span><input disabled value={previewCode} placeholder="Mã được tạo tự động" /></label>
  </div><div className="wl-create-footer"><button type="button" className="wl-btn wl-btn-outline" onClick={() => setIsCreateOpen(false)}>Hủy</button><button type="submit" className="wl-btn wl-btn-accent" disabled={saving}>{saving ? 'Đang lưu...' : 'Tạo vị trí'}</button></div></form></div>}
  {locationDetail && <div className="wl-detail-drawer-overlay"><button type="button" className="wl-detail-backdrop" aria-label="Đóng chi tiết" onClick={() => setLocationDetail(null)} /><aside className="wl-detail-drawer"><div className="wl-create-header"><div><h3>Chi tiết vị trí {locationDetail.title}</h3><p>{locationDetail.code}</p></div><button type="button" onClick={() => setLocationDetail(null)}><X size={20} /></button></div><div className="wl-drawer-filters"><label><Search size={16} /><input value={detailSearch} onChange={(event) => setDetailSearch(event.target.value)} placeholder={locationDetail.type === 'Instrument' ? 'Tìm mã đàn hoặc serial...' : 'Tìm tên, mã hoặc serial...'} /></label><select value={detailFilter} onChange={(event) => setDetailFilter(event.target.value)}><option value="">{locationDetail.type === 'Instrument' ? 'Tất cả tình trạng' : 'Tất cả danh mục'}</option>{[...new Set((locationDetail.type === 'Instrument' ? instruments.filter((item) => locationDetail.locationIds.includes(Number(item.locationId))).map((item) => item.condition) : spareParts.filter((item) => locationDetail.locationIds.includes(Number(item.locationId))).map((item) => item.category)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')).map((value) => <option key={value} value={value}>{value}</option>)}</select><button type="button" disabled={!detailSearch && !detailFilter} onClick={() => { setDetailSearch(''); setDetailFilter(''); }}>Xóa bộ lọc</button></div><div className="wl-detail-modal-body">
    {locationDetail.type === 'Instrument' ? (() => {
      const keyword = detailSearch.trim().toLocaleLowerCase('vi');
      const storedInstruments = instruments.filter((item) => locationDetail.locationIds.includes(Number(item.locationId))).filter((item) => {
        const model = instrumentModels.find((value) => Number(value.modelId) === Number(item.modelId));
        const type = instrumentTypes.find((value) => Number(value.instrumentTypeId) === Number(item.instrumentTypeId));
        return (!keyword || [item.inventoryNumber, item.serialNumber, item.condition, model?.modelName, type?.typeName].some((value) => String(value || '').toLocaleLowerCase('vi').includes(keyword))) && (!detailFilter || item.condition === detailFilter);
      }).sort((left, right) => instrumentReceivedTime(left) - instrumentReceivedTime(right) || Number(left.instrumentId) - Number(right.instrumentId));
      const typeSummary = [...storedInstruments.reduce((summary, item) => {
        const type = instrumentTypes.find((value) => Number(value.instrumentTypeId) === Number(item.instrumentTypeId));
        const typeName = type?.typeName || 'Chưa phân loại';
        summary.set(typeName, (summary.get(typeName) || 0) + 1);
        return summary;
      }, new Map()).entries()].sort(([left], [right]) => left.localeCompare(right, 'vi'));
      return storedInstruments.length ? <div className="wl-detail-instrument-content"><div className="wl-detail-instrument-summary"><span><Piano size={18} /></span><div className="wl-detail-summary-content"><small>ĐÀN ĐANG LƯU TẠI {locationDetail.title.toUpperCase()}</small><strong>{storedInstruments.length} đàn · {typeSummary.length} loại</strong><div className="wl-detail-type-list">{typeSummary.map(([typeName, quantity]) => <span key={typeName}><b>{typeName}</b><em>{quantity} đàn</em></span>)}</div></div></div><div className="wl-detail-list-heading"><div><strong>Danh sách đàn</strong><small>Sắp xếp theo thời gian nhập kho: cũ nhất → mới nhất</small></div><b>{storedInstruments.length} kết quả</b></div><div className="wl-detail-items">{storedInstruments.map((item, index) => {
        const model = instrumentModels.find((value) => Number(value.modelId) === Number(item.modelId));
        const type = instrumentTypes.find((value) => Number(value.instrumentTypeId) === Number(item.instrumentTypeId));
        const brand = brands.find((value) => Number(value.brandId) === Number(model?.brandId));
        const instrumentName = [brand?.brandName, model?.modelName].filter(Boolean).join(' ') || item.inventoryNumber;
        return <article key={item.instrumentId}><div className="wl-detail-item-icon"><Piano size={18} /></div><div><strong>{index + 1}. {instrumentName}</strong><span>Mã đàn: {item.inventoryNumber} · Serial: {item.serialNumber || '—'}</span><small>Model: {model?.modelName || '—'} · Loại đàn: {type?.typeName || '—'}</small><small>Tình trạng: {item.condition || '—'}</small><small className="wl-detail-received-at">Nhập kho: {formatInstrumentReceivedAt(item)}</small></div><b>{item.status || '—'}</b></article>;
      })}</div></div> : <div className="wl-detail-empty"><Piano size={30} /><strong>Zone này chưa lưu đàn</strong></div>;
    })() : (() => {
      const keyword = detailSearch.trim().toLocaleLowerCase('vi');
      const storedParts = spareParts.filter((item) => locationDetail.locationIds.includes(Number(item.locationId))).filter((item) => (!keyword || [item.partName, item.partCode, item.serialNumber, item.serial].some((value) => String(value || '').toLocaleLowerCase('vi').includes(keyword))) && (!detailFilter || item.category === detailFilter));
      return storedParts.length ? <div className="wl-detail-items">{storedParts.map((item) => <article key={item.sparePartId}><div className="wl-detail-item-icon part"><Package size={18} /></div><div><strong>{item.partName}</strong><span>Mã/Serial: {item.partCode || item.serialNumber || '—'}</span><small>{item.category || 'Chưa phân loại'} · Đơn vị: {item.unit || '—'}</small></div><b>{Number(item.quantity || item.stockQuantity || 0)} {item.unit || ''}</b></article>)}</div> : <div className="wl-detail-empty"><Package size={30} /><strong>Ngăn này chưa lưu linh kiện</strong></div>;
    })()}
  </div><div className="wl-create-footer"><button type="button" className="wl-btn wl-btn-accent" onClick={() => setLocationDetail(null)}>Đóng</button></div></aside></div>}
  </div>;
}
