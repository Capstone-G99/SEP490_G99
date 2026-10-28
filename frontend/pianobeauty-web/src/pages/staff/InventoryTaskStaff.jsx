import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  ClipboardCheck,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Send,
  RefreshCw,
  PackageCheck,
  MapPin,
  CalendarDays,
  Warehouse,
  Check,
  X,
  AlertCircle,
  FileText,
  Boxes,
  Music,
  User,
  ShieldCheck,
  RotateCcw,
  ClipboardList,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import inventoryAuditService from "../../api/inventoryAuditService.js";
import { getCurrentUser } from "../../api/authStorage.js";
import { notificationService } from "../../services/notificationService";
import { warehouseLocationService } from "../../api/masterDataService.js";
import sparePartService from "../../api/sparePartService.js";
import "./InventoryTaskStaff.css";

export default function InventoryTaskStaff() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentUser = getCurrentUser();
  const role = (currentUser?.role || currentUser?.roleCode || '').trim().toUpperCase();
  const isWarehouseStaff = ['WAREHOUSE_STAFF', 'STAFF'].includes(role);

  useEffect(() => {
    if (role && !isWarehouseStaff) {
      if (['BUSINESS_OWNER', 'OWNER'].includes(role)) {
        navigate('/manager/inventory-task-assignment', { replace: true });
      } else if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isWarehouseStaff, navigate]);


  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [search, setSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [liveLocations, setLiveLocations] = useState([]);
  const [liveSpareParts, setLiveSpareParts] = useState([]);

  // Inspection form states for the currently selected task
  // instrumentResults: { [instId]: { conditionStatus: 'normal' | 'damaged' | 'lost', note: '' } }
  const [instrumentResults, setInstrumentResults] = useState({});

  // containerResults: { [containerId]: { status: 'good' | 'shortage' | 'damaged_box' | 'lost', actualQuantity: number, note: '' } }
  const [containerResults, setContainerResults] = useState({});

  // locationSummaries: { [locationId]: { actualContainerCount: number, isContainerMatch: boolean, note: '' } }
  const [locationSummaries, setLocationSummaries] = useState({});

  const [generalNote, setGeneralNote] = useState("");

  // Load and refresh tasks
  const refreshData = () => {
    const allTasks = inventoryAuditService.getTasks();
    const allReports = inventoryAuditService.getReports();
    setTasks(allTasks);
    setReports(allReports);

    if (allTasks.length > 0 && !selectedTaskId) {
      setSelectedTaskId(allTasks[0].id);
    }
  };

  useEffect(() => {
    const targetTaskId = searchParams.get("taskId") || location.state?.taskId;
    if (targetTaskId) {
      setSelectedTaskId(targetTaskId);
    }
  }, [location.search, location.state]);

  useEffect(() => {
    if (role && !isWarehouseStaff) return;
    refreshData();

    // Fetch locations & spare parts to enrich boxes on shelves if missing from snapshot
    warehouseLocationService.getAll({ isActive: true }).then((data) => {
      setLiveLocations(Array.isArray(data) ? data : (data?.items || []));
    }).catch(() => {});

    sparePartService.getAll().then((data) => {
      setLiveSpareParts(Array.isArray(data) ? data : (data?.items || []));
    }).catch(() => {});

    const handleUpdate = () => refreshData();
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("stocktake-updated", handleUpdate);
    window.addEventListener("inventory-audit-changed", handleUpdate);

    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("stocktake-updated", handleUpdate);
      window.removeEventListener("inventory-audit-changed", handleUpdate);
    };
  }, []);

  // Filter tasks visible to staff
  // If user is STAFF, show their tasks; if ADMIN/MANAGER, show all with a selector
  const isManagerOrAdmin = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(currentUser?.role?.toUpperCase());

  const myTasks = useMemo(() => {
    if (!currentUser) return tasks;
    if (isManagerOrAdmin) return tasks;

    const currentName = (currentUser.fullName || currentUser.username || "").toLowerCase();
    const currentId = String(currentUser.userId || currentUser.id || "");

    return tasks.filter((t) => {
      const matchId = String(t.staffId || "") === currentId;
      const matchName = String(t.staffName || "").toLowerCase().includes(currentName);
      return matchId || matchName;
    });
  }, [tasks, currentUser, isManagerOrAdmin]);

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myTasks;
    return myTasks.filter((t) =>
      (t.id || "").toLowerCase().includes(q) ||
      (t.title || "").toLowerCase().includes(q) ||
      (t.staffName || "").toLowerCase().includes(q)
    );
  }, [myTasks, search]);

  // Current selected task
  const selectedTask = useMemo(() => {
    if (!selectedTaskId) return myTasks[0] || null;
    return myTasks.find((t) => t.id === selectedTaskId) || myTasks[0] || null;
  }, [myTasks, selectedTaskId]);

  // Must be initialized before effects and handlers that reference it.
  const isReadOnly = selectedTask?.status === "submitted" || selectedTask?.status === "approved";

  const selectedReport = useMemo(() => {
    if (!selectedTask) return null;
    return reports.find((r) => r.taskId === selectedTask.id) || null;
  }, [reports, selectedTask]);

  // When switching task, initialize inspection state
  useEffect(() => {
    if (!selectedTask) return;

    // If report exists (already submitted or approved), load its data
    if (selectedReport) {
      setInstrumentResults(selectedReport.instrumentResults || {});
      setContainerResults(selectedReport.containerResults || {});
      setLocationSummaries(selectedReport.locationSummaries || {});
      setGeneralNote(selectedReport.generalNote || "");
    } else {
      // New or in-progress inspection: initialize default values
      const initInst = {};
      const initCont = {};
      const initLoc = {};

      (selectedTask.items || []).forEach((item) => {
        if (item.type === "INSTRUMENT") {
          const key = item.instrumentId || item.id;
          initInst[key] = {
            conditionStatus: "", // Bắt đầu để trống, nhân viên bắt buộc chọn
            note: "",
          };
        } else {
          // Container or Accessory
          const key = item.containerId || item.accessoryId || item.id;
          initCont[key] = {
            status: "", // Bắt đầu để trống, nhân viên bắt buộc chọn
            actualQuantity: "", // Bắt đầu để trống, nhân viên bắt buộc nhập
            note: "",
          };
        }
      });

      (selectedTask.locations || []).forEach((loc) => {
        initLoc[loc.locationId] = {
          actualContainerCount: "", // Bắt đầu để trống, nhân viên bắt buộc nhập
          note: "",
        };
      });

      setInstrumentResults(initInst);
      setContainerResults(initCont);
      setLocationSummaries(initLoc);
      setGeneralNote("");

      // If pending, mark as in_progress
      if (selectedTask.status === "pending") {
        inventoryAuditService.startTask(selectedTask.id);
        try {
          const staffDisplayName = currentUser?.fullName || currentUser?.username || selectedTask.staffName || "Nhân viên kho";
          notificationService.add({
            type: "INVENTORY_TASK_IN_PROGRESS",
            role: "OWNER",
            title: "Bắt đầu thực hiện kiểm kho",
            desc: `Nhân viên kho ${staffDisplayName} đã bắt đầu thực hiện kiểm kho cho nhiệm vụ "${selectedTask.title}".`,
            time: "Vừa xong",
            data: { taskId: selectedTask.id, taskTitle: selectedTask.title, staffName: staffDisplayName },
          });
        } catch (notifErr) {
          console.warn("Lỗi gửi thông báo bắt đầu kiểm kho:", notifErr);
        }
      }
    }
  }, [selectedTaskId, selectedReport]);

  // Group items by location
  const groupedLocations = useMemo(() => {
    if (!selectedTask) return [];

    const locMap = new Map();
    (selectedTask.locations || []).forEach((loc) => {
      const locKey = String(loc.locationId);
      locMap.set(locKey, {
        ...loc,
        instrumentItems: [],
        accessoryItems: [],
        containerItems: [],
      });
    });

    (selectedTask.items || []).forEach((it) => {
      const locKey = String(it.locationId || it.location_id || "");
      const locObj = locMap.get(locKey);
      if (locObj) {
        if (it.type === "INSTRUMENT") {
          locObj.instrumentItems.push(it);
        } else if (it.type === "ACCESSORY") {
          locObj.accessoryItems.push(it);
        } else {
          locObj.containerItems.push(it);
        }
      }
    });

    // Fallback enrich for spare part locations if containerItems is empty
    locMap.forEach((locObj, locKey) => {
      const isInst = locObj.locationType === "INSTRUMENT";
      const isAcc = locObj.locationType === "ACCESSORY" || (locObj.accessoryItems && locObj.accessoryItems.length > 0);
      if (!isInst && !isAcc && locObj.containerItems.length === 0) {
        const masterLoc = liveLocations.find((l) => String(l.locationId) === String(locKey));

        let containers = [];
        // 1. masterLoc.partStock
        if (masterLoc && Array.isArray(masterLoc.partStock) && masterLoc.partStock.length > 0) {
          containers = masterLoc.partStock
            .filter((s) => Number(s.remainingQuantity) > 0 || (Number(s.receivedQuantity) > 0 && s.remainingQuantity != null))
            .map((s, idx) => ({
              type: "SPARE_PART_CONTAINER",
              locationId: locObj.locationId,
              locationCode: locObj.locationCode,
              containerId: s.sparePartLotId ? `LOT-${s.sparePartLotId}` : `BOX-${locObj.locationId}-${s.sparePartId || idx + 1}`,
              containerCode: s.boxCode || s.containerName || `Thùng #${idx + 1}`,
              sparePartId: s.sparePartId,
              sparePartName: s.partName || "Linh kiện",
              expectedQuantity: Number(s.remainingQuantity) || Number(s.receivedQuantity) || 1,
            }));
        }

        // 2. masterLoc.containers
        if (containers.length === 0 && masterLoc && Array.isArray(masterLoc.containers) && masterLoc.containers.length > 0) {
          containers = masterLoc.containers
            .filter((c) => Number(c.quantity) > 0 || Number(c.remainingQuantity) > 0)
            .map((c, idx) => ({
              type: "SPARE_PART_CONTAINER",
              locationId: locObj.locationId,
              locationCode: locObj.locationCode,
              containerId: c.receivingQuantityEntryId ? `ENTRY-${c.receivingQuantityEntryId}` : (c.containerId || `BOX-${locObj.locationId}-${idx + 1}`),
              containerCode: c.boxCode || c.containerName || c.containerCode || `Thùng #${idx + 1}`,
              sparePartId: c.sparePartId,
              sparePartName: c.sparePartName || c.itemName || "Linh kiện",
              expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
            }));
        }

        // 3. liveSpareParts
        if (containers.length === 0 && liveSpareParts.length > 0) {
          const locSpareParts = liveSpareParts.filter(
            (sp) => String(sp.locationId) === String(locKey) && Number(sp.stockQuantity) > 0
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
                type: "SPARE_PART_CONTAINER",
                locationId: locObj.locationId,
                locationCode: locObj.locationCode,
                containerId: `SP-${sp.sparePartId}-${locObj.locationId}`,
                containerCode: containerName,
                sparePartId: sp.sparePartId,
                sparePartName: sp.partName,
                expectedQuantity: Number(sp.stockQuantity) || 1,
              };
            });
          }
        }

        // 4. Fallback if masterLoc has quantityBox
        if (containers.length === 0 && masterLoc && Number(masterLoc.quantityBox) > 0) {
          const count = Number(masterLoc.quantityBox);
          containers = Array.from({ length: count }, (_, idx) => ({
            type: "SPARE_PART_CONTAINER",
            locationId: locObj.locationId,
            locationCode: locObj.locationCode,
            containerId: `BOX-${locObj.locationId}-${idx + 1}`,
            containerCode: `Thùng #${idx + 1}`,
            sparePartName: "Linh kiện lưu kho",
            expectedQuantity: 1,
          }));
        }

        if (containers.length > 0) {
          locObj.containerItems = containers;
          if (!locObj.expectedCount || locObj.expectedCount === 0) {
            locObj.expectedCount = containers.length;
          }
        }
      }
    });

    return Array.from(locMap.values());
  }, [selectedTask, liveLocations, liveSpareParts]);

  // Ensure newly enriched containers have initial entries in containerResults
  useEffect(() => {
    if (!selectedTask || isReadOnly) return;

    let hasNew = false;
    const nextContainers = { ...containerResults };
    const nextLocSummaries = { ...locationSummaries };

    groupedLocations.forEach((loc) => {
      if (loc.locationType === "SPARE_PART") {
        const expectedCount = loc.expectedCount ?? loc.containerItems.length;
        if (nextLocSummaries[loc.locationId]?.actualContainerCount === undefined) {
          nextLocSummaries[loc.locationId] = {
            ...(nextLocSummaries[loc.locationId] || {}),
            actualContainerCount: "", // Để trống, bắt buộc nhập
          };
          hasNew = true;
        }

        loc.containerItems.forEach((c) => {
          if (!nextContainers[c.containerId]) {
            nextContainers[c.containerId] = {
              status: "", // Để trống, bắt buộc chọn
              actualQuantity: "", // Để trống, bắt buộc nhập
              note: "",
            };
            hasNew = true;
          }
        });
      }
    });

    if (hasNew) {
      setContainerResults(nextContainers);
      setLocationSummaries(nextLocSummaries);
    }
  }, [groupedLocations, selectedTask, isReadOnly]);

  // Handlers for instrument inspection
  const setInstrumentCondition = (instId, status) => {
    if (isReadOnly) return;
    const instItem = (selectedTask?.items || []).find((it) => String(it.instrumentId || it.id) === String(instId));
    const isNew = String(instItem?.condition || "").toLowerCase() === "new" || String(instItem?.condition || "").toLowerCase().includes("mới");
    // Đàn cũ không có trường hợp bị hỏng
    const safeStatus = (!isNew && status === "damaged") ? "normal" : status;

    setInstrumentResults((prev) => ({
      ...prev,
      [instId]: {
        ...(prev[instId] || {}),
        conditionStatus: safeStatus,
      },
    }));
  };

  const setInstrumentNote = (instId, note) => {
    if (isReadOnly) return;
    setInstrumentResults((prev) => ({
      ...prev,
      [instId]: {
        ...(prev[instId] || {}),
        note,
      },
    }));
  };

  // Handlers for spare part location & containers
  const setLocationActualContainers = (locId, count) => {
    if (isReadOnly) return;
    setLocationSummaries((prev) => ({
      ...prev,
      [locId]: {
        ...(prev[locId] || {}),
        actualContainerCount: count === "" ? "" : Number(count),
      },
    }));
  };

  const setLocationNote = (locId, note) => {
    if (isReadOnly) return;
    setLocationSummaries((prev) => ({
      ...prev,
      [locId]: {
        ...(prev[locId] || {}),
        note,
      },
    }));
  };

  const setContainerStatus = (containerId, status) => {
    if (isReadOnly) return;
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: {
        ...(prev[containerId] || {}),
        status,
      },
    }));
  };

  const setContainerActualQty = (containerId, qty) => {
    if (isReadOnly) return;
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: {
        ...(prev[containerId] || {}),
        actualQuantity: qty === "" ? "" : Number(qty),
      },
    }));
  };

  const setContainerNote = (containerId, note) => {
    if (isReadOnly) return;
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: {
        ...(prev[containerId] || {}),
        note,
      },
    }));
  };

  // Inspection Stats Summary
  const inspectionSummary = useMemo(() => {
    if (!selectedTask) return { totalInst: 0, inspected: 0, normal: 0, damaged: 0, newDamaged: 0, lost: 0, boxIssues: 0 };

    let totalInst = 0;
    let normal = 0;
    let damaged = 0;
    let newDamaged = 0;
    let lost = 0;
    let inspected = 0;

    groupedLocations.forEach((loc) => {
      (loc.instrumentItems || []).forEach((item) => {
        totalInst += 1;
        const res = instrumentResults[item.instrumentId || item.id];
        const status = res?.conditionStatus;
        const isNew = String(item.condition || "").toLowerCase() === "new" || String(item.condition || "").toLowerCase().includes("mới");

        if (status === "lost") {
          lost += 1;
          inspected += 1;
        } else if (status === "damaged" && isNew) {
          damaged += 1;
          newDamaged += 1;
          inspected += 1;
        } else if (status === "normal") {
          normal += 1;
          inspected += 1;
        }
      });
    });

    let boxIssues = 0;
    groupedLocations.forEach((loc) => {
      if (loc.locationType === "SPARE_PART") {
        const expected = loc.expectedCount ?? loc.containerItems.length;
        const actual = locationSummaries[loc.locationId]?.actualContainerCount;
        if (actual !== undefined && actual !== "" && actual !== null && Number(actual) !== expected) {
          boxIssues += 1;
        }
      }
    });

    return { totalInst, inspected, normal, damaged, newDamaged, lost, boxIssues };
  }, [selectedTask, instrumentResults, groupedLocations, locationSummaries]);

  // Submit report to Manager
  const handleSubmitReport = async (e) => {
    e.preventDefault();

    if (!selectedTask) return;

    // 1. Validation BẮT BUỘC: Tất cả đàn phải được nhân viên chọn tình trạng kiểm kê
    const uninspectedInsts = [];
    groupedLocations.forEach((loc) => {
      (loc.instrumentItems || []).forEach((inst) => {
        const key = inst.instrumentId || inst.id;
        const res = instrumentResults[key];
        if (!res?.conditionStatus || !["normal", "damaged", "lost"].includes(res.conditionStatus)) {
          uninspectedInsts.push(`Serial: ${inst.serialNumber || inst.inventoryNumber || "—"} (${loc.locationCode})`);
        }
      });
    });

    if (uninspectedInsts.length > 0) {
      alert(
        `Vui lòng chọn tình trạng kiểm kê cho tất cả các cây đàn trước khi gửi kết quả!\n\n` +
        `Còn ${uninspectedInsts.length} cây đàn chưa chọn tình trạng:\n• ` +
        uninspectedInsts.slice(0, 5).join("\n• ") +
        (uninspectedInsts.length > 5 ? `\n... và ${uninspectedInsts.length - 5} cây khác` : "")
      );
      return;
    }

    // 2. Validation BẮT BUỘC: Số lượng thùng thực tế tại các kệ linh kiện
    const sparePartLocs = groupedLocations.filter((l) => l.locationType === "SPARE_PART");
    for (const loc of sparePartLocs) {
      const act = locationSummaries[loc.locationId]?.actualContainerCount;
      if (act === undefined || act === "" || act === null || Number(act) < 0) {
        alert(`Vui lòng nhập số lượng thùng thực tế tại kệ: ${loc.locationCode} - ${loc.locationName || "Kệ linh kiện"}`);
        return;
      }
    }

    // 3. Validation BẮT BUỘC: Số lượng thực tế & Tình trạng của từng thùng linh kiện
    for (const loc of sparePartLocs) {
      for (const c of loc.containerItems) {
        const key = c.containerId;
        const cRes = containerResults[key];
        if (cRes?.actualQuantity === undefined || cRes?.actualQuantity === "" || cRes?.actualQuantity === null || Number(cRes.actualQuantity) < 0) {
          alert(`Vui lòng nhập số lượng thực tế cho: ${c.containerCode} (${c.sparePartName}) tại kệ ${loc.locationCode}`);
          return;
        }
        if (!cRes?.status || cRes.status.trim() === "") {
          alert(`Vui lòng chọn tình trạng thùng cho: ${c.containerCode} (${c.sparePartName}) tại kệ ${loc.locationCode}`);
          return;
        }
      }
    }

    // 4. Validation BẮT BUỘC: Phụ kiện (nếu có vị trí phụ kiện)
    const accLocs = groupedLocations.filter((l) => l.locationType === "ACCESSORY" || (l.accessoryItems && l.accessoryItems.length > 0));
    for (const loc of accLocs) {
      for (const acc of loc.accessoryItems) {
        const key = acc.accessoryId || acc.id;
        const aRes = containerResults[key];
        if (aRes?.actualQuantity === undefined || aRes?.actualQuantity === "" || aRes?.actualQuantity === null || Number(aRes.actualQuantity) < 0) {
          alert(`Vui lòng nhập số lượng thực tế cho mặt hàng phụ kiện: ${acc.name || acc.accessoryName} tại vị trí ${loc.locationCode}`);
          return;
        }
        if (!aRes?.status || aRes.status.trim() === "") {
          alert(`Vui lòng chọn tình trạng cho mặt hàng phụ kiện: ${acc.name || acc.accessoryName} tại vị trí ${loc.locationCode}`);
          return;
        }
      }
    }

    // Ghi chú là TÙY CHỌN (không bắt buộc nhập ghi chú)

    // Confirmation message highlighting findings
    let confirmPrompt = `Xác nhận gửi kết quả kiểm kê cho Quản lý kho duyệt?\n\n`;
    confirmPrompt += `• Tổng đàn kiểm tra: ${inspectionSummary.totalInst} (Đã kiểm: ${inspectionSummary.inspected})\n`;
    if (inspectionSummary.newDamaged > 0) {
      confirmPrompt += `⚠️ CẢNH BÁO: Có ${inspectionSummary.newDamaged} cây ĐÀN MỚI BỊ HỎNG (Quản lý duyệt sẽ tự động chuyển thành Đàn cũ - Chưa sửa chữa)\n`;
    }
    if (inspectionSummary.lost > 0) {
      confirmPrompt += `❌ CẢNH BÁO: Có ${inspectionSummary.lost} cây đàn BỊ MẤT\n`;
    }
    if (inspectionSummary.boxIssues > 0) {
      confirmPrompt += `📦 Có ${inspectionSummary.boxIssues} kệ linh kiện bị chênh lệch số lượng thùng\n`;
    }

    if (!window.confirm(confirmPrompt)) return;

    setIsSubmitting(true);
    try {
      // Persist any dynamically enriched container items into the task
      const allItems = [];
      groupedLocations.forEach((l) => {
        allItems.push(...l.instrumentItems);
        allItems.push(...l.containerItems);
      });

      if (allItems.length > (selectedTask.items || []).length) {
        inventoryAuditService.updateTask(selectedTask.id, {
          items: allItems,
          itemCount: allItems.length,
          locations: groupedLocations.map((l) => ({
            locationId: l.locationId,
            locationCode: l.locationCode,
            locationName: l.locationName,
            locationType: l.locationType,
            zone: l.zone,
            expectedCount: l.expectedCount ?? (l.locationType === "INSTRUMENT" ? l.instrumentItems.length : l.containerItems.length),
          })),
        });
      }

      const report = inventoryAuditService.submitReport({
        taskId: selectedTask.id,
        staffName: currentUser?.fullName || currentUser?.username || selectedTask.staffName,
        generalNote,
        instrumentResults,
        containerResults,
        locationSummaries,
      });

      // Tự động gửi thông báo đến Owner (Người giao nhiệm vụ / Quản lý)
      try {
        const staffDisplayName = currentUser?.fullName || currentUser?.username || selectedTask.staffName || "Nhân viên kho";
        let findingsHighlight = "";
        if (inspectionSummary.newDamaged > 0 || inspectionSummary.lost > 0 || inspectionSummary.boxIssues > 0) {
          const parts = [];
          if (inspectionSummary.newDamaged > 0) parts.push(`${inspectionSummary.newDamaged} đàn mới hỏng`);
          if (inspectionSummary.lost > 0) parts.push(`${inspectionSummary.lost} đàn mất`);
          if (inspectionSummary.boxIssues > 0) parts.push(`${inspectionSummary.boxIssues} kệ lệch thùng`);
          findingsHighlight = ` (Phát hiện: ${parts.join(", ")})`;
        } else {
          findingsHighlight = ` (Số liệu khớp, không có phát sinh)`;
        }

        notificationService.add({
          type: "INVENTORY_TASK_SUBMITTED",
          role: "OWNER",
          targetUserId: selectedTask.createdById || null,
          targetUsername: selectedTask.createdByName || null,
          taskId: selectedTask.id,
          taskTitle: selectedTask.title,
          submittedBy: staffDisplayName,
          title: "Báo cáo kiểm kê kho mới",
          desc: `Nhân viên kho ${staffDisplayName} vừa gửi kết quả kiểm kê cho nhiệm vụ "${selectedTask.title}"${findingsHighlight}. Vui lòng xem và phê duyệt.`,
          time: "Vừa xong",
          data: {
            taskId: selectedTask.id,
            reportId: report?.id,
            taskTitle: selectedTask.title,
            staffName: staffDisplayName,
            findings: report?.findings || null,
          },
        });
      } catch (errNotif) {
        console.warn("Không thể gửi thông báo cho Owner:", errNotif);
      }

      refreshData();
      alert("Đã gửi kết quả kiểm kê cho Quản lý thành công! Trạng thái nhiệm vụ chuyển sang 'Chờ Quản lý duyệt'.");
    } catch (err) {
      alert("Lỗi khi gửi báo cáo: " + (err.message || "Vui lòng thử lại"));
    } finally {
      setIsSubmitting(false);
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

  if (role && !isWarehouseStaff) {
    return null;
  }

  return (
    <div className="personnel-layout">
      <Sidebar />

      <main className="personnel-main">
        <Header />

        <div className="personnel-content stocktake-staff">
          {/* Unified Branch Navigation Tabs */}
          <div className="stocktake-nav-tabs">
            <button
              type="button"
              className="stocktake-nav-tab active"
              onClick={() => navigate("/staff/inventory-stocktake")}
            >
              <PackageCheck size={16} />
              <span>Thực hiện kiểm kho</span>
            </button>
          </div>

          {/* Heading */}
          <div className="stocktake-heading">
            <div>
              <h1>Thực hiện kiểm kê kho hàng</h1>
            </div>
          </div>

          {/* Main 2-Column Layout: Left (Tasks list) & Right (Execution Workspace) */}
          <div className="staff-workspace-layout">
            {/* LEFT COLUMN: TASK LIST */}
            <div className="staff-tasks-sidebar">
              <div className="tasks-sidebar-header">
                <h3>Nhiệm vụ được giao ({visibleTasks.length})</h3>
                <div className="sidebar-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Tìm nhiệm vụ..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="tasks-list-scroll">
                {visibleTasks.length === 0 ? (
                  <div className="empty-tasks-hint">Không có nhiệm vụ kiểm kê nào.</div>
                ) : (
                  visibleTasks.map((task) => {
                    const isSelected = selectedTask?.id === task.id;
                    return (
                      <div
                        key={task.id}
                        className={`task-select-card ${isSelected ? "selected" : ""} status-${task.status}`}
                        onClick={() => setSelectedTaskId(task.id)}
                      >
                        <div className="task-card-top">
                          <span className="task-code">{task.id}</span>
                          {getStatusBadge(task.status)}
                        </div>

                        <div className="task-title-text">{task.title}</div>

                        <div className="task-meta-row">
                          <span>
                            <MapPin size={12} /> {(task.locations || []).length} vị trí
                          </span>
                          <span>
                            <CalendarDays size={12} /> {task.deadline ? new Date(task.deadline).toLocaleDateString("vi-VN") : "—"}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: AUDIT EXECUTION FORM */}
            <div className="staff-execution-main">
              {!selectedTask ? (
                <div className="no-task-selected">
                  <ClipboardCheck size={48} />
                  <p>Vui lòng chọn một nhiệm vụ kiểm kê ở danh sách bên trái để bắt đầu kiểm đếm.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReport} className="execution-form-wrap">
                  {/* Active Task Banner */}
                  <div className="active-task-banner">
                    <div className="banner-left">
                      <div className="banner-code-row">
                        <span className="code-pill">{selectedTask.id}</span>
                        {getStatusBadge(selectedTask.status)}
                      </div>
                      <h2>{selectedTask.title}</h2>
                      <p className="banner-notes">
                        {selectedTask.note ? `Chỉ đạo: "${selectedTask.note}"` : "Vui lòng kiểm tra cẩn thận tất cả các vị trí được phân công."}
                      </p>
                    </div>

                    <div className="banner-stats-pill">
                      <div>
                        <span>Tổng đàn</span>
                        <strong>{inspectionSummary.totalInst}</strong>
                      </div>
                      <div className="stat-sep" />
                      <div>
                        <span>Đã kiểm</span>
                        <strong style={{ color: inspectionSummary.inspected === inspectionSummary.totalInst && inspectionSummary.totalInst > 0 ? "#10b981" : "#3b82f6" }}>
                          {inspectionSummary.inspected}/{inspectionSummary.totalInst}
                        </strong>
                      </div>
                      <div className="stat-sep" />
                      <div>
                        <span>Bình thường</span>
                        <strong className="text-success">{inspectionSummary.normal}</strong>
                      </div>
                      <div className="stat-sep" />
                      <div>
                        <span>Hỏng</span>
                        <strong className={inspectionSummary.damaged > 0 ? "text-warning" : ""}>
                          {inspectionSummary.damaged}
                        </strong>
                      </div>
                      <div className="stat-sep" />
                      <div>
                        <span>Mất</span>
                        <strong className={inspectionSummary.lost > 0 ? "text-danger" : ""}>
                          {inspectionSummary.lost}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Status Notices */}
                  {selectedTask.status === "submitted" && (
                    <div className="status-notice notice-submitted">
                      <Clock3 size={18} />
                      <div>
                        <strong>Báo cáo đã được gửi và đang chờ Quản lý duyệt</strong>
                        <p>Bạn đang ở chế độ xem lại kết quả đã nộp. Không thể chỉnh sửa cho đến khi Quản lý có phản hồi.</p>
                      </div>
                    </div>
                  )}

                  {selectedTask.status === "approved" && (
                    <div className="status-notice notice-approved">
                      <ShieldCheck size={18} />
                      <div>
                        <strong>Đợt kiểm kê đã được Quản lý phê duyệt & Hoàn thành</strong>
                        <p>Người duyệt: <strong>{selectedTask.approvedBy || "Quản lý"}</strong> lúc {new Date(selectedTask.approvedAt).toLocaleString("vi-VN")}.</p>
                        {selectedTask.managerNotes && <p>Ghi chú duyệt: <em>"{selectedTask.managerNotes}"</em></p>}
                      </div>
                    </div>
                  )}

                  {selectedTask.status === "rejected" && (
                    <div className="status-notice notice-rejected">
                      <RotateCcw size={18} />
                      <div>
                        <strong>Quản lý yêu cầu kiểm tra lại</strong>
                        <p>Lý do: <strong className="text-danger">"{selectedTask.rejectionReason}"</strong>. Vui lòng kiểm đếm lại và gửi lại kết quả.</p>
                      </div>
                    </div>
                  )}

                  {/* Locations & Items Inspection Sections */}
                  <div className="inspection-locations-container">
                    {groupedLocations.map((loc) => {
                      const isInstLoc = loc.locationType === "INSTRUMENT";
                      const isAccLoc = loc.locationType === "ACCESSORY" || (loc.accessoryItems && loc.accessoryItems.length > 0);

                      return (
                        <div key={loc.locationId} className={`loc-inspection-card type-${loc.locationType}`}>
                          {/* Location Header */}
                          <div className="loc-card-header">
                            <div className="loc-card-title-group">
                              <span className={`pill-type ${isInstLoc ? "type-inst" : isAccLoc ? "type-inst" : "type-part"}`}>
                                {isInstLoc ? "🎹 VỊ TRÍ ĐÀN" : isAccLoc ? "📦 VỊ TRÍ PHỤ KIỆN" : "📦 KỆ LINH KIỆN"}
                              </span>
                              <h3>{loc.locationCode} - {loc.locationName || `Vị trí kho`}</h3>
                              <span className="zone-pill">Khu: {loc.zone || "—"}</span>
                            </div>

                            {/* For spare part locations: check if enough containers at this location */}
                            {!isInstLoc && !isAccLoc && (
                              <div className="rack-box-checker">
                                <span className="checker-label">Kiểm tra số thùng tại kệ:</span>
                                <span className="expected-badge">Hệ thống: <strong>{loc.expectedCount ?? loc.containerItems.length} thùng</strong></span>
                                <div className="actual-input-group">
                                  <span>Thực tế: *</span>
                                  <input
                                    type="number"
                                    min="0"
                                    disabled={isReadOnly}
                                    placeholder="Nhập SL"
                                    value={locationSummaries[loc.locationId]?.actualContainerCount ?? ""}
                                    onChange={(e) => setLocationActualContainers(loc.locationId, e.target.value)}
                                  />
                                  <span>thùng</span>
                                </div>

                                {/* Evaluation badge */}
                                {(() => {
                                  const exp = loc.expectedCount ?? loc.containerItems.length;
                                  const act = locationSummaries[loc.locationId]?.actualContainerCount;
                                  if (act === undefined || act === "" || act === null) {
                                    return <span className="eval-badge eval-pending">⏳ Chưa nhập SL</span>;
                                  }
                                  if (Number(act) === exp) {
                                    return <span className="eval-badge eval-matched">✅ Đủ thùng</span>;
                                  } else if (Number(act) < exp) {
                                    return (
                                      <span className="eval-badge eval-shortage">
                                        ⚠️ Thiếu {exp - Number(act)} thùng
                                      </span>
                                    );
                                  } else {
                                    return (
                                      <span className="eval-badge eval-surplus">
                                        ℹ️ Thừa {Number(act) - exp} thùng
                                      </span>
                                    );
                                  }
                                })()}
                              </div>
                            )}
                          </div>

                          {/* Location Content: Instruments Table or Containers Table */}
                          {isInstLoc ? (
                            /* INSTRUMENT LOCATION TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: "28%" }}>Số Serial đàn</th>
                                    <th style={{ width: "14%" }}>Phân loại ban đầu</th>
                                    <th style={{ width: "32%" }}>Tình trạng kiểm kê *</th>
                                    <th style={{ width: "26%" }}>Ghi chú tình trạng</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {loc.instrumentItems.length === 0 ? (
                                    <tr>
                                      <td colSpan={4} className="text-muted text-center py-3">
                                        Không có cây đàn nào tại vị trí này.
                                      </td>
                                    </tr>
                                  ) : (
                                    loc.instrumentItems.map((inst) => {
                                      const key = inst.instrumentId || inst.id;
                                      const res = instrumentResults[key] || { conditionStatus: "", note: "" };
                                      const isNew = String(inst.condition || "").toLowerCase() === "new" || String(inst.condition || "").toLowerCase().includes("mới");
                                      // Đàn cũ không có trường hợp bị hỏng
                                      const isDamaged = isNew && res.conditionStatus === "damaged";
                                      const isLost = res.conditionStatus === "lost";
                                      const isNormal = res.conditionStatus === "normal";
                                      const isUnselected = !res.conditionStatus;

                                      return (
                                        <tr
                                          key={key}
                                          className={`inst-row ${isDamaged ? "row-damaged" : ""} ${isLost ? "row-lost" : ""} ${isUnselected ? "row-unselected" : ""}`}
                                        >
                                          <td>
                                            <div className="inst-name-cell">
                                              <strong>{inst.serialNumber || inst.inventoryNumber || "—"}</strong>
                                            </div>
                                          </td>

                                          <td>
                                            <span className={`pill-cond ${isNew ? "cond-new" : "cond-used"}`}>
                                              {isNew ? "Đàn mới" : "Đàn cũ"}
                                            </span>
                                          </td>

                                          <td>
                                            <div className="condition-toggle-buttons">
                                              <button
                                                type="button"
                                                disabled={isReadOnly}
                                                className={`cond-btn btn-normal ${isNormal ? "active" : ""}`}
                                                onClick={() => setInstrumentCondition(key, "normal")}
                                              >
                                                🟢 Bình thường
                                              </button>

                                              {/* Chỉ đàn mới mới có trường hợp bị hỏng */}
                                              {isNew && (
                                                <button
                                                  type="button"
                                                  disabled={isReadOnly}
                                                  className={`cond-btn btn-damaged ${isDamaged ? "active" : ""}`}
                                                  onClick={() => setInstrumentCondition(key, "damaged")}
                                                >
                                                  ⚠️ Bị hỏng
                                                </button>
                                              )}

                                              <button
                                                type="button"
                                                disabled={isReadOnly}
                                                className={`cond-btn btn-lost ${isLost ? "active" : ""}`}
                                                onClick={() => setInstrumentCondition(key, "lost")}
                                              >
                                                ❌ Bị mất
                                              </button>
                                            </div>

                                            {isUnselected && !isReadOnly && (
                                              <div className="unselected-hint">⚠️ Chưa chọn tình trạng *</div>
                                            )}

                                            {/* Damage notice for New Piano */}
                                            {isDamaged && isNew && (
                                              <div className="inst-inline-alert alert-new-damaged">
                                                ⚡ <strong>Đàn mới bị hỏng:</strong> Khi Manager duyệt sẽ tự động chuyển thành <em>Đàn cũ (Chưa sửa chữa)</em>.
                                              </div>
                                            )}

                                            {/* Lost notice */}
                                            {isLost && (
                                              <div className="inst-inline-alert alert-lost">
                                                ⚡ <strong>Báo mất đàn:</strong> Khi Manager duyệt sẽ chuyển trạng thái thành <em>Bị mất</em>.
                                              </div>
                                            )}
                                          </td>

                                          <td>
                                            <input
                                              type="text"
                                              disabled={isReadOnly}
                                              className="inst-note-input"
                                              placeholder="Ghi chú tình trạng (tùy chọn)..."
                                              value={res.note || ""}
                                              onChange={(e) => setInstrumentNote(key, e.target.value)}
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : isAccLoc ? (
                            /* ACCESSORY LOCATION TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: "25%" }}>Mặt hàng phụ kiện</th>
                                    <th style={{ width: "15%" }}>SL theo hệ thống</th>
                                    <th style={{ width: "15%" }}>SL thực tế *</th>
                                    <th style={{ width: "22%" }}>Tình trạng *</th>
                                    <th style={{ width: "23%" }}>Ghi chú phụ kiện</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {loc.accessoryItems.length === 0 ? (
                                    <tr>
                                      <td colSpan={5} className="text-muted text-center py-3">
                                        Không có mặt hàng phụ kiện nào tại vị trí này.
                                      </td>
                                    </tr>
                                  ) : (
                                    loc.accessoryItems.map((acc, idx) => {
                                      const key = acc.accessoryId || acc.id || idx;
                                      const aRes = containerResults[key] || {
                                        status: "",
                                        actualQuantity: "",
                                        note: "",
                                      };

                                      return (
                                        <tr key={key}>
                                          <td>
                                            <div className="inst-name-cell">
                                              <strong>{acc.name || acc.accessoryName}</strong>
                                              <div className="mono-sub">Mã: {acc.accessoryCode || `PK-${acc.accessoryId || idx + 1}`}</div>
                                            </div>
                                          </td>
                                          <td>
                                            <strong>{acc.expectedQuantity ?? acc.stockQuantity ?? 1}</strong> sản phẩm
                                          </td>
                                          <td>
                                            <input
                                              type="number"
                                              min="0"
                                              disabled={isReadOnly}
                                              className="qty-input"
                                              placeholder="Nhập SL..."
                                              value={aRes.actualQuantity ?? ""}
                                              onChange={(e) => setContainerActualQty(key, e.target.value)}
                                            />
                                          </td>
                                          <td>
                                            <select
                                              disabled={isReadOnly}
                                              value={aRes.status || ""}
                                              onChange={(e) => setContainerStatus(key, e.target.value)}
                                              className={`box-status-select ${!aRes.status ? "select-unselected" : ""}`}
                                            >
                                              <option value="">-- Chọn tình trạng * --</option>
                                              <option value="good">🟢 Đầy đủ & Nguyên vẹn</option>
                                              <option value="shortage">⚠️ Hao hụt / Thiếu số lượng</option>
                                              <option value="damaged">📦 Hư hỏng bao bì/hàng</option>
                                              <option value="lost">❌ Thất lạc / Mất</option>
                                            </select>
                                          </td>
                                          <td>
                                            <input
                                              type="text"
                                              disabled={isReadOnly}
                                              className="inst-note-input"
                                              placeholder="Ghi chú (tùy chọn)..."
                                              value={aRes.note || ""}
                                              onChange={(e) => setContainerNote(key, e.target.value)}
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            /* SPARE PART CONTAINERS TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: "25%" }}>Mã thùng & Tên linh kiện</th>
                                    <th style={{ width: "15%" }}>SL trong hệ thống</th>
                                    <th style={{ width: "15%" }}>SL thực tế *</th>
                                    <th style={{ width: "22%" }}>Tình trạng thùng *</th>
                                    <th style={{ width: "23%" }}>Ghi chú thùng</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {loc.containerItems.length === 0 ? (
                                    <tr>
                                      <td colSpan={5} className="text-muted text-center py-3">
                                        Không có thùng linh kiện nào tại vị trí này.
                                      </td>
                                    </tr>
                                  ) : (
                                    loc.containerItems.map((c) => {
                                      const key = c.containerId;
                                      const cRes = containerResults[key] || {
                                        status: "",
                                        actualQuantity: "",
                                        note: "",
                                      };

                                      return (
                                        <tr key={key}>
                                          <td>
                                            <div className="inst-name-cell">
                                              <strong>{c.containerCode}</strong>
                                              <div className="mono-sub">{c.sparePartName}</div>
                                            </div>
                                          </td>

                                          <td>
                                            <strong>{c.expectedQuantity ?? 1}</strong> cái/bộ
                                          </td>

                                          <td>
                                            <input
                                              type="number"
                                              min="0"
                                              disabled={isReadOnly}
                                              className="qty-input"
                                              placeholder="Nhập SL..."
                                              value={cRes.actualQuantity ?? ""}
                                              onChange={(e) => setContainerActualQty(key, e.target.value)}
                                            />
                                          </td>

                                          <td>
                                            <select
                                              disabled={isReadOnly}
                                              value={cRes.status || ""}
                                              onChange={(e) => setContainerStatus(key, e.target.value)}
                                              className={`box-status-select ${!cRes.status ? "select-unselected" : ""}`}
                                            >
                                              <option value="">-- Chọn tình trạng thùng * --</option>
                                              <option value="good">🟢 Đầy đủ & Nguyên vẹn</option>
                                              <option value="shortage">⚠️ Hao hụt / Thiếu linh kiện</option>
                                              <option value="damaged_box">📦 Rách / Hư bao bì</option>
                                              <option value="lost">❌ Mất cả thùng</option>
                                            </select>
                                          </td>

                                          <td>
                                            <input
                                              type="text"
                                              disabled={isReadOnly}
                                              className="inst-note-input"
                                              placeholder="Ghi chú thùng (tùy chọn)..."
                                              value={cRes.note || ""}
                                              onChange={(e) => setContainerNote(key, e.target.value)}
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* General Staff Note & Submit Bar */}
                  <div className="staff-submit-bar">
                    <div className="general-note-field">
                      <label>Ghi chú tổng kết của nhân viên kiểm kho (tùy chọn)</label>
                      <textarea
                        rows={2}
                        disabled={isReadOnly}
                        placeholder="Nhập tổng kết quá trình kiểm đếm, các phát sinh đặc biệt hoặc đề xuất xử lý (tùy chọn)..."
                        value={generalNote}
                        onChange={(e) => setGeneralNote(e.target.value)}
                      />
                    </div>

                    {!isReadOnly && (
                      <div className="submit-action-right">
                        <button
                          type="submit"
                          className="stocktake-primary-btn submit-audit-btn"
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? (
                            <RefreshCw size={16} className="spin-icon" />
                          ) : (
                            <Send size={16} />
                          )}
                          <span>Gửi kết quả kiểm tra</span>
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
