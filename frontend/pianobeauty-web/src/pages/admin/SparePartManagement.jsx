import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { UnifiedTableLoading } from '../../components/common/UnifiedLoading';
import React, { Fragment, useEffect, useMemo, useState } from 'react';
import {
  PackageOpen,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  X,
  AlertTriangle,
  AlertCircle,
  Package,
  TrendingDown,
  CheckCircle2,
  Tag,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Boxes,
  ShoppingCart,
  FileText,
  MapPin,
} from 'lucide-react';
import { Header } from '../../components/header/Header';
import Sidebar from '../../components/sidebar/Sidebar';
import MobileSelect from '../../components/common/MobileSelect';
import sparePartService from '../../api/sparePartService';
import sparePartPurchaseService from '../../api/sparePartPurchaseService';
import { groupSpareParts } from '../../services/sparePartGrouping';
import modal from '../../services/modalService';
import { warehouseLocationService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import './PersonnelManagement.css';
import './InstrumentManagement.css';
import './SparePartManagement.css';

const MOBILE_QUERY = '(max-width: 768px)';
const getRequiredPurchaseQuantity = (item) =>
  Math.max(0, Math.ceil((Number(item.minStockThreshold) || 0) - (Number(item.stockQuantity) || 0)));

const CATEGORY_OPTIONS = [
  'Dây đàn',
  'Phím',
  'Bộ phím',
  'Vỏ đàn',
  'Búa',
  'Bộ máy',
  'Pedal',
  'Felts',
  'Khác',
];

const UNIT_OPTIONS = ['Cái', 'Bộ', 'Sợi', 'Mét', 'Tấm', 'Kg', 'Quả', 'Chiếc', 'Hộp', 'Cuộn'];
const CATEGORY_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả danh mục' },
  ...CATEGORY_OPTIONS.map((value) => ({ value, label: value })),
];

function SparePartSelect({ id, label, value, options, onChange, isMobile, className = '' }) {
  return (
    <div className={`spm-select-wrapper ${className}`}>
      {isMobile ? (
        <MobileSelect
          id={id}
          label={label}
          value={value}
          options={options}
          onChange={onChange}
        />
      ) : (
        <>
          <select
            id={id}
            className="spm-select"
            aria-label={label}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          >
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="spm-select-icon"
            size={14}
            aria-hidden="true"
          />
        </>
      )}
    </div>
  );
}

const formOptions = (choices, value) =>
  [...new Set([...choices, value])].map((choice) => ({ value: choice, label: choice }));

const EMPTY_FORM = {
  partCode: '',
  partName: '',
  description: '',
  category: 'Khác',
  unit: 'Cái',
  stockQuantity: 0,
  minStockThreshold: 5,
};

export { groupSpareParts };

