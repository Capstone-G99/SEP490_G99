
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dashboardService from "../../api/dashboardService";
import { apiErrorMessage } from "../../api/apiError";
import {
  CalendarDays,
  Download,
  DollarSign,
  TrendingUp,
  Wrench,
  ShoppingCart,
  Package,
  Clock3,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  CheckCircle2,
  Truck,
  CircleDollarSign,
} from "lucide-react";

import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import "./Dashboard.css";



const revenueData = [];

const costGroups = [];





const formatMoney = (amount) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

function RevenueChart({ data, type }) {
  if (data.length === 0) return <div className="chart-empty">Chưa có dữ liệu doanh thu từ backend.</div>;
  const width = 640;
  const height = 250;
  const left = 42;
  const right = 16;
  const top = 20;
  const bottom = 36;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const values = data.map((item) => item[type]);
  const maxValue = Math.max(...values, 100) * 1.15;
  const points = data.map((item, index) => {
    const x = left + (index / Math.max(data.length - 1, 1)) * chartWidth;
    const y = top + chartHeight - (item[type] / maxValue) * chartHeight;
    return { x, y, ...item };
  });

  const line = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
    )
    .join(" ");

  const area = `${line} L ${points[points.length - 1].x} ${
    top + chartHeight
  } L ${points[0].x} ${top + chartHeight} Z`;

  return (
    <div className="revenue-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={type === "revenue" ? "Biểu đồ doanh thu" : "Biểu đồ lợi nhuận"}
        className="revenue-chart-svg"
      >
        {[0, 1, 2, 3].map((index) => {
          const y = top + (chartHeight / 3) * index;

          return (
            <g key={index}>
              <line
                x1={left}
                y1={y}
                x2={width - right}
                y2={y}
                stroke="#e9edf5"
                strokeDasharray="4 5"
              />
              <text
                x={left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#9299aa"
              >
                {Math.round(maxValue - (maxValue / 3) * index)}
              </text>
            </g>
          );
        })}

        <defs>
          <linearGradient id="revenueAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <path d={area} fill="url(#revenueAreaGradient)" />

        <path
          d={line}
          fill="none"
          stroke="#6366f1"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <g key={point.month}>
            <circle
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#ffffff"
              stroke="#6366f1"
              strokeWidth="2.5"
            />
            <text
              x={point.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="10"
              fill="#9299aa"
            >
              {point.month.replace("Tháng ", "T")}
            </text>
          </g>
        ))}
      </svg>
      <div className="chart-unit">Đơn vị: triệu đồng</div>
    </div>
  );
}

