
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Plus,
  Users,
  Clock,
  CheckCircle2,
  Search,
  RefreshCw,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import "./InventoryTaskAssignment.css";

const TASK_KEY = "stocktakeTasks";
const REPORT_KEY = "stocktakeReports";

const sampleItems = [
  {
    id: "PIA-001",
    name: "Yamaha U1",
    location: "Kệ A-01",
    expectedQuantity: 3,
  },
  {
    id: "PIA-002",
    name: "Kawai K-300",
    location: "Kệ A-01",
    expectedQuantity: 2,
  },
  {
    id: "PIA-003",
    name: "Yamaha P-125",
    location: "Kệ A-02",
    expectedQuantity: 4,
  },
];

function readStorage(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function makeId() {
  return `ST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function InventoryTaskAssignment() {
  const [tasks, setTasks] = useState(() => readStorage(TASK_KEY));
  const [reports, setReports] = useState(() => readStorage(REPORT_KEY));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    title: "Kiểm kê đàn piano",
    staffName: "",
    location: "Kho A",
    shelf: "Kệ A-01",
    deadline: "",
    note: "",
  });

  useEffect(() => {
    const refresh = () => {
      setTasks(readStorage(TASK_KEY));
      setReports(readStorage(REPORT_KEY));
    };

    window.addEventListener("storage", refresh);
    window.addEventListener("stocktake-updated", refresh);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("stocktake-updated", refresh);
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

  const visibleTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch = [
        task.title,
        task.staffName,
        task.location,
        task.shelf,
      ].some((value) => String(value || "").toLowerCase().includes(keyword));

      const matchesStatus =
        statusFilter === "all" || task.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tasks, search, statusFilter]);

  const handleCreateTask = (event) => {
    event.preventDefault();

    if (!form.staffName.trim() || !form.deadline) {
      alert("Vui lòng nhập tên nhân viên và hạn hoàn thành.");
      return;
    }

    const task = {
      id: makeId(),
      title: form.title.trim() || "Kiểm kê đàn piano",
      staffName: form.staffName.trim(),
      location: form.location,
      shelf: form.shelf,
      deadline: form.deadline,
      note: form.note.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
      items: sampleItems.filter((item) => item.location === form.shelf),
    };

    // Nếu kệ được chọn chưa có đàn mẫu, vẫn tạo nhiệm vụ với danh sách rỗng.
    saveTasks([task, ...tasks]);
    setShowForm(false);
    setForm({
      title: "Kiểm kê đàn piano",
      staffName: "",
      location: "Kho A",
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
              <h1>Phân công kiểm kê</h1>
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
                <h2>Tạo nhiệm vụ mới</h2>
                <button
                  type="button"
                  className="stocktake-text-btn"
                  onClick={() => setShowForm(false)}
                >
                  Đóng
                </button>
              </div>

              <form onSubmit={handleCreateTask}>
                <div className="stocktake-form-grid">
                  <label className="stocktake-field stocktake-field-full">
                    Tên nhiệm vụ
                    <input
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Ví dụ: Kiểm kê đàn piano"
                    />
                  </label>

                  <label className="stocktake-field">
                    Nhân viên phụ trách *
                    <input
                      required
                      value={form.staffName}
                      onChange={(e) => setForm({ ...form, staffName: e.target.value })}
                      placeholder="Nhập tên nhân viên"
                    />
                  </label>

                  <label className="stocktake-field">
                    Kho
                    <select
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                    >
                      <option value="Kho A">Kho A</option>
                      <option value="Kho B">Kho B</option>
                      <option value="Kho C">Kho C</option>
                    </select>
                  </label>

                  <label className="stocktake-field">
                    Vị trí / kệ
                    <select
                      value={form.shelf}
                      onChange={(e) => setForm({ ...form, shelf: e.target.value })}
                    >
                      <option value="Kệ A-01">Kệ A-01</option>
                      <option value="Kệ A-02">Kệ A-02</option>
                      <option value="Kệ B-01">Kệ B-01</option>
                      <option value="Kệ C-01">Kệ C-01</option>
                    </select>
                  </label>

                  <label className="stocktake-field">
                    Hạn hoàn thành *
                    <input
                      required
                      type="date"
                      value={form.deadline}
                      onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    />
                  </label>

                  <label className="stocktake-field stocktake-field-full">
                    Ghi chú
                    <textarea
                      rows={3}
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })}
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
                onClick={() => {
                  setTasks(readStorage(TASK_KEY));
                  setReports(readStorage(REPORT_KEY));
                }}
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
                      <th>Hạn hoàn thành</th>
                      <th>Trạng thái</th>
                      <th>Báo cáo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTasks.map((task) => {
                      const report = reportByTask(task.id);

                      return (
                        <tr key={task.id}>
                          <td data-label="Nhiệm vụ">
                            <strong>{task.title}</strong>
                            <small>{task.id}</small>
                          </td>
                          <td data-label="Nhân viên">{task.staffName}</td>
                          <td data-label="Vị trí kho">
                            {task.location} · {task.shelf}
                          </td>
                          <td data-label="Hạn hoàn thành">
                            {task.deadline || "Chưa đặt"}
                          </td>
                          <td data-label="Trạng thái">
                            <span className={`stocktake-badge ${task.status}`}>
                              {statusLabel[task.status] || "Chờ thực hiện"}
                            </span>
                          </td>
                          <td data-label="Báo cáo">
                            {report ? (
                              <div className="stocktake-report-summary">
                                <strong>{report.resultLabel}</strong>
                                <small>
                                  {report.checkedCount}/{report.itemCount} mặt hàng đã kiểm
                                </small>
                                <small>{new Date(report.submittedAt).toLocaleString("vi-VN")}</small>
                              </div>
                            ) : (
                              <span className="stocktake-muted">Chưa gửi</span>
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
    </div>
  );
}
