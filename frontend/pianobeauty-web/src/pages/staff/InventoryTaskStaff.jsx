  import { useEffect, useMemo, useState } from "react";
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
  } from "lucide-react";

  import Sidebar from "../../components/sidebar/Sidebar.jsx";
  import { Header } from "../../components/header/Header.jsx";
  import { Footer } from "../../components/footer/Footer.jsx";
  import "./InventoryTaskStaff.css";

  const TASK_KEY = "stocktakeTasks";
  const REPORT_KEY = "stocktakeReports";

  // DEMO UI: dùng để kiểm tra giao diện Staff trước khi nối API.
  const DEMO_STAFF = "Nguyễn Văn A";

  const DEMO_TASKS = [
    {
      id: "ST-DEMO-001",
      title: "Kiểm kê đàn piano - Khu vực A",
      staffName: DEMO_STAFF,
      location: "Kho A",
      shelf: "Kệ A-01",
      deadline: "06/10/2026",
      status: "pending",
      note: "Kiểm kê toàn bộ đàn piano tại Khu vực A - Kệ A-01.",
      items: [
        { id: "PIA-001", name: "Yamaha U1", location: "Kệ A-01", expectedQuantity: 3 },
        { id: "PIA-002", name: "Kawai K-300", location: "Kệ A-01", expectedQuantity: 2 },
        { id: "PIA-003", name: "Yamaha YUS1", location: "Kệ A-01", expectedQuantity: 1 },
        { id: "PIA-004", name: "Kawai K-500", location: "Kệ A-01", expectedQuantity: 2 },
        { id: "PIA-005", name: "Pearl River UP118", location: "Kệ A-01", expectedQuantity: 1 },
      ],
    },
    {
      id: "ST-DEMO-002",
      title: "Kiểm kê đàn piano - Khu vực B",
      staffName: DEMO_STAFF,
      location: "Kho B",
      shelf: "Kệ B-02",
      deadline: "07/10/2026",
      status: "pending",
      note: "Kiểm kê khu vực B, chú ý tình trạng bên ngoài của từng đàn.",
      items: [
        { id: "PIA-006", name: "Yamaha U3", location: "Kệ B-02", expectedQuantity: 2 },
        { id: "PIA-007", name: "Kawai K-200", location: "Kệ B-02", expectedQuantity: 3 },
        { id: "PIA-008", name: "Roland RP102", location: "Kệ B-02", expectedQuantity: 1 },
        { id: "PIA-009", name: "Casio AP-470", location: "Kệ B-02", expectedQuantity: 2 },
      ],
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

  function saveStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("stocktake-updated"));
  }

  function makeId() {
    return `RP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function getInitialTasks() {
    const stored = readStorage(TASK_KEY, []);
    if (stored.length > 0) return stored;

    localStorage.setItem(TASK_KEY, JSON.stringify(DEMO_TASKS));
    return DEMO_TASKS;
  }

  export default function InventoryTaskStaff() {
    const [tasks, setTasks] = useState(getInitialTasks);
    const [reports, setReports] = useState(() => readStorage(REPORT_KEY));
    const [search, setSearch] = useState("");
    const [selectedTaskId, setSelectedTaskId] = useState("ST-DEMO-001");
    const [actualQuantities, setActualQuantities] = useState({});
    const [conditions, setConditions] = useState({});
    const [itemNotes, setItemNotes] = useState({});
    const [generalNote, setGeneralNote] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const refreshData = () => {
      const stored = readStorage(TASK_KEY, []);
      setTasks(stored.length ? stored : DEMO_TASKS);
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

    const myTasks = useMemo(
      () =>
        tasks.filter(
          (task) =>
            String(task.staffName || "").trim().toLowerCase() ===
            DEMO_STAFF.toLowerCase()
        ),
      [tasks]
    );

    const visibleTasks = useMemo(() => {
      const keyword = search.trim().toLowerCase();

      if (!keyword) return myTasks;

      return myTasks.filter((task) =>
        [task.title, task.location, task.shelf, task.id].some((value) =>
          String(value || "").toLowerCase().includes(keyword)
        )
      );
    }, [myTasks, search]);

    const selectedTask =
      myTasks.find((task) => task.id === selectedTaskId) || myTasks[0];

    const selectedReport = reports.find(
      (report) => report.taskId === selectedTask?.id
    );

    const items = selectedTask?.items || [];

    const completedCount = myTasks.filter(
      (task) => task.status === "completed"
    ).length;

    const pendingCount = myTasks.filter(
      (task) => task.status === "pending"
    ).length;

    const inProgressCount = myTasks.filter(
      (task) => task.status === "in_progress"
    ).length;

    const enteredCount = items.filter(
      (item) =>
        actualQuantities[item.id] !== undefined &&
        actualQuantities[item.id] !== ""
    ).length;

    const differences = items.reduce((count, item) => {
      const actual = actualQuantities[item.id];

      if (actual === undefined || actual === "") return count;

      return (
        count + (Number(actual) !== Number(item.expectedQuantity) ? 1 : 0)
      );
    }, 0);

    const selectTask = (task) => {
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

      if (!selectedTask || !items.length) return;

      const invalid = items.some(
        (item) =>
          actualQuantities[item.id] === undefined ||
          actualQuantities[item.id] === "" ||
          Number(actualQuantities[item.id]) < 0
      );

      if (invalid) {
        alert("Vui lòng nhập số lượng thực tế cho tất cả đàn.");
        return;
      }

      if (!window.confirm("Bạn có chắc muốn gửi báo cáo kiểm kê?")) return;

      setIsSubmitting(true);

      const reportItems = items.map((item) => {
        const expected = Number(item.expectedQuantity);
        const actual = Number(actualQuantities[item.id]);

        return {
          itemId: item.id,
          name: item.name,
          location: item.location,
          expectedQuantity: expected,
          actualQuantity: actual,
          difference: actual - expected,
          condition: conditions[item.id] || "good",
          note: itemNotes[item.id] || "",
        };
      });

      const hasShortage = reportItems.some((item) => item.difference < 0);
      const hasSurplus = reportItems.some((item) => item.difference > 0);

      let resultLabel = "Số lượng khớp";
      if (hasShortage && hasSurplus) resultLabel = "Có thiếu và thừa";
      else if (hasShortage) resultLabel = "Có đàn bị thiếu";
      else if (hasSurplus) resultLabel = "Có đàn bị thừa";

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

      const nextReports = [
        ...readStorage(REPORT_KEY).filter(
          (item) => item.taskId !== selectedTask.id
        ),
        report,
      ];

      const nextTasks = readStorage(TASK_KEY, DEMO_TASKS).map((task) =>
        task.id === selectedTask.id
          ? {
              ...task,
              status: "completed",
              completedAt: new Date().toISOString(),
            }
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
                  Xin chào <strong>{DEMO_STAFF}</strong>. Đây là các nhiệm vụ
                  kiểm kê Manager đã giao cho bạn.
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
            <div className="stocktake-stat-grid">
              <div className="stocktake-stat-card">
                <span className="stocktake-stat-icon">
                  <ClipboardCheck />
                </span>
                <div>
                  <p>Tổng nhiệm vụ</p>
                  <strong>{myTasks.length}</strong>
                </div>
              </div>

              <div className="stocktake-stat-card">
                <span className="stocktake-stat-icon">
                  <Clock3 />
                </span>
                <div>
                  <p>Chờ thực hiện</p>
                  <strong>{pendingCount}</strong>
                </div>
              </div>

              <div className="stocktake-stat-card">
                <span className="stocktake-stat-icon">
                  <AlertTriangle />
                </span>
                <div>
                  <p>Đang kiểm kê</p>
                  <strong>{inProgressCount}</strong>
                </div>
              </div>

              <div className="stocktake-stat-card">
                <span className="stocktake-stat-icon">
                  <CheckCircle2 />
                </span>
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
                  <p>Chọn khu vực để xem danh sách đàn cần kiểm kê.</p>
                </div>
              </div>

              <div className="stocktake-search">
                <Search size={18} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm nhiệm vụ, kho hoặc kệ..."
                />
              </div>

              <div className="stocktake-task-grid">
                {visibleTasks.map((task) => {
                  const report = reports.find(
                    (item) => item.taskId === task.id
                  );
                  const selected = selectedTask?.id === task.id;

                  return (
                    <button
                      type="button"
                      key={task.id}
                      className={`stocktake-task-card ${
                        selected ? "selected" : ""
                      }`}
                      onClick={() => selectTask(task)}
                    >
                      <div className="stocktake-task-card-top">
                        <span className="stocktake-task-icon">
                          <PackageCheck />
                        </span>
                        <span
                          className={`stocktake-badge ${task.status}`}
                        >
                          {statusLabel[task.status]}
                        </span>
                      </div>

                      <h3>{task.title}</h3>

                      <p className="stocktake-task-location">
                        <MapPin size={14} />
                        {task.location} · {task.shelf}
                      </p>

                      <div className="stocktake-task-meta">
                        <span>
                          <CalendarDays size={13} />
                          Hạn: {task.deadline}
                        </span>
                        <span>{task.items?.length || 0} loại đàn</span>
                      </div>

                      {report && (
                        <p className="stocktake-task-result">
                          Báo cáo: {report.resultLabel}
                        </p>
                      )}

                      <span className="stocktake-task-action">
                        {selected
                          ? "Đang xem danh sách đàn"
                          : "Xem danh sách đàn →"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {selectedTask && (
              <section className="stocktake-panel stocktake-detail-panel">
                <div className="stocktake-detail-header">
                  <div>
                    <p className="stocktake-eyebrow">KHU VỰC ĐƯỢC GIAO</p>
                    <h2>{selectedTask.title}</h2>

                    <div className="location-summary">
                      <span>
                        <Warehouse size={16} />
                        {selectedTask.location}
                      </span>
                      <span>
                        <MapPin size={16} />
                        {selectedTask.shelf}
                      </span>
                      <span>
                        <CalendarDays size={16} />
                        Hạn {selectedTask.deadline}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`stocktake-badge ${selectedTask.status}`}
                  >
                    {statusLabel[selectedTask.status]}
                  </span>
                </div>

                {selectedTask.note && (
                  <div className="stocktake-task-note">
                    <strong>Ghi chú của Manager:</strong>{" "}
                    {selectedTask.note}
                  </div>
                )}

                {selectedReport ? (
                  <div className="stocktake-existing-report">
                    <CheckCircle2 size={24} />
                    <div>
                      <strong>Bạn đã hoàn thành nhiệm vụ này.</strong>
                      <p>Kết quả: {selectedReport.resultLabel}</p>
                      <p>
                        Thời gian gửi:{" "}
                        {new Date(
                          selectedReport.submittedAt
                        ).toLocaleString("vi-VN")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReport}>
                    <div className="stocktake-list-header">
                      <div>
                        <h3>Danh sách đàn trong khu vực</h3>
                        <p>
                          Kiểm tra từng đàn và nhập số lượng thực tế.
                        </p>
                      </div>

                      <span className="inventory-count">
                        {items.length} loại đàn
                      </span>
                    </div>

                    <div className="stocktake-table-wrap">
                      <table className="stocktake-table">
                        <thead>
                          <tr>
                            <th>Mã đàn</th>
                            <th>Tên đàn</th>
                            <th>Vị trí</th>
                            <th>SL hệ thống</th>
                            <th>SL thực tế *</th>
                            <th>Tình trạng</th>
                            <th>Ghi chú</th>
                          </tr>
                        </thead>

                        <tbody>
                          {items.map((item) => {
                            const actual = actualQuantities[item.id];
                            const hasValue =
                              actual !== undefined && actual !== "";
                            const difference = hasValue
                              ? Number(actual) -
                                Number(item.expectedQuantity)
                              : null;

                            return (
                              <tr key={item.id}>
                                <td data-label="Mã đàn">
                                  <strong>{item.id}</strong>
                                </td>

                                <td data-label="Tên đàn">
                                  <strong>{item.name}</strong>
                                </td>

                                <td data-label="Vị trí">
                                  <span className="table-location">
                                    <MapPin size={13} />
                                    {item.location}
                                  </span>
                                </td>

                                <td data-label="SL hệ thống">
                                  <strong className="system-quantity">
                                    {item.expectedQuantity}
                                  </strong>
                                </td>

                                <td data-label="SL thực tế">
                                  <input
                                    className="stocktake-quantity-input"
                                    type="number"
                                    min="0"
                                    step="1"
                                    required
                                    value={actual ?? ""}
                                    onChange={(event) =>
                                      setActualQuantities({
                                        ...actualQuantities,
                                        [item.id]: event.target.value,
                                      })
                                    }
                                  />

                                  {difference !== null && (
                                    <small
                                      className={
                                        difference === 0
                                          ? "stocktake-diff-match"
                                          : "stocktake-diff-error"
                                      }
                                    >
                                      {difference > 0
                                        ? `+${difference}`
                                        : difference}{" "}
                                      {difference === 0
                                        ? "· Khớp"
                                        : "· Chênh lệch"}
                                    </small>
                                  )}
                                </td>

                                <td data-label="Tình trạng">
                                  <select
                                    className="stocktake-item-select"
                                    value={conditions[item.id] || "good"}
                                    onChange={(event) =>
                                      setConditions({
                                        ...conditions,
                                        [item.id]: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="good">Tốt</option>
                                    <option value="minor_damage">
                                      Hư hỏng nhẹ
                                    </option>
                                    <option value="damaged">
                                      Hư hỏng
                                    </option>
                                    <option value="missing">
                                      Không tìm thấy
                                    </option>
                                  </select>
                                </td>

                                <td data-label="Ghi chú">
                                  <input
                                    className="stocktake-item-note"
                                    value={itemNotes[item.id] || ""}
                                    onChange={(event) =>
                                      setItemNotes({
                                        ...itemNotes,
                                        [item.id]: event.target.value,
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
                        <span>Tổng loại đàn</span>
                        <strong>{items.length}</strong>
                      </div>

                      <div>
                        <span>Đã nhập số lượng</span>
                        <strong>
                          {enteredCount}/{items.length}
                        </strong>
                      </div>

                      <div>
                        <span>Đang chênh lệch</span>
                        <strong
                          className={differences > 0 ? "has-difference" : ""}
                        >
                          {differences}
                        </strong>
                      </div>
                    </div>

                    <label className="stocktake-field stocktake-general-note">
                      Nhận xét chung
                      <textarea
                        rows={3}
                        value={generalNote}
                        onChange={(event) =>
                          setGeneralNote(event.target.value)
                        }
                        placeholder="Ghi chú tình hình kiểm kê..."
                      />
                    </label>

                    <div className="stocktake-submit-row">
                      <p>
                        Kiểm tra đủ số lượng trước khi gửi. Báo cáo được tạo
                        dù số lượng khớp, thiếu hoặc thừa.
                      </p>

                      <button
                        type="submit"
                        className="stocktake-primary-btn"
                        disabled={isSubmitting}
                      >
                        <Send size={17} />
                        {isSubmitting
                          ? "Đang gửi..."
                          : "Gửi báo cáo kiểm kê"}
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
