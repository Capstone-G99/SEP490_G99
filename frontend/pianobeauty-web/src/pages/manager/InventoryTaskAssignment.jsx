import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Plus,
  Users,
  Clock,
  CheckCircle2,
  Search,
  RefreshCw,
  Eye,
  X,
  AlertTriangle,
  PackageCheck,
  MapPin,
  Building2,
  Box,
  Layers,
  Send,
  Check,
  AlertCircle,
  FileText,
  Filter,
  CheckSquare,
  Square,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import inventoryAuditService from "../../api/inventoryAuditService.js";
import { warehouseLocationService } from "../../api/masterDataService.js";
import instrumentService from "../../api/instrumentService.js";
import sparePartService from "../../api/sparePartService.js";
import userService from "../../api/userService.js";
import { getCurrentUser } from "../../api/authStorage.js";
import "./InventoryTaskAssignment.css";

export default function InventoryTaskAssignment() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  // Core data states
  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [reviewTask, setReviewTask] = useState(null); // Task being viewed or reviewed
  const [managerNotes, setManagerNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);

  // Create Task Form State
  const [formTitle, setFormTitle] = useState("");
  const [formStaffId, setFormStaffId] = useState("");
  const [formDeadline, setFormDeadline] = useState("");
  const [formNote, setFormNote] = useState("");
  const [selectedLocationIds, setSelectedLocationIds] = useState(new Set());
  const [locationTypeFilter, setLocationTypeFilter] = useState("ALL"); // 'ALL' | 'INSTRUMENT' | 'SPARE_PART'
  const [locationZoneFilter, setLocationZoneFilter] = useState("ALL");
  const [locationSearch, setLocationSearch] = useState("");

  // Only allow active users with role WAREHOUSE_STAFF or legacy STAFF
  const warehouseStaffUsers = useMemo(() => {
    return staffUsers.filter((u) => {
      if (u.isActive === false) return false;
      const roleCode = String(u.roleCode || u.role?.roleCode || (typeof u.role === "string" ? u.role : "") || "").toUpperCase().trim();
      const roleName = String(u.roleName || u.role?.roleName || "").toLowerCase().trim();

      if (roleCode === "WAREHOUSE_STAFF" || roleCode === "STAFF") return true;
      if (roleName === "warehouse staff" || roleName === "nhân viên kho") return true;
      if (roleName.includes("kho") && !roleName.includes("quản lý") && !roleName.includes("manager")) return true;
      return false;
    });
  }, [staffUsers]);

  // Load all system data
  const loadSystemData = async () => {
    setLoading(true);
    try {
      const [locList, instList, spList, userRes] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }).catch(() => []),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
        userService.getEveryUser().catch(() => ({ items: [] })),
      ]);

      setLocations(Array.isArray(locList) ? locList : []);
      setInstruments(Array.isArray(instList) ? instList : []);
      setSpareParts(Array.isArray(spList) ? spList : []);

      const allUsers = Array.isArray(userRes) ? userRes : (userRes?.items || []);
      setStaffUsers(allUsers);
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu kiểm kho:", err);
    } finally {
      setLoading(false);
    }
  };

  const refreshTasks = () => {
    setTasks(inventoryAuditService.getTasks());
    setReports(inventoryAuditService.getReports());
  };

  useEffect(() => {
    loadSystemData();
    refreshTasks();

    const handleUpdate = () => refreshTasks();
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("stocktake-updated", handleUpdate);
    window.addEventListener("inventory-audit-changed", handleUpdate);

    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("stocktake-updated", handleUpdate);
      window.removeEventListener("inventory-audit-changed", handleUpdate);
    };
  }, []);

  // Map locations with their item counts
  const enrichedLocations = useMemo(() => {
    return locations.map((loc) => {
      const isInst = loc.locationType === "INSTRUMENT";
      const locInstruments = isInst
        ? instruments.filter((inst) => inst.locationId === loc.locationId)
        : [];
      const newInstCount = locInstruments.filter(
        (i) => String(i.condition || "").toLowerCase() === "new" || String(i.condition || "").toLowerCase().includes("mới")
      ).length;
      const usedInstCount = locInstruments.length - newInstCount;

      // Spare part containers & boxes on this shelf
      let containers = [];
      if (!isInst) {
        // Source 1: Check loc.partStock from backend (which accurately groups stock into boxes)
        if (Array.isArray(loc.partStock) && loc.partStock.length > 0) {
          containers = loc.partStock
            .filter((s) => Number(s.remainingQuantity) > 0 || (Number(s.receivedQuantity) > 0 && s.remainingQuantity != null))
            .map((s, idx) => ({
              containerId: s.sparePartLotId ? `LOT-${s.sparePartLotId}` : `BOX-${loc.locationId}-${s.sparePartId || idx + 1}`,
              containerCode: s.boxCode || s.containerName || `Thùng #${idx + 1}`,
              sparePartId: s.sparePartId,
              sparePartName: s.partName,
              partCode: s.partCode,
              remainingQuantity: Number(s.remainingQuantity) || 0,
              quantity: Number(s.remainingQuantity) || 0,
              receivedQuantity: Number(s.receivedQuantity) || Number(s.remainingQuantity) || 0,
              unitCost: Number(s.unitCost) || 0,
            }));
        }

        // Source 2: Check loc.containers from receiving records
        if (containers.length === 0 && Array.isArray(loc.containers) && loc.containers.length > 0) {
          containers = loc.containers
            .filter((c) => Number(c.quantity) > 0 || Number(c.remainingQuantity) > 0)
            .map((c, idx) => ({
              containerId: c.receivingQuantityEntryId ? `ENTRY-${c.receivingQuantityEntryId}` : (c.containerId || `BOX-${loc.locationId}-${idx + 1}`),
              containerCode: c.boxCode || c.containerName || c.containerCode || `Thùng #${idx + 1}`,
              sparePartId: c.sparePartId,
              sparePartName: c.sparePartName || c.itemName || "Linh kiện",
              remainingQuantity: Number(c.remainingQuantity ?? c.quantity ?? 0),
              quantity: Number(c.quantity ?? c.remainingQuantity ?? 0),
              receivedQuantity: Number(c.receivedQuantity ?? c.quantity ?? 0),
            }));
        }

        // Source 3: Check spareParts master data assigned to this location
        if (containers.length === 0) {
          const locSpareParts = (spareParts || []).filter(
            (sp) => Number(sp.locationId) === Number(loc.locationId) && Number(sp.stockQuantity) > 0
          );
          if (locSpareParts.length > 0) {
            containers = locSpareParts.map((sp, idx) => {
              let boxCode = null;
              if (sp.description) {
                const matchThung = String(sp.description).match(/Thùng\s*#?\d+/i);
                if (matchThung) boxCode = matchThung[0];
                else {
                  const m = String(sp.description).match(/Mã thùng:\s*([^;\n\r|]+)/i);
                  if (m) boxCode = m[1].trim();
                }
              }
              if (!boxCode && sp.partCode) boxCode = `Thùng ${sp.partCode}`;
              const containerName = boxCode
                ? `${boxCode}${sp.partCode && !boxCode.includes(sp.partCode) ? ` (${sp.partCode})` : ""}`
                : `Thùng #${idx + 1}`;

              return {
                containerId: `SP-${sp.sparePartId}-${loc.locationId}`,
                containerCode: containerName,
                sparePartId: sp.sparePartId,
                sparePartName: sp.partName,
                partCode: sp.partCode,
                remainingQuantity: Number(sp.stockQuantity) || 0,
                quantity: Number(sp.stockQuantity) || 0,
                receivedQuantity: Number(sp.stockQuantity) || 0,
              };
            });
          }
        }
      }

      const containerCount = containers.length;
      const totalPartQuantity = containers.reduce((sum, c) => sum + (Number(c.remainingQuantity) || 0), 0);

      return {
        ...loc,
        instruments: locInstruments,
        instrumentCount: locInstruments.length,
        newInstCount,
        usedInstCount,
        containers,
        containerCount,
        totalPartQuantity,
      };
    });
  }, [locations, instruments, spareParts]);

  // Unique Zones
  const zones = useMemo(() => {
    const set = new Set();
    locations.forEach((loc) => {
      if (loc.zone) set.add(loc.zone);
    });
    return Array.from(set).sort();
  }, [locations]);

  // Filtered locations in creation modal
  const modalFilteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    return enrichedLocations.filter((loc) => {
      if (locationTypeFilter !== "ALL" && loc.locationType !== locationTypeFilter) return false;
      if (locationZoneFilter !== "ALL" && loc.zone !== locationZoneFilter) return false;
      if (q) {
        const matchCode = (loc.locationCode || "").toLowerCase().includes(q);
        const matchName = (loc.locationName || "").toLowerCase().includes(q);
        const matchZone = (loc.zone || "").toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchZone) return false;
      }
      return true;
    });
  }, [enrichedLocations, locationTypeFilter, locationZoneFilter, locationSearch]);

  // Toggle location selection
  const toggleLocation = (locId) => {
    setSelectedLocationIds((prev) => {
      const next = new Set(prev);
      if (next.has(locId)) {
        next.delete(locId);
      } else {
        next.add(locId);
      }
      return next;
    });
  };

  const handleSelectAllVisibleLocations = () => {
    setSelectedLocationIds((prev) => {
      const next = new Set(prev);
      modalFilteredLocations.forEach((loc) => next.add(loc.locationId));
      return next;
    });
  };

  const handleClearLocationSelection = () => {
    setSelectedLocationIds(new Set());
  };

  // Stats calculation for modal summary
  const modalSelectedSummary = useMemo(() => {
    let instCount = 0;
    let boxCount = 0;
    let newInst = 0;
    let usedInst = 0;

    enrichedLocations.forEach((loc) => {
      if (selectedLocationIds.has(loc.locationId)) {
        if (loc.locationType === "INSTRUMENT") {
          instCount += loc.instrumentCount;
          newInst += loc.newInstCount;
          usedInst += loc.usedInstCount;
        } else {
          boxCount += loc.containerCount;
        }
      }
    });

    return {
      locationCount: selectedLocationIds.size,
      instCount,
      newInst,
      usedInst,
      boxCount,
    };
  }, [enrichedLocations, selectedLocationIds]);

  // Handle Create Task
  const handleCreateTask = (e) => {
    e.preventDefault();

    if (!formStaffId) {
      alert("Vui lòng chọn nhân viên kho phụ trách.");
      return;
    }

    const assignedStaff = warehouseStaffUsers.find((u) => String(u.userId || u.id) === String(formStaffId));
    if (!assignedStaff) {
      alert("Chỉ được phân công cho nhân viên có vai trò Nhân viên kho (Warehouse Staff).");
      return;
    }

    if (selectedLocationIds.size === 0) {
      alert("Vui lòng chọn ít nhất 1 vị trí để kiểm kê.");
      return;
    }

    const staffName = assignedStaff?.fullName || assignedStaff?.username || "Nhân viên kho";

    // Gather selected locations and snapshots of items
    const selectedLocs = enrichedLocations.filter((loc) => selectedLocationIds.has(loc.locationId));
    const snapshotItems = [];

    selectedLocs.forEach((loc) => {
      if (loc.locationType === "INSTRUMENT") {
        loc.instruments.forEach((inst) => {
          snapshotItems.push({
            type: "INSTRUMENT",
            locationId: loc.locationId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            zone: loc.zone,
            instrumentId: inst.instrumentId,
            id: inst.inventoryNumber || inst.instrumentId,
            inventoryNumber: inst.inventoryNumber,
            serialNumber: inst.serialNumber || "",
            name: inst.name || inst.model?.modelName || inst.inventoryNumber,
            condition: inst.condition || "New",
            status: inst.status || "Available",
            expectedQuantity: 1,
            rawItem: inst,
          });
        });
      } else {
        // Spare part containers
        (loc.containers || []).forEach((c, idx) => {
          snapshotItems.push({
            type: "SPARE_PART_CONTAINER",
            locationId: loc.locationId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            zone: loc.zone,
            containerId: c.containerId || `BOX-${loc.locationId}-${idx + 1}`,
            containerCode: c.containerCode || c.boxCode || c.containerName || `THUNG-${idx + 1}`,
            sparePartId: c.sparePartId,
            sparePartName: c.sparePartName || c.partName || "Linh kiện",
            expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
            boxIndex: idx + 1,
          });
        });
      }
    });

    const defaultTitle = `Kiểm kê ${selectedLocs.length} vị trí (${selectedLocs.map((l) => l.locationCode).slice(0, 3).join(", ")}${selectedLocs.length > 3 ? "..." : ""})`;

    inventoryAuditService.createTask({
      title: formTitle.trim() || defaultTitle,
      staffId: formStaffId,
      staffName,
      deadline: formDeadline || new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
      note: formNote,
      selectedLocations: selectedLocs.map((l) => ({
        locationId: l.locationId,
        locationCode: l.locationCode,
        locationName: l.locationName,
        locationType: l.locationType,
        zone: l.zone,
        expectedCount: l.locationType === "INSTRUMENT" ? l.instrumentCount : l.containerCount,
      })),
      items: snapshotItems,
    });

    // Reset and close
    setShowCreateModal(false);
    setFormTitle("");
    setFormStaffId("");
    setFormDeadline("");
    setFormNote("");
    setSelectedLocationIds(new Set());
    refreshTasks();
    alert("Đã phân công nhiệm vụ kiểm kê thành công!");
  };

  // KPIs
  const stats = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === "pending").length,
      inProgress: tasks.filter((t) => t.status === "in_progress").length,
      submitted: tasks.filter((t) => t.status === "submitted").length,
      approved: tasks.filter((t) => t.status === "approved" || t.status === "completed").length,
      rejected: tasks.filter((t) => t.status === "rejected").length,
    };
  }, [tasks]);

  // Filter tasks in table
  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;

      const report = reports.find((r) => r.taskId === task.id);
      const hasDamaged = (report?.findings?.damagedCount || task.findingsSummary?.damagedCount || 0) > 0;
      const hasLost = (report?.findings?.lostCount || task.findingsSummary?.lostCount || 0) > 0;

      if (resultFilter === "has_issues" && !hasDamaged && !hasLost) return false;
      if (resultFilter === "matched" && (hasDamaged || hasLost)) return false;

      if (q) {
        const matchId = (task.id || "").toLowerCase().includes(q);
        const matchTitle = (task.title || "").toLowerCase().includes(q);
        const matchStaff = (task.staffName || "").toLowerCase().includes(q);
        const matchLoc = (task.locations || []).some((l) =>
          (l.locationCode || "").toLowerCase().includes(q) || (l.locationName || "").toLowerCase().includes(q)
        );
        if (!matchId && !matchTitle && !matchStaff && !matchLoc) return false;
      }
      return true;
    });
  }, [tasks, reports, search, statusFilter, resultFilter]);

  // Open review modal
  const handleOpenReview = (task) => {
    setReviewTask(task);
    setManagerNotes(task.managerNotes || "");
    setRejectionReason("");
    setShowRejectInput(false);
  };

  // Approve Report
  const handleApproveReport = async () => {
    if (!reviewTask) return;
    const confirmMsg =
      "Xác nhận phê duyệt kết quả kiểm kê?\n\n" +
      "Hệ thống sẽ tự động cập nhật:\n" +
      "- Các cây đàn mới bị hỏng -> Phân loại 'Đàn cũ' & Trạng thái 'Chưa sửa chữa'\n" +
      "- Các cây đàn bị mất -> Trạng thái 'Bị mất'";

    if (!window.confirm(confirmMsg)) return;

    setActionLoading(true);
    try {
      const res = await inventoryAuditService.approveReport(reviewTask.id, managerNotes);
      refreshTasks();
      loadSystemData();

      const damagedCount = res.updatedPianos.filter((p) => p.type === "damaged").length;
      const lostCount = res.updatedPianos.filter((p) => p.type === "lost").length;

      alert(
        `Phê duyệt thành công!\n\n` +
        `Đã tự động cập nhật:\n` +
        `• ${damagedCount} đàn mới bị hỏng -> Chuyển thành Đàn cũ (Chưa sửa chữa)\n` +
        `• ${lostCount} đàn bị mất -> Chuyển trạng thái Bị mất`
      );
      setReviewTask(null);
    } catch (err) {
      alert("Lỗi khi duyệt kết quả: " + (err.message || "Vui lòng thử lại"));
    } finally {
      setActionLoading(false);
    }
  };

  // Reject Report
  const handleRejectReport = () => {
    if (!reviewTask) return;
    if (!rejectionReason.trim()) {
      alert("Vui lòng nhập lý do yêu cầu kiểm tra lại.");
      return;
    }

    setActionLoading(true);
    try {
      inventoryAuditService.rejectReport(reviewTask.id, rejectionReason);
      refreshTasks();
      alert("Đã gửi yêu cầu kiểm tra lại cho nhân viên kho.");
      setReviewTask(null);
    } catch (err) {
      alert("Lỗi: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Delete task
  const handleDeleteTask = (taskId) => {
    if (window.confirm("Bạn có chắc muốn xóa nhiệm vụ kiểm kê này?")) {
      inventoryAuditService.deleteTask(taskId);
      refreshTasks();
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <span className="audit-badge badge-pending">Chờ thực hiện</span>;
      case "in_progress":
        return <span className="audit-badge badge-progress">Đang kiểm kê</span>;
      case "submitted":
        return <span className="audit-badge badge-submitted">Chờ Quản lý duyệt</span>;
      case "approved":
      case "completed":
        return <span className="audit-badge badge-approved">Đã duyệt & Cập nhật</span>;
      case "rejected":
        return <span className="audit-badge badge-rejected">Yêu cầu kiểm lại</span>;
      default:
        return <span className="audit-badge">{status}</span>;
    }
  };

  const activeReport = reviewTask ? reports.find((r) => r.taskId === reviewTask.id) : null;

  return (
    <div className="personnel-layout">
      <Sidebar />

      <main className="personnel-main">
        <Header />

        <div className="personnel-content stocktake-manager">
          {/* Unified Branch Navigation Tabs */}
          <div className="stocktake-nav-tabs">
            <button
              type="button"
              className="stocktake-nav-tab active"
              onClick={() => navigate("/manager/inventory-task-assignment")}
            >
              <ClipboardList size={16} />
              <span>Phân công kiểm kho</span>
            </button>
            <button
              type="button"
              className="stocktake-nav-tab"
              onClick={() => navigate("/staff/inventory-stocktake")}
            >
              <PackageCheck size={16} />
              <span>Thực hiện kiểm kho</span>
            </button>
          </div>

          {/* Heading */}
          <div className="stocktake-heading">
            <div>
              <p className="stocktake-eyebrow">QUẢN LÝ KHO HÀNG</p>
              <h1>Phân công & Quản lý kiểm kê</h1>
              <p className="stocktake-subtitle">
                Giao nhiệm vụ kiểm kê nhiều vị trí cùng lúc, duyệt kết quả và tự động đồng bộ trạng thái nhạc cụ hư hỏng hoặc bị mất.
              </p>
            </div>

            <div className="stocktake-heading-actions">
              <button
                type="button"
                className="stocktake-secondary-btn"
                onClick={() => {
                  loadSystemData();
                  refreshTasks();
                }}
                disabled={loading}
              >
                <RefreshCw size={15} className={loading ? "spin-icon" : ""} />
                Làm mới
              </button>
              <button
                type="button"
                className="stocktake-primary-btn"
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={18} />
                Giao nhiệm vụ kiểm kê
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="stocktake-stat-grid">
            <div
              className={`stocktake-stat-card ${statusFilter === "all" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              <span className="stocktake-stat-icon icon-total"><ClipboardList /></span>
              <div>
                <p>Tổng đợt kiểm kê</p>
                <strong>{stats.total}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "pending" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("pending")}
            >
              <span className="stocktake-stat-icon icon-pending"><Clock /></span>
              <div>
                <p>Chờ thực hiện</p>
                <strong>{stats.pending}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "in_progress" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("in_progress")}
            >
              <span className="stocktake-stat-icon icon-progress"><Users /></span>
              <div>
                <p>Đang kiểm kê</p>
                <strong>{stats.inProgress}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card card-alert ${statusFilter === "submitted" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("submitted")}
            >
              <span className="stocktake-stat-icon icon-submitted"><AlertCircle /></span>
              <div>
                <p>Chờ duyệt</p>
                <strong>{stats.submitted}</strong>
              </div>
              {stats.submitted > 0 && <span className="stat-pulse-dot" />}
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "approved" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("approved")}
            >
              <span className="stocktake-stat-icon icon-approved"><CheckCircle2 /></span>
              <div>
                <p>Đã duyệt hoàn thành</p>
                <strong>{stats.approved}</strong>
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="stocktake-filter-bar">
            <div className="filter-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Tìm mã đợt, tên nhiệm vụ, nhân viên, vị trí..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="clear-search-btn" onClick={() => setSearch("")}>
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="filter-selects">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ thực hiện</option>
                <option value="in_progress">Đang kiểm kê</option>
                <option value="submitted">Chờ Manager duyệt</option>
                <option value="approved">Đã duyệt</option>
                <option value="rejected">Yêu cầu kiểm lại</option>
              </select>

              <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)}>
                <option value="all">Tất cả kết quả</option>
                <option value="has_issues">Có sự cố (Hỏng / Mất đàn)</option>
                <option value="matched">Số lượng khớp 100%</option>
              </select>
            </div>
          </div>

          {/* Tasks Table */}
          <div className="stocktake-table-card">
            <table className="stocktake-table">
              <thead>
                <tr>
                  <th>Mã nhiệm vụ</th>
                  <th>Nhiệm vụ & Vị trí kiểm kê</th>
                  <th>Nhân viên phụ trách</th>
                  <th>Hạn hoàn thành</th>
                  <th>Trạng thái</th>
                  <th>Kết quả phát hiện</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="stocktake-empty">
                      <div className="empty-state-wrap">
                        <ClipboardList size={40} />
                        <p>Không có nhiệm vụ kiểm kê nào phù hợp bộ lọc.</p>
                        <button
                          type="button"
                          className="stocktake-primary-btn"
                          onClick={() => setShowCreateModal(true)}
                        >
                          <Plus size={16} /> Tạo nhiệm vụ mới
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  visibleTasks.map((task) => {
                    const taskReport = reports.find((r) => r.taskId === task.id);
                    const damagedCount = taskReport?.findings?.damagedCount || task.findingsSummary?.damagedCount || 0;
                    const newDamagedCount = taskReport?.findings?.newDamagedCount || task.findingsSummary?.newDamagedCount || 0;
                    const lostCount = taskReport?.findings?.lostCount || task.findingsSummary?.lostCount || 0;
                    const isSubmitted = task.status === "submitted";

                    return (
                      <tr key={task.id} className={isSubmitted ? "row-submitted" : ""}>
                        <td>
                          <span className="task-id-code">{task.id}</span>
                          <div className="task-created-time">
                            {new Date(task.createdAt).toLocaleDateString("vi-VN")}
                          </div>
                        </td>
                        <td>
                          <div className="task-title-cell">
                            <strong>{task.title}</strong>
                            <div className="task-loc-chips">
                              {(task.locations || []).slice(0, 3).map((loc, i) => (
                                <span key={i} className={`loc-chip chip-${loc.locationType || "INST"}`}>
                                  <MapPin size={11} /> {loc.locationCode || loc.locationName}
                                </span>
                              ))}
                              {(task.locations || []).length > 3 && (
                                <span className="loc-chip chip-more">
                                  +{(task.locations || []).length - 3} vị trí
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="staff-cell">
                            <Users size={14} />
                            <span>{task.staffName || "Chưa phân công"}</span>
                          </div>
                        </td>
                        <td>
                          <div className="deadline-cell">
                            <Clock size={13} />
                            <span>{task.deadline ? new Date(task.deadline).toLocaleDateString("vi-VN") : "—"}</span>
                          </div>
                        </td>
                        <td>{getStatusBadge(task.status)}</td>
                        <td>
                          {task.status === "pending" || task.status === "in_progress" ? (
                            <span className="findings-hint text-muted">Đang chờ thực hiện...</span>
                          ) : damagedCount > 0 || lostCount > 0 ? (
                            <div className="findings-badges">
                              {newDamagedCount > 0 && (
                                <span className="finding-badge badge-damaged" title="Đàn mới bị hỏng">
                                  ⚠️ {newDamagedCount} đàn mới hỏng
                                </span>
                              )}
                              {lostCount > 0 && (
                                <span className="finding-badge badge-lost" title="Đàn bị mất">
                                  ❌ {lostCount} đàn mất
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="finding-badge badge-matched">
                              <Check size={12} /> Khớp hoàn toàn
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div className="row-actions">
                            {isSubmitted ? (
                              <button
                                type="button"
                                className="action-btn-highlight"
                                onClick={() => handleOpenReview(task)}
                              >
                                <AlertCircle size={15} />
                                <span>Duyệt kết quả</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="stocktake-view-btn"
                                onClick={() => handleOpenReview(task)}
                                title="Xem chi tiết"
                              >
                                <Eye size={15} />
                                <span>Chi tiết</span>
                              </button>
                            )}

                            {(task.status === "pending" || task.status === "rejected") && (
                              <button
                                type="button"
                                className="delete-task-btn"
                                onClick={() => handleDeleteTask(task.id)}
                                title="Xóa nhiệm vụ"
                              >
                                <X size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* MODAL 1: GIAO NHIỆM VỤ KIỂM KÊ (MULTI-LOCATION ASSIGNMENT) */}
      {showCreateModal && (
        <div className="stocktake-modal-overlay">
          <div className="stocktake-modal-card modal-large">
            <div className="modal-header">
              <div>
                <h2>Giao nhiệm vụ kiểm kê kho</h2>
                <p>Chọn nhân viên kho và chọn <strong>nhiều vị trí lưu trữ cùng lúc</strong> để phân công kiểm đếm.</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="modal-body-form">
              {/* Row 1: General Info */}
              <div className="form-meta-grid">
                <div className="form-field">
                  <label>Tiêu đề / Tên nhiệm vụ</label>
                  <input
                    type="text"
                    placeholder="VD: Kiểm kê định kỳ Khu A & B..."
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label>Nhân viên kho phụ trách (Warehouse Staff) *</label>
                  <select
                    required
                    value={formStaffId}
                    onChange={(e) => setFormStaffId(e.target.value)}
                  >
                    <option value="">-- Chọn nhân viên kho --</option>
                    {warehouseStaffUsers.map((u) => (
                      <option key={u.userId || u.id} value={u.userId || u.id}>
                        {u.fullName || u.username} ({u.roleName || (u.roleCode === "WAREHOUSE_STAFF" ? "Nhân viên kho" : (u.role || "Nhân viên kho"))})
                      </option>
                    ))}
                  </select>
                  {warehouseStaffUsers.length === 0 && (
                    <small style={{ color: "#d97706", fontSize: "11px", marginTop: "4px", display: "block" }}>
                      * Không tìm thấy nhân viên nào có vai trò Nhân viên kho.
                    </small>
                  )}
                </div>

                <div className="form-field">
                  <label>Hạn hoàn thành *</label>
                  <input
                    required
                    type="date"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-field full-width">
                <label>Ghi chú / Chỉ đạo từ Quản lý</label>
                <input
                  type="text"
                  placeholder="Ghi chú nhắc nhở nhân viên lưu ý khi kiểm đếm..."
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                />
              </div>

              {/* Multi-Location Picker Section */}
              <div className="location-picker-section">
                <div className="location-picker-header">
                  <div>
                    <h3>Chọn các vị trí lưu kho cần kiểm kê ({selectedLocationIds.size} đã chọn)</h3>
                    <p>Có thể chọn đồng thời nhiều vị trí lưu trữ đàn piano và kệ linh kiện.</p>
                  </div>
                  <div className="picker-quick-actions">
                    <button
                      type="button"
                      className="picker-btn-link"
                      onClick={handleSelectAllVisibleLocations}
                    >
                      <CheckSquare size={14} /> Chọn tất cả đang lọc
                    </button>
                    {selectedLocationIds.size > 0 && (
                      <button
                        type="button"
                        className="picker-btn-link text-danger"
                        onClick={handleClearLocationSelection}
                      >
                        <Square size={14} /> Bỏ chọn hết
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-filters for locations */}
                <div className="location-sub-filters">
                  <div className="type-toggle-group">
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "ALL" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("ALL")}
                    >
                      Tất cả loại ({enrichedLocations.length})
                    </button>
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "INSTRUMENT" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("INSTRUMENT")}
                    >
                      🎹 Vị trí đàn ({enrichedLocations.filter((l) => l.locationType === "INSTRUMENT").length})
                    </button>
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "SPARE_PART" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("SPARE_PART")}
                    >
                      📦 Kệ linh kiện ({enrichedLocations.filter((l) => l.locationType === "SPARE_PART").length})
                    </button>
                  </div>

                  <div className="loc-search-row">
                    <select
                      value={locationZoneFilter}
                      onChange={(e) => setLocationZoneFilter(e.target.value)}
                      className="zone-select"
                    >
                      <option value="ALL">Tất cả khu vực (Zone)</option>
                      {zones.map((z) => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </select>

                    <div className="loc-quick-search">
                      <Search size={14} />
                      <input
                        type="text"
                        placeholder="Tìm mã vị trí, kệ, dãy..."
                        value={locationSearch}
                        onChange={(e) => setLocationSearch(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Location Grid */}
                <div className="location-cards-grid">
                  {modalFilteredLocations.length === 0 ? (
                    <div className="location-empty-hint">Không tìm thấy vị trí nào phù hợp.</div>
                  ) : (
                    modalFilteredLocations.map((loc) => {
                      const isSelected = selectedLocationIds.has(loc.locationId);
                      const isInst = loc.locationType === "INSTRUMENT";

                      return (
                        <div
                          key={loc.locationId}
                          className={`loc-card-item ${isSelected ? "selected" : ""} type-${loc.locationType}`}
                          onClick={() => toggleLocation(loc.locationId)}
                        >
                          <div className="loc-card-top">
                            <span className="loc-checkbox">
                              {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
                            </span>
                            <span className={`loc-type-tag tag-${loc.locationType}`}>
                              {isInst ? "🎹 Đàn" : "📦 Kệ"}
                            </span>
                            <span className="loc-code-label">{loc.locationCode}</span>
                          </div>

                          <div className="loc-card-title">{loc.locationName || `Vị trí ${loc.locationCode}`}</div>

                          <div className="loc-card-meta">
                            <span>Khu: <strong>{loc.zone || "—"}</strong></span>
                            {loc.aisle && <span>Dãy: <strong>{loc.aisle}</strong></span>}
                          </div>

                          <div className="loc-card-contents">
                            {isInst ? (
                              <div className="loc-inst-info">
                                <strong>{loc.instrumentCount}</strong> cây đàn
                                <span className="inst-breakdown">
                                  ({loc.newInstCount} mới, {loc.usedInstCount} cũ)
                                </span>
                              </div>
                            ) : (
                              <div className="loc-box-info">
                                <strong>
                                  {loc.containerCount}{loc.quantityBox ? ` / ${loc.quantityBox}` : ""}
                                </strong> thùng linh kiện
                                {loc.totalPartQuantity > 0 ? (
                                  <span className="inst-breakdown" style={{ display: "block", fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                    ({loc.totalPartQuantity} linh kiện)
                                  </span>
                                ) : (
                                  <span className="inst-breakdown" style={{ display: "block", fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                                    (Kệ trống)
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Selection Summary Bar */}
                <div className="modal-selection-summary">
                  <div className="summary-left">
                    <span>Đã chọn: <strong>{modalSelectedSummary.locationCount}</strong> vị trí</span>
                    <span className="divider">•</span>
                    <span><strong>{modalSelectedSummary.instCount}</strong> cây đàn ({modalSelectedSummary.newInst} mới, {modalSelectedSummary.usedInst} cũ)</span>
                    <span className="divider">•</span>
                    <span><strong>{modalSelectedSummary.boxCount}</strong> thùng linh kiện</span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="modal-footer">
                <button
                  type="button"
                  className="stocktake-secondary-btn"
                  onClick={() => setShowCreateModal(false)}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="stocktake-primary-btn"
                  disabled={selectedLocationIds.size === 0}
                >
                  <Plus size={16} /> Phân công nhiệm vụ ({selectedLocationIds.size} vị trí)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: XEM & DUYỆT BÁO CÁO KIỂM KÊ (MANAGER REVIEW & APPROVAL) */}
      {reviewTask && (
        <div className="stocktake-modal-overlay">
          <div className="stocktake-modal-card modal-large">
            <div className="modal-header">
              <div>
                <div className="modal-eyebrow-row">
                  <span className="code-pill">{reviewTask.id}</span>
                  {getStatusBadge(reviewTask.status)}
                </div>
                <h2>{reviewTask.title}</h2>
                <p>
                  Nhân viên: <strong>{reviewTask.staffName}</strong> • Giao lúc:{" "}
                  {new Date(reviewTask.createdAt).toLocaleDateString("vi-VN")} • Hạn:{" "}
                  {reviewTask.deadline ? new Date(reviewTask.deadline).toLocaleDateString("vi-VN") : "—"}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setReviewTask(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body-review">
              {/* Alert Callouts if there are Damaged New Pianos or Lost Pianos */}
              {activeReport && (
                <>
                  {/* Alert 1: New Pianos Damaged */}
                  {(activeReport.findings?.damagedInstruments || []).length > 0 && (
                    <div className="audit-critical-callout callout-warning">
                      <div className="callout-header">
                        <AlertTriangle size={20} />
                        <h4>Phát hiện {(activeReport.findings.damagedInstruments || []).length} đàn bị hư hỏng</h4>
                      </div>
                      <p className="callout-action-desc">
                        ⚡ <strong>Quy định nghiệp vụ khi Quản lý duyệt:</strong> Đối với các cây <em>đàn mới</em> bị hỏng trong danh sách, hệ thống sẽ tự động chuyển phân loại sang <strong>Đàn cũ</strong> và trạng thái là <strong>Chưa sửa chữa</strong>.
                      </p>
                      <div className="callout-table-wrap">
                        <table className="mini-audit-table">
                          <thead>
                            <tr>
                              <th>Mã đàn / Serial</th>
                              <th>Tên đàn</th>
                              <th>Phân loại ban đầu</th>
                              <th>Mô tả hư hỏng</th>
                              <th>Chuyển đổi sau duyệt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.findings.damagedInstruments.map((item, idx) => (
                              <tr key={idx}>
                                <td>
                                  <strong>{item.inventoryNumber || item.instrumentId}</strong>
                                  <div className="mono-sub">{item.serialNumber || "—"}</div>
                                </td>
                                <td>{item.name}</td>
                                <td>
                                  <span className={`pill-cond ${item.isNewDamaged ? "cond-new" : "cond-used"}`}>
                                    {item.isNewDamaged ? "Đàn mới (New)" : "Đàn cũ (Used)"}
                                  </span>
                                </td>
                                <td className="text-danger font-medium">{item.note || "Hư hại vật lý"}</td>
                                <td>
                                  {item.isNewDamaged ? (
                                    <span className="auto-change-badge">
                                      ➡️ Đàn cũ • Chưa sửa chữa
                                    </span>
                                  ) : (
                                    <span className="auto-change-badge">
                                      ➡️ Giữ Đàn cũ • Chưa sửa chữa
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Alert 2: Lost Pianos */}
                  {(activeReport.findings?.lostInstruments || []).length > 0 && (
                    <div className="audit-critical-callout callout-danger">
                      <div className="callout-header">
                        <AlertCircle size={20} />
                        <h4>Phát hiện {(activeReport.findings.lostInstruments || []).length} đàn bị mất / thất lạc</h4>
                      </div>
                      <p className="callout-action-desc">
                        ⚡ <strong>Quy định nghiệp vụ khi Quản lý duyệt:</strong> Hệ thống sẽ tự động chuyển trạng thái của các cây đàn này sang <strong>Bị mất</strong>.
                      </p>
                      <div className="callout-table-wrap">
                        <table className="mini-audit-table">
                          <thead>
                            <tr>
                              <th>Mã đàn / Serial</th>
                              <th>Tên đàn</th>
                              <th>Vị trí</th>
                              <th>Ghi chú báo mất</th>
                              <th>Chuyển đổi sau duyệt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.findings.lostInstruments.map((item, idx) => (
                              <tr key={idx}>
                                <td>
                                  <strong>{item.inventoryNumber || item.instrumentId}</strong>
                                  <div className="mono-sub">{item.serialNumber || "—"}</div>
                                </td>
                                <td>{item.name}</td>
                                <td>{item.locationCode || "—"}</td>
                                <td className="text-danger font-medium">{item.note || "Không tìm thấy đàn tại vị trí"}</td>
                                <td>
                                  <span className="auto-change-badge badge-lost-change">
                                    ➡️ Trạng thái: Bị mất
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Staff Notes */}
                  {activeReport.generalNote && (
                    <div className="staff-note-box">
                      <FileText size={16} />
                      <div>
                        <strong>Ghi chú tổng kết của nhân viên ({activeReport.submittedBy}):</strong>
                        <p>{activeReport.generalNote}</p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Full Details of Items in Task */}
              <div className="review-items-container">
                <h3>Danh sách toàn bộ các vị trí & vật phẩm trong đợt kiểm kê</h3>
                <div className="review-items-table-wrap">
                  <table className="review-items-table">
                    <thead>
                      <tr>
                        <th>Loại</th>
                        <th>Vị trí</th>
                        <th>Vật phẩm / Mã thùng</th>
                        <th>SL kỳ vọng</th>
                        <th>Kết quả kiểm kê</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const items = [...(reviewTask.items || [])];
                        // If spare part locations don't have container items in older snapshots, enrich from enrichedLocations
                        (reviewTask.locations || []).forEach((loc) => {
                          if (loc.locationType === "SPARE_PART") {
                            const hasContainers = items.some(
                              (it) => String(it.locationId) === String(loc.locationId) && it.type !== "INSTRUMENT"
                            );
                            if (!hasContainers) {
                              const enrichedLoc = enrichedLocations.find(
                                (l) => String(l.locationId) === String(loc.locationId)
                              );
                              if (enrichedLoc && Array.isArray(enrichedLoc.containers)) {
                                enrichedLoc.containers.forEach((c, cIdx) => {
                                  items.push({
                                    type: "SPARE_PART_CONTAINER",
                                    locationId: loc.locationId,
                                    locationCode: loc.locationCode,
                                    locationName: loc.locationName,
                                    zone: loc.zone,
                                    containerId: c.containerId || `BOX-${loc.locationId}-${cIdx + 1}`,
                                    containerCode: c.containerCode || c.boxCode || c.containerName || `Thùng #${cIdx + 1}`,
                                    sparePartId: c.sparePartId,
                                    sparePartName: c.sparePartName || c.partName || "Linh kiện",
                                    expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
                                  });
                                });
                              }
                            }
                          }
                        });

                        return items.map((it, idx) => {
                          const isInst = it.type === "INSTRUMENT";
                          const instRes = activeReport?.instrumentResults?.[it.instrumentId || it.id];
                          const rawStatus = instRes?.conditionStatus || "normal";
                          const isNew = String(it.condition || "").toLowerCase() === "new" || String(it.condition || "").toLowerCase().includes("mới");
                          const condStatus = (!isNew && rawStatus === "damaged") ? "normal" : rawStatus;

                          return (
                            <tr key={idx} className={`row-item-${condStatus}`}>
                              <td>
                                <span className={`pill-type ${isInst ? "type-inst" : "type-part"}`}>
                                  {isInst ? "Đàn piano" : "Thùng linh kiện"}
                                </span>
                              </td>
                              <td>
                                <strong>{it.locationCode}</strong>
                                <span className="zone-sub">{it.zone}</span>
                              </td>
                              <td>
                                <strong>{it.name || it.sparePartName}</strong>
                                <div className="mono-sub">
                                  {isInst ? `Serial: ${it.serialNumber || "—"}` : `Thùng: ${it.containerCode}`}
                                </div>
                              </td>
                              <td>{it.expectedQuantity || 1}</td>
                              <td>
                                {activeReport ? (
                                  isInst ? (
                                    condStatus === "normal" ? (
                                      <span className="res-badge res-ok">🟢 Bình thường</span>
                                    ) : condStatus === "damaged" ? (
                                      <span className="res-badge res-damaged">⚠️ Bị hỏng</span>
                                    ) : (
                                      <span className="res-badge res-lost">❌ Bị mất</span>
                                    )
                                  ) : (
                                    <span className="res-badge res-box">
                                      📦 {activeReport.containerResults?.[it.containerId]?.status || "Đầy đủ"}
                                    </span>
                                  )
                                ) : (
                                  <span className="text-muted">Chưa kiểm tra</span>
                                )}
                              </td>
                              <td>
                                <span className="item-note-text">
                                  {instRes?.note || activeReport?.containerResults?.[it.containerId]?.note || "—"}
                                </span>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Approval History if already approved */}
              {reviewTask.status === "approved" && (
                <div className="approval-history-box">
                  <ShieldCheck size={20} className="text-success" />
                  <div>
                    <strong>Đã phê duyệt bởi: {reviewTask.approvedBy || "Quản lý kho"}</strong>
                    <p>Thời gian: {new Date(reviewTask.approvedAt).toLocaleString("vi-VN")}</p>
                    {reviewTask.managerNotes && (
                      <p className="mt-1">Ý kiến chỉ đạo: <em>{reviewTask.managerNotes}</em></p>
                    )}
                  </div>
                </div>
              )}

              {/* Rejection History if rejected */}
              {reviewTask.status === "rejected" && (
                <div className="rejection-history-box">
                  <RotateCcw size={20} className="text-danger" />
                  <div>
                    <strong>Yêu cầu kiểm tra lại bởi: {reviewTask.rejectedBy || "Quản lý kho"}</strong>
                    <p>Lý do: <em>{reviewTask.rejectionReason}</em></p>
                  </div>
                </div>
              )}

              {/* Manager Feedback Input for Submitted Tasks */}
              {reviewTask.status === "submitted" && (
                <div className="manager-action-section">
                  <label>Ý kiến chỉ đạo / Ghi chú phê duyệt của Quản lý</label>
                  <textarea
                    rows={2}
                    placeholder="Nhập ý kiến chỉ đạo, yêu cầu chuyển sửa chữa hoặc lưu ý nhập hàng bổ sung..."
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                  />

                  {showRejectInput && (
                    <div className="reject-reason-box mt-3">
                      <label className="text-danger">Lý do yêu cầu kiểm tra lại *</label>
                      <input
                        type="text"
                        placeholder="VD: Số lượng tại Kệ A-01 chưa khớp với phiếu nhập sáng nay, vui lòng kiểm lại..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="modal-footer">
              <button
                type="button"
                className="stocktake-secondary-btn"
                onClick={() => setReviewTask(null)}
              >
                Đóng
              </button>

              {reviewTask.status === "submitted" && (
                <div className="footer-approval-actions">
                  {!showRejectInput ? (
                    <button
                      type="button"
                      className="reject-toggle-btn"
                      onClick={() => setShowRejectInput(true)}
                    >
                      <RotateCcw size={15} /> Yêu cầu kiểm lại
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="reject-confirm-btn"
                      onClick={handleRejectReport}
                      disabled={actionLoading}
                    >
                      Xác nhận yêu cầu kiểm lại
                    </button>
                  )}

                  <button
                    type="button"
                    className="stocktake-primary-btn approve-btn"
                    onClick={handleApproveReport}
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <RefreshCw size={16} className="spin-icon" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>Phê duyệt & Cập nhật kho</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