function CostChart() {
  if (costGroups.length === 0) return <div className="chart-empty">Chưa có dữ liệu chi phí từ backend.</div>;
  let accumulated = 0;

  const gradient = costGroups
    .map((group) => {
      const start = accumulated;
      accumulated += group.amount;
      return `${group.color} ${start}% ${accumulated}%`;
    })
    .join(", ");

  return (
    <div className="cost-chart-content">
      <div
        className="cost-donut"
        style={{ background: `conic-gradient(${gradient})` }}
        role="img"
        aria-label="Biểu đồ tỷ trọng chi phí"
      >
        <div className="cost-donut-center">
          <span>Tổng chi phí</span>
          <strong>100%</strong>
        </div>
      </div>

      <div className="cost-legend">
        {costGroups.map((group) => (
          <div className="cost-legend-item" key={group.name}>
            <span
              className="cost-legend-dot"
              style={{ backgroundColor: group.color }}
            />
            <span className="cost-legend-name">{group.name}</span>
            <strong>{group.amount}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("6months");
  const [chartType, setChartType] = useState("revenue");
  const [search, setSearch] = useState("");
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    dashboardService.getOverview().then(setOverview).catch((cause) => setError(apiErrorMessage(cause)));
  }, []);
  const instruments = overview?.instruments || [];
  const repairOrders = overview?.repairOrders || [];
  const repairingCount = instruments.filter((item) => item.status === "Out-for-repair").length;
  const stats = [
    { title: "Tổng doanh thu", value: "—", icon: DollarSign, color: "blue", description: "Chưa có API doanh thu" },
    { title: "Đơn hàng", value: "—", icon: ShoppingCart, color: "purple", description: "Chưa có API bán hàng" },
    { title: "Đàn piano trong kho", value: String(instruments.length), icon: Package, color: "green", description: "Tổng số đàn hiện có" },
    { title: "Đang sửa chữa", value: String(repairingCount), icon: Wrench, color: "orange", description: "Theo trạng thái nhạc cụ" },
    { title: "Đơn chờ xử lý", value: String(overview?.receiving?.total || 0), icon: Clock3, color: "pink", description: "Phiếu tiếp nhận" },
    { title: "Chi phí vận hành", value: "—", icon: CircleDollarSign, color: "teal", description: "Chưa có API tổng hợp" },
  ];
  const operationStatuses = [
    { title: "Đang sửa chữa", description: "Đàn piano đang được xử lý", count: repairingCount, icon: Wrench, color: "orange" },
    { title: "Phiếu tiếp nhận", description: "Phiếu đã ghi nhận", count: overview?.receiving?.total || 0, icon: Truck, color: "blue" },
    { title: "Lệnh sửa chữa", description: "Đã hoàn thành", count: repairOrders.filter((item) => item.status === "Completed").length, icon: CheckCircle2, color: "green" },
  ];
  const topPianos = useMemo(() => {
    // Sort theo createdAt DESC (mới nhất) → lấy 5
    return [...instruments]
      .sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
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
  }, [instruments, overview]);

  const filteredPianos = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return topPianos;

    return topPianos.filter(
      (piano) =>
        piano.id.toLowerCase().includes(keyword) ||
        piano.name.toLowerCase().includes(keyword) ||
        piano.category.toLowerCase().includes(keyword)
    );
  }, [search, topPianos]);

  const handleExport = () => {
    const headers = [
      "Mã đàn",
      "Tên đàn",
      "Danh mục",
      "Số lượng bán",
      "Doanh thu",
      "Trạng thái",
    ];

    const rows = filteredPianos.map((piano) => [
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
              <p className="dashboard-subtitle">
                Theo dõi tình hình kinh doanh và hoạt động kho piano.
              </p>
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
                      <Icon size={21} />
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

          <section className="charts-grid">
            <article className="dashboard-panel revenue-panel">
              <div className="panel-heading">
                <div>
                  <h2>Doanh thu và lợi nhuận</h2>
                  <p>Biến động kết quả kinh doanh theo thời gian</p>
                </div>

                <div className="chart-tabs">
                  <button
                    type="button"
                    className={chartType === "revenue" ? "active" : ""}
                    onClick={() => setChartType("revenue")}
                  >
                    Doanh thu
                  </button>
                  <button
                    type="button"
                    className={chartType === "profit" ? "active" : ""}
                    onClick={() => setChartType("profit")}
                  >
                    Lợi nhuận
                  </button>
                </div>
              </div>

              <div className="revenue-summary">
                <strong>
                  —
                </strong>
              </div>

              <RevenueChart data={revenueData} type={chartType} />
            </article>

            <article className="dashboard-panel cost-panel">
              <div className="panel-heading">
                <div>
                  <h2>Cơ cấu chi phí</h2>
                  <p>Tỷ trọng chi phí vận hành</p>
                </div>
              </div>

              <CostChart />

              <div className="cost-note">
                <AlertTriangle size={16} />
                <span>Theo dõi chi phí nhập hàng và sửa chữa.</span>
              </div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="dashboard-panel operations-panel">
              <div className="panel-heading">
                <div>
                  <h2>Tình trạng vận hành</h2>
                  <p>Các công việc đang diễn ra trong hệ thống</p>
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
                  <p>Dữ liệu nhạc cụ từ backend</p>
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

              <div className="piano-search">
                <input
                  type="search"
                  placeholder="Tìm mã đàn, tên đàn..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Tìm đàn piano"
                />
              </div>

              <div className="piano-table-wrapper">
                <table className="piano-table">
                  <thead>
                    <tr>
                      <th>Thông tin đàn</th>
                      <th>Số lượng</th>
                      <th>Giá trị kho</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPianos.length > 0 ? (
                      filteredPianos.map((piano) => (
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
