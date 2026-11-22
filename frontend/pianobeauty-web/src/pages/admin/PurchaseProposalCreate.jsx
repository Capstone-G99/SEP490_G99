import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Plus, Send, Trash2, X, Package, Piano, Tag } from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import purchaseProposalService from "../../api/purchaseProposalService";
import sparePartService from "../../api/sparePartService";
import {
  brandService,
  instrumentModelService,
  instrumentTypeService,
  warehouseService,
} from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { AutocompleteField } from "./PurchaseProposalAutocompleteWorkflow";
import "./PersonnelManagement.css";
import "./PurchaseProposalManagement.css";
import "./SupplierBatchManagement.css";

const normalize = (value) => String(value || "").trim().toLocaleLowerCase("vi");
const emptyLine = () => ({
  localId: `${Date.now()}-${Math.random()}`,
  itemType: "instrument", // "instrument" | "sparePart"
  instrumentTypeId: null,
  instrumentTypeName: "",
  modelId: null,
  modelName: "",
  brandId: "",
  brandName: "",
  instrumentName: "",
  recommendedQuantity: "1",
  condition: "New",
  purchasePrice: "",
  note: "",
  // SparePart fields
  sparePartId: null,
  partCode: "",
  partName: "",
  category: "",
  unit: "Cái",
  packageQuantity: "1",
  quantityPerPackage: "1",
  isNewSparePart: false, // true nếu tạo LK mới
});

const emptySparePartLine = () => ({
  ...emptyLine(),
  itemType: "sparePart",
  packageQuantity: "1",
  quantityPerPackage: "1",
  recommendedQuantity: "1",
});

