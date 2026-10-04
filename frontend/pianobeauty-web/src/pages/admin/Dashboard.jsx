import { useState } from "react";
import Sidebar from "../../components/sidebar/Sidebar.jsx"
import {
  CalendarDays,
  Download,
  Building2,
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
  Search,
  Bell,
  ChevronDown,
  CircleDollarSign,
} from "lucide-react";

import "./Dashboard.css";

const stats = [
  {
    title: "Doanh thu",
    value: "4.820M",
    change: "+12%",
    positive: true,
    icon: DollarSign,
    color: "purple",
    description: "So với kỳ trước",
  },
  {
    title: "Lợi nhuận",
    value: "1.250M",
    change: "+8.4%",
    positive: true,
    icon: TrendingUp,
    color: "green",
    description: "So với kỳ trước",
  },
  {
    title: "Chi phí sửa chữa",
    value: "840M",
    change: "-2.1%",
    positive: true,
    icon: Wrench,
    color: "orange",
    description: "So với kỳ trước",
  },
  {
    title: "Đàn đã bán",
    value: "42",
    change: "+5",
    positive: true,
    icon: ShoppingCart,
    color: "blue",
    description: "Trong kỳ báo cáo",
  },
  {
    title: "Giá trị tồn kho",
    value: "12.4B",
    change: "126 đàn",
    positive: null,
    icon: Package,
    color: "pink",
    description: "Tổng giá trị kho",
  },
  {
    title: "Việc đang xử lý",
    value: "18",
    change: "5 ưu tiên cao",
    positive: null,
    icon: Clock3,
    color: "cyan",
    description: "Công việc hiện tại",
  },
];

const revenueData = [
  { month: "T01", revenue: 450, profit: 120 },
  { month: "T02", revenue: 520, profit: 150 },
  { month: "T03", revenue: 480, profit: 110 },
  { month: "T04", revenue: 610, profit: 205 },
  { month: "T05", revenue: 585, profit: 185 },
  { month: "T06", revenue: 720, profit: 275 },
];

const costGroups = [
  { label: "Linh kiện", percent: 45, color: "#7662e8" },
  { label: "Nhân công", percent: 30, color: "#42b7a5" },
  { label: "Vận chuyển", percent: 15, color: "#f3a64a" },
  { label: "Bảo trì", percent: 10, color: "#ef7199" },
];

const operationStatuses = [
  {
    label: "Đang sửa chữa / Tân trang",
    count: 12,
    color: "orange",
    icon: Wrench,
  },
  {
    label: "Đã hoàn tất / Sẵn sàng bán",
    count: 24,
    color: "green",
    icon: CheckCircle2,
  },
  {
    label: "Đang kiểm định linh kiện",
    count: 8,
    color: "blue",
    icon: Package,
  },
  {
    label: "Chờ vận chuyển",
    count: 5,
    color: "purple",
    icon: Truck,
  },
];

const topPianos = [
  {
    id: "PB-1024",
    name: "Steinway Model D",
    revenue: "1.200M",
    cost: "450M",
    profit: "750M",
    status: "Đã bán",
    statusType: "sold",
  },
  {
    id: "PB-0982",
    name: "Yamaha U3 Upright",
    revenue: "150M",
    cost: "45M",
    profit: "105M",
    status: "Đã bán",
    statusType: "sold",
  },
  {
    id: "PB-0755",
    name: "Bösendorfer 214VC",
    revenue: "980M",
    cost: "320M",
    profit: "660M",
    status: "Đã đặt cọc",
    statusType: "deposit",
  },
  {
    id: "PB-0640",
    name: "C. Bechstein L167",
    revenue: "750M",
    cost: "210M",
    profit: "540M",
    status: "Đã bán",
    statusType: "sold",
  },
  {
    id: "PB-1102",
    name: "Yamaha C3 Grand",
    revenue: "85M",
    cost: "25M",
    profit: "60M",
    status: "Đã bán",
    statusType: "sold",
  },
];

