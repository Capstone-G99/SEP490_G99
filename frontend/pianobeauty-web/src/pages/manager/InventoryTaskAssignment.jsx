import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import "./InventoryTaskAssignment.css";

const TASK_KEY = "stocktakeTasks";
const REPORT_KEY = "stocktakeReports";

const STAFF_LIST = [
  { id: "staff-01", name: "Nguyễn Văn A" },
  { id: "staff-02", name: "Trần Văn B" },
  { id: "staff-03", name: "Lê Văn C" },
];

const INVENTORY = [
  { id: "PIA-001", name: "Yamaha U1", location: "Kệ A-01", expectedQuantity: 3 },
  { id: "PIA-002", name: "Kawai K-300", location: "Kệ A-01", expectedQuantity: 2 },
  { id: "PIA-003", name: "Yamaha P-125", location: "Kệ A-02", expectedQuantity: 4 },
  { id: "PIA-004", name: "Roland RP30", location: "Kệ A-02", expectedQuantity: 1 },
  { id: "PIA-005", name: "Casio PX-770", location: "Kệ B-01", expectedQuantity: 2 },
  { id: "PIA-006", name: "Kawai K-200", location: "Kệ B-01", expectedQuantity: 3 },
];

const LOCATIONS = [
  { warehouse: "Kho A", shelf: "Kệ A-01" },
  { warehouse: "Kho A", shelf: "Kệ A-02" },
  { warehouse: "Kho B", shelf: "Kệ B-01" },
];

