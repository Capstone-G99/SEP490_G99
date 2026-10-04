
import { useMemo, useState } from "react";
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
import { Footer } from "../../components/footer/Footer.jsx";
import "./Dashboard.css";

const stats = [
  {
    title: "Tổng doanh thu",
    value: "₫485.200.000",
    change: "+12,8%",
    positive: true,
    icon: DollarSign,
    color: "blue",
    description: "So với kỳ trước",
  },
  {
    title: "Đơn hàng",
    value: "128",
    change: "+8,2%",
    positive: true,
    icon: ShoppingCart,
    color: "purple",
    description: "So với kỳ trước",
  },
  {
    title: "Đàn piano trong kho",
    value: "246",
    change: "+5,4%",
    positive: true,
    icon: Package,
    color: "green",
    description: "Tổng số đàn hiện có",
  },
  {
    title: "Đang sửa chữa",
    value: "18",
    change: "-3,1%",
    positive: true,
    icon: Wrench,
    color: "orange",
    description: "So với kỳ trước",
  },
  {
    title: "Đơn chờ xử lý",
    value: "12",
    change: "+2",
    positive: false,
    icon: Clock3,
    color: "pink",
    description: "Cần được kiểm tra",
  },
  {
    title: "Chi phí vận hành",
    value: "₫86.500.000",
    change: "-4,6%",
    positive: true,
    icon: CircleDollarSign,
    color: "teal",
    description: "So với kỳ trước",
  },
];

const revenueData = [
  { month: "Tháng 5", revenue: 280, profit: 95 },
  { month: "Tháng 6", revenue: 330, profit: 115 },
  { month: "Tháng 7", revenue: 295, profit: 105 },
  { month: "Tháng 8", revenue: 390, profit: 145 },
  { month: "Tháng 9", revenue: 355, profit: 130 },
  { month: "Tháng 10", revenue: 485, profit: 185 },
];

const costGroups = [
  { name: "Nhập hàng", amount: 42, color: "#6366f1" },
  { name: "Sửa chữa", amount: 25, color: "#14b8a6" },
  { name: "Vận chuyển", amount: 18, color: "#f59e0b" },
  { name: "Vận hành khác", amount: 15, color: "#f472b6" },
];

const operationStatuses = [
  {
    title: "Đơn hàng mới",
    description: "Đơn hàng cần xác nhận",
    count: 8,
    icon: ShoppingCart,
    color: "purple",
  },
  {
    title: "Đang sửa chữa",
    description: "Đàn piano đang được xử lý",
    count: 18,
    icon: Wrench,
    color: "orange",
  },
  {
    title: "Chờ nhập kho",
    description: "Đàn piano đang chờ kiểm tra",
    count: 6,
    icon: Truck,
    color: "blue",
  },
  {
    title: "Hoàn thành",
    description: "Công việc đã hoàn tất",
    count: 32,
    icon: CheckCircle2,
    color: "green",
  },
];

const topPianos = [
  {
    id: "PN001",
    name: "Yamaha U1",
    category: "Upright Piano",
    sold: 18,
    revenue: 540000000,
    status: "Còn hàng",
  },
  {
    id: "PN002",
    name: "Yamaha U3",
    category: "Upright Piano",
    sold: 14,
    revenue: 630000000,
    status: "Còn hàng",
  },
  {
    id: "PN003",
    name: "Kawai K-300",
    category: "Upright Piano",
    sold: 11,
    revenue: 385000000,
    status: "Sắp hết",
  },
  {
    id: "PN004",
    name: "Roland RP30",
    category: "Digital Piano",
    sold: 9,
    revenue: 225000000,
    status: "Còn hàng",
  },
  {
    id: "PN005",
    name: "Casio AP-470",
    category: "Digital Piano",
    sold: 7,
    revenue: 154000000,
    status: "Sắp hết",
  },
];

const formatMoney = (amount) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

function RevenueChart({ data, type }) {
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
  const [period, setPeriod] = useState("6months");
  const [chartType, setChartType] = useState("revenue");
  const [search, setSearch] = useState("");

  const displayedRevenueData = useMemo(() => {
    if (period === "3months") return revenueData.slice(-3);
    if (period === "6months") return revenueData;
    return revenueData.slice(-1);
  }, [period]);

  const filteredPianos = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return topPianos;

    return topPianos.filter(
      (piano) =>
        piano.id.toLowerCase().includes(keyword) ||
        piano.name.toLowerCase().includes(keyword) ||
        piano.category.toLowerCase().includes(keyword)
    );
  }, [search]);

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

                    <span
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
                    </span>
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
                  {chartType === "revenue" ? "₫485.200.000" : "₫185.000.000"}
                </strong>
                <span className="summary-positive">
                  <TrendingUp size={15} /> +12,8%
                </span>
              </div>

              <RevenueChart data={displayedRevenueData} type={chartType} />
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
                  window.location.href = "/inventory";
                }}
              >
                Xem quản lý kho <ArrowUpRight size={16} />
              </button>
            </article>

            <article className="dashboard-panel top-pianos-panel">
              <div className="panel-heading top-pianos-heading">
                <div>
                  <h2>Đàn piano nổi bật</h2>
                  <p>Các mẫu đàn có doanh thu cao</p>
                </div>

                <button
                  type="button"
                  className="panel-link panel-link-button"
                  onClick={() => {
                    window.location.href = "/inventory";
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
                      <th>Đã bán</th>
                      <th>Doanh thu</th>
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
                                piano.status === "Còn hàng"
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

        <Footer />
      </main>
    </div>
  );
}
