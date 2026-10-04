
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Send,
  RefreshCw,
  PackageCheck,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import "./InventoryStocktake.css";

const TASK_KEY = "stocktakeTasks";
const REPORT_KEY = "stocktakeReports";

const defaultItems = [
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
];

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("stocktake-updated"));
}

function makeId() {
  return `RP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function InventoryStocktake() {
  const [tasks, setTasks] = useState(() => readStorage(TASK_KEY));
  const [reports, setReports] = useState(() => readStorage(REPORT_KEY));
  const [staffName, setStaffName] = useState(
    () => localStorage.getItem("stocktakeStaffName") || ""
  );
  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [actualQuantities, setActualQuantities] = useState({});
  const [conditions, setConditions] = useState({});
  const [itemNotes, setItemNotes] = useState({});
  const [generalNote, setGeneralNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const refreshData = () => {
    setTasks(readStorage(TASK_KEY));
    setReports(readStorage(REPORT_KEY));
  };

  useEffect(() => {
    const refresh = () => refreshData();

    window.addEventListener("storage", refresh);
    window.addEventListener("stocktake-updated", refresh);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("stocktake-updated", refresh);
    };
  }, []);

  const normalizedName = staffName.trim().toLowerCase();

  const myTasks = useMemo(() => {
    if (!normalizedName) return [];

    return tasks.filter(
      (task) => String(task.staffName || "").trim().toLowerCase() === normalizedName
    );
  }, [tasks, normalizedName]);

  const visibleTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return myTasks.filter((task) =>
      [task.title, task.location, task.shelf, task.id].some(
        (value) => String(value || "").toLowerCase().includes(keyword)
      )
    );
  }, [myTasks, search]);

  const selectedTask = myTasks.find((task) => task.id === selectedTaskId);
  const selectedReport = reports.find(
    (report) => report.taskId === selectedTaskId
  );

  const items =
    selectedTask?.items?.length > 0 ? selectedTask.items : defaultItems;

  const completedCount = myTasks.filter(
    (task) => task.status === "completed"
  ).length;

  const pendingCount = myTasks.filter(
    (task) => task.status === "pending"
  ).length;

  const inProgressCount = myTasks.filter(
    (task) => task.status === "in_progress"
  ).length;

  const differences = items.reduce((count, item) => {
    const actual = actualQuantities[item.id];
    if (actual === "" || actual === undefined || actual === null) return count;
    return count + (Number(actual) !== Number(item.expectedQuantity) ? 1 : 0);
  }, 0);

  const handleStaffNameChange = (value) => {
    setStaffName(value);
    localStorage.setItem("stocktakeStaffName", value);
    setSelectedTaskId("");
  };

  const handleSelectTask = (task) => {
    setSelectedTaskId(task.id);
    setActualQuantities({});
    setConditions({});
    setItemNotes({});
    setGeneralNote("");

    if (task.status === "pending") {
      const nextTasks = tasks.map((item) =>
        item.id === task.id ? { ...item, status: "in_progress" } : item
      );
      saveStorage(TASK_KEY, nextTasks);
      setTasks(nextTasks);
    }
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();

    if (!selectedTask) return;

    if (items.length === 0) {
      alert("Nhiệm vụ này chưa có danh sách đàn để kiểm kê.");
      return;
    }

    const missingCount = items.filter(
      (item) =>
        actualQuantities[item.id] === "" ||
        actualQuantities[item.id] === undefined ||
        actualQuantities[item.id] === null ||
        Number(actualQuantities[item.id]) < 0
    ).length;

    if (missingCount > 0) {
      alert("Vui lòng nhập số lượng thực tế hợp lệ cho tất cả đàn.");
      return;
    }

    const confirmed = window.confirm(
      "Bạn có chắc muốn gửi báo cáo kiểm kê cho nhiệm vụ này không?"
    );

    if (!confirmed) return;

    setIsSubmitting(true);

    const reportItems = items.map((item) => {
      const actual = Number(actualQuantities[item.id]);
      const expected = Number(item.expectedQuantity);
      const difference = actual - expected;

      return {
        itemId: item.id,
        name: item.name,
        location: item.location || selectedTask.shelf,
        expectedQuantity: expected,
        actualQuantity: actual,
        difference,
        condition: conditions[item.id] || "good",
        note: itemNotes[item.id] || "",
      };
    });

    const hasShortage = reportItems.some((item) => item.difference < 0);
    const hasSurplus = reportItems.some((item) => item.difference > 0);

    let resultLabel = "Số lượng khớp";
    if (hasShortage && hasSurplus) {
      resultLabel = "Có thiếu và thừa";
    } else if (hasShortage) {
      resultLabel = "Có đàn bị thiếu";
    } else if (hasSurplus) {
      resultLabel = "Có đàn bị thừa";
    }

    const report = {
      id: makeId(),
      taskId: selectedTask.id,
      taskTitle: selectedTask.title,
      staffName: selectedTask.staffName,
      location: selectedTask.location,
      shelf: selectedTask.shelf,
      submittedAt: new Date().toISOString(),
      resultLabel,
      checkedCount: reportItems.length,
      itemCount: items.length,
      note: generalNote.trim(),
      items: reportItems,
    };

    const oldReports = readStorage(REPORT_KEY);
    const nextReports = [
      ...oldReports.filter((item) => item.taskId !== selectedTask.id),
      report,
    ];

    const nextTasks = readStorage(TASK_KEY).map((task) =>
      task.id === selectedTask.id
        ? { ...task, status: "completed", completedAt: new Date().toISOString() }
        : task
    );

    saveStorage(REPORT_KEY, nextReports);
    saveStorage(TASK_KEY, nextTasks);

    setReports(nextReports);
    setTasks(nextTasks);
    setIsSubmitting(false);

    alert("Đã gửi báo cáo kiểm kê thành công.");
  };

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

        <div className="personnel-content stocktake-staff">
          <div className="stocktake-heading">
            <div>
              <p className="stocktake-eyebrow">NGHIỆP VỤ KHO</p>
              <h1>Kiểm kê đàn piano</h1>
              <p className="stocktake-subtitle">
                Kiểm tra số lượng thực tế và gửi báo cáo cho quản lý.
              </p>
            </div>

            <button
              type="button"
              className="stocktake-secondary-btn"
              onClick={refreshData}
            >
              <RefreshCw size={17} />
              Làm mới
            </button>
          </div>

          <section className="stocktake-panel stocktake-identity">
            <label className="stocktake-field">
              <span>Tên nhân viên được giao nhiệm vụ</span>
              <input
                value={staffName}
                onChange={(e) => handleStaffNameChange(e.target.value)}
                placeholder="Nhập đúng tên Manager đã giao"
              />
            </label>
            <p>
              Danh sách bên dưới chỉ hiển thị nhiệm vụ được giao cho tên nhân
              viên này.
            </p>
          </section>

          <div className="stocktake-stat-grid">
            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><ClipboardCheck /></span>
              <div>
                <p>Tổng nhiệm vụ</p>
                <strong>{myTasks.length}</strong>
              </div>
            </div>
            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><Clock /></span>
              <div>
                <p>Chờ thực hiện</p>
                <strong>{pendingCount}</strong>
              </div>
            </div>
            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><AlertTriangle /></span>
              <div>
                <p>Đang kiểm kê</p>
                <strong>{inProgressCount}</strong>
              </div>
            </div>
            <div className="stocktake-stat-card">
              <span className="stocktake-stat-icon"><CheckCircle2 /></span>
              <div>
                <p>Hoàn thành</p>
                <strong>{completedCount}</strong>
              </div>
            </div>
          </div>

          <section className="stocktake-panel">
            <div className="stocktake-panel-heading">
              <div>
                <h2>Nhiệm vụ được giao</h2>
                <p>Chọn một nhiệm vụ để bắt đầu kiểm kê.</p>
              </div>
            </div>

            <div className="stocktake-search stocktake-staff-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên nhiệm vụ hoặc vị trí..."
              />
            </div>

            {!normalizedName ? (
              <div className="stocktake-empty">
                <ClipboardCheck size={36} />
                <strong>Vui lòng nhập tên nhân viên</strong>
                <span>Nhập tên trùng khớp với người nhận nhiệm vụ.</span>
              </div>
            ) : visibleTasks.length === 0 ? (
              <div className="stocktake-empty">
                <ClipboardCheck size={36} />
                <strong>Chưa có nhiệm vụ được giao</strong>
                <span>Kiểm tra lại tên nhân viên hoặc liên hệ quản lý.</span>
              </div>
            ) : (
              <div className="stocktake-task-grid">
                {visibleTasks.map((task) => {
                  const report = reports.find((item) => item.taskId === task.id);
                  const isSelected = selectedTaskId === task.id;

                  return (
                    <button
                      type="button"
                      key={task.id}
                      className={`stocktake-task-card ${isSelected ? "selected" : ""}`}
                      onClick={() => handleSelectTask(task)}
                    >
                      <div className="stocktake-task-card-top">
                        <span className="stocktake-task-icon"><PackageCheck /></span>
                        <span className={`stocktake-badge ${task.status}`}>
                          {statusLabel[task.status] || "Chờ thực hiện"}
                        </span>
                      </div>
                      <h3>{task.title}</h3>
                      <p className="stocktake-task-location">
                        {task.location} · {task.shelf}
                      </p>
                      <div className="stocktake-task-meta">
                        <span>Hạn: {task.deadline || "Chưa đặt"}</span>
                        <span>{task.items?.length || defaultItems.length} mặt hàng</span>
                      </div>
                      {report && (
                        <p className="stocktake-task-result">
                          Báo cáo: {report.resultLabel}
                        </p>
                      )}
                      <span className="stocktake-task-action">
                        {isSelected ? "Đang xem nhiệm vụ" : "Mở nhiệm vụ"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {selectedTask && (
            <section className="stocktake-panel">
              <div className="stocktake-panel-heading stocktake-detail-heading">
                <div>
                  <p className="stocktake-eyebrow">CHI TIẾT NHIỆM VỤ</p>
                  <h2>{selectedTask.title}</h2>
                  <p>
                    {selectedTask.location} · {selectedTask.shelf}
                    {" · "}Hạn: {selectedTask.deadline || "Chưa đặt"}
                  </p>
                </div>
                <span className={`stocktake-badge ${selectedTask.status}`}>
                  {statusLabel[selectedTask.status] || "Chờ thực hiện"}
                </span>
              </div>

              {selectedTask.note && (
                <div className="stocktake-task-note">
                  <strong>Ghi chú của quản lý:</strong> {selectedTask.note}
                </div>
              )}

              {selectedReport ? (
                <div className="stocktake-existing-report">
                  <CheckCircle2 size={23} />
                  <div>
                    <strong>Bạn đã gửi báo cáo cho nhiệm vụ này.</strong>
                    <p>Kết quả: {selectedReport.resultLabel}</p>
                    <p>
                      Thời gian gửi:{" "}
                      {new Date(selectedReport.submittedAt).toLocaleString("vi-VN")}
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitReport}>
                  <div className="stocktake-mobile-hint">
                    Nhập số lượng thực tế sau khi kiểm tra từng đàn. Chênh lệch
                    được tính tự động.
                  </div>

                  <div className="stocktake-table-wrap">
                    <table className="stocktake-table stocktake-item-table">
                      <thead>
                        <tr>
                          <th>Mã đàn</th>
                          <th>Tên đàn</th>
                          <th>Số lượng hệ thống</th>
                          <th>Số lượng thực tế *</th>
                          <th>Tình trạng</th>
                          <th>Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => {
                          const actual = actualQuantities[item.id];
                          const hasValue = actual !== undefined && actual !== "";
                          const difference = hasValue
                            ? Number(actual) - Number(item.expectedQuantity)
                            : null;

                          return (
                            <tr key={item.id}>
                              <td data-label="Mã đàn">{item.id}</td>
                              <td data-label="Tên đàn">
                                <strong>{item.name}</strong>
                                <small>{item.location || selectedTask.shelf}</small>
                              </td>
                              <td data-label="Số lượng hệ thống">
                                {item.expectedQuantity}
                              </td>
                              <td data-label="Số lượng thực tế">
                                <input
                                  className="stocktake-quantity-input"
                                  type="number"
                                  min="0"
                                  step="1"
                                  required
                                  value={actual ?? ""}
                                  onChange={(e) =>
                                    setActualQuantities({
                                      ...actualQuantities,
                                      [item.id]: e.target.value,
                                    })
                                  }
                                  aria-label={`Số lượng thực tế của ${item.name}`}
                                />
                                {difference !== null && (
                                  <small
                                    className={
                                      difference === 0
                                        ? "stocktake-diff-match"
                                        : "stocktake-diff-error"
                                    }
                                  >
                                    {difference > 0 ? `+${difference}` : difference}
                                    {" "}
                                    {difference === 0 ? "(Khớp)" : "(Chênh lệch)"}
                                  </small>
                                )}
                              </td>
                              <td data-label="Tình trạng">
                                <select
                                  className="stocktake-item-select"
                                  value={conditions[item.id] || "good"}
                                  onChange={(e) =>
                                    setConditions({
                                      ...conditions,
                                      [item.id]: e.target.value,
                                    })
                                  }
                                  aria-label={`Tình trạng ${item.name}`}
                                >
                                  <option value="good">Tốt</option>
                                  <option value="minor_damage">Hư hỏng nhẹ</option>
                                  <option value="damaged">Hư hỏng</option>
                                  <option value="missing">Không tìm thấy</option>
                                </select>
                              </td>
                              <td data-label="Ghi chú">
                                <input
                                  className="stocktake-item-note"
                                  value={itemNotes[item.id] || ""}
                                  onChange={(e) =>
                                    setItemNotes({
                                      ...itemNotes,
                                      [item.id]: e.target.value,
                                    })
                                  }
                                  placeholder="Ghi chú..."
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="stocktake-live-summary">
                    <div>
                      <span>Mặt hàng cần kiểm</span>
                      <strong>{items.length}</strong>
                    </div>
                    <div>
                      <span>Mặt hàng đã nhập</span>
                      <strong>
                        {items.filter(
                          (item) =>
                            actualQuantities[item.id] !== undefined &&
                            actualQuantities[item.id] !== ""
                        ).length}
                        /{items.length}
                      </strong>
                    </div>
                    <div>
                      <span>Mặt hàng chênh lệch</span>
                      <strong className={differences > 0 ? "has-difference" : ""}>
                        {differences}
                      </strong>
                    </div>
                  </div>

                  <label className="stocktake-field stocktake-general-note">
                    Nhận xét chung
                    <textarea
                      rows={3}
                      value={generalNote}
                      onChange={(e) => setGeneralNote(e.target.value)}
                      placeholder="Ghi chú tình hình kiểm kê, vị trí khó tìm, đàn hư hỏng..."
                    />
                  </label>

                  <div className="stocktake-submit-row">
                    <p>
                      Hãy kiểm tra lại số lượng trước khi gửi. Báo cáo đã gửi
                      sẽ được hiển thị trên trang Manager.
                    </p>
                    <button
                      type="submit"
                      className="stocktake-primary-btn"
                      disabled={isSubmitting}
                    >
                      <Send size={17} />
                      {isSubmitting ? "Đang gửi..." : "Gửi báo cáo kiểm kê"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>

        <Footer />
      </main>
    </div>
  );
}