function RevenueChart({ data }) {
  const [showRevenue, setShowRevenue] = useState(true);
  const [showProfit, setShowProfit] = useState(true);

  const width = 600;
  const height = 270;
  const left = 48;
  const right = 16;
  const top = 20;
  const bottom = 35;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = 800;

  const x = (index) =>
    left + (index * plotWidth) / (data.length - 1);

  const y = (value) =>
    top + plotHeight - (value / maxValue) * plotHeight;

  const createPath = (key) =>
    data
      .map(
        (item, index) =>
          `${index === 0 ? "M" : "L"} ${x(index)} ${y(item[key])}`
      )
      .join(" ");

  return (
    <div className="revenue-chart">
      <div className="chart-legend">
        <button
          className={!showRevenue ? "legend-muted" : ""}
          onClick={() => setShowRevenue(!showRevenue)}
        >
          <span className="legend-dot revenue-dot" />
          Doanh thu
        </button>

        <button
          className={!showProfit ? "legend-muted" : ""}
          onClick={() => setShowProfit(!showProfit)}
        >
          <span className="legend-dot profit-dot" />
          Lợi nhuận
        </button>
      </div>

      <svg
        className="revenue-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Biểu đồ doanh thu và lợi nhuận theo tháng"
      >
        {[0, 200, 400, 600, 800].map((value) => (
          <g key={value}>
            <line
              x1={left}
              y1={y(value)}
              x2={width - right}
              y2={y(value)}
              className="chart-grid-line"
            />
            <text
              x={left - 10}
              y={y(value) + 4}
              className="chart-axis-label"
              textAnchor="end"
            >
              {value}
            </text>
          </g>
        ))}

        {showRevenue && (
          <>
            <path
              d={createPath("revenue")}
              className="revenue-line"
            />
            {data.map((item, index) => (
              <circle
                key={`revenue-${item.month}`}
                cx={x(index)}
                cy={y(item.revenue)}
                r="4"
                className="revenue-point"
              >
                <title>
                  {item.month}: {item.revenue} triệu VND
                </title>
              </circle>
            ))}
          </>
        )}

        {showProfit && (
          <>
            <path
              d={createPath("profit")}
              className="profit-line"
            />
            {data.map((item, index) => (
              <circle
                key={`profit-${item.month}`}
                cx={x(index)}
                cy={y(item.profit)}
                r="4"
                className="profit-point"
              >
                <title>
                  {item.month}: {item.profit} triệu VND
                </title>
              </circle>
            ))}
          </>
        )}

        {data.map((item, index) => (
          <text
            key={item.month}
            x={x(index)}
            y={height - 8}
            className="chart-axis-label"
            textAnchor="middle"
          >
            {item.month}
          </text>
        ))}
      </svg>
    </div>
  );
}