export default function PurchaseProposalCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [sparePartsLoading, setSparePartsLoading] = useState(false);
  const [title, setTitle] = useState(
    `Đề xuất mua hàng ${new Date().toLocaleDateString("vi-VN")}`
  );
  const [description, setDescription] = useState("");
  const [items, setItems] = useState([emptyLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  useEffect(() => {
    Promise.all([
      warehouseService.getAll(),
      instrumentTypeService.getAll(),
      instrumentModelService.getAll(),
      brandService.getAll(),
      sparePartService.getAll().catch(() => []),
    ])
      .then(([warehouseData, typeData, modelData, brandData, sparePartsData]) => {
        setWarehouses(warehouseData);
        if (warehouseData.length > 0) {
          const defaultWh = warehouseData.find(w => normalize(w.warehouseName) === normalize("PianoBeauty")) || warehouseData[0];
          setSelectedWarehouseId(String(defaultWh.warehouseId));
        }
        setTypes(typeData);
        setModels(modelData);
        setBrands(brandData);
        setSpareParts(Array.isArray(sparePartsData) ? sparePartsData : []);

        // Pre-fill từ SparePartTab: items đã có sparePartItems
        const state = location.state;
        if (state?.sparePartItems?.length) {
          const spLines = state.sparePartItems.map((sp) => {
            const pkgQty = String(sp.packageQuantity || 1);
            const qtyPerPkg = String(sp.quantityPerPackage || sp.recommendedQuantity || 1);
            const totalQty = String(sp.recommendedQuantity || (Number(pkgQty) * Number(qtyPerPkg)));
            return {
              localId: `${Date.now()}-${Math.random()}-sp`,
              itemType: "sparePart",
              sparePartId: sp.sparePartId || null,
              partCode: sp.partCode || "",
              partName: sp.partName || "",
              category: sp.category || "",
              unit: sp.unit || "Cái",
              packageQuantity: pkgQty,
              quantityPerPackage: qtyPerPkg,
              recommendedQuantity: totalQty,
              purchasePrice: String(sp.purchasePrice || ""),
              note: sp.note || "",
              isNewSparePart: false,
            };
          });
          setItems(spLines.length > 0 ? spLines : [emptyLine()]);
          // Update title if it's a default one
          if (state.source === "spare-parts-tab") {
            setTitle(`Đề xuất mua linh kiện ${new Date().toLocaleDateString("vi-VN")}`);
          }
        }
      })
      .catch((cause) =>
        setError(apiErrorMessage(cause, "Không thể tải dữ liệu danh mục."))
      );
  }, [location.state]);

  const patchLine = (localId, patch) =>
    setItems((current) =>
      current.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      )
    );

  const typeOptions = types.map((type) => ({
    id: type.instrumentTypeId,
    label: type.typeName,
    value: type,
  }));
  const brandOptions = brands.map((brand) => ({
    id: brand.brandId,
    label: brand.brandName,
    value: brand,
  }));
  const sparePartOptions = useMemo(
    () =>
      spareParts.map((sp) => ({
        id: sp.sparePartId,
        label: sp.partCode ? `${sp.partCode} — ${sp.partName}` : sp.partName,
        value: sp,
      })),
    [spareParts]
  );
  const totalQuantity = items.reduce(
    (sum, item) =>
      sum +
      (item.itemType === "sparePart"
        ? (Number(item.packageQuantity) || 1) * (Number(item.quantityPerPackage) || 1)
        : Number(item.recommendedQuantity || 0)),
    0
  );
  const instrumentCount = items.filter((it) => it.itemType === "instrument").length;
  const sparePartCount = items.filter((it) => it.itemType === "sparePart").length;
  const totalSparePartBoxes = items
    .filter((it) => it.itemType === "sparePart")
    .reduce((sum, it) => sum + (Number(it.packageQuantity) || 1), 0);
  const totalEstimatedCost = items.reduce((sum, item) => {
    const qty =
      item.itemType === "sparePart"
        ? (Number(item.packageQuantity) || 1) * (Number(item.quantityPerPackage) || 1)
        : Number(item.recommendedQuantity || 0);
    return sum + qty * (Number(item.purchasePrice) || 0);
  }, 0);

  const handleOpenConfirm = (event) => {
    event.preventDefault();

    const instrumentItems = items.filter((it) => it.itemType === "instrument");
    const sparePartItems = items.filter((it) => it.itemType === "sparePart");

    if (!items.length || (instrumentItems.length === 0 && sparePartItems.length === 0))
      return setError("Vui lòng thêm ít nhất 1 dòng sản phẩm hoặc linh kiện.");

    // Instrument validation
    if (instrumentItems.length > 0) {
      if (
        instrumentItems.some(
          (item) =>
            !item.instrumentTypeName.trim() ||
            !item.modelName.trim() ||
            Number(item.recommendedQuantity) <= 0
        )
      )
        return setError("Vui lòng nhập đầy đủ thông tin cho các dòng đàn.");
      if (instrumentItems.some((item) => !item.modelId && !item.brandName.trim()))
        return setError("Model mới cần nhập Hãng sản xuất.");
      if (
        instrumentItems.some(
          (item) => item.condition !== "New" && item.condition !== "Used"
        )
      )
        return setError("Tình trạng đàn phải là Đàn mới hoặc Đàn cũ.");
      if (
        instrumentItems.some(
          (item) =>
            item.purchasePrice === "" ||
            item.purchasePrice === null ||
            Number(item.purchasePrice) < 0 ||
            Number.isNaN(Number(item.purchasePrice))
        )
      )
        return setError("Vui lòng nhập giá nhập hợp lệ (≥ 0) cho các dòng đàn.");
    }

    // SparePart validation
    if (sparePartItems.length > 0) {
      if (
        sparePartItems.some(
          (item) =>
            !item.partName.trim() ||
            Number(item.packageQuantity) <= 0 ||
            Number(item.quantityPerPackage) <= 0 ||
            Number(item.recommendedQuantity) <= 0
        )
      )
        return setError("Vui lòng nhập tên, số thùng (≥ 1) và số lượng từng thùng (≥ 1) cho các dòng linh kiện.");
      if (
        sparePartItems.some(
          (item) =>
            item.purchasePrice === "" ||
            item.purchasePrice === null ||
            Number(item.purchasePrice) < 0 ||
            Number.isNaN(Number(item.purchasePrice))
        )
      )
        return setError("Vui lòng nhập đơn giá hợp lệ (≥ 0) cho các dòng linh kiện.");
    }

    setError("");
    setShowConfirmModal(true);
  };

  const handleConfirmSubmit = async () => {
    const targetWarehouseId = selectedWarehouseId || warehouses[0]?.warehouseId || 0;
    setSaving(true);
    setError("");
    try {
      const instrumentItems = items.filter((it) => it.itemType === "instrument");
      const sparePartItems = items.filter((it) => it.itemType === "sparePart");

      const created = await purchaseProposalService.create({
        warehouseId: Number(targetWarehouseId),
        title: title.trim(),
        description: description.trim() || null,
        items: instrumentItems.map((item) => ({
          instrumentTypeId: item.instrumentTypeId || null,
          instrumentTypeName: item.instrumentTypeName.trim(),
          modelId: item.modelId || null,
          modelName: item.modelName.trim(),
          brandId: item.brandId ? Number(item.brandId) : null,
          brandName: item.brandName.trim(),
          instrumentName:
            [item.brandName?.trim(), item.modelName?.trim()].filter(Boolean).join(" ") ||
            item.modelName.trim(),
          recommendedQuantity: Number(item.recommendedQuantity),
          condition: item.condition,
          purchasePrice: Number(item.purchasePrice || 0),
          note: item.note ? item.note.trim() : null,
        })),
        sparePartItems: sparePartItems.map((item) => {
          const pkg = Number(item.packageQuantity) || 1;
          const qpp = Number(item.quantityPerPackage) || 1;
          const total = pkg * qpp;
          return {
            sparePartId: item.sparePartId || null,
            partCode: item.partCode?.trim() || null,
            partName: item.partName.trim(),
            category: item.category?.trim() || null,
            unit: item.unit?.trim() || null,
            packageQuantity: pkg,
            quantityPerPackage: qpp,
            recommendedQuantity: total > 0 ? total : Number(item.recommendedQuantity || 1),
            purchasePrice: Number(item.purchasePrice || 0),
            note: item.note ? item.note.trim() : null,
          };
        }),
      });
      setShowConfirmModal(false);
      navigate("/supplier-batch-management?tab=proposals", {
        state: {
          successMessage: `Tạo đơn đề xuất mua hàng "${created.title || title}" thành công!`,
        },
      });
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo đơn đề xuất."));
      setShowConfirmModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <form
          className="sbm-container sbm-detail-page ppm-create-page"
          onSubmit={handleOpenConfirm}
        >
          {/* Header Section */}
          <div className="sbm-detail-page-header">
            <div>
              <button
                type="button"
                className="sbm-back-link back-action-button"
                onClick={() => navigate("/supplier-batch-management?tab=proposals")}
              >
                <ArrowLeft size={17} /> Quay lại
              </button>
              <div className="sbm-detail-page-title">
                <Send size={28} />
                <div>
                  <h1>Tạo đơn đề xuất mua hàng</h1>
                  <p>Tạo phiếu đề xuất thiết bị/đàn mới gửi cho Chủ doanh nghiệp phê duyệt.</p>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.8)",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "8px 16px",
                  textAlign: "right",
                }}
              >
                <span
                  style={{
                    fontSize: "11px",
                    color: "#64748b",
                    fontWeight: "600",
                    display: "block",
                  }}
                >
                  TỔNG SỐ LƯỢNG
                </span>
                <strong style={{ fontSize: "16px", color: "#7c3aed" }}>
                  {items.length} dòng ({totalQuantity} SL) · {instrumentCount} đàn · {sparePartCount} LK{sparePartCount > 0 ? ` (${totalSparePartBoxes} thùng)` : ""}
                </strong>
              </div>
            </div>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          {/* General Proposal Information */}
          <section className="sbm-detail-section">
            <h2 className="sbm-section-title" style={{ marginBottom: "16px" }}>
              Thông tin chung đơn đề xuất
            </h2>
            <div className="sbm-form-group">
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "600",
                  color: "#475569",
                  marginBottom: "6px",
                  display: "block",
                }}
              >
                Tiêu đề đơn đề xuất *
              </label>
              <input
                className="sbm-input"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Nhập tiêu đề đề xuất..."
              />
            </div>

            <div className="sbm-form-group" style={{ marginTop: "16px" }}>
              <label
                style={{
                  fontSize: "12px",
                  fontWeight: "600",
                  color: "#475569",
                  marginBottom: "6px",
                  display: "block",
                }}
              >
                Mô tả / Lý do đề xuất
              </label>
              <textarea
                className="sbm-input"
                rows="3"
                placeholder="Nhập lý do mua hàng, yêu cầu đặc biệt..."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                style={{ width: "100%", padding: "10px 14px" }}
              />
            </div>
          </section>

          {/* Proposal Items List */}
          <section className="sbm-detail-section">
            <div
              className="sbm-detail-section-heading"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
              }}
            >
              <div>
                <h2 className="sbm-section-title">Danh sách sản phẩm đề xuất</h2>
                <p
                  className="sbm-section-help"
                  style={{ margin: "2px 0 0", fontSize: "12px", color: "#64748b" }}
                >
                  Gõ để tìm dữ liệu có sẵn; dữ liệu mới sẽ được bổ sung vào danh mục khi duyệt.
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => setItems((current) => [...current, emptyLine()])}
                >
                  <Piano size={16} /> Thêm đàn
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary"
                  onClick={() => setItems((current) => [...current, emptySparePartLine()])}
                >
                  <Package size={16} /> Thêm linh kiện
                </button>
              </div>
            </div>

            <div className="ppm-create-lines" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {items.map((item, index) => {
                const modelOptions = models
                  .filter(
                    (model) =>
                      item.instrumentTypeId &&
                      Number(model.instrumentTypeId) ===
                        Number(item.instrumentTypeId)
                  )
                  .map((model) => ({
                    id: model.modelId,
                    label: model.modelName,
                    meta:
                      model.brand?.brandName ||
                      brands.find(
                        (brand) => Number(brand.brandId) === Number(model.brandId)
                      )?.brandName,
                    value: model,
                  }));

                return (
                  <div
                    key={item.localId}
                    style={{
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "14px",
                      padding: "18px 20px",
                      boxShadow: "0 2px 10px rgba(0, 0, 0, 0.03)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "16px",
                    }}
                  >
                    {/* Item Card Header */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderBottom: "1px solid #f1f5f9",
                        paddingBottom: "10px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span
                          style={{
                            background: item.itemType === "sparePart" ? "#dbeafe" : "#f3e8ff",
                            color: item.itemType === "sparePart" ? "#1d4ed8" : "#7c3aed",
                            fontWeight: "700",
                            padding: "4px 10px",
                            borderRadius: "8px",
                            fontSize: "12px",
                          }}
                        >
                          {item.itemType === "sparePart" ? "📦 Linh kiện" : "🎹 Đàn"} #{index + 1}
                        </span>
                        {item.itemType === "instrument" && (item.modelName || item.brandName) && (
                          <span style={{ color: "#334155", fontWeight: "600", fontSize: "13px" }}>
                            {[item.brandName, item.modelName].filter(Boolean).join(" ")}
                          </span>
                        )}
                        {item.itemType === "sparePart" && item.partName && (
                          <span style={{ color: "#334155", fontWeight: "600", fontSize: "13px" }}>
                            {item.partName}
                            {item.partCode ? ` (${item.partCode})` : ""}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={items.length === 1}
                        onClick={() =>
                          setItems((current) =>
                            current.filter((line) => line.localId !== item.localId)
                          )
                        }
                        style={{
                          color: items.length === 1 ? "#cbd5e1" : "#dc2626",
                          borderColor: items.length === 1 ? "#e2e8f0" : "#fca5a5",
                          background: items.length === 1 ? "#f8fafc" : "#fef2f2",
                          padding: "4px 10px",
                          fontSize: "12px",
                        }}
                      >
                        <Trash2 size={15} /> Xóa dòng
                      </button>
                    </div>

                    {/* SparePart fields - chỉ hiển thị khi itemType === "sparePart" */}
                    {item.itemType === "sparePart" && (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                          gap: "16px",
                          background: "#eff6ff",
                          padding: "14px 16px",
                          borderRadius: "10px",
                          border: "1px dashed #93c5fd",
                        }}
                      >
                        <AutocompleteField
                          label="Linh kiện *"
                          value={item.partName || ""}
                          options={sparePartOptions}
                          placeholder="Tìm theo mã hoặc tên linh kiện..."
                          required
                          onInput={(value) => {
                            // free-text mode: không tìm thấy thì cho phép tạo mới
                            const exact = sparePartOptions.find(
                              (opt) => opt.label === value || opt.value.partName === value || opt.value.partCode === value
                            );
                            if (exact) {
                              patchLine(item.localId, {
                                sparePartId: exact.id,
                                partCode: exact.value.partCode,
                                partName: exact.value.partName,
                                category: exact.value.category || "",
                                unit: exact.value.unit || "",
                                purchasePrice: String(exact.value.unitPrice || ""),
                                isNewSparePart: false,
                              });
                            } else {
                              patchLine(item.localId, {
                                sparePartId: null,
                                partName: value,
                                isNewSparePart: true,
                              });
                            }
                          }}
                          onSelect={(option) =>
                            patchLine(item.localId, {
                              sparePartId: option.id,
                              partCode: option.value.partCode,
                              partName: option.value.partName,
                              category: option.value.category || "",
                              unit: option.value.unit || "",
                              purchasePrice: String(option.value.unitPrice || ""),
                              isNewSparePart: false,
                            })
                          }
                        />
                        <div className="sbm-form-group">
                          <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: 6, display: "block" }}>
                            Mã linh kiện
                          </label>
                          <input
                            type="text"
                            className="sbm-input"
                            value={item.partCode}
                            placeholder="VD: LK-001"
                            onChange={(e) =>
                              patchLine(item.localId, { partCode: e.target.value, isNewSparePart: true })
                            }
                          />
                        </div>
                        <div className="sbm-form-group">
                          <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: 6, display: "block" }}>
                            Danh mục
                          </label>
                          <select
                            className="sbm-input"
                            value={item.category}
                            onChange={(e) => patchLine(item.localId, { category: e.target.value })}
                          >
                            <option value="">-- Chọn danh mục --</option>
                            <option value="Dây đàn">Dây đàn</option>
                            <option value="Phím">Phím</option>
                            <option value="Búa">Búa</option>
                            <option value="Bộ máy">Bộ máy</option>
                            <option value="Pedal">Pedal</option>
                            <option value="Felts">Felts</option>
                            <option value="Khác">Khác</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: 6, display: "block" }}>
                            Đơn vị tính *
                          </label>
                          <select
                            className="sbm-input"
                            value={item.unit}
                            onChange={(e) => patchLine(item.localId, { unit: e.target.value })}
                          >
                            <option value="">-- Chọn ĐV --</option>
                            <option value="Cái">Cái</option>
                            <option value="Bộ">Bộ</option>
                            <option value="Sợi">Sợi</option>
                            <option value="Mét">Mét</option>
                            <option value="Tấm">Tấm</option>
                            <option value="Kg">Kg</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Item Card Form Fields Grid (Top: 4, Bottom: 2) */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {item.itemType === "instrument" && (
                      <div style={{ display: "contents" }}>
                      {/* Top Row: 4 fields */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                          gap: "16px",
                        }}
                      >
                        <AutocompleteField
                          label="Loại đàn *"
                          value={item.instrumentTypeName}
                          options={typeOptions}
                          placeholder="VD: Upright Piano, Grand Piano..."
                          required
                          onInput={(value) => {
                            const exact = types.find(
                              (type) => normalize(type.typeName) === normalize(value)
                            );
                            patchLine(item.localId, {
                              instrumentTypeName: value,
                              instrumentTypeId: exact?.instrumentTypeId || null,
                              modelName: "",
                              modelId: null,
                              brandId: "",
                              brandName: "",
                            });
                          }}
                          onSelect={(option) =>
                            patchLine(item.localId, {
                              instrumentTypeName: option.label,
                              instrumentTypeId: option.id,
                              modelName: "",
                              modelId: null,
                              brandId: "",
                              brandName: "",
                            })
                          }
                        />

                        <AutocompleteField
                          label="Model *"
                          value={item.modelName}
                          options={modelOptions}
                          placeholder="VD: U3H, K300, ES120..."
                          required
                          onInput={(value) => {
                            const exact = modelOptions.find(
                              (option) => normalize(option.label) === normalize(value)
                            );
                            const brand = brands.find(
                              (entry) => Number(entry.brandId) === Number(exact?.value.brandId)
                            );
                            patchLine(item.localId, {
                              modelName: value,
                              modelId: exact?.id || null,
                              brandId: exact?.value.brandId || "",
                              brandName: brand?.brandName || "",
                            });
                          }}
                          onSelect={(option) => {
                            const brand = brands.find(
                              (entry) => Number(entry.brandId) === Number(option.value.brandId)
                            );
                            patchLine(item.localId, {
                              modelName: option.label,
                              modelId: option.id,
                              brandId: option.value.brandId,
                              brandName: brand?.brandName || option.meta || "",
                            });
                          }}
                        />

                        <AutocompleteField
                          label="Hãng sản xuất *"
                          value={item.brandName}
                          options={brandOptions}
                          placeholder="Nhập hoặc chọn Hãng"
                          required
                          disabled={Boolean(item.modelId)}
                          onInput={(value) => {
                            const exact = brands.find(
                              (brand) => normalize(brand.brandName) === normalize(value)
                            );
                            patchLine(item.localId, {
                              brandName: value,
                              brandId: exact?.brandId || "",
                            });
                          }}
                          onSelect={(option) =>
                            patchLine(item.localId, {
                              brandName: option.label,
                              brandId: option.id,
                            })
                          }
                        />
                      </div>
                      </div>
                      )}

                      {/* Bottom Row: fields dependent on itemType */}
                      {item.itemType === "sparePart" ? (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                            gap: "16px",
                            alignItems: "flex-end",
                          }}
                        >
                          <div className="sbm-form-group" style={{ gridColumn: "span 2" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Số thùng *
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              min="1"
                              style={{ height: "36px" }}
                              value={item.packageQuantity || "1"}
                              onChange={(event) => {
                                const pkg = event.target.value;
                                const qpp = item.quantityPerPackage || "1";
                                const total = Math.max(1, (Number(pkg) || 0) * (Number(qpp) || 0));
                                patchLine(item.localId, {
                                  packageQuantity: pkg,
                                  recommendedQuantity: String(total),
                                });
                              }}
                              required
                            />
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 2" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Số lượng / thùng *
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              min="1"
                              style={{ height: "36px" }}
                              value={item.quantityPerPackage || "1"}
                              onChange={(event) => {
                                const qpp = event.target.value;
                                const pkg = item.packageQuantity || "1";
                                const total = Math.max(1, (Number(pkg) || 0) * (Number(qpp) || 0));
                                patchLine(item.localId, {
                                  quantityPerPackage: qpp,
                                  recommendedQuantity: String(total),
                                });
                              }}
                              required
                            />
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 2" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Tổng số lượng
                            </label>
                            <div
                              style={{
                                height: "36px",
                                display: "flex",
                                alignItems: "center",
                                padding: "0 12px",
                                background: "#f1f5f9",
                                border: "1px solid #cbd5e1",
                                borderRadius: "8px",
                                fontWeight: "700",
                                color: "#0e7c66",
                                fontSize: "14px",
                                boxSizing: "border-box",
                              }}
                            >
                              {(Number(item.packageQuantity) || 1) * (Number(item.quantityPerPackage) || 1)} {item.unit || "Cái"}
                            </div>
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Giá nhập (VNĐ) *
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              min="0"
                              step="1000"
                              placeholder="Nhập giá nhập"
                              style={{ height: "36px" }}
                              value={item.purchasePrice}
                              onChange={(event) =>
                                patchLine(item.localId, {
                                  purchasePrice: event.target.value,
                                })
                              }
                              required
                            />
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Thành tiền dự kiến
                            </label>
                            <div
                              style={{
                                height: "36px",
                                display: "flex",
                                alignItems: "center",
                                padding: "0 12px",
                                background: "#ecfdf5",
                                border: "1px solid #a7f3d0",
                                borderRadius: "8px",
                                fontWeight: "700",
                                color: "#047857",
                                fontSize: "13px",
                                boxSizing: "border-box",
                              }}
                            >
                              {new Intl.NumberFormat("vi-VN").format(
                                ((Number(item.packageQuantity) || 1) * (Number(item.quantityPerPackage) || 1)) *
                                  (Number(item.purchasePrice) || 0)
                              )} đ
                            </div>
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 12" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Ghi chú sản phẩm
                            </label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="Ghi chú quy cách đóng gói, xuất xứ, bảo quản..."
                              style={{ height: "36px" }}
                              value={item.note}
                              onChange={(event) =>
                                patchLine(item.localId, { note: event.target.value })
                              }
                            />
                          </div>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                            gap: "16px",
                          }}
                        >
                          <div className="sbm-form-group" style={{ gridColumn: "span 2" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Số lượng đề xuất *
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              min="1"
                              style={{ height: "36px" }}
                              value={item.recommendedQuantity}
                              onChange={(event) =>
                                patchLine(item.localId, {
                                  recommendedQuantity: event.target.value,
                                })
                              }
                              required
                            />
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Tình trạng đàn *
                            </label>
                            <div
                              className="ppm-condition-toggle"
                              data-condition={item.condition}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0",
                                height: "36px",
                                width: "100%",
                                border: "1px solid #cbd5e1",
                                borderRadius: "8px",
                                padding: "3px",
                                background: "#f1f5f9",
                                boxSizing: "border-box",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  patchLine(item.localId, { condition: "New" })
                                }
                                style={{
                                  flex: 1,
                                  height: "100%",
                                  border: "none",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  fontSize: "13px",
                                  fontWeight: "600",
                                  transition: "all 0.2s ease",
                                  background:
                                    item.condition === "New" ? "#16a34a" : "transparent",
                                  color:
                                    item.condition === "New" ? "#ffffff" : "#64748b",
                                  boxShadow:
                                    item.condition === "New"
                                      ? "0 2px 4px rgba(22, 163, 74, 0.25)"
                                      : "none",
                                }}
                              >
                                Đàn mới
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  patchLine(item.localId, { condition: "Used" })
                                }
                                style={{
                                  flex: 1,
                                  height: "100%",
                                  border: "none",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  fontSize: "13px",
                                  fontWeight: "600",
                                  transition: "all 0.2s ease",
                                  background:
                                    item.condition === "Used" ? "#f59e0b" : "transparent",
                                  color:
                                    item.condition === "Used" ? "#ffffff" : "#64748b",
                                  boxShadow:
                                    item.condition === "Used"
                                      ? "0 2px 4px rgba(245, 158, 11, 0.25)"
                                      : "none",
                                }}
                              >
                                Đàn cũ
                              </button>
                            </div>
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Giá nhập (VNĐ) *
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              min="0"
                              step="1000"
                              placeholder="Nhập giá nhập"
                              style={{ height: "36px" }}
                              value={item.purchasePrice}
                              onChange={(event) =>
                                patchLine(item.localId, {
                                  purchasePrice: event.target.value,
                                })
                              }
                              required
                            />
                          </div>

                          <div className="sbm-form-group" style={{ gridColumn: "span 4" }}>
                            <label
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color: "#475569",
                                marginBottom: "6px",
                                display: "block",
                              }}
                            >
                              Ghi chú sản phẩm
                            </label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="Ghi chú màu sắc, tình trạng..."
                              style={{ height: "36px" }}
                              value={item.note}
                              onChange={(event) =>
                                patchLine(item.localId, { note: event.target.value })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Form Actions Footer */}
          <div
            className="sbm-page-actions"
            style={{
              display: "flex",
              justify: "flex-end",
              gap: "12px",
              marginTop: "24px",
            }}
          >
            <button
              type="button"
              className="sbm-btn sbm-btn-outline"
              onClick={() =>
                navigate("/supplier-batch-management?tab=proposals")
              }
            >
              Hủy bỏ
            </button>
            <button
              className="sbm-btn sbm-btn-primary"
              disabled={saving}
            >
              <Send size={17} />{" "}
              {saving ? "Đang gửi đề xuất..." : "Gửi đơn đề xuất"}
            </button>
          </div>
        </form>

        {showConfirmModal && (
          <div
            className="sbm-modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) {
                setShowConfirmModal(false);
              }
            }}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(15, 23, 42, 0.6)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "16px",
            }}
          >
            <div
              className="sbm-modal-container"
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-proposal-title"
              style={{
                width: "100%",
                maxWidth: "520px",
                background: "#ffffff",
                borderRadius: "16px",
                boxShadow:
                  "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                overflow: "hidden",
              }}
            >
              {/* Header */}
              <div
                style={{
                  padding: "18px 24px",
                  background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <AlertCircle size={22} style={{ color: "#fef08a" }} />
                  <h3
                    id="confirm-proposal-title"
                    style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#ffffff" }}
                  >
                    Xác nhận gửi đơn đề xuất
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !saving && setShowConfirmModal(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "rgba(255, 255, 255, 0.8)",
                    cursor: "pointer",
                    padding: "4px",
                    borderRadius: "6px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: "24px" }}>
                <p
                  style={{
                    margin: "0 0 16px",
                    fontSize: "14px",
                    lineHeight: "1.5",
                    color: "#334155",
                    fontWeight: "500",
                  }}
                >
                  Vui lòng kiểm tra kỹ thông tin đơn đề xuất trước khi gửi cho Chủ doanh nghiệp phê duyệt:
                </p>

                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "14px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748b" }}>Tiêu đề:</span>
                    <strong style={{ color: "#1e293b", maxWidth: "260px", textAlign: "right" }}>{title}</strong>
                  </div>
                  {instrumentCount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748b" }}>Nhạc cụ:</span>
                      <strong>{instrumentCount} dòng</strong>
                    </div>
                  )}
                  {sparePartCount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748b" }}>Linh kiện:</span>
                      <strong style={{ color: "#0e7c66" }}>
                        {sparePartCount} dòng ({totalSparePartBoxes} thùng)
                      </strong>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748b" }}>Tổng số lượng:</span>
                    <strong style={{ color: "#7c3aed" }}>{totalQuantity} sản phẩm</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed #cbd5e1", paddingTop: "8px", marginTop: "4px" }}>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Tổng tiền dự kiến:</span>
                    <strong style={{ color: "#059669", fontSize: "15px" }}>
                      {new Intl.NumberFormat("vi-VN").format(totalEstimatedCost)} đ
                    </strong>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div
                style={{
                  padding: "16px 24px",
                  background: "#f8fafc",
                  borderTop: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                }}
              >
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  disabled={saving}
                  onClick={() => setShowConfirmModal(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary"
                  disabled={saving}
                  onClick={handleConfirmSubmit}
                >
                  <Send size={16} />
                  {saving ? "Đang gửi..." : "Xác nhận gửi"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
