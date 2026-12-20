import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  PackageCheck,
  Wrench,
  ClipboardList,
  Clock3,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  UserRound,
  Info,
  AlertTriangle,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import BusinessLayout from './BusinessLayout';
import MobileSelect from '../../components/common/MobileSelect';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessPost, businessDate } from '../../api/businessService';
import userService from '../../api/userService';
import { warehouseLocationService } from '../../api/masterDataService';
import { availableInstrumentLocations, storageLocationLabel } from '../../utils/storageLocations';
import { getCurrentUser } from '../../api/authService';
import { notificationService } from '../../services/notificationService';
import { onSiteRepairRequests, onSiteRepairResultLabel } from '../../utils/onSiteRepairHistory';
import './AfterSales.css';
import { isAccessoryReturnLocation, OnSiteInstrumentReports, OnSiteLiquidationStatus } from './DispatchOrders';

const parse = (value) => {
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return null;
  }
};
const list = (data) => (Array.isArray(data) ? data : data?.items || []);
const labels = {
  ReturnRequested: 'Đang chuyển hoàn về kho',
  ArrivedAtWarehouse: 'Đơn hoàn đã về đến kho',
  RepairAssigned: 'Đã phân công sửa chữa và cất hàng',
  Completed: 'Đã cất hàng vào kho',
  Requested: 'Chờ phân công',
  Assigned: 'Đã phân công KTV',
  MaterialsIssued: 'KTV đã nhận linh kiện',
  Reported: 'Chờ duyệt báo cáo',
  Approved: 'Đã xử lý',
  PENDING: 'Chờ KTV kiểm tra',
  INSPECTING: 'Đang kiểm định',
  PENDING_REVIEW: 'Chờ Owner duyệt',
  APPROVED: 'Đã duyệt phương án',
  IN_PROGRESS: 'Đang sửa chữa',
  PENDING_QA: 'Chờ nghiệm thu',
  COMPLETED: 'Đã sửa xong',
  UNREPAIRABLE: 'Không thể sửa chữa',
};
const stageLabels = {
  waiting: 'Chờ phân công',
  transit: 'Đang chuyển hoàn',
  processing: 'Đang xử lý',
  review: 'Chờ duyệt báo cáo',
  storage: 'Chờ cất hàng',
  done: 'Đã hoàn tất',
};
const reportTypeLabels = {
  INSPECTION_PASS: 'Kiểm tra đạt · Không cần sửa chữa / tân trang',
  REPAIRABLE: 'Báo cáo có thể sửa chữa',
  UNREPAIRABLE: 'Báo cáo không thể sửa chữa',
  MATERIAL_SUPPLEMENT: 'Đề xuất bổ sung linh kiện',
  INSPECTION: 'Kiểm tra',
  REPAIR: 'Sửa chữa',
};
const MOBILE_QUERY = '(max-width: 768px)';