function CostChart() {
  return (
    <div className="cost-chart-content">
      <div
        className="donut-chart"
        style={{
          background: `conic-gradient(${costGroups
            .map((item, index) => {
              const start = costGroups
                .slice(0, index)
                .reduce((sum, group) => sum + group.percent, 0);

              const end = start + item.percent;

              return `${item.color} ${start}% ${end}%`;
            })
            .join(", ")})`,
        }}
      >
        <div className="donut-hole">
          <span>Tổng chi phí</span>
          <strong>840M</strong>
          <small>VND</small>
        </div>
      </div>

      <div className="cost-legend">
        {costGroups.map((item) => (
          <div className="cost-legend-item" key={item.label}>
            <div className="cost-legend-name">
              <span
                className="cost-color"
                style={{ background: item.color }}
              />
              <span>{item.label}</span>
            </div>
            <strong>{item.percent}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [period, setPeriod] = useState("6");

  const [dateRange, setDateRange] = useState({
    from: "2026-01-01",
    to: "2026-06-30",
  });

  const [branch, setBranch] = useState("all");

  const handleExport = () => {
    const headers = [
      "ID",
      "Tên đàn",
      "Doanh thu",
      "Chi phí",
      "Lợi nhuận",
      "Trạng thái",
    ];

    const rows = topPianos.map((piano) => [
      piano.id,
      piano.name,
      piano.revenue,
      piano.cost,
      piano.profit,
      piano.status,
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "pianobeauty-dashboard.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const displayedRevenueData =
    period === "6"
      ? revenueData
      : revenueData.slice(-3);

  return (
    <div className="admin-layout">
      <Sidebar role="admin" />

      <main className="dashboard-main">
        <section className="dashboard-toolbar">
          <div className="toolbar-title">
            <span className="toolbar-indicator" />
            <span>Báo cáo kinh doanh</span>
          </div>

          <div className="toolbar-controls">
            <div className="date-range-control">
              <CalendarDays size={17} />

              <input
                aria-label="Từ ngày"
                type="date"
                value={dateRange.from}
                onChange={(event) =>
                  setDateRange({
                    ...dateRange,
                    from: event.target.value,
                  })
                }
              />

              <span>–</span>

              <input
                aria-label="Đến ngày"
                type="date"
                value={dateRange.to}
                onChange={(event) =>
                  setDateRange({
                    ...dateRange,
                    to: event.target.value,
                  })
                }
              />
            </div>
            <button className="export-button" onClick={handleExport}>
              <Download size={17} />
              Xuất báo cáo
            </button>
          </div>
        </section>

        <section className="stats-grid">
          {stats.map((item) => {
            const Icon = item.icon;

            return (
              <article className="stat-card" key={item.title}>
                <div className="stat-card-top">
                  <div className={`stat-icon ${item.color}`}>
                    <Icon size={21} />
                  </div>

                  {item.positive !== null && (
                    <span
                      className={`stat-change ${
                        item.positive ? "positive" : "negative"
                      }`}
                    >
                      {item.positive ? (
                        <ArrowUpRight size={14} />
                      ) : (
                        <ArrowDownRight size={14} />
                      )}
                      {item.change}
                    </span>
                  )}

                  {item.positive === null && (
                    <span className="stat-small-label">
                      {item.change}
                    </span>
                  )}
                </div>

                <p className="stat-title">{item.title}</p>
                <h2 className="stat-value">{item.value}</h2>
                <p className="stat-description">{item.description}</p>
              </article>
            );
          })}
        </section>

        <section className="charts-grid">
          <article className="dashboard-card revenue-card">
            <div className="card-header">
              <div>
                <h2>Doanh thu và lợi nhuận theo thời gian</h2>
                <p>
                  Theo dõi hiệu quả kinh doanh của kho đàn piano
                </p>
              </div>

              <select
                className="period-select"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                aria-label="Khoảng thời gian biểu đồ"
              >
                <option value="6">6 tháng gần nhất</option>
                <option value="3">3 tháng gần nhất</option>
              </select>
            </div>

            <div className="chart-summary">
              <div>
                <span className="summary-dot revenue-dot" />
                <span>Doanh thu</span>
                <strong>4.820M</strong>
              </div>

              <div>
                <span className="summary-dot profit-dot" />
                <span>Lợi nhuận</span>
                <strong>1.250M</strong>
              </div>
            </div>

            <RevenueChart data={displayedRevenueData} />

            <div className="chart-footer">
              <span>
                <CircleDollarSign size={15} />
                Đơn vị: triệu VND
              </span>
              <span className="chart-footer-note">
                Dữ liệu minh họa
              </span>
            </div>
          </article>

          <article className="dashboard-card cost-card">
            <div className="card-header">
              <div>
                <h2>Chi phí theo nhóm</h2>
                <p>Phân bổ chi phí vận hành</p>
              </div>
            </div>

            <CostChart />

            <div className="cost-card-footer">
              <span>Chi phí trong kỳ</span>
              <strong>840M VND</strong>
            </div>
          </article>
        </section>

        <section className="bottom-grid">
          <div className="operation-section">
            <div className="section-heading">
              <div>
                <h2>Trạng thái vận hành</h2>
                <p>Thống kê trạng thái đàn trong kho</p>
              </div>

              <button
                className="text-action"
                onClick={() => {
                  window.location.href = "/inventory";
                }}
              >
                Chi tiết
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="operation-list">
              {operationStatuses.map((item) => {
                const Icon = item.icon;

                return (
                  <div className="operation-item" key={item.label}>
                    <div className={`operation-icon ${item.color}`}>
                      <Icon size={18} />
                    </div>

                    <span className="operation-label">
                      {item.label}
                    </span>

                    <strong>{String(item.count).padStart(2, "0")}</strong>
                  </div>
                );
              })}
            </div>

            <div className="alert-card">
              <div className="alert-icon">
                <AlertTriangle size={20} />
              </div>

              <div className="alert-content">
                <strong>Cảnh báo hệ thống</strong>
                <p>
                  Có 3 công việc sửa chữa đang chờ xử lý.
                </p>
                <button
                  onClick={() => {
                    window.location.href = "/repairs";
                  }}
                >
                  Xem công việc
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="top-pianos-section">
            <div className="section-heading">
              <div>
                <h2>Top đàn có doanh thu cao</h2>
                <p>Những cây đàn có giá trị giao dịch nổi bật</p>
              </div>

              <button
                className="text-action"
                onClick={() => {
                  window.location.href = "/inventory";
                }}
              >
                Xem tất cả
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="table-container">
              <table className="piano-table">
                <thead>
                  <tr>
                    <th>Đàn piano</th>
                    <th>Doanh thu</th>
                    <th>Chi phí</th>
                    <th>Lợi nhuận</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>

                <tbody>
                  {topPianos.map((piano) => (
                    <tr key={piano.id}>
                      <td>
                        <div className="piano-info">
                          <span className="piano-id">{piano.id}</span>
                          <strong>{piano.name}</strong>
                        </div>
                      </td>

                      <td className="revenue-cell">
                        {piano.revenue}
                      </td>

                      <td>{piano.cost}</td>

                      <td className="profit-cell">
                        {piano.profit}
                      </td>

                      <td>
                        <span
                          className={`status-badge ${piano.statusType}`}
                        >
                          {piano.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span>Hiển thị 5 trên 126 cây đàn</span>

              <button
                onClick={() => {
                  window.location.href = "/inventory";
                }}
              >
                Đi đến kho đàn
                <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
