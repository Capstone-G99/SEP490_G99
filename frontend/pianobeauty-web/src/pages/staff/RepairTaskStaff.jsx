import React, { useEffect, useMemo, useState } from "react";
import RepairMaterialLedger from "../../components/repairs/RepairMaterialLedger";
import {
  Wrench,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Package,
  Plus,
  Trash2,
  FileText,
  RefreshCw,
  X,
  User,
  Calendar,
  Layers,
  ArrowRight
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import repairService from "../../api/repairService";
import sparePartService from "../../api/sparePartService";
import repairOutboundService from "../../api/repairOutboundService";
import { warehouseLocationService } from "../../api/masterDataService";
import { getCurrentUser } from "../../api/authService";
import { parsePickingSlip, autoAllocateContainers, serverPickingSlip, issueMaterialsPayload, findMatchingMaterial } from "../../utils/repairPickingHelper";
import { apiErrorMessage } from "../../api/apiError";
import { businessGet, businessPost, businessError } from "../../api/businessService";
import "./RepairTaskStaff.css";

const STATUS_FILTERS = [
  { value: "ALL", label: "Tất cả" },
  { value: "PENDING", label: "Chờ kiểm định" },
  { value: "INSPECTING", label: "Đang kiểm định" },
  { value: "PENDING_REVIEW", label: "Chờ xem xét" },
  { value: "APPROVED", label: "Chờ lấy linh kiện" },
  { value: "IN_PROGRESS", label: "Đang sửa chữa" },
  { value: "PENDING_QA", label: "Chờ QC" },
  { value: "COMPLETED", label: "Hoàn thành" },
];

export default function RepairTaskStaff() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [taskDetails, setTaskDetails] = useState({});
  const [taskParts, setTaskParts] = useState({});
  const [taskMaterials, setTaskMaterials] = useState({});
  const [warehouseLocations, setWarehouseLocations] = useState([]);

  // Report Modal states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState("REPAIRABLE"); // "REPAIRABLE" | "UNREPAIRABLE"
  const [sparePartsDb, setSparePartsDb] = useState([]);
  const [reportNote, setReportNote] = useState("");
  const [reportParts, setReportParts] = useState([]);
  const [selectedRoundFilter, setSelectedRoundFilter] = useState('ALL');

  const currentUser = getCurrentUser();
  const currentRole = currentUser?.roleCode || currentUser?.roleName || currentUser?.role;
  const isOwnerOrAdmin = ["BUSINESS_OWNER", "ADMIN"].includes(currentRole) || currentUser?.roleId === 1 || currentUser?.roleId === 2 || currentUser?.roleId === 3;
  const isAdmin = isOwnerOrAdmin;

  const loadTasks = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (!isAdmin) {
        params.technicianId = currentUser?.userId;
      }
      const data = await repairService.getOrders(params);
      setTasks(data);
      if (data.length > 0 && !selectedTaskId) {
        setSelectedTaskId(data[0].repairOrderId);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tải danh sách nhiệm vụ."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    sparePartService.getAll().then(setSparePartsDb).catch(console.error);
    warehouseLocationService.getAll({ locationType: 'SPARE_PART' }).then(setWarehouseLocations).catch(console.error);
  }, []);

  const loadTaskDetails = async (id, force = false) => {
    if (!force && taskDetails[id] && taskParts[id] && taskMaterials[id]) return;
    try {
      const [detail, parts, materials] = await Promise.all([
        repairService.getOrderById(id),
        repairService.getParts({ repairOrderId: id }).catch(() => []),
        businessGet('business-inventory/repair-materials', { repairOrderId: id }).catch(() => [])
      ]);
      setTaskDetails(prev => ({ ...prev, [id]: detail }));
      setTaskParts(prev => ({ ...prev, [id]: Array.isArray(parts) ? parts : [] }));
      setTaskMaterials(prev => ({ ...prev, [id]: Array.isArray(materials) ? materials : [] }));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (selectedTaskId) {
      loadTaskDetails(selectedTaskId);
      setSelectedRoundFilter('ALL');
    }
  }, [selectedTaskId]);

  const selectedTask = tasks.find(t => t.repairOrderId === selectedTaskId);
  const details = taskDetails[selectedTaskId] || selectedTask;

  // Báo cáo kiểm định của đợt hiện tại
  const activeDetail = useMemo(() => {
    if (!details?.details || details.details.length === 0) return null;
    const pendingOrInspecting = details.details
      .filter(d => ['PENDING', 'INSPECTING'].includes(d.status))
      .sort((a, b) => b.repairDetailId - a.repairDetailId);
    if (pendingOrInspecting.length > 0) return pendingOrInspecting[0];
    return [...details.details].sort((a, b) => b.repairDetailId - a.repairDetailId)[0];
  }, [details]);

  // Phụ tùng thuộc về đợt kiểm định hiện tại
  const activeParts = useMemo(() => {
    const all = taskParts[details?.repairOrderId] || [];
    if (!activeDetail) return all;
    return all.filter(p => p.repairDetailId === activeDetail.repairDetailId);
  }, [taskParts, details?.repairOrderId, activeDetail]);

  // Danh sách phiếu xuất kho đầy đủ theo tất cả các đợt kiểm định
  const allPickingSlips = useMemo(() => {
    if (!details) return [];

    const unapprovedStatuses = ['PENDING', 'INSPECTING', 'PENDING_REVIEW', 'REJECTED'];
    const allMaterials = taskMaterials[details.repairOrderId] || [];

    if (unapprovedStatuses.includes(details.status) && !details.isMaterialsIssued && allMaterials.length === 0) {
      return [];
    }

    // Danh sách các đợt kiểm định sắp xếp theo thứ tự thời gian
    const rawDetails = details.details && details.details.length > 0
      ? [...details.details].sort((a, b) => a.repairDetailId - b.repairDetailId)
      : [{ repairDetailId: activeDetail?.repairDetailId || 1, roundNumber: 1, status: details.status }];

    const totalRounds = rawDetails.length;
    const allOutboundOrders = repairOutboundService.getAllByRepairOrderId(details.repairOrderId, details);

    const slips = rawDetails.map((d, idx) => {
      const roundNum = idx + 1;
      const detailId = d.repairDetailId;
      const isCurrentActive = activeDetail && Number(detailId) === Number(activeDetail.repairDetailId);
      const isDetailUnapproved = d.status && unapprovedStatuses.includes(d.status);
      const roundMats = allMaterials.filter(m => Number(m.repairDetailId) === Number(detailId));

      if (isDetailUnapproved && roundMats.length === 0 && !details.isMaterialsIssued) {
        return null;
      }

      // Lấy items cho đợt này
      let slipItems = serverPickingSlip(details, warehouseLocations, detailId)?.items || [];

      // Nếu serverPickingSlip không có, lấy từ materials của đợt này
      if (!slipItems.length && roundMats.length > 0) {
        slipItems = roundMats.map(m => ({
          partName: m.partName,
          partCode: m.partCode || '',
          quantity: m.quantity,
          pickedQty: m.quantity,
          usedQuantity: m.usedQuantity,
          returnedQuantity: m.returnedQuantity,
          containerName: m.containerName || 'Kệ chung',
          locationCode: m.locationCode || 'Chưa gán kệ',
          locationName: m.locationName || '',
          locationFull: m.locationName || m.locationCode || '',
          unitCost: m.unitCost,
          repairPartId: m.repairPartId,
          sparePartLotId: m.sparePartLotId,
          repairDetailId: detailId,
          note: m.returnedQuantity > 0 ? `Đã hoàn trả ${m.returnedQuantity} cái` : (m.usedQuantity != null ? 'Đã sử dụng' : 'Lấy từ kho')
        }));
      }

      // Nếu vẫn chưa có, đọc từ repairOutboundService
      if (!slipItems.length && !isDetailUnapproved) {
        const outRecord = allOutboundOrders.find(o => Number(o.repairDetailId) === Number(detailId))
          || (roundNum === 1 ? allOutboundOrders.find(o => !o.repairDetailId) : null);
        if (outRecord && outRecord.items?.length > 0) {
          slipItems = outRecord.items.map(i => ({
            partName: i.partName,
            partCode: i.partCode || '',
            quantity: i.quantity,
            pickedQty: i.quantity,
            usedQuantity: i.usedQuantity,
            returnedQuantity: i.returnedQuantity,
            containerName: i.containerName || 'Kệ chung',
            locationCode: i.locationCode || 'Chưa gán kệ',
            locationFull: i.locationFull || i.locationName || '',
            unitCost: i.unitCost,
            repairPartId: i.repairPartId,
            sparePartLotId: i.sparePartLotId,
            repairDetailId: detailId,
            isDepleted: i.isDepleted,
            note: i.note || 'Lấy từ kho'
          }));
        }
      }

      // Nếu là đợt hiện tại, chưa xuất kho và có autoAllocateContainers
      if (!slipItems.length && isCurrentActive && !details.isMaterialsIssued && !isDetailUnapproved) {
        const parsed = parsePickingSlip(details);
        if (parsed?.items?.length) {
          slipItems = parsed.items;
        } else if (details.status === 'APPROVED' && activeParts.length > 0) {
          const alloc = autoAllocateContainers(activeParts, sparePartsDb, warehouseLocations);
          slipItems = alloc.flatMap(p => p.allocations);
        }
      }

      if (!slipItems.length) {
        return null;
      }

      // Đồng bộ thông tin used / returned từ allMaterials vào slipItems
      if (allMaterials.length > 0 && slipItems.length > 0) {
        const usedAllocIds = new Set();
        slipItems = slipItems.map(item => {
          const mat = findMatchingMaterial(item, allMaterials, usedAllocIds);
          if (mat) {
            return {
              ...item,
              partCode: item.partCode || mat.partCode || '',
              usedQuantity: mat.usedQuantity,
              returnedQuantity: mat.returnedQuantity,
              unitCost: mat.unitCost != null ? Number(mat.unitCost) : item.unitCost
            };
          }
          return item;
        });
      }

      // Trạng thái nhận hàng của đợt này
      const outRecord = allOutboundOrders.find(o => Number(o.repairDetailId) === Number(detailId));
      const isPicked = !isCurrentActive
        ? true
        : (details.isMaterialsIssued || ['IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status) || outRecord?.status === 'TECHNICIAN_PICKED');

      const slipCode = totalRounds > 1
        ? `XK-LK-${details.repairOrderId} (Đợt ${roundNum})`
        : `XK-LK-${details.repairOrderId}`;

      const totalQty = slipItems.reduce((s, i) => s + (Number(i.pickedQty ?? i.quantity) || 0), 0);
      const totalReturned = slipItems.reduce((s, i) => s + (Number(i.returnedQuantity) || 0), 0);
      const totalUsed = slipItems.reduce((s, i) => s + (i.usedQuantity != null ? Number(i.usedQuantity) : (Number(i.pickedQty ?? i.quantity) || 0)), 0);

      return {
        repairDetailId: detailId,
        roundNumber: roundNum,
        slipCode,
        isCurrentActive,
        isPicked,
        status: isPicked ? 'TECHNICIAN_PICKED' : 'WAITING_TECHNICIAN_PICKUP',
        items: slipItems,
        totalQty,
        totalReturned,
        totalUsed
      };
    });

    return slips.filter(Boolean);
  }, [details, activeDetail, activeParts, sparePartsDb, warehouseLocations, taskMaterials]);

  const currentPickingSlip = useMemo(() => {
    if (!allPickingSlips.length) return null;
    return allPickingSlips.find(s => s.isCurrentActive) || allPickingSlips[allPickingSlips.length - 1];
  }, [allPickingSlips]);

  const visiblePickingSlips = useMemo(() => {
    if (selectedRoundFilter === 'ALL') return allPickingSlips;
    return allPickingSlips.filter(s => Number(s.repairDetailId) === Number(selectedRoundFilter));
  }, [allPickingSlips, selectedRoundFilter]);

  // Check picking status in repairOutboundService
  const outboundRecord = useMemo(() => {
    if (!details?.repairOrderId) return null;
    return repairOutboundService.getByRepairOrderId(details.repairOrderId, activeDetail?.repairDetailId, details);
  }, [details?.repairOrderId, activeDetail?.repairDetailId, submitting]);

  const isTechnicianPicked = details?.isMaterialsIssued || ['IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details?.status);

  const handleConfirmPickedParts = async () => {
    if (!selectedTaskId) return;
    setSubmitting(true);
    try {
      await businessPost(`business-inventory/repairs/${selectedTaskId}/issue-materials`, issueMaterialsPayload(currentPickingSlip));
      repairOutboundService.markTechnicianPicked(selectedTaskId, activeDetail?.repairDetailId);
      await loadTasks();
      await loadTaskDetails(selectedTaskId, true);
      await refreshMaterialStock();
      alert('Đã xác nhận lấy linh kiện thành công!');
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể nhận linh kiện. Vui lòng kiểm tra lại tồn thùng và vị trí.'));
    } finally {
      setSubmitting(false);
    }
  };

  const refreshMaterialStock = async () => {
    const [parts, locations] = await Promise.all([sparePartService.getAll(), warehouseLocationService.getAll({ locationType: 'SPARE_PART' })]);
    setSparePartsDb(parts); setWarehouseLocations(locations);
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedTaskId) return;
    setSubmitting(true);
    try {
      if (newStatus === "IN_PROGRESS") {
        if (!details?.isMaterialsIssued) await businessPost(`business-inventory/repairs/${selectedTaskId}/issue-materials`, issueMaterialsPayload(currentPickingSlip));
        repairOutboundService.markTechnicianPicked(selectedTaskId, activeDetail?.repairDetailId);
      }

      if (newStatus === "PENDING_QA") {
        // Đảm bảo vật tư đã được xuất kho / bàn giao cho KTV nếu chưa bàn giao
        if (!details?.isMaterialsIssued && currentPickingSlip?.items?.length > 0) {
          try {
            await businessPost(`business-inventory/repairs/${selectedTaskId}/issue-materials`, issueMaterialsPayload(currentPickingSlip));
            repairOutboundService.markTechnicianPicked(selectedTaskId, activeDetail?.repairDetailId);
          } catch (issueErr) {
            console.warn("Could not auto-issue materials before QA report", issueErr);
          }
        }

        // Tự động chốt số lượng linh kiện thực dùng tối đa (100%) cho các linh kiện chưa chốt
        try {
          const mats = await businessGet('business-inventory/repair-materials', { repairOrderId: selectedTaskId });
          if (Array.isArray(mats)) {
            const unfinalized = mats.filter(m => m.usedQuantity == null);
            for (const m of unfinalized) {
              const maxQty = Number(m.quantity) || 0;
              await businessPost(`business-inventory/repair-materials/${m.repairMaterialAllocationId}/usage`, {
                usedQuantity: maxQty
              });
            }
          }
        } catch (usageErr) {
          console.warn("Failed to auto-finalize material usage before QA", usageErr);
        }
      }

      if (newStatus === "COMPLETED") {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: "PENDING_REVIEW",
          notes: details.notes
        });
      } else {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: newStatus,
          notes: details.notes
        });
      }
      
      await loadTasks(); 
      await loadTaskDetails(selectedTaskId, true);
      await refreshMaterialStock();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể cập nhật trạng thái."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReportPart = () => {
    setReportParts([...reportParts, { sparePartId: "", quantity: 1, partName: "", unitCost: 0, stockQuantity: 0 }]);
  };

  const handleReportPartChange = (index, field, value) => {
    const newParts = [...reportParts];
    if (field === "sparePartId") {
      const dbPart = sparePartsDb.find(p => p.sparePartId.toString() === value.toString());
      if (dbPart) {
        newParts[index] = { ...newParts[index], sparePartId: value, partName: dbPart.partName, unitCost: dbPart.unitPrice, stockQuantity: dbPart.stockQuantity };
      } else {
        newParts[index] = { ...newParts[index], sparePartId: value };
      }
    } else {
      newParts[index][field] = value;
    }
    setReportParts(newParts);
  };

  const isUnrepairableTask = useMemo(() => {
    if (!details) return false;
    const hasUnrepairableDetail = details.details?.some(
      (d) =>
        (d.repairType && d.repairType.toLowerCase().includes("không thể sửa")) ||
        (d.description && d.description.toLowerCase().includes("không thể sửa"))
    );
    const hasUnrepairableNote =
      details.notes?.includes("KHÔNG THỂ SỬA CHỮA") ||
      details.notes?.toLowerCase().includes("không thể sửa chữa");
    return Boolean(hasUnrepairableDetail || hasUnrepairableNote);
  }, [details]);

  // Làm sạch ghi chú, loại bỏ các khối phiếu xuất kho hoặc JSON kỹ thuật tự sinh
  const cleanStaffNotes = useMemo(() => {
    if (!details?.notes) return "";
    return details.notes
      .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:[\s\S]*?-->|$)/gi, "")
      .replace(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/gi, "")
      .trim();
  }, [details?.notes]);

  const submitReport = async () => {
    if (!reportNote.trim()) {
      alert(
        reportType === "UNREPAIRABLE"
          ? "Vui lòng nhập lý do đàn không thể sửa chữa."
          : "Vui lòng nhập nội dung báo cáo."
      );
      return;
    }
    setSubmitting(true);
    try {
      if (reportType === "UNREPAIRABLE") {
        await repairService.createDetail({
          repairOrderId: selectedTaskId,
          repairType: "Báo cáo không thể sửa chữa",
          description: reportNote.trim(),
        });

        try {
          await businessPost("business-inventory/assessments", {
            instrumentId: details.instrumentId,
            repairOrderId: selectedTaskId,
            isUnrepairable: true,
            estimatedCost: 0,
            reason: reportNote.trim(),
          });
        } catch (err) {
          console.warn("Lỗi đồng bộ assessment:", err);
        }

        const noteHeader = "[KẾT LUẬN KIỂM ĐỊNH: KHÔNG THỂ SỬA CHỮA]";
        const baseNotes = (details.notes || '')
          .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:.*?-->|$)/gi, '')
          .replace(/<!--PICKING_SLIP_JSON:.*?-->/gi, '')
          .trim();
        const pickingMatch = (details.notes || '').match(/<!--PICKING_SLIP_JSON:[\s\S]*?-->/i);
        const pickingTag = pickingMatch ? `\n\n${pickingMatch[0]}` : '';
        const userNote = `${noteHeader}\nLý do: ${reportNote.trim()}`;
        const newNotes = (baseNotes ? `${baseNotes}\n\n${userNote}` : userNote) + pickingTag;

        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: "PENDING_REVIEW",
          notes: newNotes,
        });

        alert("Đã gửi báo cáo không thể sửa chữa lên Owner xem xét thành công!");
      } else {
        const detail = await repairService.createDetail({
          repairOrderId: selectedTaskId,
          repairType: "Báo cáo kiểm định",
          description: reportNote.trim(),
        });

        for (const p of reportParts) {
          if (!p.sparePartId) continue;
          await repairService.createPart({
            repairDetailId: detail.repairDetailId,
            sparePartId: p.sparePartId,
            partName: p.partName,
            quantity: Number(p.quantity),
            unitCost: Number(p.unitCost) || 0,
          });
        }

        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: "PENDING_REVIEW",
          notes: details.notes,
        });

        alert("Đã gửi báo cáo kiểm định thành công!");
      }

      setShowReportModal(false);
      setReportNote("");
      setReportParts([]);
      setReportType("REPAIRABLE");

      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails((prev) => ({ ...prev, [selectedTaskId]: updated }));
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể gửi báo cáo."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveUnrepairable = async () => {
    if (
      !window.confirm(
        "Xác nhận duyệt báo cáo không thể sửa chữa?\nĐàn này sẽ được chuyển Condition sang 'Không thể sửa chữa' và Status sang 'Chờ thanh lý'."
      )
    ) {
      return;
    }
    setSubmitting(true);
    try {
      await businessPost(
        `business-inventory/repair-orders/${selectedTaskId}/review-unrepairable`,
        {
          approve: true,
          notes: "Owner đã duyệt kết luận không thể sửa chữa.",
        }
      );
      alert(
        "Đã duyệt báo cáo thành công! Nhạc cụ đã được chuyển Condition 'Không thể sửa chữa' và Status 'Chờ thanh lý'."
      );
      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails((prev) => ({ ...prev, [selectedTaskId]: updated }));
    } catch (err) {
      alert(businessError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectUnrepairable = async () => {
    const reason = window.prompt("Nhập lý do từ chối (yêu cầu KTV kiểm định lại):");
    if (reason === null) return;
    setSubmitting(true);
    try {
      await businessPost(
        `business-inventory/repair-orders/${selectedTaskId}/review-unrepairable`,
        {
          approve: false,
          notes: reason.trim() || "Yêu cầu kỹ thuật viên kiểm định lại.",
        }
      );
      alert("Đã gửi yêu cầu kiểm định lại tới kỹ thuật viên.");
      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails((prev) => ({ ...prev, [selectedTaskId]: updated }));
    } catch (err) {
      alert(businessError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTasks = tasks.filter(t => {
    const term = search.toLowerCase();
    const matchSearch = (
      (t.serialNumber && t.serialNumber.toLowerCase().includes(term)) ||
      (t.inventoryNumber && t.inventoryNumber.toLowerCase().includes(term)) ||
      t.repairOrderId.toString().includes(term)
    );
    const matchStatus = statusFilter === "ALL" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING":
        return <span className="repair-status-badge pending"><Clock3 size={12} /> Chờ kiểm định</span>;
      case "INSPECTING":
        return <span className="repair-status-badge inspecting"><Search size={12} /> Đang kiểm định</span>;
      case "PENDING_REVIEW":
        return <span className="repair-status-badge pending_review"><AlertTriangle size={12} /> Chờ xem xét</span>;
      case "REJECTED":
        return <span className="repair-status-badge rejected"><X size={12} /> Từ chối</span>;
      case "APPROVED":
        return <span className="repair-status-badge approved"><Package size={12} /> Đã duyệt (Chờ LK)</span>;
      case "IN_PROGRESS":
        return <span className="repair-status-badge in_progress"><Wrench size={12} /> Đang sửa chữa</span>;
      case "PENDING_QA":
        return <span className="repair-status-badge pending_qa"><CheckCircle2 size={12} /> Chờ QC</span>;
      case "COMPLETED":
        return <span className="repair-status-badge completed"><CheckCircle2 size={12} /> Hoàn thành</span>;
      case "CANCELLED":
        return <span className="repair-status-badge cancelled"><X size={12} /> Đã hủy</span>;
      default:
        return <span className="repair-status-badge">{status}</span>;
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main repair-task-page">
        <Header />
        <div className="repair-task-container">
          
          {/* Header */}
          <div className="repair-task-header">
            <div>
              <span className="repair-task-eyebrow"><Wrench size={15} /> Công việc kỹ thuật</span>
              <h1>Nhiệm Vụ Kiểm Định & Sửa Chữa</h1>
              <p>Tiếp nhận kiểm định tình trạng đàn, lập đề xuất linh kiện và thực hiện sửa chữa.</p>
            </div>
            <div className="repair-task-header-actions">
              <button
                type="button"
                className="repair-task-btn secondary"
                onClick={loadTasks}
                disabled={loading}
              >
                <RefreshCw size={15} className={loading ? "spin" : ""} /> Làm mới
              </button>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="repair-task-stats">
            <div className="repair-stat-card">
              <div className="repair-stat-icon purple"><Wrench size={19} /></div>
              <div className="repair-stat-info">
                <span>Tổng nhiệm vụ</span>
                <strong>{tasks.length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon amber"><Clock3 size={19} /></div>
              <div className="repair-stat-info">
                <span>Chờ kiểm định</span>
                <strong>{tasks.filter(t => t.status === 'PENDING').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon indigo"><Search size={19} /></div>
              <div className="repair-stat-info">
                <span>Đang kiểm định</span>
                <strong>{tasks.filter(t => t.status === 'INSPECTING').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon blue"><Package size={19} /></div>
              <div className="repair-stat-info">
                <span>Cần sửa / Đang sửa</span>
                <strong>{tasks.filter(t => t.status === 'APPROVED' || t.status === 'IN_PROGRESS').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon green"><CheckCircle2 size={19} /></div>
              <div className="repair-stat-info">
                <span>Đã hoàn thành</span>
                <strong>{tasks.filter(t => t.status === 'COMPLETED').length}</strong>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="repair-task-filter-pills">
            {STATUS_FILTERS.map(f => {
              const count = f.value === "ALL" ? tasks.length : tasks.filter(t => t.status === f.value).length;
              return (
                <button
                  type="button"
                  key={f.value}
                  className={`repair-pill-btn ${statusFilter === f.value ? 'active' : ''}`}
                  onClick={() => setStatusFilter(f.value)}
                >
                  {f.label}
                  <span className="repair-pill-badge">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Main 2-Column Split View */}
          <div className="repair-task-split-view">
            
            {/* Left Column: Task List */}
            <aside className="repair-task-sidebar-card">
              <div className="repair-task-search-bar">
                <Search size={16} color="#64748b" />
                <input
                  type="text"
                  placeholder="Tìm mã đơn hoặc số serial đàn..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="repair-task-list-container">
                {loading && (
                  <div style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px" }}>
                    Đang tải danh sách nhiệm vụ...
                  </div>
                )}
                {!loading && filteredTasks.length === 0 && (
                  <div style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8", fontSize: "13px" }}>
                    <Package size={32} style={{ margin: "0 auto 8px", opacity: 0.5 }} />
                    Không có nhiệm vụ nào phù hợp.
                  </div>
                )}
                {filteredTasks.map((task) => {
                  const isSelected = selectedTaskId === task.repairOrderId;
                  const hasSlip = ['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(task.status);
                  return (
                    <div
                      key={task.repairOrderId}
                      className={`repair-task-item-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedTaskId(task.repairOrderId)}
                    >
                      <div className="repair-task-item-header">
                        <span className="repair-task-item-code">#{task.repairOrderId}</span>
                        {getStatusBadge(task.status)}
                      </div>

                      <div className="repair-task-item-sub">
                        <strong style={{ color: '#0f172a' }}>{task.serialNumber || task.inventoryNumber || `Đàn #${task.instrumentId}`}</strong>
                        {hasSlip && (
                          <span style={{ fontSize: '10px', background: '#ecfdf5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                            📦 Có phiếu LK
                          </span>
                        )}
                      </div>

                      <div className="repair-task-item-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock3 size={13} /> {new Date(task.createdAt).toLocaleDateString('vi-VN')}
                        </span>
                        {isAdmin && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <User size={13} /> {task.technicianUsername || 'Chưa phân công'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Right Column: Task Detail Workspace */}
            <section className="repair-task-workspace-card">
              {details && <RepairMaterialLedger order={details} onSaved={async () => { await loadTaskDetails(selectedTaskId, true); await refreshMaterialStock(); }} />}
              {selectedTask ? (
                <>
                  <div className="repair-task-workspace-header">
                    <div>
                      <h2>Đơn sửa chữa #{details.repairOrderId}</h2>
                      <div className="repair-task-header-meta">
                        <span>Nhạc cụ: <strong style={{ color: '#0f172a' }}>{details.serialNumber || details.inventoryNumber || details.instrumentId}</strong></span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          Trạng thái: {getStatusBadge(details.status)}
                        </span>
                        <span>Ngày nhận: {new Date(details.createdAt).toLocaleDateString('vi-VN')}</span>
                        {details.completionDate && (
                          <span>Hoàn thành: {new Date(details.completionDate).toLocaleDateString('vi-VN')}</span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {details.status === "PENDING" && (
                        <button
                          type="button"
                          className="repair-task-btn info"
                          onClick={() => handleUpdateStatus("INSPECTING")}
                          disabled={submitting}
                        >
                          <Search size={15} /> Bắt đầu kiểm định
                        </button>
                      )}
                      {details.status === "INSPECTING" && (
                        <button
                          type="button"
                          className="repair-task-btn primary"
                          onClick={() => {
                            setReportType("REPAIRABLE");
                            setShowReportModal(true);
                          }}
                          disabled={submitting}
                        >
                          <FileText size={15} /> Tạo báo cáo kiểm định
                        </button>
                      )}
                      {details.status === "PENDING_REVIEW" && (
                        isUnrepairableTask ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              background: '#fee2e2',
                              color: '#991b1b',
                              border: '1px solid #fecaca',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 'bold',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}>
                              <AlertTriangle size={14} color="#dc2626" /> Báo cáo không thể sửa chữa - Chờ Owner duyệt
                            </span>
                            {isOwnerOrAdmin && (
                              <>
                                <button
                                  type="button"
                                  className="repair-task-btn danger"
                                  onClick={handleApproveUnrepairable}
                                  disabled={submitting}
                                  style={{ background: '#dc2626', color: '#fff', border: '1px solid #b91c1c' }}
                                >
                                  <CheckCircle2 size={15} /> Duyệt không thể sửa (Chờ thanh lý)
                                </button>
                                <button
                                  type="button"
                                  className="repair-task-btn warning"
                                  onClick={handleRejectUnrepairable}
                                  disabled={submitting}
                                >
                                  <X size={15} /> Yêu cầu kiểm định lại
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              background: '#fef3c7',
                              color: '#92400e',
                              border: '1px solid #fde68a',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 'bold'
                            }}>
                              Đang chờ Owner xem xét duyệt
                            </span>
                          </div>
                        )
                      )}
                      {details.status === "APPROVED" && (
                        <button
                          type="button"
                          className="repair-task-btn success"
                          onClick={() => handleUpdateStatus("IN_PROGRESS")}
                          disabled={submitting}
                        >
                          <CheckCircle2 size={15} /> Đã nhận linh kiện & Bắt đầu sửa
                        </button>
                      )}
                      {details.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          className="repair-task-btn warning"
                          onClick={() => {
                            if (window.confirm("Bạn có chắc chắn muốn gửi báo cáo chất lượng lên Manager? Các linh kiện chưa chốt thực dùng sẽ mặc định tính sử dụng tối đa.")) {
                              handleUpdateStatus("PENDING_QA");
                            }
                          }}
                          disabled={submitting}
                        >
                          <FileText size={15} /> Gửi báo cáo QC
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="repair-task-workspace-body">
                    
                    {/* Yêu cầu tiếp nhận ban đầu - chỉ hiển thị nếu thực sự có ghi chú */}
                    {cleanStaffNotes ? (
                      <div className="repair-section-box" style={{ padding: '14px 18px', marginBottom: '16px' }}>
                        <h3 className="repair-section-title" style={{ fontSize: '14px', marginBottom: '8px' }}>
                          <AlertTriangle size={16} color="#f59e0b" /> Yêu cầu kiểm định / Ghi chú ban đầu
                        </h3>
                        <div style={{ color: "#334155", fontSize: "13px", lineHeight: "1.5", whiteSpace: "pre-wrap" }}>
                          {cleanStaffNotes}
                        </div>
                      </div>
                    ) : null}

                    {/* Phiếu xuất kho linh kiện chỉ dẫn vị trí thùng và kệ kho theo tất cả các đợt */}
                    {['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status) && (
                      <div className="repair-picking-box">
                        <div className="repair-picking-box-header">
                          <h3 className="repair-picking-box-title">
                            <Package size={20} color="#059669" />
                            Phiếu Xuất Kho Linh Kiện {allPickingSlips.length > 1 ? `(${allPickingSlips.length} đợt)` : `#${allPickingSlips[0]?.slipCode || `XK-LK-${details.repairOrderId}`}`}
                          </h3>
                        </div>

                        {/* Thanh điều hướng tab chọn đợt xuất kho nếu có nhiều đợt */}
                        {allPickingSlips.length > 1 && (
                          <div style={{ display: 'flex', gap: '8px', margin: '8px 0 16px', flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedRoundFilter('ALL')}
                              style={{
                                padding: '6px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: selectedRoundFilter === 'ALL' ? 'bold' : '500',
                                background: selectedRoundFilter === 'ALL' ? '#059669' : '#f1f5f9',
                                color: selectedRoundFilter === 'ALL' ? '#ffffff' : '#334155',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              📋 Tất cả các đợt ({allPickingSlips.length})
                            </button>
                            {allPickingSlips.map(slip => (
                              <button
                                key={slip.repairDetailId || slip.roundNumber}
                                type="button"
                                onClick={() => setSelectedRoundFilter(slip.repairDetailId)}
                                style={{
                                  padding: '6px 14px',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  fontWeight: selectedRoundFilter === slip.repairDetailId ? 'bold' : '500',
                                  background: selectedRoundFilter === slip.repairDetailId ? '#059669' : '#f1f5f9',
                                  color: selectedRoundFilter === slip.repairDetailId ? '#ffffff' : '#334155',
                                  border: 'none',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                📦 Đợt {slip.roundNumber} {slip.isCurrentActive ? '(Đợt hiện tại)' : ''} · {slip.totalQty} cái
                                {slip.totalReturned > 0 && ` (Hoàn ${slip.totalReturned})`}
                              </button>
                            ))}
                          </div>
                        )}

                        {visiblePickingSlips.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {visiblePickingSlips.map(slip => (
                              <div
                                key={slip.repairDetailId || slip.roundNumber}
                                style={{
                                  padding: allPickingSlips.length > 1 ? '16px' : '0',
                                  borderRadius: '8px',
                                  border: allPickingSlips.length > 1
                                    ? (slip.isCurrentActive ? '1.5px solid #60a5fa' : '1px solid #e2e8f0')
                                    : 'none',
                                  background: allPickingSlips.length > 1
                                    ? (slip.isCurrentActive ? '#ffffff' : '#f8fafc')
                                    : 'transparent',
                                  boxShadow: allPickingSlips.length > 1 ? '0 1px 3px rgba(0,0,0,0.04)' : 'none'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <strong style={{ fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <Package size={17} color="#059669" />
                                      {allPickingSlips.length > 1 ? slip.slipCode : `Phiếu Xuất Kho Linh Kiện #${slip.slipCode}`}
                                    </strong>
                                    {slip.isCurrentActive && allPickingSlips.length > 1 && (
                                      <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1d4ed8', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                                        📌 Đợt hiện tại
                                      </span>
                                    )}
                                    {slip.totalReturned > 0 && (
                                      <span style={{ fontSize: '11px', background: '#ecfdf5', color: '#047857', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                                        ↩ Đã hoàn: {slip.totalReturned} cái
                                      </span>
                                    )}
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{
                                      fontSize: '12px',
                                      fontWeight: 'bold',
                                      background: slip.isPicked ? '#d1fae5' : '#fef3c7',
                                      color: slip.isPicked ? '#065f46' : '#92400e',
                                      padding: '4px 10px',
                                      borderRadius: '12px',
                                      border: slip.isPicked ? '1px solid #a7f3d0' : '1px solid #fde68a'
                                    }}>
                                      {slip.isPicked ? '🟢 KTV đã nhận linh kiện' : '🟡 Chờ lấy linh kiện'}
                                    </span>
                                    {slip.isCurrentActive && !slip.isPicked && details.status === 'APPROVED' && (
                                      <button
                                        type="button"
                                        className="repair-task-btn success"
                                        style={{ height: '30px', padding: '0 10px', fontSize: '11px' }}
                                        onClick={handleConfirmPickedParts}
                                      >
                                        <CheckCircle2 size={13} /> Xác nhận đã lấy hàng
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <p className="repair-picking-box-sub" style={{ margin: '0 0 10px' }}>
                                  {slip.isPicked
                                    ? `Linh kiện sửa chữa ${allPickingSlips.length > 1 ? `đợt ${slip.roundNumber}` : ''} đã được cấp và kỹ thuật viên đã tiếp nhận theo chỉ dẫn vị trí kho dưới đây:`
                                    : `Đơn đã được duyệt xuất kho ${allPickingSlips.length > 1 ? `đợt ${slip.roundNumber}` : ''}. Kỹ thuật viên vui lòng đến đúng các thùng và kệ kho bên dưới để lấy linh kiện:`}
                                </p>

                                {slip.items && slip.items.length > 0 ? (
                                  <div style={{ overflowX: 'auto' }}>
                                    <table className="repair-picking-table">
                                      <thead>
                                        <tr>
                                          <th style={{ width: '40px' }}>STT</th>
                                          <th>Mã Phụ Tùng</th>
                                          <th>Tên Linh Kiện</th>
                                          <th style={{ textAlign: 'center' }}>Số Lượng Lấy</th>
                                          <th style={{ textAlign: 'center' }}>Thực Dùng</th>
                                          <th style={{ textAlign: 'center' }}>Hoàn Trả Kho</th>
                                          <th>Mã Thùng (Container)</th>
                                          <th>Vị Trí Kệ Kho</th>
                                          <th>Chỉ Dẫn &amp; Trạng Thái</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {slip.items.map((item, idx) => {
                                          const partCodeDisplay = item.partCode || (sparePartsDb || []).find(s =>
                                            (item.sparePartId && Number(s.sparePartId) === Number(item.sparePartId)) ||
                                            s.partName?.trim().toLowerCase() === item.partName?.trim().toLowerCase()
                                          )?.partCode || '—';
                                          const issuedQty = Number(item.pickedQty ?? item.quantity) || 0;
                                          const hasUsage = item.usedQuantity != null;
                                          const usedQty = hasUsage ? Number(item.usedQuantity) : issuedQty;
                                          const returnedQty = item.returnedQuantity != null ? Number(item.returnedQuantity) : 0;

                                          return (
                                            <tr key={idx}>
                                              <td><strong>{idx + 1}</strong></td>
                                              <td>
                                                <strong style={{ color: '#475569', fontSize: '12px', letterSpacing: '0.5px' }}>
                                                  {partCodeDisplay}
                                                </strong>
                                              </td>
                                              <td><strong style={{ color: '#0f172a' }}>{item.partName}</strong></td>
                                              <td style={{ textAlign: 'center' }}>
                                                <strong style={{ color: '#334155' }}>{issuedQty} cái</strong>
                                              </td>
                                              <td style={{ textAlign: 'center' }}>
                                                {hasUsage ? (
                                                  <strong style={{ color: usedQty > 0 ? '#1d4ed8' : '#64748b' }}>
                                                    {usedQty} cái
                                                  </strong>
                                                ) : (
                                                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>Chưa chốt</span>
                                                )}
                                              </td>
                                              <td style={{ textAlign: 'center' }}>
                                                {returnedQty > 0 ? (
                                                  <span style={{
                                                    background: '#ecfdf5',
                                                    color: '#047857',
                                                    padding: '3px 8px',
                                                    borderRadius: '6px',
                                                    fontSize: '11.5px',
                                                    fontWeight: 700,
                                                    border: '1px solid #a7f3d0',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '3px'
                                                  }}>
                                                    ↩ {returnedQty} cái
                                                  </span>
                                                ) : hasUsage ? (
                                                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>0</span>
                                                ) : (
                                                  <span style={{ color: '#cbd5e1', fontSize: '12px' }}>—</span>
                                                )}
                                              </td>
                                              <td>
                                                <span className="repair-box-badge">
                                                  📦 {item.containerName || 'Kệ chung'}
                                                </span>
                                              </td>
                                              <td>
                                                <div className="repair-location-tag">
                                                  <strong>{item.locationCode || 'Chưa gán kệ'}</strong>
                                                  {item.locationFull && <small>{item.locationFull}</small>}
                                                </div>
                                              </td>
                                              <td>
                                                {returnedQty > 0 && usedQty === 0 ? (
                                                  <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Đã hoàn trả kho 100%
                                                  </span>
                                                ) : returnedQty > 0 ? (
                                                  <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Hoàn {returnedQty} · Dùng {usedQty}
                                                  </span>
                                                ) : item.isDepleted ? (
                                                  <span style={{ background: '#ecfdf5', color: '#065f46', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                                    ✓ Dùng hết trọn thùng (100%)
                                                  </span>
                                                ) : item.containerName && item.containerName !== 'Kệ lưu trữ chung' ? (
                                                  <span style={{ background: '#eff6ff', color: '#1e40af', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #bfdbfe' }}>
                                                    {item.note || `Lấy ${item.pickedQty}/${item.boxTotalQty || item.pickedQty}`}
                                                  </span>
                                                ) : (
                                                  <span style={{ background: '#f8fafc', color: '#475569', padding: '3px 8px', borderRadius: '4px', fontSize: '11px' }}>
                                                    {item.note || 'Lấy từ kệ lưu trữ'}
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                ) : (
                                  <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '8px 0' }}>
                                    Đợt này không yêu cầu phụ tùng thay thế.
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div style={{ fontSize: '13px', color: '#047857', fontStyle: 'italic' }}>
                            Không yêu cầu phụ tùng thay thế.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Hạng mục công việc & Lịch sử kiểm định */}
                    <div className="repair-section-box">
                      <h3 className="repair-section-title">
                        <Layers size={17} color="#7c3aed" /> Hạng mục công việc & Báo cáo kỹ thuật
                      </h3>

                      {details.details && details.details.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {details.details.map((d, i) => {
                            const isUnrepairableDetail = d.repairType?.toLowerCase().includes("không thể sửa");
                            const isCurrentActive = activeDetail && d.repairDetailId === activeDetail.repairDetailId;
                            const detailParts = (taskParts[details.repairOrderId] || []).filter(p => p.repairDetailId === d.repairDetailId);

                            return (
                              <div
                                key={d.repairDetailId}
                                style={{
                                  padding: '14px 16px',
                                  border: isUnrepairableDetail ? '1px solid #fecaca' : isCurrentActive ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                                  borderRadius: '8px',
                                  background: isUnrepairableDetail ? '#fff5f5' : isCurrentActive ? '#eff6ff' : '#f8fafc'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                  <strong style={{
                                    color: isUnrepairableDetail ? '#dc2626' : '#0f172a',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}>
                                    {isUnrepairableDetail && <AlertTriangle size={16} color="#dc2626" />}
                                    {i + 1}. {d.repairType || 'Báo cáo kiểm định'}
                                  </strong>
                                  {isCurrentActive ? (
                                    <span style={{ fontSize: '11px', color: '#1d4ed8', background: '#dbeafe', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      📌 Đợt hiện tại
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: '11px', color: '#047857', background: '#d1fae5', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      ✓ Lần trước (Đã nhận LK)
                                    </span>
                                  )}
                                </div>
                                <div style={{ color: '#475569', fontSize: '13px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                                  {d.description}
                                </div>

                                {detailParts.length > 0 && (
                                  <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                                      Linh kiện:
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {detailParts.map(p => {
                                        const pMats = (taskMaterials[details.repairOrderId] || []).filter(m => 
                                          (p.repairPartId && Number(m.repairPartId) === Number(p.repairPartId)) ||
                                          m.partName?.trim().toLowerCase() === p.partName?.trim().toLowerCase()
                                        );
                                        const hasReport = pMats.some(m => m.usedQuantity != null);
                                        const totalUsed = hasReport ? pMats.reduce((s, m) => s + (m.usedQuantity ?? 0), 0) : Number(p.quantity);
                                        const totalReturned = pMats.reduce((s, m) => s + (m.returnedQuantity || 0), 0);
                                        const totalAllocated = pMats.reduce((s, m) => s + (m.quantity || 0), 0) || Number(p.quantity);

                                        return (
                                          <span
                                            key={p.repairPartId || p.partName}
                                            style={{
                                              fontSize: '12px',
                                              padding: '3px 8px',
                                              borderRadius: '4px',
                                              background: '#fff',
                                              border: '1px solid #cbd5e1',
                                              color: '#1e293b'
                                            }}
                                          >
                                            <strong>{p.partName}</strong>:{" "}
                                            {hasReport ? (
                                              totalUsed === 0 ? (
                                                <span style={{ color: '#64748b', fontWeight: 'bold' }}>
                                                  0 cái (Đã hoàn dư {totalReturned || totalAllocated} cái)
                                                </span>
                                              ) : (
                                                <span style={{ color: '#047857', fontWeight: 'bold' }}>
                                                  {totalUsed} cái {totalReturned > 0 ? `(Hoàn ${totalReturned})` : ''}
                                                </span>
                                              )
                                            ) : (
                                              <span style={{ color: '#047857', fontWeight: 'bold' }}>{p.quantity} cái</span>
                                            )}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '13px' }}>
                          Chưa có hạng mục công việc hoặc báo cáo nào được ghi nhận.
                        </div>
                      )}
                    </div>

                  </div>
                </>
              ) : (
                <div className="repair-task-empty-state">
                  <Package size={52} />
                  <h3 style={{ margin: '0 0 6px', color: '#475569' }}>Chưa chọn nhiệm vụ</h3>
                  <p style={{ margin: 0, fontSize: '13px' }}>Chọn một nhiệm vụ ở danh sách bên trái để bắt đầu kiểm định hoặc xem chi tiết.</p>
                </div>
              )}
            </section>
          </div>

          {/* Modal Tạo Báo Cáo Kiểm Định */}
          {showReportModal && (
            <div className="repair-task-modal-backdrop" onMouseDown={() => setShowReportModal(false)}>
              <div className="repair-task-modal" onMouseDown={(e) => e.stopPropagation()}>
                <div className="repair-task-modal-header">
                  <h3>Tạo Báo Cáo Kiểm Định Nhạc Cụ #{selectedTaskId} {details?.serialNumber ? `(Serial: ${details.serialNumber})` : ''}</h3>
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    style={{ border: 0, background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="repair-task-modal-body">
                  {/* Lựa chọn kết luận kiểm định */}
                  <div className="repair-task-form-group">
                    <label style={{ marginBottom: '8px', display: 'block', fontWeight: 'bold' }}>
                      Kết luận kiểm định <span style={{ color: 'red' }}>*</span>
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: reportType === 'REPAIRABLE' ? '2px solid #10b981' : '1px solid #cbd5e1',
                        background: reportType === 'REPAIRABLE' ? '#f0fdf4' : '#fff',
                        cursor: 'pointer'
                      }}>
                        <input
                          type="radio"
                          name="reportType"
                          value="REPAIRABLE"
                          checked={reportType === 'REPAIRABLE'}
                          onChange={() => setReportType('REPAIRABLE')}
                        />
                        <div>
                          <strong style={{ color: '#047857', display: 'block', fontSize: '13px' }}>Có thể sửa chữa</strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>Cần linh kiện hoặc căn chỉnh kỹ thuật</span>
                        </div>
                      </label>
                      <label style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: reportType === 'UNREPAIRABLE' ? '2px solid #ef4444' : '1px solid #cbd5e1',
                        background: reportType === 'UNREPAIRABLE' ? '#fef2f2' : '#fff',
                        cursor: 'pointer'
                      }}>
                        <input
                          type="radio"
                          name="reportType"
                          value="UNREPAIRABLE"
                          checked={reportType === 'UNREPAIRABLE'}
                          onChange={() => setReportType('UNREPAIRABLE')}
                        />
                        <div>
                          <strong style={{ color: '#b91c1c', display: 'block', fontSize: '13px' }}>Không thể sửa chữa</strong>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>Hư hỏng nặng, đề xuất thanh lý</span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {reportType === 'UNREPAIRABLE' && (
                    <div style={{
                      background: '#fff1f2',
                      border: '1px solid #fecdd3',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      marginBottom: '16px',
                      display: 'flex',
                      gap: '10px',
                      alignItems: 'flex-start'
                    }}>
                      <AlertTriangle size={18} color="#e11d48" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div style={{ fontSize: '12px', color: '#9f1239', lineHeight: '1.5' }}>
                        <strong>Lưu ý:</strong> Báo cáo không thể sửa chữa sẽ được gửi tới <strong>Owner</strong> duyệt.
                        Khi Owner phê duyệt, đàn sẽ chuyển Condition sang <strong>"Không thể sửa chữa"</strong> và Status sang <strong>"Chờ thanh lý"</strong>.
                      </div>
                    </div>
                  )}

                  <div className="repair-task-form-group">
                    <label>
                      {reportType === 'UNREPAIRABLE' ? 'Chi tiết lý do không thể sửa chữa' : 'Nội dung báo cáo chi tiết'} <span style={{ color: 'red' }}>*</span>
                    </label>
                    <textarea
                      rows="4"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder={reportType === 'UNREPAIRABLE'
                        ? "Mô tả chi tiết nguyên nhân không thể khắc phục (nứt gãy khung gang, soundboard vỡ vụn, biến dạng kết cấu thùng đàn...)"
                        : "Mô tả cụ thể tình trạng phím đàn, âm thanh, búa đàn, vết trầy xước và các lỗi phát hiện..."}
                    />
                  </div>

                  {reportType === 'REPAIRABLE' && (
                    <div className="repair-task-form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Linh kiện cần thay thế (nếu có)</label>
                        <button
                          type="button"
                          onClick={handleAddReportPart}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: 0,
                            background: 'transparent',
                            color: '#7c3aed',
                            fontWeight: '700',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          <Plus size={15} /> Thêm linh kiện
                        </button>
                      </div>

                      {reportParts.length === 0 ? (
                        <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', padding: '10px 0' }}>
                          Không yêu cầu linh kiện thay thế (chỉ cần căn chỉnh hoặc xử lý kỹ thuật).
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                          {reportParts.map((p, idx) => (
                            <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <select
                                style={{ flex: 1 }}
                                value={p.sparePartId}
                                onChange={(e) => handleReportPartChange(idx, "sparePartId", e.target.value)}
                              >
                                <option value="">-- Chọn linh kiện thay thế --</option>
                                {sparePartsDb.map(sp => (
                                  <option key={sp.sparePartId} value={sp.sparePartId}>
                                    {sp.partName} (Tồn kho: {sp.stockQuantity})
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min="1"
                                value={p.quantity}
                                onChange={(e) => handleReportPartChange(idx, "quantity", e.target.value)}
                                style={{ width: '80px' }}
                                placeholder="Số lượng"
                              />
                              <button
                                type="button"
                                onClick={() => setReportParts(reportParts.filter((_, i) => i !== idx))}
                                style={{ border: 0, background: 'transparent', color: '#ef4444', cursor: 'pointer', padding: '6px' }}
                                title="Xóa"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="repair-task-modal-footer">
                  <button
                    type="button"
                    className="repair-task-btn secondary"
                    onClick={() => setShowReportModal(false)}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    className={`repair-task-btn ${reportType === 'UNREPAIRABLE' ? 'danger' : 'primary'}`}
                    onClick={submitReport}
                    disabled={submitting}
                    style={reportType === 'UNREPAIRABLE' ? { background: '#dc2626', borderColor: '#b91c1c', color: '#fff' } : {}}
                  >
                    {submitting
                      ? 'Đang gửi báo cáo...'
                      : reportType === 'UNREPAIRABLE'
                        ? 'Gửi Báo Cáo Không Thể Sửa Chữa'
                        : 'Gửi Báo Cáo Kiểm Định'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