function AfterSalesFilterSelect({ label, value, onChange, options, isMobile, disabled }) {
  const id = useId();
  return (
    <div className="after-sales-filter-select">
      <label htmlFor={id}>{label}</label>
      {isMobile ? (
        <MobileSelect
          id={id}
          label={label}
          value={value}
          onChange={onChange}
          options={options}
          disabled={disabled}
        />
      ) : (
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

const normalizeSearch = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
const isLiquidation = (location) =>
  /thanh ly|liquidation/.test(
    normalizeSearch(
      [location.zone, location.description, location.aisle, location.locationName].join(' '),
    ),
  ) ||
  String(location.locationCode || '')
    .toUpperCase()
    .startsWith('TL-') ||
  (!location.rack &&
    String(location.locationCode || '')
      .toUpperCase()
      .startsWith('TL'));

export default function AfterSales(props) {
  if (!['BUSINESS_OWNER', 'ADMIN', 'WAREHOUSE_STAFF', 'STAFF'].includes(currentRole())) {
    return (
      <BusinessLayout title="Xử lý sau bán hàng">
        <p>Bạn không có quyền xem quá trình kiểm tra và báo cáo kỹ thuật.</p>
      </BusinessLayout>
    );
  }
  return <AfterSalesContent {...props} />;
}

function RepairTaskReport({ task, owner }) {
  if (!task) {
    return null;
  }
  const notes = String(task.reportNotes || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[AFTER_SALES_RETURN:\d+\]/g, '')
    .trim();
  const reports = owner && Array.isArray(task.reports) ? task.reports : [];
  return (
    <div className="after-sales-technical-report">
      {reports.length ? (
        reports.map((report) => (
          <section key={report.repairDetailId}>
            <strong>
              {reportTypeLabels[
                String(report.repairType || '')
                  .trim()
                  .toUpperCase()
              ] ||
                report.repairType ||
                'Báo cáo KTV'} · {businessDate(report.createdAt, true)}
            </strong>
            <p style={{ whiteSpace: 'pre-wrap' }}>{report.description || 'Chưa có mô tả.'}</p>
            {report.notes?.trim() && (
              <p style={{ whiteSpace: 'pre-wrap' }}>
                <b>Ghi chú báo cáo:</b>
                <br />
                {report.notes}
              </p>
            )}
          </section>
        ))
      ) : (
        <p style={{ whiteSpace: 'pre-wrap' }}>
          <span className="after-sales-caption">KẾT QUẢ KTV GHI NHẬN</span>
          <br />
          {task.reportDescription || 'KTV chưa gửi báo cáo.'}
        </p>
      )}
      {owner && notes && (
        <details>
          <summary>Ghi chú đơn sửa chữa</summary>
          <p style={{ whiteSpace: 'pre-wrap' }}>{notes}</p>
        </details>
      )}
    </div>
  );
}

function AfterSalesContent({ embedded = false, outboundOrderId, onStored, mode = 'returns' }) {
  const [params] = useSearchParams();
  const selectedOrderId = outboundOrderId || (!embedded && params.get('orderId'));
  const selectedRequest = !embedded ? params.get('request') : null;
  const selectedType = !embedded ? params.get('type') : null;
  const role = currentRole();
  const owner = ['BUSINESS_OWNER', 'ADMIN'].includes(role);
  const staff = ['WAREHOUSE_STAFF', 'STAFF'].includes(role);
  const returnsOnly = staff || mode === 'returns';
  const userId = Number(getCurrentUser()?.userId || getCurrentUser()?.id);
  const [forms, setForms] = useState({});
  const [search, setSearch] = useState('');
  const [requestType, setRequestType] = useState('');
  const [status, setStatus] = useState('');
  const [assignee, setAssignee] = useState('');
  useEffect(() => {
    setSearch('');
    setRequestType('');
    setStatus('');
    setAssignee('');
  }, [returnsOnly]);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [search, requestType, status, assignee, selectedOrderId]);
  const state = useBusinessLoad(async () => {
    if (!owner && !staff) {
      return { orders: [], users: [], locations: [], repairs: [] };
    }
    const [orders, users, locations] = await Promise.all([
      businessGet('dispatch-orders'),
      owner ? userService.getEveryUser() : [],
      owner || staff ? warehouseLocationService.getOptions() : [],
    ]);
    // Warehouse staff must be able to see a returned order as soon as it
    // reaches the warehouse, including the period before Owner assigns the
    // storage task. Action permissions remain governed by assignment/status.
    const visibleOrders = list(orders).filter((order) => {
      const assignedStaffId = Number(parse(order.directReturn)?.warehouseStaffId);
      return (
        (!selectedOrderId || Number(order.outboundOrderId) === Number(selectedOrderId)) &&
        (owner || !assignedStaffId || assignedStaffId === userId)
      );
    });
    const tasks = (
      await Promise.all(
        visibleOrders
          .filter((o) => returnsOnly && parse(o.directReturn)?.repairOrderIds?.length)
          .map((o) => businessGet(`dispatch-orders/${o.dispatchOrderId}/return-tasks`)),
      )
    ).flat();
    return {
      orders: visibleOrders,
      users: list(users),
      locations: list(locations),
      repairs: tasks,
    };
  }, [role, userId, selectedOrderId, returnsOnly]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'hidden') {
        state.load();
      }
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [state.load]);
  const data = state.data || { orders: [], users: [], locations: [], repairs: [] };
  const technicians = data.users.filter(
    (u) => u.isActive !== false && ['REPAIR_TECHNICIAN', 'TECHNICIAN'].includes(u.roleCode),
  );
  const warehouseStaff = data.users.filter(
    (u) =>
      u.isActive !== false &&
      ['WAREHOUSE_STAFF', 'STAFF'].includes(String(u.roleCode || '').toUpperCase()),
  );
  const field = (key, name, value) =>
    setForms((previous) => ({ ...previous, [key]: { ...previous[key], [name]: value } }));
  const select = (key, name, title, options) => (
    <label>
      <span>
        {title} <span className="after-sales-required">*</span>
      </span>
      <select
        aria-label={title}
        required
        value={forms[key]?.[name] || ''}
        onChange={(e) => field(key, name, e.target.value)}
      >
        <option value="">{options.length ? '— Chọn —' : 'Không còn lựa chọn phù hợp'}</option>
        {options.map((option) => (
          <option
            key={option.id}
            value={option.id}
          >
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
  const people = (users) => users.map((u) => ({ id: u.userId, name: u.fullName || u.username }));
  const positions = (type, liquidation = null, selectedIds = []) =>
    (type === 'INSTRUMENT'
      ? availableInstrumentLocations(data.locations, selectedIds)
      : data.locations
    )
      .filter((l) =>
        type === 'ACCESSORY'
          ? isAccessoryReturnLocation(l)
          : l.isActive !== false &&
            l.locationType === type &&
            !isAccessoryReturnLocation(l) &&
            (liquidation === null || isLiquidation(l) === liquidation),
      )
      .map((l) => ({ id: l.locationId, name: storageLocationLabel(l) }));
  const assignedLiquidationLocation = (task) =>
    task.status === 'UNREPAIRABLE'
      ? data.locations.find(
          (location) =>
            Number(location.locationId) === Number(task.locationId) && isLiquidation(location),
        )
      : null;
  const notify = (title, order, role, userId) =>
    notificationService.add({
      type: 'AFTER_SALES_ASSIGNED',
      role,
      targetUserId: userId,
      title,
      desc: `Owner đã phân công nhiệm vụ cho đơn ${order.orderCode}.`,
      data: {
        url: ['WAREHOUSE_STAFF', 'STAFF'].includes(role)
          ? '/staff/return-storage'
          : '/staff/repair-tasks',
      },
    });
  const orders = data.orders.filter((order) => {
    const returned = parse(order.directReturn);
    return owner
      ? returnsOnly
        ? returned && returned.status !== 'Cancelled'
        : onSiteRepairRequests(order).some((repair) => repair.status !== 'Cancelled') ||
          (Array.isArray(order.warrantyRequests) && order.warrantyRequests.length > 0)
      : staff &&
          returned &&
          returned.status !== 'Cancelled' &&
          (!Number(returned.warehouseStaffId) || Number(returned.warehouseStaffId) === userId);
  });
  const title = staff
    ? 'Cất hàng hoàn vào kho'
    : returnsOnly
      ? 'Nhập lại hàng hoàn'
      : 'Xử lý sau xuất hàng';
  const getTasks = (returned) =>
    (returned?.repairOrderIds || []).map((id) =>
      data.repairs.find((r) => Number(r.repairOrderId) === Number(id)),
    );
  const isReady = (returned) => {
    const tasks = getTasks(returned);
    return (
      tasks.length > 0 &&
      tasks.every((task) => task && ['COMPLETED', 'UNREPAIRABLE'].includes(task.status))
    );
  };
  const getStage = (request, type) => {
    if (type === 'warranty') {
      return request.status === 'Completed' ? 'done' : 'processing';
    }
    if (type === 'return') {
      return (
        {
          ReturnRequested: 'transit',
          ArrivedAtWarehouse: 'waiting',
          Completed: 'done',
          Rejected: 'done',
        }[request.status] ||
        (request.status === 'RepairAssigned' && isReady(request) ? 'storage' : 'processing')
      );
    }
    if (
      request.status === 'Approved' &&
      request.repairResult === 'Unrepairable' &&
      !request.liquidationStoredAt
    ) {
      return 'storage';
    }
    return request.status === 'Requested'
      ? 'waiting'
      : request.status === 'Reported'
        ? 'review'
        : request.status === 'Approved' && (!request.hasSurplusParts || request.sparePartsReturned)
          ? 'done'
          : 'processing';
  };
  const guidance = (request, type) => {
    const stage = getStage(request, type);
    if (stage === 'storage' && type === 'onsite') {
      return (
        <div className="after-sales-action-note warning">
          <span className="after-sales-action-icon">
            <AlertTriangle size={23} />
          </span>
          <div>
            <span className="after-sales-action-label">BƯỚC HIỆN TẠI</span>
            <strong>Chờ KTV cất đàn vào khu thanh lý</strong>
            <p>KTV phụ trách chọn vị trí và xác nhận cất các đàn không thể sửa trong nhiệm vụ sửa tại nơi khách.</p>
            <span className="after-sales-next-owner">Người xử lý tiếp: <b>{request.staffName || 'KTV'}</b>
            </span>
          </div>
        </div>
      );
    }
    const messages = {
      transit: [
        'Sales Staff',
        'Chờ xác nhận hàng đã về kho',
        'Sales Staff xác nhận “Đơn hoàn đã về đến kho” tại đơn đang xuất. Sau đó Owner mới phân công người xử lý.',
      ],
      waiting: [
        type === 'return' ? 'Owner' : 'Sales Staff',
        type === 'return'
          ? 'Cần giao KTV sửa và Staff cất hàng'
          : 'Chờ Sales phân công KTV sửa tại nhà khách',
        type === 'return'
          ? 'Chọn đủ KTV, Staff và vị trí chờ sửa ở biểu mẫu bên dưới. Staff sẽ cất hàng sau khi KTV xử lý xong.'
          : 'Sales chọn KTV phụ trách tại đơn đang xuất để giao nhiệm vụ sửa chữa tại nhà khách.',
      ],
      processing: [
        type === 'return' ? request.technicianName || 'KTV' : request.staffName || 'KTV',
        request.status === 'Approved' && request.hasSurplusParts
          ? 'KTV cần hoàn trả linh kiện dư'
          : 'KTV đang xử lý nhiệm vụ',
        type === 'return'
          ? 'Theo dõi trạng thái từng đàn và báo cáo của KTV. Chưa thể xác nhận cất hàng khi còn đàn chưa xử lý xong.'
          : 'KTV sửa tại nhà khách, cập nhật kết quả và linh kiện thực dùng. Nhiệm vụ chỉ kết thúc khi linh kiện dư đã được hoàn trả (nếu có).',
      ],
      review: [
        'Owner',
        'Báo cáo đang chờ Owner duyệt',
        'Kiểm tra kết quả và linh kiện thực dùng trước khi duyệt báo cáo sửa chữa.',
      ],
      storage: [
        request.warehouseStaffName || 'Staff',
        'KTV đã xử lý xong — cần cất hàng vào kho',
        'Staff được giao việc chọn vị trí thực tế rồi bấm xác nhận cất hàng. Đàn không thể sửa cất vào khu thanh lý; đàn sửa xong cất ngoài khu thanh lý; phụ kiện cất tại kho phụ kiện.',
      ],
      done: [
        'Đã hoàn tất',
        type === 'return' ? 'Staff đã xác nhận cất hàng' : 'Đã có kết quả sửa chữa',
        type === 'return'
          ? 'Hàng hoàn đã được xác nhận vị trí lưu kho. Xem sổ “Nhập lại hàng hoàn” để tra cứu phiếu nhập và vị trí.'
          : 'Mở báo cáo bên dưới để xem công việc đã thực hiện và linh kiện thực dùng.',
      ],
    };
    const [actor, heading, note] = messages[stage];
    const failure = type === 'onsite' && request.repairResult === 'Unrepairable';
    return (
      <div className={`after-sales-action-note ${failure ? 'warning' : stage}`}>
        <span className="after-sales-action-icon">
          {failure ? (
            <AlertTriangle size={23} />
          ) : stage === 'done' ? (
            <CheckCircle2 size={23} />
          ) : (
            <Info size={23} />
          )}
        </span>
        <div>
          <span className="after-sales-action-label">
            {stage === 'done' ? 'KẾT QUẢ XỬ LÝ' : 'BƯỚC HIỆN TẠI'}
          </span>
          <strong>{failure ? 'Không thể sửa chữa tại nhà khách' : heading}</strong>
          <p>
            {failure
              ? 'Xem lý do trong báo cáo KTV. Nếu khách yêu cầu hoàn hàng, Sales Staff tạo yêu cầu hoàn; Owner phân công xử lý khi hàng về kho.'
              : !owner && stage === 'waiting'
                ? 'Chờ Owner chọn người phụ trách. Yêu cầu đã được ghi nhận; bạn có thể theo dõi tiến độ tại đây.'
                : note}
          </p>
          <span className="after-sales-next-owner">
            {stage === 'done' ? 'Trạng thái' : 'Người xử lý tiếp'}: <b>{actor}</b>
          </span>
        </div>
      </div>
    );
  };
  const requestsFor = (order) =>
    [
      ...(returnsOnly ? [{ type: 'return', request: parse(order.directReturn) }] : []),
      ...(!returnsOnly
        ? [
            ...onSiteRepairRequests(order).map((request) => ({ type: 'onsite', request })),
            ...(Array.isArray(order.warrantyRequests)
              ? order.warrantyRequests.map((request) => ({ type: 'warranty', request }))
              : []),
          ]
        : []),
    ].filter((row) => row.request && row.request.status !== 'Cancelled');
  const peopleOptions = [
    ...new Map(
      orders
        .flatMap((order) =>
          requestsFor(order).flatMap(({ type, request }) =>
            type === 'return'
              ? [
                  { id: request.technicianId, name: request.technicianName },
                  { id: request.warehouseStaffId, name: request.warehouseStaffName },
                ]
              : type === 'warranty'
                ? [{ id: request.technicianId, name: request.technicianName }]
                : [{ id: request.staffId, name: request.staffName }],
          ),
        )
        .filter((person) => person.id && person.name)
        .map((person) => [String(person.id), person]),
    ).values(),
  ];
  const query = normalizeSearch(search.trim());
  const matchesRequest = ({ type, request }) =>
    (returnsOnly ? type === 'return' : type !== 'return') &&
    (!requestType || type === requestType) &&
    (!status || getStage(request, type) === status) &&
    (!assignee ||
      (type === 'return'
        ? [request.technicianId, request.warehouseStaffId]
        : type === 'warranty'
          ? [request.technicianId]
          : [request.staffId]
      ).some((id) => String(id) === assignee));
  const filteredOrders = orders.filter(
    (order) =>
      (!query ||
        normalizeSearch(
          [
            order.orderCode,
            order.handoverInfo?.customerName,
            order.handoverInfo?.customerPhone,
            ...(order.items || []).flatMap((item) => [
              item.serialNumber,
              item.inventoryNumber,
              item.modelName,
            ]),
            ...requestsFor(order).flatMap(({ request }) => [
              request.reason,
              request.issueDescription,
              request.technicianName,
              request.warehouseStaffName,
              request.staffName,
            ]),
          ].join(' '),
        ).includes(query)) &&
      requestsFor(order).some(matchesRequest),
  );
  if (staff) {
    const priority = { storage: 0, processing: 1, done: 2 };
    filteredOrders.sort(
      (a, b) =>
        (priority[getStage(parse(a.directReturn), 'return')] ?? 3) -
        (priority[getStage(parse(b.directReturn), 'return')] ?? 3),
    );
  }
  const hasFilters = Boolean(search || requestType || status || assignee);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const clearFilters = () => {
    setSearch('');
    setRequestType('');
    setStatus('');
    setAssignee('');
  };
  const stats = staff
    ? [
        {
          label: 'Tất cả nhiệm vụ',
          value: orders.length,
          filter: '',
          icon: ClipboardList,
          tone: 'purple',
        },
        {
          label: 'KTV đang xử lý',
          value: orders.filter(
            (order) => getStage(parse(order.directReturn), 'return') === 'processing',
          ).length,
          filter: 'processing',
          icon: Wrench,
          tone: 'blue',
        },
        {
          label: 'Chờ cất hàng',
          value: orders.filter(
            (order) => getStage(parse(order.directReturn), 'return') === 'storage',
          ).length,
          filter: 'storage',
          icon: PackageCheck,
          tone: 'amber',
        },
        {
          label: 'Đã cất vào kho',
          value: orders.filter((order) => getStage(parse(order.directReturn), 'return') === 'done')
            .length,
          filter: 'done',
          icon: CheckCircle2,
          tone: 'green',
        },
      ]
    : [
        {
          label: 'Tất cả đơn',
          value: orders.length,
          filter: '',
          icon: ClipboardList,
          tone: 'purple',
        },
        {
          label: returnsOnly ? 'Chờ phân công' : 'Chờ duyệt báo cáo',
          value: orders.filter((order) =>
            requestsFor(order).some(
              (row) => getStage(row.request, row.type) === (returnsOnly ? 'waiting' : 'review'),
            ),
          ).length,
          filter: returnsOnly ? 'waiting' : 'review',
          icon: Clock3,
          tone: 'amber',
        },
        {
          label: 'Đang xử lý',
          value: orders.filter((order) =>
            requestsFor(order).some((row) => getStage(row.request, row.type) === 'processing'),
          ).length,
          filter: 'processing',
          icon: Wrench,
          tone: 'blue',
        },
        returnsOnly
          ? {
              label: 'Chờ cất hàng',
              value: orders.filter((order) =>
                requestsFor(order).some((row) => getStage(row.request, row.type) === 'storage'),
              ).length,
              filter: 'storage',
              icon: PackageCheck,
              tone: 'green',
            }
          : {
              label: 'Đã hoàn tất',
              value: orders.filter((order) =>
                requestsFor(order).some((row) => getStage(row.request, row.type) === 'done'),
              ).length,
              filter: 'done',
              icon: CheckCircle2,
              tone: 'green',
            },
      ];
  const content = (
    <>
      {selectedOrderId && !embedded && (
        <Link
          className="after-sales-back-link"
          to={staff ? '/outbound-orders?tab=tasks' : '/after-sales'}
        >
          <ArrowLeft
            size={17}
            aria-hidden="true"
          /> Quay lại trang danh sách
    </Link>
      )}
      <div className="after-sales-intro">
        <span className="after-sales-eyebrow">QUẢN LÝ SAU BÁN HÀNG</span>
        <p>
          {staff
            ? 'Theo dõi kết quả sửa chữa và xác nhận vị trí cất cho các đơn hàng hoàn được giao.'
            : 'Tiếp nhận yêu cầu, phân công người phụ trách và theo dõi kết quả xử lý tập trung.'}
        </p>
      </div>
      {!embedded && (
        <div className="after-sales-stats">
          {stats.map(({ label, value, filter, icon: Icon, tone }) => (
            <button
              type="button"
              key={label}
              className={`after-sales-stat ${tone} ${status === filter ? 'is-active' : ''}`}
              aria-pressed={status === filter}
              onClick={() => {
                setStatus(filter);
                setRequestType('');
              }}
            >
              <span className="after-sales-stat-icon">
                <Icon size={21} />
              </span>
              <span>
                <span className="after-sales-stat-label">{label}</span>
                <strong>{value}</strong>
              </span>
            </button>
          ))}
        </div>
      )}
      {!returnsOnly && (
        <div
          className="after-sales-type-tabs"
          role="group"
          aria-label="Loại yêu cầu"
        >
          {[
            { value: '', label: 'Tất cả', icon: ClipboardList },
            { value: 'onsite', label: 'Sửa tại nhà khách', icon: Wrench },
            { value: 'warranty', label: 'Bảo hành', icon: ShieldCheck },
          ].map(({ value, label, icon: Icon }) => (
            <button
              type="button"
              key={value}
              className={requestType === value ? 'is-active' : ''}
              aria-pressed={requestType === value}
              onClick={() => setRequestType(value)}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      )}
      {(!embedded || orders.length > 1) && (
        <div
          className="after-sales-filters"
          role="search"
          aria-label="Lọc yêu cầu sau bán hàng"
        >
          <div className="after-sales-filter-heading">
            <span>
              <SlidersHorizontal size={17} /> Bộ lọc</span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
              >
                <RotateCcw size={14} /> Xóa bộ lọc</button>
            )}
          </div>
          <div className="after-sales-filter-grid">
            <label className="after-sales-search">
              <span>Tìm kiếm</span>
              <div>
                <Search
                  size={17}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Mã đơn, khách hàng, serial..."
                />
              </div>
            </label>
            <AfterSalesFilterSelect
              label="Trạng thái xử lý"
              value={status}
              onChange={setStatus}
              isMobile={isMobile}
              disabled={state.busy}
              options={[
                { value: '', label: 'Tất cả trạng thái' },
                ...Object.entries(stageLabels)
                  .filter(([value]) =>
                    staff
                      ? ['processing', 'storage', 'done'].includes(value)
                      : returnsOnly || value !== 'transit',
                  )
                  .map(([value, label]) => ({ value, label })),
              ]}
            />
            <AfterSalesFilterSelect
              label="Người phụ trách"
              value={assignee}
              onChange={setAssignee}
              isMobile={isMobile}
              disabled={state.busy}
              options={[
                { value: '', label: 'Tất cả người phụ trách' },
                ...peopleOptions.map((person) => ({
                  value: String(person.id),
                  label: person.name,
                })),
              ]}
            />
          </div>
          <div
            className="after-sales-results"
            role="status"
            aria-live="polite"
          >Hiển thị <strong>{filteredOrders.length}</strong> / {orders.length} đơn{selectedOrderId && <span> · Đang xem đơn được chọn</span>}
            {selectedOrderId && !embedded && (
              <Link
                to={
                  staff
                    ? '/staff/return-storage'
                    : returnsOnly
                      ? '/customer-returns'
                      : '/after-sales'
                }
              >
                {staff ? 'Xem tất cả nhiệm vụ' : 'Xem tất cả đơn'} <ArrowRight size={12} />
              </Link>
            )}
          </div>
        </div>
      )}
      {!owner && !staff ? (
        <p>Bạn không có quyền truy cập màn hình này.</p>
      ) : (
        <div className="after-sales-list">
          {!state.busy && !filteredOrders.length && (
            <div className="after-sales-empty">
              <ClipboardList size={34} />
              <h3>
                {hasFilters
                  ? 'Không tìm thấy đơn phù hợp'
                  : returnsOnly
                    ? 'Chưa có đơn hoàn trực tiếp'
                    : 'Chưa có yêu cầu sau bán hàng'}
              </h3>
              <p>
                {hasFilters
                  ? 'Thử tìm kiếm bằng từ khóa khác hoặc thay đổi bộ lọc.'
                  : returnsOnly
                    ? 'Các đơn hoàn trực tiếp sẽ xuất hiện tại đây.'
                    : 'Các yêu cầu sửa tại nhà khách và bảo hành sẽ xuất hiện tại đây.'}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                >Xóa bộ lọc</button>
              )}
            </div>
          )}
          {pageOrders.map((order) => {
            const returned = parse(order.directReturn);
            const key = String(order.dispatchOrderId);
            const form = forms[key] || {};
            const tasks = (returned?.repairOrderIds || []).map((id) =>
              data.repairs.find((r) => Number(r.repairOrderId) === Number(id)),
            );
            const ready =
              tasks.length > 0 &&
              tasks.every((t) => t && ['COMPLETED', 'UNREPAIRABLE'].includes(t.status));
            const visibleRequests = requestsFor(order)
              .filter(matchesRequest)
              .sort(
                (first, second) =>
                  (Date.parse(second.request.requestedAt || second.request.assignedAt) || 0) -
                  (Date.parse(first.request.requestedAt || first.request.assignedAt) || 0),
              );
            const OrderContainer = returnsOnly ? 'div' : 'details';
            const OrderHeader = returnsOnly ? 'header' : 'summary';
            return (
              <article
                className="after-sales-card"
                key={key}
              >
                <OrderContainer {...(!returnsOnly && selectedOrderId ? { open: true } : {})}>
                  <OrderHeader className="after-sales-card-header">
                    <div className="after-sales-order">
                      <span className="after-sales-order-icon">
                        <ClipboardList size={21} />
                      </span>
                      <div>
                        <span className="after-sales-caption">ĐƠN XUẤT HÀNG</span>
                        <h2>{order.orderCode}</h2>
                      </div>
                    </div>
                    <div className="after-sales-customer">
                      <UserRound size={16} />
                      <span>
                        {order.handoverInfo?.customerName || 'Chưa có tên khách hàng'}
                        {order.handoverInfo?.customerPhone && (
                          <small>{order.handoverInfo.customerPhone}</small>
                        )}
                      </span>
                    </div>
                    {!returnsOnly && (
                      <span className="after-sales-order-toggle">
                        {visibleRequests.length} yêu cầu <ChevronDown size={18} />
                      </span>
                    )}
                  </OrderHeader>
                  {returned &&
                    returned.status !== 'Cancelled' &&
                    matchesRequest({ type: 'return', request: returned }) && (
                      <details
                        className="after-sales-return-details"
                        open={selectedOrderId ? true : undefined}
                      >
                        <summary className="after-sales-return-summary">
                          <span className="after-sales-return-summary-info">
                            <strong>Hoàn hàng về kho</strong>
                            <span>
                              {returned.instrumentIds?.length || tasks.length || 0} đàn · {(returned.accessoryItems || []).reduce(
                                (sum, item) => sum + Number(item.quantity || 0),
                                0,
                              )} phụ kiện{returned.technicianName ? ` · KTV: ${returned.technicianName}` : ''}
                              {returned.warehouseStaffName
                                ? ` · Staff: ${returned.warehouseStaffName}`
                                : ''}
                            </span>
                          </span>
                          <span className={`after-sales-badge ${getStage(returned, 'return')}`}>
                            {getStage(returned, 'return') === 'storage'
                              ? 'Chờ Staff cất hàng'
                              : labels[returned.status] || returned.status}
                          </span>
                          <span
                            className="after-sales-return-toggle-label"
                            aria-hidden="true"
                          />
                          <span
                            className="after-sales-return-toggle"
                            aria-hidden="true"
                          />
                        </summary>
                        <section className="after-sales-request">
                          <div className="after-sales-request-heading">
                            <h3>
                              <PackageCheck size={18} /> Hoàn hàng về kho</h3>
                            <span className={`after-sales-badge ${getStage(returned, 'return')}`}>
                              {getStage(returned, 'return') === 'storage'
                                ? 'Chờ Staff cất hàng'
                                : labels[returned.status] || returned.status}
                            </span>
                          </div>
                          {guidance(returned, 'return')}
                          <div className="after-sales-key-grid">
                            <div>
                              <span>Lý do khách yêu cầu hoàn hàng</span>
                              <p>{returned.reason || 'Chưa ghi nhận lý do.'}</p>
                            </div>
                            <div>
                              <span>Sản phẩm cần xử lý</span>
                              <strong>
                                {returned.instrumentIds?.length ||
                                  tasks.length ||
                                  order.items?.length ||
                                  0} đàn · {(returned.accessoryItems || []).reduce(
                                  (sum, item) => sum + Number(item.quantity || 0),
                                  0,
                                )} phụ kiện</strong>
                              {tasks.some((task) => task?.status === 'UNREPAIRABLE') && (
                                <span className="after-sales-critical-result">
                                  <AlertTriangle size={15} /> {tasks.filter((task) => task?.status === 'UNREPAIRABLE').length} đàn không thể sửa · Cất khu thanh lý</span>
                              )}
                            </div>
                          </div>
                          <div className="after-sales-meta">
                            <span>
                              <Clock3 size={15} /> Về kho: {businessDate(returned.arrivedAt, true)}
                            </span>
                            {returned.technicianName && (
                              <span>
                                <Wrench size={15} /> KTV: {returned.technicianName}
                              </span>
                            )}
                            {returned.warehouseStaffName && (
                              <span>
                                <UserRound size={15} /> Staff: {returned.warehouseStaffName}
                              </span>
                            )}
                          </div>
                          {owner && returned.notes?.trim() && (
                            <p style={{ whiteSpace: 'pre-wrap' }}>
                              <strong>Ghi chú KTV nhận hoàn:</strong>
                              <br />
                              {returned.notes}
                            </p>
                          )}
                          {owner &&
                            !returned.repairOrderIds?.length &&
                            returned.inspectionResults?.map((result) => (
                              <section
                                className="after-sales-task"
                                key={result.instrumentId}
                              >
                                <strong>Kết quả kiểm tra · {result.serialNumber || `Đàn #${result.instrumentId}`}
                                </strong>
                                <p style={{ whiteSpace: 'pre-wrap' }}>
                                  {result.notes || 'Chưa có ghi chú kiểm tra.'}
                                </p>
                              </section>
                            ))}
                          {owner && returned.status === 'ArrivedAtWarehouse' && (
                            <form
                              className="after-sales-form"
                              onSubmit={(event) => {
                                event.preventDefault();
                                state.run(async () => {
                                  await businessPost(`dispatch-orders/${key}/assign-return`, {
                                    revision: order.revision,
                                    technicianId: Number(form.technicianId),
                                    warehouseStaffId: Number(form.warehouseStaffId),
                                    locationId: 0,
                                    items: returned.instrumentIds.map((instrumentId) => ({
                                      instrumentId,
                                      decision: 'Store',
                                      locationId: Number(form[`waiting-${instrumentId}`]),
                                    })),
                                  });
                                  notify(
                                    'Nhiệm vụ sửa đàn hoàn',
                                    order,
                                    'REPAIR_TECHNICIAN',
                                    Number(form.technicianId),
                                  );
                                  const assignedStaff = warehouseStaff.find(
                                    (user) => Number(user.userId) === Number(form.warehouseStaffId),
                                  );
                                  notify(
                                    'Nhiệm vụ cất hàng hoàn',
                                    order,
                                    assignedStaff?.roleCode || 'WAREHOUSE_STAFF',
                                    Number(form.warehouseStaffId),
                                  );
                                });
                              }}
                            >
                              {select(key, 'technicianId', 'KTV sửa chữa', people(technicians))}
                              {select(
                                key,
                                'warehouseStaffId',
                                'Staff cất hàng sau khi KTV xử lý',
                                people(warehouseStaff),
                              )}
                              {returned.instrumentIds.map((instrumentId) => {
                                const item = order.items?.find(
                                  (i) => Number(i.instrumentId) === Number(instrumentId),
                                );
                                return (
                                  <div key={instrumentId}>
                                    {select(
                                      key,
                                      `waiting-${instrumentId}`,
                                      `Vị trí chờ sửa chữa ${item?.serialNumber || item?.inventoryNumber || 'đàn #' + instrumentId}`,
                                      positions(
                                        'INSTRUMENT',
                                        false,
                                        returned.instrumentIds
                                          .filter((id) => id !== instrumentId)
                                          .map((id) => form[`waiting-${id}`]),
                                      ),
                                    )}
                                  </div>
                                );
                              })}
                              <button type="submit">Giao việc</button>
                            </form>
                          )}
                          {['RepairAssigned', 'Completed'].includes(returned.status) && (
                            <>
                              <div className="after-sales-tasks">
                                {tasks.map((task, index) => (
                                  <div
                                    className="after-sales-task"
                                    key={returned.repairOrderIds[index]}
                                  >
                                    <div>
                                      <strong>
                                        {task?.serialNumber ||
                                          task?.inventoryNumber ||
                                          `Đơn sửa #${returned.repairOrderIds[index]}`}
                                      </strong>
                                      <span
                                        className={`after-sales-badge ${task?.status === 'COMPLETED' ? 'done' : task?.status === 'UNREPAIRABLE' ? 'warning' : 'processing'}`}
                                      >
                                        {labels[task?.status] || task?.status || 'Đang tải'}
                                      </span>
                                    </div>
                                    <RepairTaskReport
                                      task={task}
                                      owner={owner}
                                    />
                                    {owner && (
                                      <Link to={`/repair/${returned.repairOrderIds[index]}`}>Xem đơn sửa #{returned.repairOrderIds[index]} <ArrowRight size={14} />
                                      </Link>
                                    )}
                                  </div>
                                ))}
                              </div>
                              {staff && ready && returned.status === 'RepairAssigned' && (
                                <form
                                  className="after-sales-form"
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    state.run(async () => {
                                      await businessPost(`dispatch-orders/${key}/store-return`, {
                                        revision: order.revision,
                                        items: tasks.map((task) => ({
                                          instrumentId: task.instrumentId,
                                          decision: 'Store',
                                          locationId:
                                            assignedLiquidationLocation(task)?.locationId ??
                                            Number(form[`item-${task.instrumentId}`]),
                                        })),
                                        accessories: (returned.accessoryItems || []).map(
                                          (item) => ({
                                            orderHandoverItemId: item.orderHandoverItemId,
                                            locationId: Number(
                                              form[`accessory-${item.orderHandoverItemId}`],
                                            ),
                                          }),
                                        ),
                                      });
                                      await onStored?.();
                                    });
                                  }}
                                >
                                  {tasks.map((task) => {
                                    const location = assignedLiquidationLocation(task);
                                    const name =
                                      task.serialNumber ||
                                      task.inventoryNumber ||
                                      `đàn #${task.instrumentId}`;
                                    return (
                                      <div key={task.repairOrderId}>
                                        {location ? (
                                          <p>Vị trí thanh lý của <strong>{name}</strong> · {[location.zone, location.aisle, location.rack]
                                              .filter(Boolean)
                                              .join(' › ') || location.locationName}
                                          </p>
                                        ) : (
                                          select(
                                            key,
                                            `item-${task.instrumentId}`,
                                            `Vị trí cất ${name} (${task.status === 'COMPLETED' ? 'Đã sửa' : 'Thanh lý'})`,
                                            positions(
                                              'INSTRUMENT',
                                              task.status === 'UNREPAIRABLE',
                                              tasks
                                                .filter(
                                                  (other) =>
                                                    other.instrumentId !== task.instrumentId,
                                                )
                                                .map((other) => form[`item-${other.instrumentId}`]),
                                            ),
                                          )
                                        )}
                                      </div>
                                    );
                                  })}
                                  {(returned.accessoryItems || []).map((item) => {
                                    const accessory = (order.accessories || []).find(
                                      (row) =>
                                        Number(row.orderHandoverItemId) ===
                                        Number(item.orderHandoverItemId),
                                    );
                                    return (
                                      <div key={item.orderHandoverItemId}>
                                        {select(
                                          key,
                                          `accessory-${item.orderHandoverItemId}`,
                                          `Vị trí cất ${accessory?.accessoryName || `phụ kiện #${item.orderHandoverItemId}`} · ${item.quantity} ${accessory?.unit || 'cái'}`,
                                          positions('ACCESSORY'),
                                        )}
                                      </div>
                                    );
                                  })}
                                  <button type="submit">Xác nhận đã xếp hàng lại vào kho</button>
                                </form>
                              )}
                            </>
                          )}
                        </section>
                        {returned.status === 'Completed' && (
                          <p
                            role="status"
                            className="after-sales-notice success after-sales-return-completed"
                          >
                            <CheckCircle2 size={16} /> Đã xếp hàng lại vào kho lúc {businessDate(returned.storedAt, true)}.</p>
                        )}
                      </details>
                    )}
                  {owner &&
                    ['onsite', 'warranty'].map((groupType) => {
                      const group = visibleRequests.filter((row) => row.type === groupType);
                      if (!group.length) {
                        return null;
                      }
                      const warranty = groupType === 'warranty';
                      const completedCount = group.filter(
                        (row) => getStage(row.request, row.type) === 'done',
                      ).length;
                      return (
                        <details
                          className={`after-sales-service-group ${warranty ? 'is-warranty' : 'is-onsite'}`}
                          key={groupType}
                          {...(selectedRequest && selectedType === groupType ? { open: true } : {})}
                        >
                          <summary className="after-sales-service-group-header">
                            <span className="after-sales-service-group-icon">
                              {warranty ? <ShieldCheck size={18} /> : <Wrench size={18} />}
                            </span>
                            <span className="after-sales-service-group-title">
                              <strong>{warranty ? 'Bảo hành đàn' : 'Sửa chữa tận nơi'}</strong>
                              <small>
                                {group.length} yêu cầu · {completedCount} đã hoàn tất</small>
                            </span>
                            <span className="after-sales-service-group-count">
                              <span className="after-sales-open-label">Xem yêu cầu</span>
                              <span className="after-sales-close-label">Thu gọn</span>
                            </span>
                            <ChevronDown size={18} />
                          </summary>
                          <div className="after-sales-service-group-list">
                            {group.map(({ type, request }, index) => {
                              if (type === 'warranty') {
                                const instrument = (order.items || []).find(
                                  (item) =>
                                    Number(item.instrumentId) === Number(request.instrumentId),
                                );
                                const completed = request.status === 'Completed';
                                return (
                                  <section
                                    className={`after-sales-request${selectedRequest && String(request.id) === selectedRequest ? ' after-sales-request-highlight' : ''}`}
                                    key={`warranty-${request.id}`}
                                  >
                                    <div className="after-sales-request-heading">
                                      <h3>
                                        {instrument?.modelName || 'Đàn'} · {instrument?.serialNumber || `#${request.instrumentId}`}
                                      </h3>
                                      <span
                                        className={`after-sales-badge ${completed ? 'done' : 'processing'}`}
                                      >
                                        {completed
                                          ? request.result === 'Repaired'
                                            ? 'Đã sửa được'
                                            : 'Không sửa được'
                                          : 'Đang bảo hành'}
                                      </span>
                                    </div>
                                    {request.requestedAt && (
                                      <div className="after-sales-service-date">
                                        <Clock3 size={14} /> Tiếp nhận {businessDate(request.requestedAt, true)}
                                      </div>
                                    )}
                                    <div className="after-sales-service-issue">
                                      <span>SỰ CỐ KHÁCH HÀNG MÔ TẢ</span>
                                      <p>{request.issueDescription || 'Chưa có mô tả sự cố.'}</p>
                                    </div>
                                    <div className="after-sales-service-meta">
                                      <Wrench size={14} /> KTV phụ trách: {request.technicianName || 'Chưa cập nhật'}.</div>
                                    {completed && request.result === 'Repaired' && (
                                      <div className="after-sales-service-meta">Linh kiện đã dùng: {request.parts?.length
                                          ? request.parts
                                              .map(
                                                (part) =>
                                                  `${part.partName || part.partCode} × ${part.quantity} ${part.unit || ''}`,
                                              )
                                              .join(', ')
                                          : 'Không dùng'}
                                      </div>
                                    )}
                                    <details className="after-sales-report">
                                      <summary>Xem tiến độ và báo cáo bảo hành</summary>
                                      <p>Kết quả: {completed
                                          ? request.result === 'Repaired'
                                            ? 'Đã sửa được'
                                            : request.result === 'Unrepairable'
                                              ? 'Không sửa được'
                                              : 'Đã báo kết quả'
                                          : 'KTV chưa báo kết quả'}
                                      </p>
                                      {request.reportedAt && (
                                        <p>Thời gian báo cáo: {businessDate(request.reportedAt, true)}
                                        </p>
                                      )}
                                    </details>
                                  </section>
                                );
                              }
                              if (type !== 'onsite') {
                                return null;
                              }
                              const repair = request;
                              const instrumentLabel =
                                (repair.instrumentIds || [])
                                  .map((instrumentId) => {
                                    const instrument = (order.items || []).find(
                                      (item) => Number(item.instrumentId) === Number(instrumentId),
                                    );
                                    return instrument
                                      ? `${instrument.modelName || 'Đàn'} · ${instrument.serialNumber || `#${instrumentId}`}`
                                      : `Đàn #${instrumentId}`;
                                  })
                                  .join(', ') || 'Đàn cần sửa chữa';
                              return (
                                <section
                                  className={`after-sales-request${selectedRequest && repair.pickingSlipCode === selectedRequest ? ' after-sales-request-highlight' : ''}`}
                                  key={`onsite-${repair.requestedAt || index}-${index}`}
                                >
                                  <div className="after-sales-request-heading">
                                    <h3>{instrumentLabel}</h3>
                                    <span
                                      className={`after-sales-badge ${getStage(repair, 'onsite')}`}
                                    >
                                      {repair.status === 'Approved'
                                        ? 'Đã có kết quả'
                                        : labels[repair.status] || repair.status}
                                    </span>
                                  </div>
                                  {repair.requestedAt && (
                                    <div className="after-sales-service-date">
                                      <Clock3 size={14} /> Tiếp nhận {businessDate(repair.requestedAt, true)}
                                    </div>
                                  )}
                                  <div className="after-sales-service-issue">
                                    <span>SỰ CỐ KHÁCH HÀNG MÔ TẢ</span>
                                    <p>{repair.issueDescription || 'Chưa có mô tả sự cố.'}</p>
                                  </div>
                                  <div className="after-sales-service-meta">
                                    <Wrench size={14} /> KTV phụ trách: {repair.staffName || 'Chờ Sales phân công'}
                                    {repair.status === 'Approved'
                                      ? ` · ${onSiteRepairResultLabel(repair)}`
                                      : ''}.</div>
                                  <OnSiteLiquidationStatus repair={repair} locations={data.locations} />
                                  <details className="after-sales-report">
                                    <summary>Xem tiến độ và báo cáo</summary>
                                    <p>Trạng thái: {labels[repair.status] || repair.status}</p>
                                    {repair.assignedAt && (
                                      <p>Phân công: {businessDate(repair.assignedAt, true)}</p>
                                    )}
                                    {repair.reportedAt && (
                                      <p>Báo cáo: {businessDate(repair.reportedAt, true)}</p>
                                    )}
                                    {repair.approvedAt && (
                                      <p>Hoàn tất xử lý: {businessDate(repair.approvedAt, true)}</p>
                                    )}
                                    <OnSiteInstrumentReports reports={repair.instrumentReports} />
                                    {repair.unrepairableReason?.trim() && (
                                      <p style={{ whiteSpace: 'pre-wrap' }}>
                                        <strong>Lý do không thể sửa chữa:</strong>
                                        <br />
                                        {repair.unrepairableReason}
                                      </p>
                                    )}
                                    {!repair.instrumentReports?.length && (
                                      <>
                                        <p>Kết quả: {repair.repairResult === 'Repaired'
                                            ? 'Đã sửa chữa'
                                            : repair.repairResult === 'Unrepairable'
                                              ? 'Không thể sửa chữa'
                                              : 'Chưa có kết quả'}
                                        </p>
                                        <p style={{ whiteSpace: 'pre-wrap' }}>
                                          <strong>Ghi chú KTV:</strong>
                                          <br />
                                          {repair.reportNotes || 'KTV chưa gửi ghi chú báo cáo.'}
                                        </p>
                                        {repair.parts?.length > 0 && (
                                          <ul>
                                            {repair.parts.map((part, index) => (
                                              <li key={part.sparePartId || index}>
                                                {part.partName || part.partCode} · Đã dùng: {part.usedQuantity || 0}
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </>
                                    )}
                                  </details>
                                </section>
                              );
                            })}
                          </div>
                        </details>
                      );
                    })}
                </OrderContainer>
              </article>
            );
          })}
        </div>
      )}
      {filteredOrders.length > 0 && (
        <nav
          className="after-sales-pagination"
          aria-label="Phân trang yêu cầu sau bán hàng"
        >
          <PaginationSummary
            count={pageOrders.length}
            total={filteredOrders.length}
            label="đơn"
          />
          <Pagination
            page={currentPage}
            totalPages={pageCount}
            onChange={setPage}
          />
        </nav>
      )}
    </>
  );
  if (embedded) {
    if (state.data && !orders.length && !state.error) {
      return null;
    }
    return (
      <section
        className="after-sales-embedded"
        aria-label={title}
      >
        <div className="after-sales-heading">
          <h2>{title}</h2>
          <button
            type="button"
            onClick={state.load}
            disabled={state.busy}
          >Làm mới</button>
        </div>
        {state.error && (
          <p
            role="alert"
            className="business-error"
          >
            {state.error}
          </p>
        )}
        {state.busy && (
          <UnifiedLoading
            compact
            message="Đang tải nhiệm vụ..."
          />
        )}
        <fieldset
          disabled={state.busy}
          className="business-body"
        >
          {content}
        </fieldset>
      </section>
    );
  }
  return (
    <BusinessLayout
      title={title}
      state={state}
      className={`after-sales-layout ${returnsOnly ? '' : 'after-sales-service'}`}
      hideRefresh
    >
      {content}
    </BusinessLayout>
  );
}
