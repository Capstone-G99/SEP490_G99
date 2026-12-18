import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authStorage';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarDays,
  ChartNoAxesColumn,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import MobileSelect from '../../components/common/MobileSelect';
import MobileDatePicker from '../../components/common/MobileDatePicker';
import reportService from '../../api/reportService';
import './ReportManagement.css';

const periods = {
  month: {
    label: 'Tháng này',
    summary: { inventory: '2,45 tỷ', inbound: '128', outbound: '94', repair: '12' },
    flow: [
      { label: '01/10', inbound: 12, outbound: 0 },
      { label: '02/10', inbound: 0, outbound: 7 },
      { label: '04/10', inbound: 18, outbound: 5 },
      { label: '05/10', inbound: 9, outbound: 0 },
      { label: '07/10', inbound: 0, outbound: 14 },
      { label: '08/10', inbound: 21, outbound: 8 },
      { label: '09/10', inbound: 6, outbound: 12 },
      { label: '10/10', inbound: 15, outbound: 0 },
      { label: '11/10', inbound: 0, outbound: 16 },
      { label: '12/10', inbound: 19, outbound: 9 },
      { label: '13/10', inbound: 8, outbound: 13 },
      { label: '14/10', inbound: 20, outbound: 10 },
    ],
  },
  quarter: {
    label: 'Quý này',
    summary: { inventory: '2,58 tỷ', inbound: '96', outbound: '78', repair: '14' },
    flow: [
      { label: 'T10', inbound: 96, outbound: 78 },
      { label: 'T11', inbound: 0, outbound: 0 },
      { label: 'T12', inbound: 0, outbound: 0 },
    ],
  },
  year: {
    label: 'Năm nay',
    summary: { inventory: '2,71 tỷ', inbound: '1.248', outbound: '1.036', repair: '108' },
    flow: [
      { label: 'T1', inbound: 42, outbound: 35 },
      { label: 'T2', inbound: 51, outbound: 39 },
      { label: 'T3', inbound: 59, outbound: 48 },
      { label: 'T4', inbound: 55, outbound: 52 },
      { label: 'T5', inbound: 67, outbound: 56 },
      { label: 'T6', inbound: 73, outbound: 61 },
      { label: 'T7', inbound: 70, outbound: 64 },
      { label: 'T8', inbound: 79, outbound: 68 },
      { label: 'T9', inbound: 84, outbound: 73 },
      { label: 'T10', inbound: 91, outbound: 78 },
    ],
  },
};

const stockColors = ['#7c3aed', '#a78bfa', '#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#cbd5e1'];
const MOBILE_QUERY = '(max-width: 768px)';

const fileSafeDate = (value) => value.replaceAll('/', '-');
const toIsoDate = (value) => {
  const [day, month, year] = value.split('/');
  return day && month && year ? `${year}-${month}-${day}` : '';
};
const fromIsoDate = (value) => (value ? value.split('-').reverse().join('/') : '');
const isoLocalDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const formatActivityTime = (value) =>
  value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString('vi-VN') : '—';