export default function SparePartManagement() {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [customThresholds, setCustomThresholds] = useState(() => {
    try {
      const saved = localStorage.getItem('pb_spare_part_group_thresholds');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);

  // Filters
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterBelowThreshold, setFilterBelowThreshold] = useState(false);

  // Pagination & tree expansion
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const [expandedRows, setExpandedRows] = useState({});
  const isRowExpanded = (id) => expandedRows[id] ?? !isMobile;

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? !isMobile),
    }));
  };

  const toggleAllRows = () => {
    const next = !allExpanded;
    const updated = {};
    groupedItems.forEach((it) => {
      updated[it.groupId] = next;
    });
    setExpandedRows(updated);
  };

  // Form modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  // Detail modal
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);

  // Delete modal
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  // Note cần mua (persisted in localStorage: 'spare_parts_purchase_note')
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [noteItems, setNoteItems] = useState(() => {
    try {
      const saved = localStorage.getItem('spare_parts_purchase_note');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('spare_parts_purchase_note', JSON.stringify(noteItems));
    } catch (e) {
      console.error('Lỗi lưu Note cần mua:', e);
    }
  }, [noteItems]);

  // Sync notes saved in another window.
  useEffect(() => {
    const syncNote = () => {
      try {
        const saved = localStorage.getItem('spare_parts_purchase_note');
        setNoteItems(saved ? JSON.parse(saved) : []);
      } catch {}
    };
    window.addEventListener('storage', syncNote);
    window.addEventListener('focus', syncNote);
    return () => {
      window.removeEventListener('storage', syncNote);
      window.removeEventListener('focus', syncNote);
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      const [data, locs, lots] = await Promise.all([
        sparePartService.getAll(params),
        warehouseLocationService.getAll().catch(() => []),
        sparePartPurchaseService.getLots(),
      ]);
      setItems(
        (Array.isArray(data) ? data : []).map((part) => {
          const stockBoxes = (lots || [])
            .filter((lot) => Number(lot.sparePartId) === Number(part.sparePartId))
            .map((lot) => ({
              ...lot,
              partName: part.partName,
              stockQuantity: lot.remainingQuantity,
              unitPrice: lot.unitCost,
            }));
          const legacy =
            Number(part.stockQuantity) -
            stockBoxes.reduce((sum, box) => sum + box.stockQuantity, 0);
          if (legacy > 0) {
            stockBoxes.unshift({ ...part, boxCode: part.partCode, stockQuantity: legacy });
          }
          return { ...part, stockBoxes };
        }),
      );
      setLocations(Array.isArray(locs) ? locs : []);
      setPage(1);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải danh sách linh kiện.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterCategory]);

  useEffect(() => {
    const refresh = () => {
      loadData();
    };
    const onStorage = (event) => {
      if (event.key === 'pb_inventory_stock_revision') {
        refresh();
      }
    };
    window.addEventListener('inventory-stock-updated', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('inventory-stock-updated', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [filterCategory]);

  const handleSearchSubmit = (event) => {
    if (event.key === 'Enter') {
      loadData();
    }
  };

  const handleEditClick = (group) => {
    setEditingItem(group);
    setFormData({
      partCode: group.partCode || '',
      partName: group.partName || '',
      description: group.rawItems?.[0]?.description || '',
      category: group.category || 'Khác',
      unit: group.unit || 'Cái',
      stockQuantity: group.stockQuantity ?? 0,
      minStockThreshold: group.minStockThreshold ?? 5,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleViewClick = (group) => {
    setViewingItem(group);
    setIsDetailOpen(true);
  };

  const handleDeleteClick = (group) => {
    if ((Number(group.stockQuantity) || 0) > 0) {
      return;
    }
    setDeletingItem(group);
    setIsDeleteOpen(true);
  };

  const validateForm = () => {
    if (!formData.partCode.trim()) {
      return 'Vui lòng nhập mã linh kiện.';
    }
    if (!formData.partName.trim()) {
      return 'Vui lòng nhập tên linh kiện.';
    }
    if (!formData.unit.trim()) {
      return 'Vui lòng chọn đơn vị tính.';
    }
    if (Number(formData.minStockThreshold) < 0) {
      return 'Ngưỡng tồn kho phải ≥ 0.';
    }
    return null;
  };

  const handleSave = async () => {
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError('');
    try {
      if (editingItem) {
        const newThreshold = Math.max(0, Number(formData.minStockThreshold) || 0);

        // 1. Lưu ngưỡng theo nhóm vào state và localStorage
        const updatedThresholds = { ...customThresholds, [editingItem.groupId]: newThreshold };
        setCustomThresholds(updatedThresholds);
        try {
          localStorage.setItem('pb_spare_part_group_thresholds', JSON.stringify(updatedThresholds));
        } catch {}

        // 2. Cập nhật tất cả các thùng trong nhóm lên DB
        const targetItems =
          Array.isArray(editingItem.rawItems) && editingItem.rawItems.length > 0
            ? editingItem.rawItems
            : [editingItem];

        for (const it of targetItems) {
          const payload = {
            partCode: it.partCode,
            partName: it.partName,
            description: it.description,
            category: formData.category || it.category,
            unit: formData.unit || it.unit,
            minStockThreshold: newThreshold,
          };
          try {
            await sparePartService.update(it.sparePartId, payload);
          } catch (e) {
            console.warn('Failed updating sparePart threshold:', it.sparePartId, e);
          }
        }
      } else {
        const payload = {
          partCode: formData.partCode.trim(),
          partName: formData.partName.trim(),
          description: formData.description?.trim() || null,
          category: formData.category,
          unit: formData.unit,
          stockQuantity: Number(formData.stockQuantity) || 0,
          minStockThreshold: Number(formData.minStockThreshold) || 0,
          unitPrice: 0,
        };
        await sparePartService.create(payload);
      }
      setIsFormOpen(false);
      await loadData();
    } catch (cause) {
      setFormError(apiErrorMessage(cause, 'Không thể lưu linh kiện.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) {
      return;
    }
    if ((Number(deletingItem.stockQuantity) || 0) > 0) {
      setIsDeleteOpen(false);
      setDeletingItem(null);
      setError('Không thể xóa linh kiện khi vẫn còn tồn kho.');
      return;
    }
    try {
      const targetItems =
        Array.isArray(deletingItem.rawItems) && deletingItem.rawItems.length > 0
          ? deletingItem.rawItems
          : [deletingItem];
      for (const it of targetItems) {
        await sparePartService.remove(it.sparePartId);
      }
      setIsDeleteOpen(false);
      setDeletingItem(null);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể xóa linh kiện.'));
    }
  };

  // Grouped items by base part
  const groupedItems = useMemo(() => {
    return groupSpareParts(items, customThresholds);
  }, [items, customThresholds]);

  useEffect(() => {
    setViewingItem((previous) =>
      previous ? groupedItems.find((group) => group.groupId === previous.groupId) || null : null,
    );
  }, [groupedItems]);

  // Refresh saved notes when stock or the group threshold changes.
  useEffect(() => {
    setNoteItems((previous) =>
      previous.map((note) => {
        const group = groupedItems.find(
          (item) => item.groupId === note.groupId || item.sparePartId === note.sparePartId,
        );
        if (!group) {
          return note;
        }
        const suggestedQty = getRequiredPurchaseQuantity(group);
        const customQty =
          note.customQty == null || Number(note.customQty) === Number(note.suggestedQty)
            ? suggestedQty
            : Math.max(suggestedQty, Math.ceil(Number(note.customQty) || 0));
        return {
          ...note,
          stockQuantity: group.stockQuantity,
          minStockThreshold: group.minStockThreshold,
          suggestedQty,
          customQty,
        };
      }),
    );
  }, [groupedItems]);

  // Client-side filtering on grouped items
  const filteredItems = useMemo(() => {
    let list = groupedItems;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (g) =>
          g.partCode.toLowerCase().includes(q) ||
          g.partName.toLowerCase().includes(q) ||
          (g.category && g.category.toLowerCase().includes(q)) ||
          g.boxes.some(
            (b) =>
              b.boxCode.toLowerCase().includes(q) ||
              (b.boxName && b.boxName.toLowerCase().includes(q)),
          ),
      );
    }
    if (filterCategory) {
      list = list.filter((g) => g.category === filterCategory);
    }
    if (filterBelowThreshold) {
      list = list.filter((g) => g.isBelowThreshold && g.minStockThreshold > 0);
    }
    return list;
  }, [groupedItems, search, filterCategory, filterBelowThreshold]);

  const total = filteredItems.length;
  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page, PAGE_SIZE]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const visiblePages = [
    ...new Set(
      totalPages <= 7
        ? Array.from({ length: totalPages }, (_, index) => index + 1)
        : [1, page - 2, page - 1, page, page + 1, page + 2, totalPages],
    ),
  ]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);
  const allExpanded =
    pagedItems.length > 0 && pagedItems.every((group) => isRowExpanded(group.groupId));

  useEffect(() => {
    setPage(1);
  }, [search, filterCategory]);

  // Derived metrics — tính theo nhóm linh kiện
  const belowThresholdCount = useMemo(
    () =>
      groupedItems.filter(
        (g) =>
          (g.minStockThreshold ?? 0) > 0 && (g.stockQuantity ?? 0) < (g.minStockThreshold ?? 0),
      ).length,
    [groupedItems],
  );
  const outOfStockCount = useMemo(
    () => groupedItems.filter((g) => (g.stockQuantity ?? 0) === 0).length,
    [groupedItems],
  );
  const totalValue = useMemo(
    () =>
      items.reduce((sum, i) => {
        if (Array.isArray(i.priceBranches) && i.priceBranches.length > 0) {
          return (
            sum +
            i.priceBranches.reduce(
              (bSum, b) => bSum + (Number(b.unitCost) || 0) * (Number(b.totalQuantity) || 0),
              0,
            )
          );
        }
        return sum + (Number(i.unitPrice) || 0) * (Number(i.stockQuantity) || 0);
      }, 0),
    [items],
  );

  const handleAddToNote = (groupItem) => {
    setNoteItems((prev) => {
      if (
        prev.some((n) => n.groupId === groupItem.groupId || n.sparePartId === groupItem.sparePartId)
      ) {
        return prev;
      }
      const threshold = groupItem.minStockThreshold ?? 0;
      const stock = groupItem.stockQuantity ?? 0;
      const suggested = getRequiredPurchaseQuantity(groupItem);
      return [
        ...prev,
        {
          groupId: groupItem.groupId,
          sparePartId: groupItem.sparePartId,
          partCode: groupItem.partCode || '',
          partName: groupItem.partName || '',
          category: groupItem.category || '',
          unit: groupItem.unit || 'Cái',
          stockQuantity: stock,
          minStockThreshold: threshold,
          suggestedQty: suggested,
          customQty: suggested,
          purchasePrice: Number(groupItem.unitPrice) || 0,
          addedAt: new Date().toISOString(),
        },
      ];
    });
  };

  const handleRemoveFromNote = (idOrGroupId) => {
    setNoteItems((prev) =>
      prev.filter((it) => it.sparePartId !== idOrGroupId && it.groupId !== idOrGroupId),
    );
  };

  const handleUpdateNoteQty = (idOrGroupId, qty) => {
    setNoteItems((prev) =>
      prev.map((it) =>
        it.sparePartId === idOrGroupId || it.groupId === idOrGroupId
          ? {
              ...it,
              customQty: Math.max(getRequiredPurchaseQuantity(it), Math.ceil(Number(qty) || 0)),
            }
          : it,
      ),
    );
  };

  const handleClearNote = async () => {
    const confirmed = await modal.confirm({
      title: 'Xóa Note cần mua',
      message: 'Bạn có chắc chắn muốn xóa toàn bộ linh kiện trong Note cần mua?',
      variant: 'danger',
      confirmText: 'Xóa toàn bộ',
    });
    if (confirmed) {
      setNoteItems([]);
    }
  };

  const formatCurrency = (value) =>
    `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;

  return (
    <div className="personnel-layout spm-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="spm-main-content">
          <div className="spm-container">
            {/* Header */}
            <div className="spm-header">
              <div>
                <h1 className="spm-title">Quản Lý Linh Kiện</h1>
              </div>
              <div className="spm-header-actions">
                <button
                  type="button"
                  className={`spm-btn spm-btn-note ${noteItems.length > 0 ? 'has-items' : ''}`}
                  onClick={() => setIsRestockOpen(true)}
                  title="Xem danh sách linh kiện trong Note cần mua"
                >
                  <ShoppingCart size={15} />
                  <span>Note cần mua</span>
                  <span className="spm-note-count-pill">{noteItems.length}</span>
                </button>
              </div>
            </div>

            {/* Filters */}
            <div
              className="spm-filter-bar"
              role="search"
              aria-label="Lọc danh sách linh kiện"
            >
              <div className="spm-search-box">
                <Search
                  className="spm-search-icon"
                  size={16}
                />
                <input
                  type="text"
                  aria-label="Tìm theo mã hoặc tên linh kiện"
                  className="spm-search-input"
                  placeholder="Tìm theo mã hoặc tên linh kiện..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchSubmit}
                />
                {search && (
                  <button
                    type="button"
                    className="spm-search-clear"
                    onClick={() => setSearch('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="spm-filter-controls">
                <SparePartSelect
                  label="Lọc theo danh mục"
                  className="spm-category-filter"
                  value={filterCategory}
                  options={CATEGORY_FILTER_OPTIONS}
                  onChange={setFilterCategory}
                  isMobile={isMobile}
                />

                <button
                  type="button"
                  className="spm-btn spm-btn-primary"
                  onClick={loadData}
                >
                  <Filter size={14} /> Lọc dữ liệu
                </button>

                {(search || filterCategory) && (
                  <button
                    type="button"
                    className="spm-btn spm-btn-ghost"
                    onClick={() => {
                      setSearch('');
                      setFilterCategory('');
                    }}
                    title="Đặt lại bộ lọc"
                  >
                    Đặt lại
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="spm-table-card">
              {error && <div className="spm-error">{error}</div>}

              {isMobile && pagedItems.length > 0 && !loading && (
                <div className="spm-mobile-group-controls">
                  <button
                    type="button"
                    className="spm-btn spm-btn-outline"
                    onClick={toggleAllRows}
                  >
                    <Layers size={15} /> {allExpanded ? 'Thu gọn tất cả' : 'Mở tất cả nhóm'}
                  </button>
                </div>
              )}
              <div className="spm-table-responsive">
                <table
                  role="table"
                  className="spm-table"
                  aria-label="Danh sách linh kiện"
                  aria-busy={loading}
                >
                  <thead role="rowgroup">
                    <tr role="row">
                      <th
                        role="columnheader"
                        scope="col"
                        style={{ width: 44, textAlign: 'center' }}
                      >
                        <button
                          type="button"
                          className="spm-toggle-btn"
                          onClick={toggleAllRows}
                          tabIndex={isMobile ? -1 : undefined}
                          aria-hidden={isMobile || undefined}
                          title={
                            allExpanded ? 'Thu gọn tất cả nhánh giá' : 'Mở rộng tất cả nhánh giá'
                          }
                        >
                          <ChevronRight
                            size={16}
                            style={{
                              transform: allExpanded ? 'rotate(90deg)' : 'none',
                              transition: 'transform 0.2s ease',
                            }}
                          />
                        </button>
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >MÃ LK</th>
                      <th
                        role="columnheader"
                        scope="col"
                      >TÊN LINH KIỆN</th>
                      <th
                        role="columnheader"
                        scope="col"
                      >DANH MỤC</th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >TỔNG SỐ THÙNG</th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >ĐV</th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >TỒN / NGƯỠNG</th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >TRẠNG THÁI</th>
                      <th
                        role="columnheader"
                        scope="col"
                        className="text-center"
                      >THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {loading ? (
                      <UnifiedTableLoading
                        colSpan={9}
                        message="Đang tải dữ liệu linh kiện kho..."
                      />
                    ) : pagedItems.length === 0 ? (
                      <tr role="row">
                        <td
                          role="cell"
                          colSpan="9"
                          className="spm-empty"
                        >
                          <PackageOpen
                            size={36}
                            className="spm-empty-icon"
                          />
                          <div>Không có linh kiện nào phù hợp với bộ lọc.</div>
                        </td>
                      </tr>
                    ) : (
                      pagedItems.map((group) => {
                        const isBelow = (group.stockQuantity ?? 0) < (group.minStockThreshold ?? 0);
                        const isOut = (group.stockQuantity ?? 0) === 0;
                        const threshold = group.minStockThreshold ?? 0;
                        const showBelow = isBelow && threshold > 0;
                        const isExpanded = isRowExpanded(group.groupId);
                        const branches = Array.isArray(group.priceBranches)
                          ? group.priceBranches
                          : [];

                        return (
                          <Fragment key={group.groupId}>
                            <tr
                              role="row"
                              className={`spm-parent-row ${isExpanded ? 'expanded' : ''}`}
                            >
                              <td
                                role="cell"
                                className="text-center spm-group-toggle"
                              >
                                <button
                                  type="button"
                                  className={`spm-toggle-btn ${isExpanded ? 'expanded' : ''}`}
                                  onClick={() => toggleRow(group.groupId)}
                                  aria-expanded={isExpanded}
                                  aria-controls={
                                    isExpanded ? `spm-boxes-${group.groupId}` : undefined
                                  }
                                  aria-label={
                                    isExpanded
                                      ? 'Thu gọn danh sách thùng'
                                      : 'Mở rộng danh sách thùng'
                                  }
                                  title={
                                    isExpanded
                                      ? 'Thu gọn danh sách thùng'
                                      : 'Mở rộng danh sách thùng'
                                  }
                                >
                                  <ChevronRight
                                    size={16}
                                    style={{
                                      transform: isExpanded ? 'rotate(90deg)' : 'none',
                                      transition: 'transform 0.2s ease',
                                    }}
                                  />
                                  <span
                                    className="spm-mobile-action-label"
                                    aria-hidden="true"
                                  >
                                    {isExpanded ? 'Thu gọn' : 'Xem thùng'}
                                  </span>
                                </button>
                              </td>
                              <td
                                role="cell"
                                className="text-center spm-group-code"
                              >
                                <span
                                  className="spm-id-badge"
                                  style={{
                                    fontWeight: 700,
                                    color: '#1e40af',
                                    background: '#eff6ff',
                                    borderColor: '#bfdbfe',
                                  }}
                                >
                                  {group.partCode}
                                </span>
                              </td>
                              <td
                                role="cell"
                                className="spm-group-name"
                              >
                                <div
                                  className="spm-part-name"
                                  style={{ fontSize: '14px' }}
                                >
                                  {group.partName}
                                </div>
                                <div
                                  className="spm-part-desc"
                                  style={{ color: '#64748b' }}
                                >
                                  {group.totalBoxes} thùng lưu trữ tại các vị trí kệ kho
                                </div>
                              </td>
                              <td
                                role="cell"
                                data-label="Danh mục"
                              >
                                {group.category ? (
                                  <span className="spm-category-tag">
                                    <Tag
                                      size={10}
                                      style={{ marginRight: 4 }}
                                    />
                                    {group.category}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td
                                role="cell"
                                className="text-center"
                                data-label="Tổng số thùng"
                              >
                                <span
                                  className="spm-category-tag"
                                  style={{
                                    fontWeight: 700,
                                    background: '#ecfdf5',
                                    color: '#065f46',
                                    border: '1px solid #a7f3d0',
                                  }}
                                >
                                  <Package
                                    size={12}
                                    style={{ marginRight: 4, color: '#0e7c66' }}
                                  />
                                  {group.totalBoxes} thùng
                                </span>
                              </td>
                              <td
                                role="cell"
                                className="text-center"
                                data-label="Đơn vị"
                                style={{ fontWeight: 600 }}
                              >
                                {group.unit}
                              </td>
                              <td
                                role="cell"
                                className="text-center"
                                data-label="Tồn / Ngưỡng"
                              >
                                <div className="spm-stock-cell">
                                  <span
                                    className={`spm-stock-value ${
                                      isOut ? 'danger' : showBelow ? 'warning' : 'success'
                                    }`}
                                  >
                                    {group.stockQuantity.toLocaleString()}
                                  </span>
                                  <span
                                    className="spm-stock-threshold"
                                    title="Ngưỡng cảnh báo áp dụng cho cả nhóm linh kiện"
                                  >
                                    {isOut && threshold === 0
                                      ? '(chưa nhập kho)'
                                      : `/ ngưỡng nhóm ${group.minStockThreshold}`}
                                  </span>
                                </div>
                              </td>
                              <td
                                role="cell"
                                className="text-center spm-group-status"
                                data-label="Trạng thái"
                              >
                                {isOut && threshold > 0 ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: 6,
                                    }}
                                  >
                                    <span className="spm-badge spm-badge-danger">
                                      <span className="spm-badge-dot spm-bg-danger"></span>
                                      Hết hàng
                                    </span>
                                    {noteItems.some(
                                      (n) =>
                                        n.groupId === group.groupId ||
                                        n.sparePartId === group.sparePartId,
                                    ) ? (
                                      <button
                                        type="button"
                                        className="spm-note-btn in-note"
                                        onClick={() => setIsRestockOpen(true)}
                                        title="Đã thêm vào Note cần mua. Nhấn để mở Note."
                                      >
                                        ✓ Đã thêm Note
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="spm-note-btn add"
                                        onClick={() => handleAddToNote(group)}
                                        title="Thêm nhóm linh kiện này vào Note cần mua"
                                      >
                                        + Thêm vào Note
                                      </button>
                                    )}
                                  </div>
                                ) : isOut ? (
                                  <span className="spm-badge spm-badge-neutral">
                                    <span className="spm-badge-dot spm-bg-success"></span>
                                    Chưa setup
                                  </span>
                                ) : showBelow ? (
                                  <div
                                    style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: 6,
                                    }}
                                  >
                                    <span className="spm-badge spm-badge-danger">
                                      <span className="spm-badge-dot spm-bg-danger"></span>
                                      Dưới ngưỡng
                                    </span>
                                    {noteItems.some(
                                      (n) =>
                                        n.groupId === group.groupId ||
                                        n.sparePartId === group.sparePartId,
                                    ) ? (
                                      <button
                                        type="button"
                                        className="spm-note-btn in-note"
                                        onClick={() => setIsRestockOpen(true)}
                                        title="Đã thêm vào Note cần mua. Nhấn để mở Note."
                                      >
                                        ✓ Đã thêm Note
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="spm-note-btn add"
                                        onClick={() => handleAddToNote(group)}
                                        title="Thêm nhóm linh kiện này vào Note cần mua"
                                      >
                                        + Thêm vào Note
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="spm-badge spm-badge-success">
                                    <span className="spm-badge-dot spm-bg-success"></span>
                                    Đủ hàng
                                  </span>
                                )}
                              </td>
                              <td
                                role="cell"
                                className="text-center spm-group-actions"
                              >
                                <div className="spm-actions">
                                  <button
                                    className="spm-icon-btn"
                                    onClick={() => handleViewClick(group)}
                                    title="Xem chi tiết nhóm linh kiện"
                                  >
                                    <Eye size={15} />
                                    <span className="spm-mobile-action-label">Chi tiết</span>
                                  </button>
                                  <button
                                    className="spm-icon-btn"
                                    onClick={() => handleEditClick(group)}
                                    title="Chỉnh sửa thông tin & cài đặt ngưỡng nhóm"
                                  >
                                    <Pencil size={15} />
                                    <span className="spm-mobile-action-label">Chỉnh sửa</span>
                                  </button>
                                  <button
                                    className="spm-icon-btn danger"
                                    onClick={() => handleDeleteClick(group)}
                                    disabled={(Number(group.stockQuantity) || 0) > 0}
                                    aria-disabled={(Number(group.stockQuantity) || 0) > 0}
                                    title={
                                      (Number(group.stockQuantity) || 0) > 0
                                        ? `Không thể xóa vì còn tồn kho ${group.stockQuantity.toLocaleString()} ${group.unit}`
                                        : 'Xóa nhóm linh kiện này'
                                    }
                                  >
                                    <Trash2 size={15} />
                                    <span className="spm-mobile-action-label">Xóa</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr
                                role="row"
                                id={`spm-boxes-${group.groupId}`}
                                className="spm-branch-expansion-row"
                              >
                                <td
                                  role="cell"
                                  colSpan="9"
                                  className="spm-branch-expansion-cell"
                                  style={{ background: '#f8fafc', padding: '14px 18px' }}
                                >
                                  <div className="spm-branches-container">
                                    <div
                                      className="spm-branches-title"
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        marginBottom: '10px',
                                      }}
                                    >
                                      <div
                                        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                                      >
                                        <Package
                                          size={15}
                                          color="#0e7c66"
                                        />
                                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                          Chi tiết các thùng thuộc nhóm ({group.boxes.length} thùng)
                                        </span>
                                      </div>
                                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                                        Tổng tồn: <strong style={{ color: '#0f172a' }}>
                                          {group.stockQuantity.toLocaleString()} {group.unit}
                                        </strong> • Ngưỡng nhóm: <strong style={{ color: '#2563eb' }}>
                                          {group.minStockThreshold} {group.unit}
                                        </strong>
                                      </span>
                                    </div>

                                    <div
                                      className="spm-branches-table-wrapper"
                                      style={{
                                        borderRadius: '8px',
                                        border: '1px solid #e2e8f0',
                                        background: '#ffffff',
                                      }}
                                    >
                                      <table
                                        role="table"
                                        className="spm-branches-subtable"
                                        style={{ width: '100%', fontSize: '12px' }}
                                      >
                                        <thead role="rowgroup">
                                          <tr
                                            role="row"
                                            style={{ background: '#f1f5f9' }}
                                          >
                                            <th
                                              role="columnheader"
                                              scope="col"
                                              style={{ width: 50 }}
                                              className="text-center"
                                            >STT</th>
                                            <th
                                              role="columnheader"
                                              scope="col"
                                              style={{ width: 140 }}
                                            >MÃ THÙNG</th>
                                            <th
                                              role="columnheader"
                                              scope="col"
                                            >TÊN THÙNG / PHÂN LOẠI</th>
                                            <th
                                              role="columnheader"
                                              scope="col"
                                              className="text-center"
                                              style={{ width: 220 }}
                                            >VỊ TRÍ KHO</th>
                                            <th
                                              role="columnheader"
                                              scope="col"
                                              className="text-center"
                                              style={{ width: 140 }}
                                            >SỐ LƯỢNG / THÙNG</th>
                                            <th
                                              role="columnheader"
                                              scope="col"
                                              className="text-center"
                                              style={{ width: 140 }}
                                            >ĐƠN GIÁ</th>
                                          </tr>
                                        </thead>
                                        <tbody role="rowgroup">
                                          {group.boxes.map((box, bIdx) => {
                                            const loc = locations.find(
                                              (l) =>
                                                Number(l.locationId) === Number(box.locationId),
                                            );
                                            return (
                                              <tr
                                                role="row"
                                                key={box.sparePartId || bIdx}
                                              >
                                                <td
                                                  role="cell"
                                                  data-mobile-hidden="true"
                                                  className="text-center"
                                                  style={{ color: '#64748b' }}
                                                >
                                                  {bIdx + 1}
                                                </td>
                                                <td
                                                  role="cell"
                                                  data-label="Mã thùng"
                                                >
                                                  <span
                                                    className="spm-id-badge"
                                                    style={{
                                                      background: '#f0fdf4',
                                                      color: '#166534',
                                                      borderColor: '#bbf7d0',
                                                      fontWeight: 700,
                                                    }}
                                                  >
                                                    {box.boxCode}
                                                  </span>
                                                </td>
                                                <td
                                                  role="cell"
                                                  data-label="Tên thùng / Phân loại"
                                                >
                                                  <div
                                                    style={{ fontWeight: 600, color: '#1e293b' }}
                                                  >
                                                    {box.boxName}
                                                  </div>
                                                  {box.description && (
                                                    <div
                                                      style={{
                                                        fontSize: '11px',
                                                        color: '#64748b',
                                                        marginTop: '2px',
                                                      }}
                                                    >
                                                      {box.description}
                                                    </div>
                                                  )}
                                                </td>
                                                <td
                                                  role="cell"
                                                  data-label="Vị trí kho"
                                                  className="text-center"
                                                >
                                                  {loc ? (
                                                    <span
                                                      className="spm-category-tag"
                                                      style={{
                                                        background: '#eff6ff',
                                                        color: '#1d4ed8',
                                                        borderColor: '#bfdbfe',
                                                      }}
                                                    >
                                                      <MapPin
                                                        size={11}
                                                        style={{
                                                          marginRight: 3,
                                                          verticalAlign: '-1px',
                                                        }}
                                                      />
                                                      {loc.locationName || loc.locationCode} ({loc.locationCode})
                                                    </span>
                                                  ) : (
                                                    <span
                                                      style={{ color: '#94a3b8', fontSize: '12px' }}
                                                    >Chưa xếp kệ</span>
                                                  )}
                                                </td>
                                                <td
                                                  role="cell"
                                                  data-label="Số lượng / Thùng"
                                                  className="text-center"
                                                >
                                                  <strong
                                                    style={{ color: '#0f172a', fontSize: '13px' }}
                                                  >
                                                    {Number(box.stockQuantity).toLocaleString()}
                                                  </strong> {group.unit}
                                                </td>
                                                <td
                                                  role="cell"
                                                  data-label="Đơn giá"
                                                  className="text-center"
                                                >
                                                  {Number(box.unitPrice) > 0
                                                    ? `${formatCurrency(box.unitPrice)} / ${group.unit}`
                                                    : '—'}
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>

                                    {branches.length > 0 && (
                                      <div style={{ marginTop: 12 }}>
                                        <div
                                          style={{
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            color: '#475569',
                                            marginBottom: 6,
                                          }}
                                        >
                                          Mức giá nhập theo lô:
                                        </div>
                                        <div
                                          className="spm-branches-table-wrapper"
                                          style={{
                                            borderRadius: '8px',
                                            border: '1px solid #e2e8f0',
                                            background: '#ffffff',
                                          }}
                                        >
                                          <table
                                            role="table"
                                            className="spm-branches-subtable"
                                            style={{ width: '100%', fontSize: '12px' }}
                                          >
                                            <thead role="rowgroup">
                                              <tr
                                                role="row"
                                                style={{ background: '#f1f5f9' }}
                                              >
                                                <th
                                                  role="columnheader"
                                                  scope="col"
                                                  style={{ width: 80 }}
                                                  className="text-center"
                                                >NHÁNH</th>
                                                <th
                                                  role="columnheader"
                                                  scope="col"
                                                >GIÁ NHẬP</th>
                                                <th
                                                  role="columnheader"
                                                  scope="col"
                                                  className="text-center"
                                                >TỔNG THÙNG</th>
                                                <th
                                                  role="columnheader"
                                                  scope="col"
                                                  className="text-center"
                                                >TỔNG SỐ LƯỢNG</th>
                                              </tr>
                                            </thead>
                                            <tbody role="rowgroup">
                                              {branches.map((b, bIdx) => (
                                                <tr
                                                  role="row"
                                                  key={bIdx}
                                                >
                                                  <td
                                                    role="cell"
                                                    data-label="Nhánh"
                                                    className="text-center"
                                                  >
                                                    <span className="spm-branch-num-badge">Nhánh {bIdx + 1}
                                                    </span>
                                                  </td>
                                                  <td
                                                    role="cell"
                                                    data-label="Giá nhập"
                                                  >
                                                    <span className="spm-branch-price-text">
                                                      {formatCurrency(b.unitCost)}
                                                    </span>
                                                    <span className="spm-branch-unit-text"> / {group.unit}
                                                    </span>
                                                  </td>
                                                  <td
                                                    role="cell"
                                                    data-label="Tổng thùng"
                                                    className="text-center"
                                                  >
                                                    <b>{b.totalBoxes}</b> thùng
                                                  </td>
                                                  <td
                                                    role="cell"
                                                    data-label="Tổng số lượng"
                                                    className="text-center"
                                                  >
                                                    <b>
                                                      {Number(b.totalQuantity).toLocaleString(
                                                        'vi-VN',
                                                      )}
                                                    </b> {group.unit}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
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
              </div>

              {/* Pagination */}
              {total > 0 && (
                <div className="spm-pagination-bar">
                  <PaginationSummary
                    count={Math.min(PAGE_SIZE, Math.max(0, total - (page - 1) * PAGE_SIZE))}
                    total={total}
                    label="linh kiện"
                  />
                  <Pagination
                    page={page}
                    totalPages={totalPages}
                    onChange={setPage}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Form Modal (Create / Edit) */}
      {isFormOpen && (
        <div
          className="spm-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setIsFormOpen(false)}
        >
          <div
            className="spm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="spm-form-title"
          >
            <div className="spm-modal-header">
              <h3
                id="spm-form-title"
                className="spm-modal-title"
              >
                <PackageOpen size={18} />
                {editingItem ? 'Sửa Thông Tin Linh Kiện' : 'Thêm Linh Kiện Mới'}
              </h3>
              <button
                type="button"
                className="spm-close-btn"
                aria-label="Đóng chỉnh sửa linh kiện"
                onClick={() => setIsFormOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="spm-modal-body">
              {formError && <div className="spm-error">{formError}</div>}
              <div className="spm-form-grid">
                <div className="spm-form-group">
                  <label>
                    Mã linh kiện <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="spm-input"
                    value={formData.partCode}
                    onChange={(e) => setFormData({ ...formData, partCode: e.target.value })}
                    placeholder="VD: LK-001"
                  />
                </div>
                <div className="spm-form-group">
                  <label>
                    Tên linh kiện <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="spm-input"
                    value={formData.partName}
                    onChange={(e) => setFormData({ ...formData, partName: e.target.value })}
                    placeholder="VD: Dây đàn Yamaha U1"
                  />
                </div>
                <div className="spm-form-group">
                  <label htmlFor="spm-form-category">Danh mục</label>
                  <SparePartSelect
                    id="spm-form-category"
                    label="Danh mục"
                    value={formData.category}
                    options={formOptions(CATEGORY_OPTIONS, formData.category)}
                    isMobile={isMobile}
                    onChange={(category) => setFormData((current) => ({ ...current, category }))}
                  />
                </div>
                <div className="spm-form-group">
                  <label htmlFor="spm-form-unit">
                    Đơn vị tính <span className="required">*</span>
                  </label>
                  <SparePartSelect
                    id="spm-form-unit"
                    label="Đơn vị tính"
                    value={formData.unit}
                    options={formOptions(UNIT_OPTIONS, formData.unit)}
                    isMobile={isMobile}
                    onChange={(unit) => setFormData((current) => ({ ...current, unit }))}
                  />
                </div>
                <div className="spm-form-group">
                  <label>
                    {editingItem
                      ? `Tổng tồn kho nhóm (${editingItem.totalBoxes || 1} thùng)`
                      : 'Số lượng tồn'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.stockQuantity}
                    disabled={true}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    title="Số lượng tồn được cập nhật qua luồng nhập kho, không thể chỉnh tay tại đây"
                  />
                  <span className="spm-field-hint">
                    ℹ️ Tồn kho được cộng khi hoàn tất nhập hàng (phiếu nhập).
                  </span>
                </div>
                <div className="spm-form-group">
                  <label>
                    {editingItem
                      ? `Ngưỡng cảnh báo theo nhóm (${formData.unit || 'đơn vị'})`
                      : 'Ngưỡng tồn kho'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.minStockThreshold}
                    onChange={(e) =>
                      setFormData({ ...formData, minStockThreshold: e.target.value })
                    }
                  />
                  {editingItem && (
                    <span
                      className="spm-field-hint"
                      style={{ color: '#2563eb', fontWeight: 500 }}
                    >
                      💡 Ngưỡng cảnh báo áp dụng cho tổng số lượng của toàn bộ các thùng trong nhóm.
                    </span>
                  )}
                </div>
                <div className="spm-form-group full-width">
                  <label>Mô tả</label>
                  <textarea
                    className="spm-textarea"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Mô tả chi tiết về linh kiện (tùy chọn)"
                    maxLength={2000}
                    rows={3}
                  />
                </div>
              </div>
            </div>
            <div className="spm-modal-footer">
              <button
                className="spm-btn spm-btn-outline"
                onClick={() => setIsFormOpen(false)}
              >
                Hủy
              </button>
              <button
                className="spm-btn spm-btn-primary"
                onClick={handleSave}
              >
                {editingItem ? 'Lưu Thay Đổi' : 'Tạo Mới'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {isDetailOpen && viewingItem && (
        <div
          className="spm-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setIsDetailOpen(false)}
        >
          <div
            className="spm-modal spm-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="spm-detail-title"
          >
            <button
              type="button"
              className="spm-close-btn spm-detail-close"
              aria-label="Đóng chi tiết linh kiện"
              onClick={() => setIsDetailOpen(false)}
            >
              <X size={18} />
            </button>
            <div className="spm-detail-header">
              <PackageOpen
                size={32}
                style={{ marginBottom: 8 }}
              />
              <h2
                id="spm-detail-title"
                className="spm-detail-name"
              >
                {viewingItem.partName}
              </h2>
              {viewingItem.totalBoxes != null && (
                <div
                  style={{ color: '#0e7c66', fontWeight: 600, fontSize: '13px', marginTop: '2px' }}
                >
                  Gồm {viewingItem.totalBoxes} thùng linh kiện
                </div>
              )}
              <p className="spm-detail-meta">
                {viewingItem.category || 'Chưa phân loại'} • Đơn vị: {viewingItem.unit}
              </p>
              <span className="spm-detail-id">{viewingItem.partCode}</span>
            </div>
            <div className="spm-detail-list">
              <div className="spm-detail-row">
                <span>Tổng số thùng</span>
                <strong>
                  <Package
                    size={14}
                    style={{ marginRight: 6, verticalAlign: '-2px', color: '#0e7c66' }}
                  />
                  {viewingItem.totalBoxes != null ? `${viewingItem.totalBoxes} thùng` : '0 thùng'}
                </strong>
              </div>
              <div className="spm-detail-row">
                <span>Tồn kho hiện tại</span>
                <strong className={viewingItem.stockQuantity === 0 ? 'spm-text-danger' : ''}>
                  {viewingItem.stockQuantity} {viewingItem.unit}
                </strong>
              </div>
              <div className="spm-detail-row">
                <span>Ngưỡng cảnh báo theo nhóm</span>
                <strong style={{ color: '#2563eb' }}>
                  {viewingItem.minStockThreshold} {viewingItem.unit}
                </strong>
              </div>
              <div className="spm-detail-row">
                <span>Trạng thái</span>
                {viewingItem.stockQuantity === 0 && (viewingItem.minStockThreshold ?? 0) > 0 ? (
                  <span className="spm-badge spm-badge-danger">
                    <span className="spm-badge-dot spm-bg-danger"></span>
                    Hết hàng
                  </span>
                ) : viewingItem.stockQuantity === 0 ? (
                  <span className="spm-badge spm-badge-neutral">
                    <span className="spm-badge-dot spm-bg-success"></span>
                    Chưa setup ngưỡng
                  </span>
                ) : viewingItem.isBelowThreshold && (viewingItem.minStockThreshold ?? 0) > 0 ? (
                  <span className="spm-badge spm-badge-danger">
                    <span className="spm-badge-dot spm-bg-danger"></span>
                    Dưới ngưỡng
                  </span>
                ) : (
                  <span className="spm-badge spm-badge-success">
                    <CheckCircle2 size={11} />
                    Đủ hàng
                  </span>
                )}
              </div>
              <div
                className="spm-detail-row"
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}
              >
                <span style={{ fontWeight: 600 }}>Nhánh giá nhập từ lô hàng:</span>
                {Array.isArray(viewingItem.priceBranches) &&
                viewingItem.priceBranches.length > 0 ? (
                  <div style={{ width: '100%', overflowX: 'auto' }}>
                    <table
                      role="table"
                      className="spm-branches-subtable"
                      style={{ width: '100%', marginTop: 4 }}
                    >
                      <thead role="rowgroup">
                        <tr role="row">
                          <th
                            role="columnheader"
                            scope="col"
                          >GIÁ</th>
                          <th
                            role="columnheader"
                            scope="col"
                            className="text-center"
                          >TỔNG SỐ THÙNG CÓ GIÁ ĐẤY</th>
                          <th
                            role="columnheader"
                            scope="col"
                            className="text-center"
                          >TỔNG SỐ LƯỢNG</th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup">
                        {viewingItem.priceBranches.map((b, idx) => (
                          <tr
                            role="row"
                            key={idx}
                          >
                            <td
                              role="cell"
                              data-label="Giá"
                            >
                              <span className="spm-branch-price-text">
                                {formatCurrency(b.unitCost)}
                              </span>
                              <span className="spm-branch-unit-text"> / {viewingItem.unit}</span>
                              {Number(b.unitCost) === 0 && (
                                <span
                                  style={{
                                    marginLeft: 8,
                                    fontSize: 11,
                                    padding: '2px 6px',
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    borderRadius: 4,
                                    border: '1px solid #fde68a',
                                    fontWeight: 600,
                                  }}
                                >
                                  Ngoài PO (Dư)
                                </span>
                              )}
                            </td>
                            <td
                              role="cell"
                              data-label="Tổng thùng"
                              className="text-center"
                            >
                              <span className="spm-branch-box-badge">
                                <Package
                                  size={13}
                                  style={{ marginRight: 5 }}
                                />
                                <b>{b.totalBoxes}</b>&nbsp;thùng
                              </span>
                            </td>
                            <td
                              role="cell"
                              data-label="Tổng số lượng"
                              className="text-center"
                            >
                              <span className="spm-branch-qty-text">
                                {Number(b.totalQuantity).toLocaleString('vi-VN')}
                              </span>
                              <span className="spm-branch-unit-text"> {viewingItem.unit}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: 13 }}>
                    Chưa có lô hàng nhập kho nào ghi nhận giá cho linh kiện này.
                  </span>
                )}
              </div>
              <div className="spm-detail-row">
                <span>Tổng giá trị tồn</span>
                <strong>
                  {formatCurrency(
                    Array.isArray(viewingItem.priceBranches) && viewingItem.priceBranches.length > 0
                      ? viewingItem.priceBranches.reduce(
                          (sum, b) =>
                            sum + (Number(b.unitCost) || 0) * (Number(b.totalQuantity) || 0),
                          0,
                        )
                      : (Number(viewingItem.unitPrice) || 0) *
                          (Number(viewingItem.stockQuantity) || 0),
                  )}
                </strong>
              </div>
              {Array.isArray(viewingItem.boxes) && viewingItem.boxes.length > 0 && (
                <div
                  className="spm-detail-row"
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}
                >
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>Danh sách {viewingItem.boxes.length} thùng trong nhóm:</span>
                  <div style={{ width: '100%', overflowX: 'auto' }}>
                    <table
                      role="table"
                      className="spm-branches-subtable"
                      style={{ width: '100%', marginTop: 4, fontSize: '12px' }}
                    >
                      <thead role="rowgroup">
                        <tr
                          role="row"
                          style={{ background: '#f1f5f9' }}
                        >
                          <th
                            role="columnheader"
                            scope="col"
                            style={{ width: 45 }}
                            className="text-center"
                          >STT</th>
                          <th
                            role="columnheader"
                            scope="col"
                          >MÃ THÙNG</th>
                          <th
                            role="columnheader"
                            scope="col"
                          >VỊ TRÍ KHO</th>
                          <th
                            role="columnheader"
                            scope="col"
                            className="text-center"
                          >SỐ LƯỢNG</th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup">
                        {viewingItem.boxes.map((bx, i) => {
                          const loc = locations.find(
                            (l) => Number(l.locationId) === Number(bx.locationId),
                          );
                          return (
                            <tr
                              role="row"
                              key={bx.sparePartId || i}
                            >
                              <td
                                role="cell"
                                data-mobile-hidden="true"
                                className="text-center"
                                style={{ color: '#64748b' }}
                              >
                                {i + 1}
                              </td>
                              <td
                                role="cell"
                                data-label="Mã thùng"
                              >
                                <span
                                  className="spm-id-badge"
                                  style={{
                                    fontWeight: 700,
                                    color: '#166534',
                                    background: '#f0fdf4',
                                  }}
                                >
                                  {bx.boxCode}
                                </span>
                              </td>
                              <td
                                role="cell"
                                data-label="Vị trí kho"
                              >
                                {loc ? (
                                  <span style={{ color: '#1d4ed8', fontWeight: 600 }}>
                                    {loc.locationName || loc.locationCode} ({loc.locationCode})
                                  </span>
                                ) : (
                                  bx.locationName ||
                                  bx.locationCode ||
                                  (bx.locationId ? `Kệ vị trí #${bx.locationId}` : 'Chưa xếp kệ')
                                )}
                              </td>
                              <td
                                role="cell"
                                data-label="Số lượng"
                                className="text-center"
                              >
                                <strong>{bx.stockQuantity}</strong> {viewingItem.unit}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {viewingItem.description && (
                <div
                  className="spm-detail-row"
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}
                >
                  <span>Mô tả</span>
                  <span style={{ color: 'var(--spm-text)', textAlign: 'left' }}>
                    {viewingItem.description}
                  </span>
                </div>
              )}
              <div className="spm-detail-row border-top">
                <span>Ngày tạo</span>
                <span>
                  {viewingItem.createdAt
                    ? new Date(viewingItem.createdAt).toLocaleString('vi-VN')
                    : '—'}
                </span>
              </div>
              <div className="spm-detail-row">
                <span>Cập nhật cuối</span>
                <span>
                  {viewingItem.updatedAt
                    ? new Date(viewingItem.updatedAt).toLocaleString('vi-VN')
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {isDeleteOpen && deletingItem && (
        <div
          className="spm-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setIsDeleteOpen(false)}
        >
          <div
            className="spm-modal spm-modal-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="spm-delete-title"
          >
            <div className="spm-modal-body">
              <div className="spm-warning-icon">
                <AlertTriangle size={36} />
              </div>
              <h3
                id="spm-delete-title"
                className="spm-modal-title"
                style={{ justifyContent: 'center' }}
              >
                Xóa linh kiện {deletingItem.partCode}?
              </h3>
              <p className="spm-modal-desc">
                Bạn có chắc chắn muốn xóa <b>{deletingItem.partName}</b> khỏi danh mục?
                Hành động này không thể hoàn tác.
              </p>
            </div>
            <div className="spm-modal-footer">
              <button
                className="spm-btn spm-btn-outline flex-1"
                onClick={() => setIsDeleteOpen(false)}
              >
                Hủy bỏ
              </button>
              <button
                className="spm-btn spm-btn-danger flex-1"
                onClick={handleConfirmDelete}
              >
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Note Cần Mua */}
      {isRestockOpen && (
        <div
          className="spm-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setIsRestockOpen(false)}
        >
          <div
            className="spm-modal spm-restock-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="spm-restock-title"
          >
            <div className="spm-modal-header">
              <h3
                id="spm-restock-title"
                className="spm-modal-title"
              >
                <ShoppingCart size={18} />
                Note Cần Mua ({noteItems.length})
              </h3>
              <button
                type="button"
                className="spm-close-btn"
                aria-label="Đóng Note cần mua"
                onClick={() => setIsRestockOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="spm-modal-body">
              <p
                style={{
                  color: 'var(--spm-text-muted, #64748b)',
                  marginBottom: 16,
                  fontSize: 13,
                }}
              >
                Số lượng cần mua bằng ngưỡng tồn kho trừ số lượng hiện có (tối thiểu 0). Bạn có thể tăng số lượng cần mua hoặc xóa linh kiện khỏi Note.
              </p>

              {noteItems.length === 0 ? (
                <div
                  style={{
                    padding: '48px 24px',
                    textAlign: 'center',
                    border: '1px dashed #cbd5e1',
                    borderRadius: 8,
                    background: '#f8fafc',
                    color: '#64748b',
                  }}
                >
                  <ShoppingCart
                    size={36}
                    style={{ margin: '0 auto 12px', opacity: 0.4 }}
                  />
                  <p style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
                    Note cần mua hiện đang trống
                  </p>
                  <p style={{ fontSize: 13 }}>
                    Hãy nhấn nút <strong>"+ Thêm vào Note"</strong> tại các linh kiện dưới ngưỡng hoặc hết hàng trong danh sách.
                  </p>
                </div>
              ) : (
                <>
                  <ol className="spm-restock-list">
                    {noteItems.map((it, idx) => {
                      const lineTotal =
                        (Number(it.customQty) || 0) * (Number(it.purchasePrice) || 0);
                      return (
                        <li
                          className="spm-restock-item"
                          key={it.groupId || it.sparePartId}
                        >
                          <div className="spm-restock-item-header">
                            <span className="spm-restock-index">{idx + 1}</span>
                            <div className="spm-restock-identity">
                              <strong>{it.partName}</strong>
                              <div className="spm-restock-meta">
                                <span>{it.partCode}</span>
                                {it.category && <span>{it.category}</span>}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="spm-icon-btn danger"
                              onClick={() => handleRemoveFromNote(it.sparePartId)}
                              title="Xóa khỏi Note"
                              aria-label={`Xóa ${it.partName} khỏi Note`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <div className="spm-restock-metrics">
                            <div className="spm-restock-field">
                              <span>Tồn / Ngưỡng</span>
                              <strong
                                className={
                                  it.stockQuantity < it.minStockThreshold
                                    ? 'spm-restock-shortage'
                                    : ''
                                }
                              >
                                {it.stockQuantity} / {it.minStockThreshold} {it.unit}
                              </strong>
                            </div>
                            <label className="spm-restock-field">
                              <span>Số lượng cần mua</span>
                              <div className="spm-restock-quantity">
                                <input
                                  type="number"
                                  min={getRequiredPurchaseQuantity(it)}
                                  step="1"
                                  className="spm-input"
                                  value={it.customQty}
                                  aria-label={`Số lượng cần mua ${it.partName}`}
                                  onChange={(e) =>
                                    handleUpdateNoteQty(it.sparePartId, e.target.value)
                                  }
                                />
                                <span>{it.unit}</span>
                              </div>
                            </label>
                            <div className="spm-restock-field">
                              <span>Đơn giá dự kiến</span>
                              <strong>{formatCurrency(it.purchasePrice)}</strong>
                            </div>
                            <div className="spm-restock-field spm-restock-line-total">
                              <span>Thành tiền</span>
                              <strong>{formatCurrency(lineTotal)}</strong>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="spm-restock-summary">
                    <span>Tổng tiền dự kiến ({noteItems.length} linh kiện)</span>
                    <strong>
                      {formatCurrency(
                        noteItems.reduce(
                          (sum, it) =>
                            sum + (Number(it.customQty) || 0) * (Number(it.purchasePrice) || 0),
                          0,
                        ),
                      )}
                    </strong>
                  </div>
                </>
              )}
            </div>
            <div
              className="spm-modal-footer"
              style={{ justifyContent: 'space-between' }}
            >
              <div>
                {noteItems.length > 0 && (
                  <button
                    type="button"
                    className="spm-btn spm-btn-outline"
                    onClick={handleClearNote}
                    style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                  >
                    <Trash2 size={14} /> Xóa toàn bộ Note
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="spm-btn spm-btn-outline"
                  onClick={() => setIsRestockOpen(false)}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
