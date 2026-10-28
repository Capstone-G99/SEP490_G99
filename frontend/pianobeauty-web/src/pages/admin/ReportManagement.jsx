import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authStorage";
import {
  ArrowDownToLine, ArrowUpFromLine, Boxes, CalendarDays,
  ChartNoAxesColumn, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Download,
  RefreshCw, TrendingDown, TrendingUp, Wrench,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import reportService from "../../api/reportService";
import "./ReportManagement.css";

const periods = {
  month: {
    label: "Tháng này",
    summary: { inventory: "2,45 tỷ", inbound: "128", outbound: "94", repair: "12" },
    flow: [
      { label: "01/10", inbound: 12, outbound: 0 }, { label: "02/10", inbound: 0, outbound: 7 },
      { label: "04/10", inbound: 18, outbound: 5 }, { label: "05/10", inbound: 9, outbound: 0 },
      { label: "07/10", inbound: 0, outbound: 14 }, { label: "08/10", inbound: 21, outbound: 8 },
      { label: "09/10", inbound: 6, outbound: 12 }, { label: "10/10", inbound: 15, outbound: 0 },
      { label: "11/10", inbound: 0, outbound: 16 }, { label: "12/10", inbound: 19, outbound: 9 },
      { label: "13/10", inbound: 8, outbound: 13 }, { label: "14/10", inbound: 20, outbound: 10 },
    ],
  },
  quarter: {
    label: "Quý này",
    summary: { inventory: "2,58 tỷ", inbound: "96", outbound: "78", repair: "14" },
    flow: [
      { label: "T10", inbound: 96, outbound: 78 },
      { label: "T11", inbound: 0, outbound: 0 },
      { label: "T12", inbound: 0, outbound: 0 },
    ],
  },
  year: {
    label: "Năm nay",
    summary: { inventory: "2,71 tỷ", inbound: "1.248", outbound: "1.036", repair: "108" },
    flow: [
      { label: "T1", inbound: 42, outbound: 35 }, { label: "T2", inbound: 51, outbound: 39 },
      { label: "T3", inbound: 59, outbound: 48 }, { label: "T4", inbound: 55, outbound: 52 },
      { label: "T5", inbound: 67, outbound: 56 }, { label: "T6", inbound: 73, outbound: 61 },
      { label: "T7", inbound: 70, outbound: 64 }, { label: "T8", inbound: 79, outbound: 68 },
      { label: "T9", inbound: 84, outbound: 73 }, { label: "T10", inbound: 91, outbound: 78 },
    ],
  },
};

const stockColors = ["#7c3aed", "#a78bfa", "#38bdf8", "#22c55e", "#f59e0b", "#ef4444", "#cbd5e1"];

const recentRows = [
  { code: "PN-2026-104", type: "Nhập kho", object: "Lô Yamaha U1 – 12 đàn", time: "14/10/2026 08:42", status: "Hoàn tất" },
  { code: "PX-2026-089", type: "Xuất kho", object: "Showroom Quận 1 – 4 đàn", time: "13/10/2026 16:20", status: "Hoàn tất" },
  { code: "SC-2026-031", type: "Sửa chữa", object: "Kawai K300 – SN 2419087", time: "13/10/2026 14:05", status: "Đang xử lý" },
  { code: "KK-2026-012", type: "Kiểm kê", object: "Kho trung tâm – Khu A", time: "12/10/2026 17:10", status: "Chờ duyệt" },
  { code: "PN-2026-103", type: "Nhập kho", object: "Lô Kawai K300 – 8 đàn", time: "12/10/2026 10:35", status: "Hoàn tất" },
  { code: "PX-2026-088", type: "Xuất kho", object: "Showroom Thủ Đức – 3 đàn", time: "11/10/2026 15:45", status: "Hoàn tất" },
  { code: "SC-2026-030", type: "Sửa chữa", object: "Yamaha C3 – SN 5902140", time: "11/10/2026 09:18", status: "Đang xử lý" },
  { code: "PN-2026-102", type: "Nhập kho", object: "Linh kiện dây đàn – 45 bộ", time: "10/10/2026 14:32", status: "Hoàn tất" },
  { code: "KK-2026-011", type: "Kiểm kê", object: "Kho trung tâm – Khu B", time: "10/10/2026 08:40", status: "Hoàn tất" },
  { code: "PX-2026-087", type: "Xuất kho", object: "Showroom Bình Thạnh – 5 đàn", time: "09/10/2026 16:05", status: "Hoàn tất" },
  { code: "SC-2026-029", type: "Sửa chữa", object: "Roland LX708 – SN 884120", time: "09/10/2026 11:22", status: "Đang xử lý" },
  { code: "PN-2026-101", type: "Nhập kho", object: "Lô Roland HP704 – 10 đàn", time: "08/10/2026 13:50", status: "Hoàn tất" },
  { code: "PX-2026-086", type: "Xuất kho", object: "Showroom Quận 7 – 2 đàn", time: "08/10/2026 09:15", status: "Hoàn tất" },
  { code: "KK-2026-010", type: "Kiểm kê", object: "Kho linh kiện – Kệ C", time: "07/10/2026 16:38", status: "Chờ duyệt" },
  { code: "SC-2026-028", type: "Sửa chữa", object: "Kawai GL10 – SN 1975021", time: "07/10/2026 10:12", status: "Hoàn tất" },
  { code: "PN-2026-100", type: "Nhập kho", object: "Phụ kiện ghế đàn – 30 bộ", time: "06/10/2026 14:08", status: "Hoàn tất" },
  { code: "PX-2026-075", type: "Xuất kho", object: "Showroom Quận 3 – 3 đàn", time: "28/09/2026 15:20", status: "Hoàn tất" },
  { code: "PN-2026-091", type: "Nhập kho", object: "Lô Yamaha YUS5 – 6 đàn", time: "17/09/2026 09:35", status: "Hoàn tất" },
  { code: "SC-2026-024", type: "Sửa chữa", object: "Kawai K500 – SN 2210348", time: "05/09/2026 11:40", status: "Hoàn tất" },
  { code: "KK-2026-008", type: "Kiểm kê", object: "Kho trung tâm – Khu C", time: "22/08/2026 16:10", status: "Hoàn tất" },
  { code: "PX-2026-062", type: "Xuất kho", object: "Showroom Tân Bình – 4 đàn", time: "09/08/2026 13:25", status: "Hoàn tất" },
  { code: "PN-2026-074", type: "Nhập kho", object: "Lô Roland GP9 – 5 đàn", time: "18/07/2026 08:50", status: "Hoàn tất" },
  { code: "SC-2026-017", type: "Sửa chữa", object: "Yamaha U3 – SN 5180244", time: "26/06/2026 10:15", status: "Hoàn tất" },
  { code: "PN-2026-052", type: "Nhập kho", object: "Linh kiện búa đàn – 24 bộ", time: "14/05/2026 14:42", status: "Hoàn tất" },
  { code: "PX-2026-038", type: "Xuất kho", object: "Showroom Phú Nhuận – 2 đàn", time: "03/04/2026 09:08", status: "Hoàn tất" },
  { code: "KK-2026-003", type: "Kiểm kê", object: "Kho trung tâm – Toàn kho", time: "15/01/2026 17:30", status: "Hoàn tất" },
];

const fileSafeDate = (value) => value.replaceAll("/", "-");
const toIsoDate = (value) => {
  const [day, month, year] = value.split("/");
  return day && month && year ? `${year}-${month}-${day}` : "";
};
const fromIsoDate = (value) => value ? value.split("-").reverse().join("/") : "";
const isoLocalDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const parseDisplayDate = (value) => {
  const [day, month, year] = value.split("/").map(Number);
  return day && month && year ? new Date(Date.UTC(year, month - 1, day)) : null;
};
const compactDate = (date) => `${String(date.getUTCDate()).padStart(2, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
const makeFlowValue = (seed, index, offset) => 24 + ((seed * 13 + index * 17 + offset) % 67);
const getRangeGrouping = (fromDate, toDate) => {
  const start = parseDisplayDate(fromDate);
  const end = parseDisplayDate(toDate);
  if (!start || !end) return "ngày";
  const days = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  return days <= 31 ? "ngày" : days <= 120 ? "tuần" : "tháng";
};
const makeCustomReport = (mode, singleDate, fromDate, toDate) => {
  if (mode === "day") {
    const date = parseDisplayDate(singleDate) || new Date(Date.UTC(2026, 9, 14));
    const seed = date.getUTCDate() + date.getUTCMonth() * 31;
    const labels = ["00–04", "04–08", "08–12", "12–16", "16–20", "20–24"];
    const flow = labels.map((label, index) => ({ label, inbound: makeFlowValue(seed, index, 9), outbound: makeFlowValue(seed, index, 31) }));
    return { label: `Ngày ${singleDate}`, summary: { inventory: `${(2.3 + (seed % 25) / 100).toFixed(2).replace(".", ",")} tỷ`, inbound: String(flow.reduce((sum, item) => sum + item.inbound, 0)), outbound: String(flow.reduce((sum, item) => sum + item.outbound, 0)), repair: String(6 + seed % 9) }, flow };
  }
  const start = parseDisplayDate(fromDate) || new Date(Date.UTC(2026, 9, 1));
  const end = parseDisplayDate(toDate) || start;
  const totalDays = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  const seed = start.getUTCDate() + start.getUTCMonth() * 31 + totalDays;
  let flow;
  if (totalDays <= 31) {
    flow = Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(start.getTime() + index * 86400000);
      return { label: compactDate(date), inbound: makeFlowValue(seed, index, 7), outbound: makeFlowValue(seed, index, 23) };
    });
  } else if (totalDays <= 120) {
    const weekCount = Math.ceil(totalDays / 7);
    flow = Array.from({ length: weekCount }, (_, index) => {
      const weekStart = new Date(start.getTime() + index * 7 * 86400000);
      const weekEnd = new Date(Math.min(end.getTime(), weekStart.getTime() + 6 * 86400000));
      return { label: `${compactDate(weekStart)}–${compactDate(weekEnd)}`, inbound: makeFlowValue(seed, index, 17) * Math.min(7, totalDays - index * 7), outbound: makeFlowValue(seed, index, 37) * Math.min(7, totalDays - index * 7) };
    });
  } else {
    flow = [];
    let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    let index = 0;
    while (cursor <= end) {
      const monthStart = new Date(Math.max(cursor.getTime(), start.getTime()));
      const nextMonth = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
      const monthEnd = new Date(Math.min(end.getTime(), nextMonth.getTime() - 86400000));
      const activeDays = Math.floor((monthEnd - monthStart) / 86400000) + 1;
      flow.push({ label: `T${cursor.getUTCMonth() + 1}/${cursor.getUTCFullYear()}`, inbound: makeFlowValue(seed, index, 11) * activeDays, outbound: makeFlowValue(seed, index, 29) * activeDays });
      cursor = nextMonth;
      index += 1;
    }
  }
  return { label: `Từ ${fromDate} đến ${toDate}`, summary: { inventory: `${(2.35 + (totalDays % 30) / 100).toFixed(2).replace(".", ",")} tỷ`, inbound: String(flow.reduce((sum, item) => sum + item.inbound, 0)), outbound: String(flow.reduce((sum, item) => sum + item.outbound, 0)), repair: String(8 + totalDays % 13) }, flow };
};
const periodOptions = [
  ...Object.entries(periods).map(([value, item]) => ({ value, label: item.label })),
  { value: "range", label: "Khoảng ngày" },
];

export default function ReportManagement() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(role)) {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const [period, setPeriod] = useState("month");
  const [dateFrom, setDateFrom] = useState("01/10/2026");
  const [dateTo, setDateTo] = useState("14/10/2026");
  const [toast, setToast] = useState("");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [activityPage, setActivityPage] = useState(1);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const periodRef = useRef(null);
  const dateFromRef = useRef(null);
  const dateToRef = useRef(null);
  const data = useMemo(() => period === "range"
    ? makeCustomReport(period, "", dateFrom, dateTo)
    : periods[period], [period, dateFrom, dateTo]);
  const reportLabel = period === "range" ? `Từ ${dateFrom} đến ${dateTo}`
      : data.label;
  const reportGrouping = useMemo(() => {
    if (period === "quarter" || period === "year") return "month";
    if (period !== "range") return "day";
    const grouping = getRangeGrouping(dateFrom, dateTo);
    return grouping === "tuần" ? "week" : grouping === "tháng" ? "month" : "day";
  }, [period, dateFrom, dateTo]);
  const reportFlow = inventorySummary?.flow ?? [];
  const maxFlow = useMemo(() => Math.max(1, ...reportFlow.flatMap((item) => [item.inbound, item.outbound])), [reportFlow]);
  const stockGroups = useMemo(() => {
    const total = inventorySummary?.stockTotal ?? 0;
    return (inventorySummary?.stockComposition ?? []).map((item, index) => ({
      ...item,
      color: stockColors[index % stockColors.length],
      value: total > 0 ? item.count / total * 100 : 0,
    }));
  }, [inventorySummary]);
  const stockGradient = useMemo(() => {
    if (stockGroups.length === 0) return "#e2e8f0";
    let cursor = 0;
    const segments = stockGroups.map((item) => {
      const start = cursor;
      cursor += item.value;
      return `${item.color} ${start}% ${cursor}%`;
    });
    return `conic-gradient(${segments.join(",")})`;
  }, [stockGroups]);
  const filteredActivityRows = useMemo(() => {
    const rangeStart = parseDisplayDate(dateFrom);
    const rangeEnd = parseDisplayDate(dateTo);
    return recentRows.filter((row) => {
      const rowDate = parseDisplayDate(row.time.split(" ")[0]);
      if (!rowDate) return false;
      if (period === "month") return rowDate.getUTCFullYear() === 2026 && rowDate.getUTCMonth() === 9;
      if (period === "quarter") return rowDate.getUTCFullYear() === 2026 && rowDate.getUTCMonth() >= 9 && rowDate.getUTCMonth() <= 11;
      if (period === "year") return rowDate.getUTCFullYear() === 2026 && rowDate.getUTCMonth() <= 9;
      return period === "range" && rangeStart && rangeEnd && rowDate >= rangeStart && rowDate <= rangeEnd;
    });
  }, [period, dateFrom, dateTo]);
  const activityPageSize = 10;
  const activityPageCount = Math.max(1, Math.ceil(filteredActivityRows.length / activityPageSize));
  const activityRows = filteredActivityRows.slice((activityPage - 1) * activityPageSize, activityPage * activityPageSize);
  const selectedDateRange = useMemo(() => {
    if (period === "range") return { from: toIsoDate(dateFrom), to: toIsoDate(dateTo) };
    const today = new Date();
    const start = period === "year"
      ? new Date(today.getFullYear(), 0, 1)
      : period === "quarter"
        ? new Date(today.getFullYear(), today.getMonth() - today.getMonth() % 3, 1)
        : new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: isoLocalDate(start), to: isoLocalDate(today) };
  }, [period, dateFrom, dateTo]);

  useEffect(() => {
    const closeDropdown = (event) => {
      if (!periodRef.current?.contains(event.target)) setPeriodOpen(false);
    };
    document.addEventListener("mousedown", closeDropdown);
    return () => document.removeEventListener("mousedown", closeDropdown);
  }, []);

  useEffect(() => { setActivityPage(1); }, [period, dateFrom, dateTo]);

  useEffect(() => {
    if (role && !isOwner) return undefined;
    let active = true;
    if (!selectedDateRange.from || !selectedDateRange.to) return undefined;
    setSummaryLoading(true);
    setSummaryError("");
    reportService.getInventorySummary(selectedDateRange.from, selectedDateRange.to, reportGrouping)
      .then((result) => { if (active) setInventorySummary(result); })
      .catch(() => { if (active) { setInventorySummary(null); setSummaryError("Không thể tải số lượng thực tế từ kho."); } })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [selectedDateRange, reportGrouping, role, isOwner]);

  const openDatePicker = (ref) => {
    const input = ref.current;
    if (!input) return;
    if (typeof input.showPicker === "function") input.showPicker();
    else { input.focus(); input.click(); }
  };

  const handleDatePickerKey = (event, ref) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDatePicker(ref);
    }
  };

  const exportReport = () => {
    const lines = [
      ["Báo cáo", reportLabel], ["Tổng giá trị kho", data.summary.inventory],
      ["Số lượng nhập", inventorySummary?.receivedCount ?? 0], ["Số lượng xuất", inventorySummary?.outboundCount ?? 0],
      ["Đang sửa chữa", data.summary.repair], [],
      ["Mã phiếu", "Loại", "Nội dung", "Thời gian", "Trạng thái"],
      ...filteredActivityRows.map((row) => [row.code, row.type, row.object, row.time, row.status]),
    ];
    const csv = `\uFEFF${lines.map((line) => line.map((cell = "") => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    const dateSuffix = period === "range" ? `${fileSafeDate(dateFrom)}_${fileSafeDate(dateTo)}` : `${period}-2026`;
    link.download = `bao-cao-${dateSuffix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setToast("Đã xuất báo cáo CSV thành công.");
  };

  const cards = [
    { title: "Tổng giá trị tồn kho", value: data.summary.inventory, note: "+5,2% so với kỳ trước", icon: Boxes, tone: "violet", trend: "up" },
    { title: "Sản phẩm đã nhập", value: summaryLoading ? "Đang tải..." : `${inventorySummary?.receivedCount ?? 0} sản phẩm`, note: "Sản phẩm thực tế đã nhập trong kỳ", icon: ArrowDownToLine, tone: "blue", trend: "info" },
    { title: "Sản phẩm đã xuất", value: summaryLoading ? "Đang tải..." : `${inventorySummary?.outboundCount ?? 0} sản phẩm`, note: "Phiếu xuất đã hoàn tất trong kỳ", icon: ArrowUpFromLine, tone: "green", trend: "info" },
    { title: "Sản phẩm cũ chờ sửa chữa", value: summaryLoading ? "Đang tải..." : `${inventorySummary?.usedWaitingRepairCount ?? 0} sản phẩm`, note: "Số lượng hiện tại trong kho", icon: Wrench, tone: "orange", trend: "info" },
  ];

  if (role && !isOwner) {
    return null;
  }

  return <div className="personnel-layout">
    <Sidebar />
    <main className="personnel-main">
      <Header />
      {toast && <div className="report-toast" role="status"><CheckCircle2 size={19} /><span>{toast}</span><button onClick={() => setToast("")}>×</button></div>}
      <div className="report-container">
        <header className="report-header">
          <div className="report-heading-copy">
            <div className="report-heading-icon"><ChartNoAxesColumn size={23} /></div>
            <div><h1>Báo cáo tổng quan</h1><p>Theo dõi tình hình kho hàng và hiệu quả vận hành</p></div>
          </div>
          <div className="report-header-actions">
            <div className="report-filter-field" ref={periodRef}>
              <span>Kỳ báo cáo</span>
              <button type="button" className={`report-period ${periodOpen ? "open" : ""}`} aria-haspopup="listbox" aria-expanded={periodOpen} onClick={() => setPeriodOpen((current) => !current)}>
                <ChartNoAxesColumn size={16} /><span>{periodOptions.find((item) => item.value === period)?.label}</span><ChevronDown size={15} />
              </button>
              {periodOpen && <div className="report-period-menu" role="listbox">
                {periodOptions.map((option) => <button type="button" role="option" aria-selected={period === option.value} className={period === option.value ? "active" : ""} key={option.value}
                  onClick={() => { setPeriod(option.value); setPeriodOpen(false); }}>{option.label}{period === option.value && <CheckCircle2 size={15} />}</button>)}
              </div>}
            </div>
            {period === "range" && <div className="report-date-range">
              <div className="report-date-field"><span>Từ ngày</span><div className="report-date-input report-date-picker" role="button" tabIndex={0} onClick={() => openDatePicker(dateFromRef)} onKeyDown={(event) => handleDatePickerKey(event, dateFromRef)}><CalendarDays size={16} /><strong>{dateFrom || "dd/MM/yyyy"}</strong><input ref={dateFromRef} className="report-native-date" aria-label="Chọn từ ngày" type="date" value={toIsoDate(dateFrom)} max={toIsoDate(dateTo) || "2026-10-14"} onChange={(event) => setDateFrom(fromIsoDate(event.target.value))} /></div></div>
              <span className="report-date-separator">–</span>
              <div className="report-date-field"><span>Đến ngày</span><div className="report-date-input report-date-picker" role="button" tabIndex={0} onClick={() => openDatePicker(dateToRef)} onKeyDown={(event) => handleDatePickerKey(event, dateToRef)}><CalendarDays size={16} /><strong>{dateTo || "dd/MM/yyyy"}</strong><input ref={dateToRef} className="report-native-date" aria-label="Chọn đến ngày" type="date" value={toIsoDate(dateTo)} min={toIsoDate(dateFrom)} max="2026-10-14" onChange={(event) => setDateTo(fromIsoDate(event.target.value))} /></div></div>
            </div>}
            <button className="report-export" onClick={exportReport}><Download size={17} />Xuất báo cáo</button>
          </div>
        </header>

        <section className="report-kpis">
          {cards.map(({ title, value, note, icon: Icon, tone, trend }) => <article className="report-kpi" key={title}>
            <div className={`report-kpi-icon ${tone}`}><Icon size={21} /></div>
            <div className="report-kpi-label">{title}</div><strong>{value}</strong>
            <span className={`report-kpi-trend ${trend}`}>{trend === "up" ? <TrendingUp size={14} /> : trend === "down" ? <TrendingDown size={14} /> : null}{note}</span>
          </article>)}
        </section>
        {summaryError && <p className="report-summary-error" role="alert">{summaryError}</p>}

        <section className="report-main-grid">
          <article className="report-panel report-flow-panel">
            <div className="report-panel-head"><div><h2>Biến động nhập – xuất kho</h2><p>{period === "month" ? "Các ngày có phát sinh nhập hoặc xuất trong tháng" : period === "quarter" ? "Lượng nhập xuất theo từng tháng trong quý IV" : period === "year" ? "Lượng nhập xuất từ tháng 1 đến tháng 10/2026" : `Khoảng đã chọn được tổng hợp theo ${getRangeGrouping(dateFrom, dateTo)}`}</p></div><div className="report-chart-meta"><span className="report-chart-unit">Đơn vị: sản phẩm</span><div className="report-legend"><span><i className="inbound" />Số lượng nhập</span><span><i className="outbound" />Số lượng xuất</span></div></div></div>
            <div className="report-chart">
              <div className="report-y-axis"><span>{maxFlow}</span><span>{Math.round(maxFlow * .75)}</span><span>{Math.round(maxFlow * .5)}</span><span>{Math.round(maxFlow * .25)}</span><span>0</span></div>
              <div className="report-bars">{reportFlow.map((item) => <div className="report-bar-group" key={item.label} title={`${item.label}: Nhập ${item.inbound}, Xuất ${item.outbound}`}>
                <div className="report-bar-stack"><i className="report-bar inbound" style={{ height: `${item.inbound / maxFlow * 100}%` }} /><i className="report-bar outbound" style={{ height: `${item.outbound / maxFlow * 100}%` }} /></div><span>{item.label}</span>
              </div>)}</div>
            </div>
            <p className="report-chart-note"><strong>Cách tính:</strong> Nhập kho tính theo sản phẩm đã được tạo thực tế trong kho; xuất kho tính theo sản phẩm thuộc phiếu xuất đã hoàn tất trong kỳ.</p>
          </article>

          <article className="report-panel report-stock-panel">
            <div className="report-panel-head"><div><h2>Cơ cấu tồn kho</h2><p>Theo nhóm sản phẩm</p></div><button aria-label="Làm mới"><RefreshCw size={16} /></button></div>
            <div className="report-donut-wrap"><div className="report-donut" style={{ background: stockGradient }}><div><strong>{summaryLoading ? "…" : inventorySummary?.stockTotal ?? 0}</strong><span>Sản phẩm</span></div></div>
              <div className="report-stock-legend">{stockGroups.map((item) => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><strong>{item.count} ({item.value.toFixed(1)}%)</strong></div>)}</div>
            </div>
          </article>
        </section>

        <section className="report-bottom-grid">
          <article className="report-panel report-activity">
            <div className="report-panel-head"><div><h2>Hoạt động gần đây</h2><p>Cập nhật mới nhất trong hệ thống</p></div><button className="report-text-button">Xem tất cả</button></div>
            <div className="report-table-wrap"><table><thead><tr><th>Mã phiếu</th><th>Loại nghiệp vụ</th><th>Nội dung</th><th>Thời gian</th><th>Trạng thái</th></tr></thead>
              <tbody>{activityRows.length > 0 ? activityRows.map((row) => <tr key={row.code}><td><strong>{row.code}</strong></td><td>{row.type}</td><td>{row.object}</td><td>{row.time}</td><td><span className={`report-status ${row.status === "Hoàn tất" ? "done" : row.status === "Đang xử lý" ? "working" : "waiting"}`}>{row.status}</span></td></tr>) : <tr><td className="report-table-empty" colSpan="5">Không có hoạt động trong kỳ báo cáo đã chọn.</td></tr>}</tbody>
            </table></div>
            <div className="report-pagination">
              <span>{filteredActivityRows.length > 0 ? `Hiển thị ${(activityPage - 1) * activityPageSize + 1}–${Math.min(activityPage * activityPageSize, filteredActivityRows.length)} trong ${filteredActivityRows.length} hoạt động` : "0 hoạt động"}</span>
              {filteredActivityRows.length > 0 && <div><button type="button" aria-label="Trang trước" disabled={activityPage === 1} onClick={() => setActivityPage((page) => page - 1)}><ChevronLeft size={15} /></button>
                {Array.from({ length: activityPageCount }, (_, index) => index + 1).map((page) => <button type="button" className={activityPage === page ? "active" : ""} aria-current={activityPage === page ? "page" : undefined} key={page} onClick={() => setActivityPage(page)}>{page}</button>)}
                <button type="button" aria-label="Trang sau" disabled={activityPage === activityPageCount} onClick={() => setActivityPage((page) => page + 1)}><ChevronRight size={15} /></button></div>}
            </div>
          </article>
        </section>
      </div>
    </main>
  </div>;
}
