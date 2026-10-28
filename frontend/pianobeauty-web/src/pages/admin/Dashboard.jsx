
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dashboardService from "../../api/dashboardService";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authStorage";
import {
  CalendarDays,
  Download,
  Wrench,
  Package,
  Clock3,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Truck,
} from "lucide-react";

import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import "./Dashboard.css";
const formatMoney = (amount) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount || 0);


export default function Dashboard() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = user?.role?.trim().toUpperCase();

  useEffect(() => {
    if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) {
      if (role === "ADMIN") {
        navigate("/personnel-management", { replace: true });
      } else if (["STAFF", "WAREHOUSE_STAFF"].includes(role)) {
        navigate("/staff/inventory-stocktake", { replace: true });
      } else if (role === "REPAIR_TECHNICIAN") {
        navigate("/staff/repair-tasks", { replace: true });
      } else if (["SALE_STAFF", "SALE"].includes(role)) {
        navigate("/outbound-orders?tab=handovers", { replace: true });
      } else if (role === "ACCOUNTANT") {
        navigate("/accounting", { replace: true });
      } else {
        navigate("/login", { replace: true });
      }
    }
  }, [role, navigate]);
  const [period, setPeriod] = useState("6months");
  const [chartType, setChartType] = useState("revenue");

  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) return;
    dashboardService.getOverview().then(setOverview).catch((cause) => setError(apiErrorMessage(cause)));
  }, []);
  const instruments = overview?.instruments || [];
  const repairOrders = overview?.repairOrders || [];
  const repairingCount = instruments.filter((item) => item.status === "Out-for-repair").length;
  const stats = [
    { title: "Đàn piano trong kho", value: String(instruments.length), icon: Package, color: "green"},
    { title: "Đang sửa chữa", value: String(repairingCount), icon: Wrench, color: "orange"},
    { title: "Đơn chờ xử lý", value: String(overview?.receiving?.total || 0), icon: Clock3, color: "pink"},
  ];
  const operationStatuses = [
    { title: "Đang sửa chữa", description: "Đàn piano đang được xử lý", count: repairingCount, icon: Wrench, color: "orange" },
    { title: "Phiếu tiếp nhận", description: "Phiếu đã ghi nhận", count: overview?.receiving?.total || 0, icon: Truck, color: "blue" },
    { title: "Lệnh sửa chữa", description: "Đã hoàn thành", count: repairOrders.filter((item) => item.status === "Completed").length, icon: CheckCircle2, color: "green" },
  ];
  const topPianos = [...instruments]
    .sort((a, b) => {
      if (a.createdAt && b.createdAt) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return (b.instrumentId || 0) - (a.instrumentId || 0);
    })
    .slice(0, 5)
    .map((item) => {
    const model = overview.models.find((entry) => entry.modelId === item.modelId);
    const brand = overview.brands.find((entry) => entry.brandId === model?.brandId);
    const type = overview.types.find((entry) => entry.instrumentTypeId === item.instrumentTypeId);
    return {
      id: item.inventoryNumber,
      name: [brand?.brandName, model?.modelName].filter(Boolean).join(" ") || item.inventoryNumber,
      category: type?.typeName || "-",
      sold: 1,
      revenue: item.currentCostPrice,
      status: (() => {
        switch (item.status) {
          case "Available": return "Có sẵn";
          case "Reserved": return "Đang lưu kho";
          case "Out-for-repair": return "Đang sửa chữa";
          case "Sold": return "Đã bán";
          case "In-transit": return "Đang vận chuyển";
          default: return item.status;
        }
      })(),
    };
  });



  const handleExport = () => {
    const headers = [
      "Mã đàn",
      "Tên đàn",
      "Danh mục",
      "Số lượng bán",
      "Doanh thu",
      "Trạng thái",
    ];

    const rows = topPianos.map((piano) => [
      piano.id,
      piano.name,
      piano.category,
      piano.sold,
      piano.revenue,
      piano.status,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "pianobeauty-dashboard.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) {
    return null;
  }
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Header />

        <div className="dashboard-content">
          {error && <p className="login-error" role="alert">{error}</p>}
          <section className="dashboard-toolbar">
            <div>
              <div className="dashboard-breadcrumb">Trang chủ / Dashboard</div>
              <h1 className="dashboard-title">Tổng quan hệ thống</h1>
            </div>

            <div className="dashboard-toolbar-actions">
              <label className="dashboard-period">
                <CalendarDays size={17} />
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  aria-label="Chọn khoảng thời gian"
                >
                  <option value="1month">Tháng hiện tại</option>
                  <option value="3months">3 tháng gần nhất</option>
                  <option value="6months">6 tháng gần nhất</option>
                </select>
              </label>

              <button
                className="dashboard-export-btn"
                onClick={handleExport}
                type="button"
              >
                <Download size={17} />
                Xuất báo cáo
              </button>
            </div>
          </section>

          <section className="stats-grid">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <article className="stat-card" key={stat.title}>
                  <div className="stat-card-top">
                    <div className={`stat-icon stat-icon-${stat.color}`}>
                      <Icon size={24} />
                    </div>

                    {stat.change && <span
                      className={`stat-change ${
                        stat.positive ? "change-positive" : "change-negative"
                      }`}
                    >
                      {stat.positive ? (
                        <ArrowUpRight size={15} />
                      ) : (
                        <ArrowDownRight size={15} />
                      )}
                      {stat.change}
                    </span>}
                  </div>

                  <p className="stat-title">{stat.title}</p>
                  <h2 className="stat-value">{stat.value}</h2>
                  <p className="stat-description">{stat.description}</p>
                </article>
              );
            })}
          </section>


          <section className="bottom-grid">
            <article className="dashboard-panel operations-panel">
              <div className="panel-heading">
                <div>
                  <h2>Tình trạng vận hành</h2>
                </div>
              </div>

              <div className="operation-list">
                {operationStatuses.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div className="operation-item" key={item.title}>
                      <div className={`operation-icon operation-${item.color}`}>
                        <Icon size={19} />
                      </div>

                      <div className="operation-info">
                        <strong>{item.title}</strong>
                        <span>{item.description}</span>
                      </div>

                      <span className={`operation-count count-${item.color}`}>
                        {item.count}
                      </span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="panel-link"
                onClick={() => {
                  navigate("/warehouse-management/instruments");
                }}
              >
                Xem quản lý đàn <ArrowUpRight size={16} />
              </button>
            </article>

            <article className="dashboard-panel top-pianos-panel">
              <div className="panel-heading top-pianos-heading">
                <div>
                  <h2>Nhạc cụ trong kho</h2>
                  <p>Top 5 nhạc cụ mới nhất</p>
                </div>

                <button
                  type="button"
                  className="panel-link panel-link-button"
                  onClick={() => {
                    window.location.href = "/warehouse-management/instruments";
                  }}
                >
                  Xem tất cả <ArrowUpRight size={15} />
                </button>
              </div>



              <div className="piano-table-wrapper">
                <table className="piano-table">
                  <thead>
                    <tr>
                      <th>Thông tin đàn</th>
                      <th>Số lượng</th>
                      <th>Giá nhập</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>

                  <tbody>
                    {topPianos.length > 0 ? (
                      topPianos.map((piano) => (
                        <tr key={piano.id}>
                          <td>
                            <div className="piano-name">{piano.name}</div>
                            <div className="piano-meta">
                              {piano.id} · {piano.category}
                            </div>
                          </td>
                          <td>{piano.sold}</td>
                          <td className="piano-revenue">
                            {formatMoney(piano.revenue)}
                          </td>
                          <td>
                            <span
                              className={`piano-status ${
                                piano.status === "Có sẵn"
                                  ? "status-available"
                                  : "status-low"
                              }`}
                            >
                              {piano.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="piano-empty">
                          Không tìm thấy đàn piano phù hợp.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        </div>

      </main>
    </div>
  );
}
