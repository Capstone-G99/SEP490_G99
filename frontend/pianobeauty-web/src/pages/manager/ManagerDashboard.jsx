import { useEffect, useMemo, useState } from "react";
import dashboardService from "../../api/dashboardService";
import { apiErrorMessage } from "../../api/apiError";
import {
  Package,
  Wrench,
  ClipboardCheck,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Warehouse,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";

import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";

import "./ManagerDashboard.css";

/* =========================
   INVENTORY DATA
========================= */



/* =========================
   STOCKTAKE TASKS
========================= */

const stocktakeTasks = [];

/* =========================
   RECENT ACTIVITIES
========================= */

const activities = [];

/* =========================
   STATUS MAP
========================= */

const statusMap = {
  good: {
    label: "Tốt",
    className: "good",
  },
  repair: {
    label: "Đang sửa",
    className: "repair",
  },
  damaged: {
    label: "Hư hỏng",
    className: "damaged",
  },
};

/* =========================
   TASK STATUS MAP
========================= */

const taskStatusMap = {
  pending: {
    label: "Chờ thực hiện",
    className: "pending",
  },
  in_progress: {
    label: "Đang kiểm kê",
    className: "in_progress",
  },
  completed: {
    label: "Hoàn thành",
    className: "completed",
  },
};

/* =========================
   COMPONENT
========================= */

export default function ManagerDashboard() {
  const [inventoryData, setInventoryData] = useState([]);
  const [error, setError] = useState("");
  const loadData = async () => {
    setError("");
    try {
      const overview = await dashboardService.getOverview();
      setInventoryData(overview.instruments.map((item) => {
        const model = overview.models.find((entry) => entry.modelId === item.modelId);
        const brand = overview.brands.find((entry) => entry.brandId === model?.brandId);
        const type = overview.types.find((entry) => entry.instrumentTypeId === item.instrumentTypeId);
        return {
          id: item.inventoryNumber,
          name: [brand?.brandName, model?.modelName].filter(Boolean).join(" ") || item.inventoryNumber,
          category: type?.typeName || "-",
          warehouse: overview.warehouses.find((entry) => entry.warehouseId === item.warehouseId)?.warehouseName || "-",
          shelf: overview.locations.find((entry) => entry.locationId === item.locationId)?.locationCode || "-",
          status: item.status === "Out-for-repair" ? "repair" : item.condition === "Damaged" ? "damaged" : "good",
          quantity: 1,
        };
      }));
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
  };
  useEffect(() => { loadData(); }, []);
  const stats = useMemo(() => {
    const total = inventoryData.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    const repair = inventoryData
      .filter((item) => item.status === "repair")
      .reduce((sum, item) => sum + item.quantity, 0);

    const damaged = inventoryData
      .filter((item) => item.status === "damaged")
      .reduce((sum, item) => sum + item.quantity, 0);

    const stocktake = stocktakeTasks.filter(
      (task) => task.status === "in_progress"
    ).length;

    return {
      total,
      repair,
      damaged,
      stocktake,
    };
  }, [inventoryData]);

  const warehouseCapacity = "—";

  const warehousePercentage = 0;

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Header />

        <div className="dashboard-content">
          {error && <p className="login-error" role="alert">{error}</p>}

          {/* =========================
              PAGE HEADER
          ========================= */}

          <div className="dashboard-heading">
            <div>
              <p className="dashboard-eyebrow">
                QUẢN LÝ KHO
              </p>

              <h1>Manager Dashboard</h1>

              <p className="dashboard-subtitle">
                Tổng quan hoạt động và tình trạng kho đàn piano.
              </p>
            </div>

            <div className="dashboard-heading-actions">
              <button className="dashboard-refresh-btn" onClick={loadData}>
                <RefreshCw size={16} />
                Làm mới
              </button>

              <button className="dashboard-primary-btn">
                <ArrowUpRight size={17} />
                Xuất báo cáo
              </button>
            </div>
          </div>

          {/* =========================
              STAT CARDS
          ========================= */}

          <section className="dashboard-stat-grid">

            {/* TOTAL */}
            <div className="dashboard-stat-card">
              <div className="dashboard-stat-icon brown">
                <Package size={19} />
              </div>

              <div className="dashboard-stat-content">
                <span>Tổng số đàn</span>

                <strong>{stats.total}</strong>

                <small className="positive">
                  <TrendingUp size={13} />
                  +8.2% so với tháng trước
                </small>
              </div>
            </div>

            {/* REPAIR */}
            <div className="dashboard-stat-card">
              <div className="dashboard-stat-icon orange">
                <Wrench size={19} />
              </div>

              <div className="dashboard-stat-content">
                <span>Đang sửa chữa</span>

                <strong>{stats.repair}</strong>

                <small>
                  <Clock3 size={13} />
                  Đang xử lý
                </small>
              </div>
            </div>

            {/* STOCKTAKE */}
            <div className="dashboard-stat-card">
              <div className="dashboard-stat-icon blue">
                <ClipboardCheck size={19} />
              </div>

              <div className="dashboard-stat-content">
                <span>Đang kiểm kê</span>

                <strong>{stats.stocktake}</strong>

                <small>
                  <ClipboardCheck size={13} />
                  Nhiệm vụ đang thực hiện
                </small>
              </div>
            </div>

            {/* DAMAGED */}
            <div className="dashboard-stat-card">
              <div className="dashboard-stat-icon red">
                <AlertTriangle size={19} />
              </div>

              <div className="dashboard-stat-content">
                <span>Cần xử lý</span>

                <strong>{stats.damaged}</strong>

                <small className="negative">
                  <TrendingDown size={13} />
                  Cần kiểm tra
                </small>
              </div>
            </div>

          </section>

          {/* =========================
              MAIN OVERVIEW
          ========================= */}

          <section className="dashboard-main-grid">

            {/* =========================
                SINGLE WAREHOUSE
            ========================= */}

            <div className="dashboard-panel inventory-overview">

              <div className="dashboard-panel-header">
                <div>
                  <h2>Tổng quan tồn kho</h2>

                  <p>
                    Tình trạng và sức chứa kho đàn piano.
                  </p>
                </div>

                <button className="dashboard-panel-link">
                  Xem chi tiết
                  <ArrowUpRight size={15} />
                </button>
              </div>

              <div className="warehouse-list">

                <div className="warehouse-item">

                  <div className="warehouse-item-info">

                    <span className="warehouse-icon">
                      <Warehouse size={17} />
                    </span>

                    <div>
                      <strong>
                        Kho Piano Hà Nội
                      </strong>

                      <small>
                        Kho đàn chính
                      </small>
                    </div>

                  </div>

                  <div className="warehouse-progress">

                    <div className="warehouse-progress-top">
                      <span>
                        {stats.total} / {warehouseCapacity} đàn
                      </span>

                      <strong>
                        —
                      </strong>
                    </div>

                    <div className="progress-track">

                      <div
                        className="progress-value"
                        style={{
                          width: `${warehousePercentage}%`,
                        }}
                      />

                    </div>

                  </div>

                </div>

              </div>

              {/* TOTAL CAPACITY */}

              <div className="inventory-total">

                <div>
                  <span>
                    Tổng công suất kho
                  </span>

                  <strong>
                    {stats.total} / {warehouseCapacity} đàn
                  </strong>
                </div>

                <span className="inventory-total-badge">
                  Chưa có dữ liệu sức chứa
                </span>

              </div>

            </div>

            {/* =========================
                STATUS
            ========================= */}

            <div className="dashboard-panel status-overview">

              <div className="dashboard-panel-header">

                <div>
                  <h2>Trạng thái đàn</h2>

                  <p>
                    Tình trạng hiện tại của kho.
                  </p>
                </div>

              </div>

              <div className="status-chart">

                <div className="status-circle">

                  <div>
                    <strong>68%</strong>
                    <span>Tốt</span>
                  </div>

                </div>

                <div className="status-legend">

                  <div>
                    <span className="legend-dot good" />
                    <span>Tốt</span>
                    <strong>68%</strong>
                  </div>

                  <div>
                    <span className="legend-dot repair" />
                    <span>Đang sửa</span>
                    <strong>18%</strong>
                  </div>

                  <div>
                    <span className="legend-dot damaged" />
                    <span>Hư hỏng</span>
                    <strong>9%</strong>
                  </div>

                  <div>
                    <span className="legend-dot lost" />
                    <span>Khác</span>
                    <strong>5%</strong>
                  </div>

                </div>

              </div>

            </div>

          </section>

          {/* =========================
              RECENT INVENTORY
          ========================= */}

          <section className="dashboard-panel">

            <div className="dashboard-panel-header">

              <div>
                <h2>Danh sách đàn gần đây</h2>

                <p>
                  Các mặt hàng mới được cập nhật trong kho.
                </p>
              </div>

              <button className="dashboard-panel-link">
                Xem tất cả
                <ArrowUpRight size={15} />
              </button>

            </div>

            <div className="dashboard-table-wrap">

              <table className="dashboard-table">

                <thead>
                  <tr>
                    <th>Mã đàn</th>
                    <th>Tên đàn</th>
                    <th>Loại</th>
                    <th>Vị trí</th>
                    <th>Số lượng</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>

                <tbody>

                  {inventoryData.map((item) => {

                    const status =
                      statusMap[item.status];

                    return (
                      <tr key={item.id}>

                        <td>
                          <strong>
                            {item.id}
                          </strong>
                        </td>

                        <td>
                          <strong>
                            {item.name}
                          </strong>
                        </td>

                        <td>
                          {item.category}
                        </td>

                        <td>
                          <span>
                            {item.warehouse}
                          </span>

                          <small>
                            {item.shelf}
                          </small>
                        </td>

                        <td>
                          {item.quantity}
                        </td>

                        <td>
                          <span
                            className={`dashboard-status-badge ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>

                      </tr>
                    );

                  })}

                </tbody>

              </table>

            </div>

          </section>

          {/* =========================
              BOTTOM GRID
          ========================= */}

          <section className="dashboard-bottom-grid">

            {/* STOCKTAKE */}

            <div className="dashboard-panel">

              <div className="dashboard-panel-header">

                <div>
                  <h2>Nhiệm vụ kiểm kê</h2>

                  <p>
                    Theo dõi các nhiệm vụ gần đây.
                  </p>
                </div>

                <button className="dashboard-panel-link">
                  Xem tất cả
                  <ArrowUpRight size={15} />
                </button>

              </div>

              <div className="task-list">

                {stocktakeTasks.map((task) => {

                  const status =
                    taskStatusMap[task.status];

                  return (
                    <div
                      className="task-item"
                      key={task.id}
                    >

                      <div className="task-icon">
                        <ClipboardCheck size={17} />
                      </div>

                      <div className="task-info">

                        <strong>
                          {task.id}
                        </strong>

                        <span>
                          {task.staff}
                        </span>

                        <small>
                          {task.location}
                        </small>

                      </div>

                      <div className="task-right">

                        <small>
                          Hạn {task.deadline}
                        </small>

                        <span
                          className={`dashboard-status-badge ${status.className}`}
                        >
                          {status.label}
                        </span>

                      </div>

                    </div>
                  );

                })}

              </div>

            </div>

            {/* ALERT */}

            <div className="dashboard-panel">

              <div className="dashboard-panel-header">

                <div>
                  <h2>Cảnh báo tồn kho</h2>

                  <p>
                    Các vấn đề cần được xử lý.
                  </p>
                </div>

              </div>

              <div className="alert-list">

                <div className="alert-item warning">

                  <div className="alert-icon">
                    <AlertTriangle size={17} />
                  </div>

                  <div>
                    <strong>
                      Kho sắp đầy
                    </strong>

                    <span>
                      Công suất hiện tại đạt{" "}
                      Chưa có dữ liệu sức chứa.
                    </span>
                  </div>

                  <ArrowUpRight size={15} />

                </div>

                <div className="alert-item danger">

                  <div className="alert-icon">
                    <AlertTriangle size={17} />
                  </div>

                  <div>
                    <strong>
                      {stats.damaged} đàn cần xử lý
                    </strong>

                    <span>
                      Có đàn đang ở trạng thái hư hỏng.
                    </span>
                  </div>

                  <ArrowUpRight size={15} />

                </div>

                <div className="alert-item success">

                  <div className="alert-icon">
                    <CheckCircle2 size={17} />
                  </div>

                  <div>
                    <strong>
                      Kiểm kê khu vực A
                    </strong>

                    <span>
                      Đã hoàn thành kiểm kê.
                    </span>
                  </div>

                </div>

              </div>

            </div>

          </section>

          {/* =========================
              RECENT ACTIVITY
          ========================= */}

          <section className="dashboard-panel">

            <div className="dashboard-panel-header">

              <div>
                <h2>Hoạt động gần đây</h2>

                <p>
                  Các thay đổi mới nhất trong hệ thống.
                </p>
              </div>

            </div>

            <div className="activity-list">

              {activities.map((activity, index) => {

                const Icon = activity.icon;

                return (
                  <div
                    className="activity-item"
                    key={index}
                  >

                    <div
                      className={`activity-icon ${activity.type}`}
                    >
                      <Icon size={17} />
                    </div>

                    <div className="activity-content">

                      <strong>
                        {activity.title}
                      </strong>

                      <span>
                        {activity.description}
                      </span>

                    </div>

                    <time>
                      {activity.time}
                    </time>

                  </div>
                );

              })}

            </div>

          </section>

        </div>

        <Footer />

      </main>
    </div>
  );
}