const activityStatus = (rawStatus) => {
  const status = String(rawStatus || '').toLowerCase();
  if (['completed', 'approved', 'đã hoàn thành'].includes(status)) {
    return { label: 'Hoàn tất', tone: 'done' };
  }
  if (['in_progress', 'inprogress', 'processing', 'repairing', 'đang sửa chữa'].includes(status)) {
    return { label: 'Đang xử lý', tone: 'working' };
  }
  if (status === 'submitted') {
    return { label: 'Chờ duyệt', tone: 'waiting' };
  }
  if (status === 'pending' || status === 'draft') {
    return { label: 'Chờ thực hiện', tone: 'waiting' };
  }
  if (status === 'rejected') {
    return { label: 'Yêu cầu kiểm lại', tone: 'waiting' };
  }
  if (status === 'cancelled' || status === 'canceled') {
    return { label: 'Đã hủy', tone: 'waiting' };
  }
  return { label: rawStatus || 'Chưa xác định', tone: 'waiting' };
};
const parseDisplayDate = (value) => {
  const [day, month, year] = value.split('/').map(Number);
  return day && month && year ? new Date(Date.UTC(year, month - 1, day)) : null;
};
const compactDate = (date) =>
  `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
const makeFlowValue = (seed, index, offset) => 24 + ((seed * 13 + index * 17 + offset) % 67);
const getRangeGrouping = (fromDate, toDate) => {
  const start = parseDisplayDate(fromDate);
  const end = parseDisplayDate(toDate);
  if (!start || !end) {
    return 'ngày';
  }
  const days = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  return days <= 31 ? 'ngày' : days <= 120 ? 'tuần' : 'tháng';
};
const makeCustomReport = (mode, singleDate, fromDate, toDate) => {
  if (mode === 'day') {
    const date = parseDisplayDate(singleDate) || new Date(Date.UTC(2026, 9, 14));
    const seed = date.getUTCDate() + date.getUTCMonth() * 31;
    const labels = ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24'];
    const flow = labels.map((label, index) => ({
      label,
      inbound: makeFlowValue(seed, index, 9),
      outbound: makeFlowValue(seed, index, 31),
    }));
    return {
      label: `Ngày ${singleDate}`,
      summary: {
        inventory: `${(2.3 + (seed % 25) / 100).toFixed(2).replace('.', ',')} tỷ`,
        inbound: String(flow.reduce((sum, item) => sum + item.inbound, 0)),
        outbound: String(flow.reduce((sum, item) => sum + item.outbound, 0)),
        repair: String(6 + (seed % 9)),
      },
      flow,
    };
  }
  const start = parseDisplayDate(fromDate) || new Date(Date.UTC(2026, 9, 1));
  const end = parseDisplayDate(toDate) || start;
  const totalDays = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  const seed = start.getUTCDate() + start.getUTCMonth() * 31 + totalDays;
  let flow;
  if (totalDays <= 31) {
    flow = Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(start.getTime() + index * 86400000);
      return {
        label: compactDate(date),
        inbound: makeFlowValue(seed, index, 7),
        outbound: makeFlowValue(seed, index, 23),
      };
    });
  } else if (totalDays <= 120) {
    const weekCount = Math.ceil(totalDays / 7);
    flow = Array.from({ length: weekCount }, (_, index) => {
      const weekStart = new Date(start.getTime() + index * 7 * 86400000);
      const weekEnd = new Date(Math.min(end.getTime(), weekStart.getTime() + 6 * 86400000));
      return {
        label: `${compactDate(weekStart)}–${compactDate(weekEnd)}`,
        inbound: makeFlowValue(seed, index, 17) * Math.min(7, totalDays - index * 7),
        outbound: makeFlowValue(seed, index, 37) * Math.min(7, totalDays - index * 7),
      };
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
      flow.push({
        label: `T${cursor.getUTCMonth() + 1}/${cursor.getUTCFullYear()}`,
        inbound: makeFlowValue(seed, index, 11) * activeDays,
        outbound: makeFlowValue(seed, index, 29) * activeDays,
      });
      cursor = nextMonth;
      index += 1;
    }
  }
  return {
    label: `Từ ${fromDate} đến ${toDate}`,
    summary: {
      inventory: `${(2.35 + (totalDays % 30) / 100).toFixed(2).replace('.', ',')} tỷ`,
      inbound: String(flow.reduce((sum, item) => sum + item.inbound, 0)),
      outbound: String(flow.reduce((sum, item) => sum + item.outbound, 0)),
      repair: String(8 + (totalDays % 13)),
    },
    flow,
  };
};
const periodOptions = [
  ...Object.entries(periods).map(([value, item]) => ({ value, label: item.label })),
  { value: 'range', label: 'Khoảng ngày' },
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

  const [period, setPeriod] = useState('month');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const initialToday = new Date();
  const [dateFrom, setDateFrom] = useState(
    fromIsoDate(isoLocalDate(new Date(initialToday.getFullYear(), initialToday.getMonth(), 1))),
  );
  const [dateTo, setDateTo] = useState(fromIsoDate(isoLocalDate(initialToday)));
  const [toast, setToast] = useState('');
  const [periodOpen, setPeriodOpen] = useState(false);
  const [activityPage, setActivityPage] = useState(1);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const periodRef = useRef(null);
  const dateFromRef = useRef(null);
  const dateToRef = useRef(null);
  const flowScrollRef = useRef(null);
  const activityHeadingRef = useRef(null);
  const data = useMemo(
    () => (period === 'range' ? makeCustomReport(period, '', dateFrom, dateTo) : periods[period]),
    [period, dateFrom, dateTo],
  );
  const reportLabel = period === 'range' ? `Từ ${dateFrom} đến ${dateTo}` : data.label;
  const reportGrouping = useMemo(() => {
    if (period === 'quarter' || period === 'year') {
      return 'month';
    }
    if (period !== 'range') {
      return 'day';
    }
    const grouping = getRangeGrouping(dateFrom, dateTo);
    return grouping === 'tuần' ? 'week' : grouping === 'tháng' ? 'month' : 'day';
  }, [period, dateFrom, dateTo]);
  const reportFlow = inventorySummary?.flow ?? [];
  const maxFlow = useMemo(
    () => Math.max(1, ...reportFlow.flatMap((item) => [item.inbound, item.outbound])),
    [reportFlow],
  );
  const flowTickStep = Math.max(1, Math.ceil(maxFlow / 4));
  const flowAxisMax = flowTickStep * 4;
  const flowTicks = Array.from({ length: 5 }, (_, index) => ({
    value: flowAxisMax - index * flowTickStep,
    position: index * 25,
  }));
  const stockGroups = useMemo(() => {
    const total = inventorySummary?.stockTotal ?? 0;
    return (inventorySummary?.stockComposition ?? []).map((item, index) => ({
      ...item,
      color: stockColors[index % stockColors.length],
      value: total > 0 ? (item.count / total) * 100 : 0,
    }));
  }, [inventorySummary]);
  const stockGradient = useMemo(() => {
    if (stockGroups.length === 0) {
      return '#e2e8f0';
    }
    let cursor = 0;
    const segments = stockGroups.map((item) => {
      const start = cursor;
      cursor += item.value;
      return `${item.color} ${start}% ${cursor}%`;
    });
    return `conic-gradient(${segments.join(',')})`;
  }, [stockGroups]);
  const filteredActivityRows = useMemo(() => {
    return (inventorySummary?.activities || []).map((item) => ({
      code: item.code,
      type: item.type,
      object: item.description,
      time: formatActivityTime(item.occurredAt),
      ...activityStatus(item.status),
    }));
  }, [inventorySummary]);
  const activityPageSize = 10;
  const activityPageCount = Math.max(1, Math.ceil(filteredActivityRows.length / activityPageSize));
  const currentActivityPage = Math.min(activityPage, activityPageCount);
  const activityStart = (currentActivityPage - 1) * activityPageSize;
  const activityEnd = Math.min(activityStart + activityPageSize, filteredActivityRows.length);
  const activityRows = filteredActivityRows.slice(activityStart, activityEnd);
  const activityPages = Array.from({ length: activityPageCount }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === activityPageCount || Math.abs(page - currentActivityPage) <= 1,
  );
  const changeActivityPage = (nextPage) => {
    setActivityPage(nextPage);
    activityHeadingRef.current?.scrollIntoView({ block: 'start' });
    activityHeadingRef.current?.focus({ preventScroll: true });
  };
  const selectedDateRange = useMemo(() => {
    if (period === 'range') {
      return { from: toIsoDate(dateFrom), to: toIsoDate(dateTo) };
    }
    const today = new Date();
    const start =
      period === 'year'
        ? new Date(today.getFullYear(), 0, 1)
        : period === 'quarter'
          ? new Date(today.getFullYear(), today.getMonth() - (today.getMonth() % 3), 1)
          : new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: isoLocalDate(start), to: isoLocalDate(today) };
  }, [period, dateFrom, dateTo]);

  useEffect(() => {
    const closeDropdown = (event) => {
      if (!periodRef.current?.contains(event.target)) {
        setPeriodOpen(false);
      }
    };
    document.addEventListener('mousedown', closeDropdown);
    return () => document.removeEventListener('mousedown', closeDropdown);
  }, []);

  useEffect(() => {
    setActivityPage(1);
  }, [period, dateFrom, dateTo, isMobile]);
  useEffect(() => {
    if (flowScrollRef.current) {
      flowScrollRef.current.scrollLeft = 0;
    }
  }, [period, dateFrom, dateTo, inventorySummary]);

  useEffect(() => {
    if (role && !isOwner) {
      return undefined;
    }
    let active = true;
    if (!selectedDateRange.from || !selectedDateRange.to) {
      return undefined;
    }
    setSummaryLoading(true);
    setSummaryError('');
    reportService
      .getInventorySummary(selectedDateRange.from, selectedDateRange.to, reportGrouping)
      .then((result) => {
        if (active) {
          setInventorySummary(result);
        }
      })
      .catch(() => {
        if (active) {
          setInventorySummary(null);
          setSummaryError('Không thể tải số lượng thực tế từ kho.');
        }
      })
      .finally(() => {
        if (active) {
          setSummaryLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedDateRange, reportGrouping, role, isOwner]);

  const openDatePicker = (ref) => {
    const input = ref.current;
    if (!input) {
      return;
    }
    if (typeof input.showPicker === 'function') {
      input.showPicker();
    } else {
      input.focus();
      input.click();
    }
  };

  const handleDatePickerKey = (event, ref) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDatePicker(ref);
    }
  };

  const exportReport = () => {
    const lines = [
      ['Báo cáo', reportLabel],
      ['Phiếu nhập', inventorySummary?.operations?.inbound?.records ?? 0],
      ['Sản phẩm nhập', inventorySummary?.operations?.inbound?.quantity ?? 0],
      ['Đơn xuất', inventorySummary?.operations?.outbound?.records ?? 0],
      ['Sản phẩm xuất', inventorySummary?.operations?.outbound?.quantity ?? 0],
      ['Lệnh sửa chữa', inventorySummary?.operations?.repair?.total ?? 0],
      ['Nhiệm vụ kiểm kê', inventorySummary?.operations?.audit?.total ?? 0],
      [],
      ['Mã phiếu', 'Loại', 'Nội dung', 'Thời gian', 'Trạng thái'],
      ...filteredActivityRows.map((row) => [row.code, row.type, row.object, row.time, row.label]),
    ];
    const csv = `\uFEFF${lines.map((line) => line.map((cell = '') => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    const dateSuffix =
      period === 'range'
        ? `${fileSafeDate(dateFrom)}_${fileSafeDate(dateTo)}`
        : `${period}-${new Date().getFullYear()}`;
    link.download = `bao-cao-${dateSuffix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setToast('Đã xuất báo cáo CSV thành công.');
  };

  const cards = [
    {
      title: 'Nhập hàng',
      value: summaryLoading
        ? 'Đang tải...'
        : `${inventorySummary?.operations?.inbound?.quantity ?? 0} sản phẩm`,
      note: `${inventorySummary?.operations?.inbound?.records ?? 0} phiếu nhập trong kỳ`,
      icon: ArrowDownToLine,
      tone: 'blue',
      trend: 'info',
    },
    {
      title: 'Xuất hàng',
      value: summaryLoading
        ? 'Đang tải...'
        : `${inventorySummary?.operations?.outbound?.quantity ?? 0} sản phẩm`,
      note: `${inventorySummary?.operations?.outbound?.records ?? 0} đơn xuất trong kỳ`,
      icon: ArrowUpFromLine,
      tone: 'green',
      trend: 'info',
    },
    {
      title: 'Sửa chữa',
      value: summaryLoading
        ? 'Đang tải...'
        : `${inventorySummary?.operations?.repair?.total ?? 0} lệnh`,
      note: `${inventorySummary?.operations?.repair?.inProgress ?? 0} đang xử lý · ${inventorySummary?.operations?.repair?.completed ?? 0} hoàn tất`,
      icon: Wrench,
      tone: 'orange',
      trend: 'info',
    },
    {
      title: 'Kiểm kê',
      value: summaryLoading
        ? 'Đang tải...'
        : `${inventorySummary?.operations?.audit?.total ?? 0} nhiệm vụ`,
      note: `${inventorySummary?.operations?.audit?.pendingReview ?? 0} chờ duyệt · ${inventorySummary?.operations?.audit?.overdue ?? 0} quá hạn`,
      icon: ClipboardCheck,
      tone: 'violet',
      trend: 'info',
    },
  ];

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout report-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        {toast && (
          <div
            className="report-toast"
            role="status"
          >
            <CheckCircle2 size={19} />
            <span>{toast}</span>
            <button onClick={() => setToast('')}>×</button>
          </div>
        )}
        <div className="report-container">
          <header className="report-header">
            <div className="report-heading-copy">
              <div className="report-heading-icon">
                <ChartNoAxesColumn size={23} />
              </div>
              <div>
                <h1>Báo cáo tổng quan</h1>
                <p>Theo dõi tình hình kho hàng và hiệu quả vận hành</p>
              </div>
            </div>
            <div className="report-header-actions">
              <div
                className="report-filter-field"
                ref={periodRef}
              >
                <label htmlFor="report-period">Kỳ báo cáo</label>
                {isMobile ? (
                  <MobileSelect
                    id="report-period"
                    label="Kỳ báo cáo"
                    value={period}
                    onChange={setPeriod}
                    options={periodOptions}
                  />
                ) : (
                  <>
                    <button
                      id="report-period"
                      type="button"
                      className={`report-period ${periodOpen ? 'open' : ''}`}
                      aria-haspopup="listbox"
                      aria-expanded={periodOpen}
                      onClick={() => setPeriodOpen((current) => !current)}
                    >
                      <ChartNoAxesColumn size={16} />
                      <span>{periodOptions.find((item) => item.value === period)?.label}</span>
                      <ChevronDown size={15} />
                    </button>
                    {periodOpen && (
                      <div
                        className="report-period-menu"
                        role="listbox"
                      >
                        {periodOptions.map((option) => (
                          <button
                            type="button"
                            role="option"
                            aria-selected={period === option.value}
                            className={period === option.value ? 'active' : ''}
                            key={option.value}
                            onClick={() => {
                              setPeriod(option.value);
                              setPeriodOpen(false);
                            }}
                          >
                            {option.label}
                            {period === option.value && <CheckCircle2 size={15} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
              {period === 'range' && (
                <div className="report-date-range">
                  <div className="report-date-field">
                    <label htmlFor="report-date-from">Từ ngày</label>
                    {isMobile ? (
                      <MobileDatePicker
                        id="report-date-from"
                        label="Từ ngày"
                        value={toIsoDate(dateFrom)}
                        max={toIsoDate(dateTo) || isoLocalDate(new Date())}
                        onChange={(value) => setDateFrom(fromIsoDate(value))}
                      />
                    ) : (
                      <div
                        id="report-date-from"
                        className="report-date-input report-date-picker"
                        role="button"
                        tabIndex={0}
                        onClick={() => openDatePicker(dateFromRef)}
                        onKeyDown={(event) => handleDatePickerKey(event, dateFromRef)}
                      >
                        <CalendarDays size={16} />
                        <strong>{dateFrom || 'dd/MM/yyyy'}</strong>
                        <input
                          ref={dateFromRef}
                          className="report-native-date"
                          aria-label="Chọn từ ngày"
                          type="date"
                          value={toIsoDate(dateFrom)}
                          max={toIsoDate(dateTo) || isoLocalDate(new Date())}
                          onChange={(event) => setDateFrom(fromIsoDate(event.target.value))}
                        />
                      </div>
                    )}
                  </div>
                  <span className="report-date-separator">–</span>
                  <div className="report-date-field">
                    <label htmlFor="report-date-to">Đến ngày</label>
                    {isMobile ? (
                      <MobileDatePicker
                        id="report-date-to"
                        label="Đến ngày"
                        value={toIsoDate(dateTo)}
                        min={toIsoDate(dateFrom) || undefined}
                        max={isoLocalDate(new Date())}
                        onChange={(value) => setDateTo(fromIsoDate(value))}
                      />
                    ) : (
                      <div
                        id="report-date-to"
                        className="report-date-input report-date-picker"
                        role="button"
                        tabIndex={0}
                        onClick={() => openDatePicker(dateToRef)}
                        onKeyDown={(event) => handleDatePickerKey(event, dateToRef)}
                      >
                        <CalendarDays size={16} />
                        <strong>{dateTo || 'dd/MM/yyyy'}</strong>
                        <input
                          ref={dateToRef}
                          className="report-native-date"
                          aria-label="Chọn đến ngày"
                          type="date"
                          value={toIsoDate(dateTo)}
                          min={toIsoDate(dateFrom)}
                          max={isoLocalDate(new Date())}
                          onChange={(event) => setDateTo(fromIsoDate(event.target.value))}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
              <button
                className="report-export export-file-button export-file-green"
                onClick={exportReport}
              >
                <Download size={17} />
                Xuất báo cáo
              </button>
            </div>
          </header>

          <section className="report-kpis">
            {cards.map(({ title, value, note, icon: Icon, tone, trend }) => (
              <article
                className="report-kpi"
                key={title}
              >
                <div className={`report-kpi-icon ${tone}`}>
                  <Icon size={21} />
                </div>
                <div className="report-kpi-label">{title}</div>
                <strong>{value}</strong>
                <span className={`report-kpi-trend ${trend}`}>
                  {trend === 'up' ? (
                    <TrendingUp size={14} />
                  ) : trend === 'down' ? (
                    <TrendingDown size={14} />
                  ) : null}
                  {note}
                </span>
              </article>
            ))}
          </section>
          {summaryError && (
            <p
              className="report-summary-error"
              role="alert"
            >
              {summaryError}
            </p>
          )}

          <section className="report-main-grid">
            <article className="report-panel report-flow-panel">
              <div className="report-panel-head">
                <div>
                  <h2>Biến động nhập – xuất kho</h2>
                  <p>
                    {period === 'range'
                      ? `Khoảng đã chọn được tổng hợp theo ${getRangeGrouping(dateFrom, dateTo)}`
                      : `${reportLabel} · Dữ liệu nhập xuất thực tế`}
                  </p>
                </div>
                <div className="report-chart-meta">
                  <span className="report-chart-unit">Đơn vị: sản phẩm</span>
                  <div className="report-legend">
                    <span>
                      <i className="inbound" />
                      Số lượng nhập
                    </span>
                    <span>
                      <i className="outbound" />
                      Số lượng xuất
                    </span>
                  </div>
                </div>
              </div>
              {summaryLoading ? (
                <div
                  className="report-flow-state"
                  role="status"
                >
                  Đang tải biểu đồ nhập – xuất kho…
                </div>
              ) : !reportFlow.length ? (
                <div
                  className="report-flow-state"
                  role="status"
                >
                  Chưa có dữ liệu nhập – xuất trong kỳ báo cáo.
                </div>
              ) : (
                <>
                  <div
                    className="report-chart"
                    style={{
                      '--report-flow-count': reportFlow.length,
                      '--report-grid-step': '25%',
                    }}
                  >
                    <div
                      className="report-y-axis"
                      aria-hidden="true"
                    >
                      {flowTicks.map((tick) => (
                        <span
                          key={tick.value}
                          style={{ top: `${tick.position}%` }}
                        >
                          {tick.value.toLocaleString('vi-VN')}
                        </span>
                      ))}
                    </div>
                    <div
                      className="report-chart-scroll"
                      ref={flowScrollRef}
                      role="region"
                      aria-label="Biểu đồ số lượng nhập và xuất kho, có thể cuộn ngang"
                      tabIndex={0}
                    >
                      <div className="report-bars">
                        {reportFlow.map((item) => (
                          <div
                            className="report-bar-group"
                            key={item.label}
                            role="img"
                            aria-label={`${item.label}: Nhập ${item.inbound}, Xuất ${item.outbound}`}
                            title={`${item.label}: Nhập ${item.inbound}, Xuất ${item.outbound}`}
                          >
                            <div className="report-bar-stack">
                              <i
                                className="report-bar inbound"
                                style={{ height: `${(item.inbound / flowAxisMax) * 100}%` }}
                              />
                              <i
                                className="report-bar outbound"
                                style={{ height: `${(item.outbound / flowAxisMax) * 100}%` }}
                              />
                            </div>
                            <span>{item.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  {isMobile && reportFlow.length > 4 && (
                    <p className="report-chart-scroll-hint">
                      Vuốt ngang biểu đồ để xem đầy đủ các mốc thời gian.
                    </p>
                  )}
                </>
              )}
              <p className="report-chart-note">
                <strong>Cách tính:</strong> Nhập kho tính theo sản phẩm đã được tạo thực tế trong
                kho; xuất kho tính theo sản phẩm thuộc phiếu xuất đã hoàn tất trong kỳ.
              </p>
            </article>

            <article className="report-panel report-stock-panel">
              <div className="report-panel-head">
                <div>
                  <h2>Cơ cấu tồn kho</h2>
                  <p>Theo nhóm sản phẩm</p>
                </div>
                <button aria-label="Làm mới">
                  <RefreshCw size={16} />
                </button>
              </div>
              <div className="report-donut-wrap">
                <div
                  className="report-donut"
                  style={{ background: stockGradient }}
                >
                  <div>
                    <strong>{summaryLoading ? '…' : (inventorySummary?.stockTotal ?? 0)}</strong>
                    <span>Sản phẩm</span>
                  </div>
                </div>
                <div className="report-stock-legend">
                  {stockGroups.map((item) => (
                    <div key={item.name}>
                      <span>
                        <i style={{ background: item.color }} />
                        {item.name}
                      </span>
                      <strong>
                        {item.count} ({item.value.toFixed(1)}%)
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </section>

          <section className="report-bottom-grid">
            <article className="report-panel report-activity">
              <div className="report-panel-head">
                <div>
                  <h2
                    ref={activityHeadingRef}
                    tabIndex={-1}
                  >
                    Hoạt động gần đây
                  </h2>
                  <p>Cập nhật mới nhất trong hệ thống</p>
                </div>
                <button className="report-text-button">Xem tất cả</button>
              </div>
              <div
                className="report-table-wrap"
                id="report-recent-activities"
              >
                <table
                  role="table"
                  aria-label="Hoạt động gần đây"
                >
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col">Mã phiếu</th>
                      <th scope="col">Loại nghiệp vụ</th>
                      <th scope="col">Nội dung</th>
                      <th scope="col">Thời gian</th>
                      <th scope="col">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {activityRows.length > 0 ? (
                      activityRows.map((row, index) => (
                        <tr
                          role="row"
                          className="report-activity-row"
                          key={`${row.type}-${row.code}-${index}`}
                        >
                          <td
                            role="cell"
                            data-label="Mã phiếu"
                          >
                            <strong>{row.code}</strong>
                          </td>
                          <td
                            role="cell"
                            data-label="Loại nghiệp vụ"
                          >
                            {row.type}
                          </td>
                          <td
                            role="cell"
                            data-label="Nội dung"
                          >
                            {row.object}
                          </td>
                          <td
                            role="cell"
                            data-label="Thời gian"
                          >
                            {row.time}
                          </td>
                          <td
                            role="cell"
                            data-label="Trạng thái"
                          >
                            <span className={`report-status ${row.tone}`}>{row.label}</span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr role="row">
                        <td
                          role="cell"
                          className="report-table-empty"
                          colSpan="5"
                        >
                          Không có hoạt động trong kỳ báo cáo đã chọn.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <nav
                className="report-pagination"
                aria-label="Phân trang hoạt động gần đây"
              >
                <PaginationSummary
                  count={activityRows.length}
                  total={filteredActivityRows.length}
                  label="hoạt động"
                />
                {filteredActivityRows.length > 0 && (
                  <Pagination
                    page={currentActivityPage}
                    totalPages={activityPageCount}
                    onChange={changeActivityPage}
                  />
                )}
              </nav>
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}