function readStorage(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function initializeDemoCompletedTask() {
  const demoTaskId = "ST-DEMO-COMPLETED";
  const tasks = readStorage(TASK_KEY);
  const reports = readStorage(REPORT_KEY);

  if (!tasks.some((task) => task.id === demoTaskId)) {
    const items = INVENTORY.filter((item) => item.location === "Kệ A-01");
    const task = {
      id: demoTaskId,
      title: "Kiểm kê Kho A - Kệ A-01 (Demo)",
      staffId: STAFF_LIST[0].id,
      staffName: STAFF_LIST[0].name,
      location: "Kho A",
      shelf: "Kệ A-01",
      deadline: "2026-10-05",
      note: "Nhiệm vụ mẫu để xem báo cáo kiểm kê.",
      status: "completed",
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      items,
      itemCount: items.length,
    };

    tasks.unshift(task);
    localStorage.setItem(TASK_KEY, JSON.stringify(tasks));
  }

  if (!reports.some((report) => report.taskId === demoTaskId)) {
    const items = INVENTORY
      .filter((item) => item.location === "Kệ A-01")
      .map((item, index) => {
        const actualQuantity = index === 0
          ? item.expectedQuantity - 1
          : item.expectedQuantity;

        return {
          id: item.id,
          name: item.name,
          location: item.location,
          expectedQuantity: item.expectedQuantity,
          actualQuantity,
          difference: actualQuantity - item.expectedQuantity,
          condition: "good",
          note: "",
        };
      });

    reports.unshift({
      id: "RP-DEMO-COMPLETED",
      taskId: demoTaskId,
      taskTitle: "Kiểm kê Kho A - Kệ A-01 (Demo)",
      staffName: STAFF_LIST[0].name,
      location: "Kho A",
      shelf: "Kệ A-01",
      submittedAt: new Date().toISOString(),
      checkedCount: items.length,
      itemCount: items.length,
      note: "Báo cáo mẫu có một mặt hàng thiếu để minh họa phần chênh lệch.",
      items,
    });
    localStorage.setItem(REPORT_KEY, JSON.stringify(reports));
  }
}

function makeId(prefix = "ST") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function resultClass(result = "") {
  const value = result.toLowerCase();
  if (value.includes("thiếu")) return "shortage";
  if (value.includes("thừa")) return "surplus";
  if (value.includes("hư")) return "damaged";
  if (value.includes("mất")) return "lost";
  return "matched";
}

function getReportResult(report) {
  if (!report?.items?.length) return "Số lượng khớp";
  const shortage = report.items.some((item) => Number(item.difference) < 0);
  const surplus = report.items.some((item) => Number(item.difference) > 0);
  const damaged = report.items.some((item) => item.condition === "damaged");
  const lost = report.items.some((item) => item.condition === "lost");

  if (lost) return "Có đàn bị mất";
  if (damaged) return "Có đàn bị hư hỏng";
  if (shortage && surplus) return "Có thiếu và thừa";
  if (shortage) return "Có đàn bị thiếu";
  if (surplus) return "Có đàn bị thừa";
  return "Số lượng khớp";
}

export default function InventoryTaskAssignment() {
  const [tasks, setTasks] = useState(() => readStorage(TASK_KEY));
  const [reports, setReports] = useState(() => readStorage(REPORT_KEY));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const [form, setForm] = useState({
    staffId: "",
    warehouse: "Kho A",
    shelf: "Kệ A-01",
    deadline: "",
    note: "",
  });

  const refresh = () => {
    setTasks(readStorage(TASK_KEY));
    setReports(readStorage(REPORT_KEY));
  };

  useEffect(() => {
    initializeDemoCompletedTask();
    refresh();

    const handleUpdate = () => refresh();
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("stocktake-updated", handleUpdate);
    return () => {
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("stocktake-updated", handleUpdate);
    };
  }, []);

  const saveTasks = (next) => {
    setTasks(next);
    localStorage.setItem(TASK_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("stocktake-updated"));
  };

  const stats = useMemo(() => ({
    total: tasks.length,
    pending: tasks.filter((t) => t.status === "pending").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    completed: tasks.filter((t) => t.status === "completed").length,
  }), [tasks]);

  const resultStats = useMemo(() => {
    return {
      matched: reports.filter((r) => getReportResult(r) === "Số lượng khớp").length,
      discrepancy: reports.filter((r) => getReportResult(r) !== "Số lượng khớp").length,
    };
  }, [reports]);

  const visibleTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return tasks.filter((task) => {
      const report = reports.find((item) => item.taskId === task.id);
      const result = report ? getReportResult(report) : "";

      const matchesSearch = [
        task.id,
        task.staffName,
        task.location,
        task.shelf,
      ].some((value) => String(value || "").toLowerCase().includes(keyword));

      const matchesStatus =
        statusFilter === "all" || task.status === statusFilter;

      const matchesResult =
        resultFilter === "all" ||
        (resultFilter === "matched" && result === "Số lượng khớp") ||
        (resultFilter === "discrepancy" && result && result !== "Số lượng khớp");

      return matchesSearch && matchesStatus && matchesResult;
    });
  }, [tasks, reports, search, statusFilter, resultFilter]);

  const selectedItems = useMemo(
    () => INVENTORY.filter((item) => item.location === form.shelf),
    [form.shelf]
  );

  const handleLocationChange = (shelf) => {
    const location = LOCATIONS.find((item) => item.shelf === shelf);
    setForm((current) => ({
      ...current,
      shelf,
      warehouse: location?.warehouse || current.warehouse,
    }));
  };

  const handleCreateTask = (event) => {
    event.preventDefault();

    if (!form.staffId || !form.deadline || !form.shelf) {
      alert("Vui lòng chọn nhân viên, vị trí và hạn hoàn thành.");
      return;
    }

    const staff = STAFF_LIST.find((item) => item.id === form.staffId);
    const items = selectedItems.map((item) => ({
      ...item,
      expectedQuantity: Number(item.expectedQuantity),
    }));

    const task = {
      id: makeId(),
      title: `Kiểm kê ${form.warehouse} - ${form.shelf}`,
      staffId: staff.id,
      staffName: staff.name,
      location: form.warehouse,
      shelf: form.shelf,
      deadline: form.deadline,
      note: form.note.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      items,
      itemCount: items.length,
    };

    saveTasks([task, ...tasks]);
    setShowForm(false);
    setForm({
      staffId: "",
      warehouse: "Kho A",
      shelf: "Kệ A-01",
      deadline: "",
      note: "",
    });
  };

  const reportByTask = (taskId) =>
    reports.find((report) => report.taskId === taskId);

  const statusLabel = {
    pending: "Chờ thực hiện",
    in_progress: "Đang kiểm kê",
    completed: "Đã hoàn thành",
  };

  return (
    <div className="personnel-layout">
      <Sidebar />

      <main className="personnel-main">
        <Header />

        <div className="personnel-content stocktake-manager">
          <div className="stocktake-heading">
            <div>
              <p className="stocktake-eyebrow">QUẢN LÝ KHO</p>
              <h1>Kiểm kê kho</h1>
              <p className="stocktake-subtitle">
                Giao nhiệm vụ kiểm kê và theo dõi kết quả từ nhân viên.
              </p>
            </div>

            <button
              type="button"
              className="stocktake-primary-btn"
              onClick={() => setShowForm((value) => !value)}
            >
              <Plus size={18} />
              Giao nhiệm vụ
            </button>
          </div>

          <div className="stocktake-stat-grid">
            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><ClipboardList /></span>
              <div>
                <p>Tổng nhiệm vụ</p>
                <strong>{stats.total}</strong>
              </div>
            </div>

            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><Clock /></span>
              <div>
                <p>Chờ thực hiện</p>
                <strong>{stats.pending}</strong>
              </div>
            </div>

            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><Users /></span>
              <div>
                <p>Đang kiểm kê</p>
                <strong>{stats.inProgress}</strong>
              </div>
            </div>

            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><CheckCircle2 /></span>
              <div>
                <p>Hoàn thành</p>
                <strong>{stats.completed}</strong>
              </div>
            </div>
          </div>

          {showForm && (
            <section className="stocktake-panel">
              <div className="stocktake-panel-heading">
                <div>
                  <h2>Giao nhiệm vụ kiểm kê</h2>
                  <p>Chọn nhân viên và vị trí. Danh sách đàn sẽ được lưu cùng nhiệm vụ.</p>
                </div>
                <button
                  type="button"
                  className="stocktake-icon-btn"
                  onClick={() => setShowForm(false)}
                  aria-label="Đóng"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateTask}>
                <div className="stocktake-form-grid">
                  <label className="stocktake-field">
                    <span>Nhân viên phụ trách *</span>
                    <select
                      required
                      value={form.staffId}
                      onChange={(e) =>
                        setForm({ ...form, staffId: e.target.value })
                      }
                    >
                      <option value="">Chọn nhân viên</option>
                      {STAFF_LIST.map((staff) => (
                        <option key={staff.id} value={staff.id}>
                          {staff.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="stocktake-field">
                    <span>Kho *</span>
                    <select
                      value={form.warehouse}
                      onChange={(e) => {
                        const warehouse = e.target.value;
                        const firstLocation = LOCATIONS.find(
                          (item) => item.warehouse === warehouse
                        );
                        setForm({
                          ...form,
                          warehouse,
                          shelf: firstLocation?.shelf || "",
                        });
                      }}
                    >
                      <option>Kho A</option>
                      <option>Kho B</option>
                    </select>
                  </label>

                  <label className="stocktake-field">
                    <span>Vị trí / kệ *</span>
                    <select
                      required
                      value={form.shelf}
                      onChange={(e) => handleLocationChange(e.target.value)}
                    >
                      {LOCATIONS.filter(
                        (item) => item.warehouse === form.warehouse
                      ).map((item) => (
                        <option key={item.shelf} value={item.shelf}>
                          {item.shelf}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="stocktake-field">
                    <span>Hạn hoàn thành *</span>
                    <input
                      required
                      type="date"
                      value={form.deadline}
                      onChange={(e) =>
                        setForm({ ...form, deadline: e.target.value })
                      }
                    />
                  </label>

                  <div className="stocktake-field stocktake-field-full">
                    <span>Danh sách cần kiểm kê</span>
                    <div className="stocktake-preview">
                      <div className="stocktake-preview-header">
                        <span><MapPin size={15} /> {form.warehouse} · {form.shelf}</span>
                        <strong>{selectedItems.length} mặt hàng</strong>
                      </div>

                      {selectedItems.length === 0 ? (
                        <div className="stocktake-empty-inline">
                          Không có mặt hàng tại vị trí này.
                        </div>
                      ) : (
                        <div className="stocktake-preview-list">
                          {selectedItems.map((item) => (
                            <div key={item.id} className="stocktake-preview-row">
                              <strong>{item.id}</strong>
                              <span>{item.name}</span>
                              <span>SL hệ thống: <b>{item.expectedQuantity}</b></span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <label className="stocktake-field stocktake-field-full">
                    <span>Ghi chú</span>
                    <textarea
                      rows={3}
                      value={form.note}
                      onChange={(e) =>
                        setForm({ ...form, note: e.target.value })
                      }
                      placeholder="Hướng dẫn hoặc lưu ý khi kiểm kê..."
                    />
                  </label>
                </div>

                <div className="stocktake-form-actions">
                  <button
                    type="button"
                    className="stocktake-secondary-btn"
                    onClick={() => setShowForm(false)}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="stocktake-primary-btn">
                    <Plus size={17} />
                    Xác nhận giao việc
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="stocktake-panel">
            <div className="stocktake-panel-heading stocktake-list-heading">
              <div>
                <h2>Danh sách nhiệm vụ</h2>
                <p>Theo dõi tiến độ và xem báo cáo kiểm kê.</p>
              </div>
              <button
                type="button"
                className="stocktake-icon-btn"
                title="Tải lại dữ liệu"
                onClick={refresh}
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="stocktake-toolbar">
              <div className="stocktake-search">
                <Search size={18} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm nhân viên, kho, vị trí..."
                />
              </div>

              <select
                className="stocktake-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Lọc theo trạng thái"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ thực hiện</option>
                <option value="in_progress">Đang kiểm kê</option>
                <option value="completed">Đã hoàn thành</option>
              </select>

              <select
                className="stocktake-filter"
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value)}
                aria-label="Lọc theo kết quả"
              >
                <option value="all">Tất cả kết quả</option>
                <option value="matched">Số lượng khớp</option>
                <option value="discrepancy">Có chênh lệch</option>
              </select>
            </div>

            <div className="stocktake-result-strip">
              <span><PackageCheck size={16} /> Đã có báo cáo: <b>{reports.length}</b></span>
              <span><AlertTriangle size={16} /> Có chênh lệch: <b>{resultStats.discrepancy}</b></span>
              <span><CheckCircle2 size={16} /> Khớp: <b>{resultStats.matched}</b></span>
            </div>

            {visibleTasks.length === 0 ? (
              <div className="stocktake-empty">
                <ClipboardList size={36} />
                <strong>Chưa có nhiệm vụ phù hợp</strong>
                <span>Hãy giao nhiệm vụ mới hoặc thay đổi bộ lọc.</span>
              </div>
            ) : (
              <div className="stocktake-table-wrap">
                <table className="stocktake-table">
                  <thead>
                    <tr>
                      <th>Nhiệm vụ</th>
                      <th>Nhân viên</th>
                      <th>Vị trí kho</th>
                      <th>Mặt hàng</th>
                      <th>Hạn hoàn thành</th>
                      <th>Trạng thái</th>
                      <th>Kết quả</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleTasks.map((task) => {
                      const report = reportByTask(task.id);
                      const result = report ? getReportResult(report) : "";

                      return (
                        <tr key={task.id}>
                          <td data-label="Nhiệm vụ">
                            <strong>{task.title}</strong>
                            <small>{task.id}</small>
                          </td>

                          <td data-label="Nhân viên">{task.staffName}</td>

                          <td data-label="Vị trí kho">
                            <span>{task.location}</span>
                            <small>{task.shelf}</small>
                          </td>

                          <td data-label="Mặt hàng">
                            {task.itemCount || task.items?.length || 0}
                          </td>

                          <td data-label="Hạn hoàn thành">
                            {formatDate(task.deadline)}
                          </td>

                          <td data-label="Trạng thái">
                            <span className={`stocktake-badge ${task.status}`}>
                              {statusLabel[task.status] || "Chờ thực hiện"}
                            </span>
                          </td>

                          <td data-label="Kết quả">
                            {report ? (
                              <span className={`stocktake-result-badge ${resultClass(result)}`}>
                                {result}
                              </span>
                            ) : (
                              <span className="stocktake-muted">Chưa có</span>
                            )}
                          </td>

                          <td data-label="Thao tác">
                            {report ? (
                              <button
                                type="button"
                                className="stocktake-view-btn"
                                onClick={() => setSelectedReport(report)}
                              >
                                <Eye size={15} />
                                Xem report
                              </button>
                            ) : (
                              <span className="stocktake-muted">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <Footer />
      </main>

      {selectedReport && (
        <div
          className="stocktake-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedReport(null);
          }}
        >
          <section className="stocktake-report-modal">
            <div className="stocktake-report-modal-header">
              <div>
                <p className="stocktake-eyebrow">INSPECTION REPORT</p>
                <h2>Chi tiết báo cáo kiểm kê</h2>
                <p>
                  {selectedReport.id} · {formatDate(selectedReport.submittedAt)}
                </p>
              </div>
              <button
                type="button"
                className="stocktake-icon-btn"
                onClick={() => setSelectedReport(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="stocktake-report-info-grid">
              <div><span>Nhân viên</span><strong>{selectedReport.staffName}</strong></div>
              <div><span>Vị trí</span><strong>{selectedReport.location} · {selectedReport.shelf}</strong></div>
              <div><span>Kết quả</span><strong>{getReportResult(selectedReport)}</strong></div>
              <div><span>Đã kiểm</span><strong>{selectedReport.checkedCount}/{selectedReport.itemCount}</strong></div>
            </div>

            <div className="stocktake-table-wrap stocktake-report-table-wrap">
              <table className="stocktake-table stocktake-report-table">
                <thead>
                  <tr>
                    <th>Mã đàn</th>
                    <th>Tên đàn</th>
                    <th>Hệ thống</th>
                    <th>Thực tế</th>
                    <th>Chênh lệch</th>
                    <th>Tình trạng</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedReport.items || []).map((item) => (
                    <tr key={item.id}>
                      <td data-label="Mã đàn"><strong>{item.id}</strong></td>
                      <td data-label="Tên đàn">{item.name}</td>
                      <td data-label="Hệ thống">{item.expectedQuantity}</td>
                      <td data-label="Thực tế">{item.actualQuantity}</td>
                      <td data-label="Chênh lệch">
                        <span className={Number(item.difference) === 0 ? "difference-zero" : Number(item.difference) < 0 ? "difference-negative" : "difference-positive"}>
                          {Number(item.difference) > 0 ? `+${item.difference}` : item.difference}
                        </span>
                      </td>
                      <td data-label="Tình trạng">
                        {item.condition === "damaged" ? "Hư hỏng" : item.condition === "lost" ? "Mất" : "Tốt"}
                      </td>
                      <td data-label="Ghi chú">{item.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedReport.note && (
              <div className="stocktake-report-note">
                <strong>Ghi chú của nhân viên:</strong>
                <p>{selectedReport.note}</p>
              </div>
            )}

            <div className="stocktake-modal-footer">
              <button
                type="button"
                className="stocktake-secondary-btn"
                onClick={() => setSelectedReport(null)}
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
