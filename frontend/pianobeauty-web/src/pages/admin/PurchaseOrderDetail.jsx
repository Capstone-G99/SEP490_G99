import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, PackageSearch, ExternalLink } from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { batchService, supplierService } from '../../api/supplyService';
import sparePartService from '../../api/sparePartService';
import {
  brandService,
  instrumentModelService,
  instrumentTypeService,
  warehouseService,
} from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authService';
import modal from '../../services/modalService';
import './PersonnelManagement.css';
import './SupplierBatchManagement.css';

const purchaseOrderStatusLabels = {
  PendingSend: 'Chờ gửi đơn',
  Delivering: 'Đang giao',
  AwaitingDelivery: 'Đang giao',
  AwaitingReceiving: 'Chờ nhập kho',
  PartiallyReceived: 'Đã nhận một phần',
  Inspecting: 'Đang kiểm hàng',
  Completed: 'Hoàn tất',
  Draft: 'Chờ gửi đơn',
  Pending: 'Chờ gửi đơn',
  WaitingSupplemental: 'Chờ PO bổ sung',
  PendingSupplementalPO: 'Chờ PO bổ sung',
  Cancelled: 'Hủy bỏ',
  Canceled: 'Hủy bỏ',
};

const conditionLabels = {
  New: 'Mới',
  new: 'Mới',
  Used: 'Cũ',
  used: 'Cũ',
  Good: 'Tốt',
  good: 'Tốt',
  Damaged: 'Hư hỏng',
  damaged: 'Hư hỏng',
  Lost: 'Mất',
  lost: 'Mất',
};

const formatCondition = (cond) => {
  if (!cond) {
    return 'Mới';
  }
  const s = String(cond).trim();
  return conditionLabels[s] || conditionLabels[s.toLowerCase()] || cond;
};

export default function PurchaseOrderDetail() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const currentRole = String(currentUser?.role || currentUser?.roleName || '')
    .trim()
    .toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(currentRole);

  useEffect(() => {
    if (currentRole && !isOwner) {
      if (['WAREHOUSE_STAFF', 'STAFF'].includes(currentRole)) {
        navigate('/supplier-batch-management?tab=receiving', { replace: true });
      } else if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(currentRole)) {
        navigate('/personnel-management', { replace: true });
      } else if (['REPAIR_TECHNICIAN'].includes(currentRole)) {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF'].includes(currentRole)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (['ACCOUNTANT'].includes(currentRole)) {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [currentRole, isOwner, navigate]);
  const [batch, setBatch] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
  const [types, setTypes] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [detail, supplierData, modelData, brandData, warehouseData, sparePartData, typeData] =
          await Promise.all([
            batchService.getById(batchId),
            supplierService.getAll(),
            instrumentModelService.getAll(),
            brandService.getAll(),
            warehouseService.getAll(),
            sparePartService.getAll(),
            instrumentTypeService.getAll().catch(() => []),
          ]);
        setBatch(detail);
        setSuppliers(supplierData);
        setModels(modelData);
        setBrands(brandData);
        setWarehouses(warehouseData);
        setSpareParts(Array.isArray(sparePartData) ? sparePartData : sparePartData?.items || []);
        setTypes(Array.isArray(typeData) ? typeData : typeData?.items || []);
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn nhập hàng.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [batchId]);

  const handleSendOrder = async () => {
    if (!batch?.batchId) {
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Gửi đơn hàng đến NCC',
      message:
        "Bạn có chắc chắn muốn gửi đơn hàng này đến nhà cung cấp? Trạng thái sẽ chuyển sang 'Đang giao'.",
      variant: 'primary',
      confirmText: 'Gửi đơn hàng',
    });
    if (!confirmed) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      await batchService.updateStatus(batch.batchId, 'Delivering');
      const updated = await batchService.getById(batch.batchId);
      setBatch(updated);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể gửi đơn hàng.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!batch?.batchId) {
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Hủy đơn hàng',
      message: "Bạn có chắc chắn muốn hủy đơn hàng này? Trạng thái sẽ chuyển sang 'Hủy bỏ'.",
      variant: 'danger',
      confirmText: 'Hủy đơn hàng',
    });
    if (!confirmed) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      await batchService.updateStatus(batch.batchId, 'Cancelled');
      const updated = await batchService.getById(batch.batchId);
      setBatch(updated);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể hủy đơn hàng.'));
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (value) =>
    value ? new Intl.DateTimeFormat('vi-VN').format(new Date(value)) : '—';
  const formatPrice = (value) =>
    Number.isFinite(Number(value)) ? new Intl.NumberFormat('vi-VN').format(Number(value)) : '—';
  const supplier = suppliers.find((item) => Number(item.supplierId) === Number(batch?.supplierId));
  const warehouse = warehouses.find(
    (item) => Number(item.warehouseId) === Number(batch?.warehouseId),
  );
  const items = batch?.batchItems || [];
  const isSparePartItem = (item) =>
    item.isSparePart === true ||
    Number(item.sparePartId) > 0 ||
    Boolean(item.partCode) ||
    Boolean(item.sparePartCode);
  const instrumentItems = items.filter((item) => !isSparePartItem(item));
  const sparePartItems = items.filter(isSparePartItem);
  const normalizePartName = (value) =>
    String(value || '')
      .trim()
      .toLocaleLowerCase('vi-VN');
  const sparePartById = new Map(spareParts.map((part) => [String(part.sparePartId), part]));
  const sparePartByName = new Map(
    spareParts.map((part) => [normalizePartName(part.partName), part]),
  );
  const resolveSparePart = (item) =>
    sparePartById.get(String(item.sparePartId)) ||
    sparePartByName.get(normalizePartName(item.partName || item.instrumentName));

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="sbm-container sbm-detail-page">
          <div className="sbm-detail-page-header">
            <div>
              <button
                type="button"
                className="sbm-back-link back-action-button"
                onClick={() => navigate('/supplier-batch-management?tab=contracts')}
              >
                <ArrowLeft size={17} /> Quay lại</button>
              <div className="sbm-detail-page-title">
                <PackageSearch size={28} />
                <div>
                  <h1>Chi tiết đơn nhập hàng</h1>
                  <p>{batch?.batchCode || 'Purchase Order'}</p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {['PendingSend', 'Draft', 'Pending'].includes(batch?.status) && (
                <>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary"
                    onClick={handleSendOrder}
                  >
              Gửi đơn
            </button>
                  <button
                    type="button"
                    className="sbm-btn"
                    style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}
                    onClick={handleCancelOrder}
                  >
              Hủy đơn
            </button>
                </>
              )}
              {batch && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline export-file-button export-file-green"
                  onClick={() =>
                    batchService
                      .exportExcel(batch.batchId, `${batch.batchCode}.xls`)
                      .catch((cause) => setError(apiErrorMessage(cause, 'Không thể xuất Excel.')))
                  }
                >
                  <Download size={17} /> Xuất Excel</button>
              )}
            </div>
          </div>
          {error && (
            <p
              className="login-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {loading ? (
            <div className="sbm-page-loading">Đang tải chi tiết đơn hàng...</div>
          ) : (
            batch && (
              <>
                <section className="sbm-detail-section">
                  <h2 className="sbm-section-title">Thông tin đơn hàng</h2>
                  <div className="sbm-detail-grid">
                    <div className="sbm-detail-field">
                      <span>Mã PO</span>
                      <strong>{batch.batchCode}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Nhà cung cấp</span>
                      <strong>
                        {supplier?.supplierName || batch.supplier?.supplierName || '—'}
                      </strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Trạng thái</span>
                      <strong>
                        <span
                          className={`sbm-badge ${
                            ['Cancelled', 'Canceled'].includes(batch.status)
                              ? 'sbm-badge-red'
                              : batch.status === 'Completed'
                                ? 'sbm-badge-green'
                                : batch.status === 'AwaitingReceiving'
                                  ? 'sbm-badge-yellow'
                                  : ['Delivering', 'AwaitingDelivery'].includes(batch.status)
                                    ? 'sbm-badge-purple'
                                    : ['PendingSend', 'Draft', 'Pending'].includes(batch.status)
                                      ? 'sbm-badge-blue'
                                      : [
                                            'PartiallyReceived',
                                            'Inspecting',
                                            'WaitingSupplemental',
                                            'PendingSupplementalPO',
                                          ].includes(batch.status)
                                        ? 'sbm-badge-purple'
                                        : 'sbm-badge-gray'
                          }`}
                        >
                          {purchaseOrderStatusLabels[batch.status] || batch.status || 'Chờ gửi đơn'}
                        </span>
                      </strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Kho đích</span>
                      <strong>
                        {warehouse?.warehouseName &&
                        warehouse.warehouseName !== 'Main Piano Warehouse'
                          ? warehouse.warehouseName
                          : 'PianoBeauty'}
                      </strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Ngày tạo</span>
                      <strong>{formatDate(batch.orderDate)}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Dự kiến giao</span>
                      <strong>{formatDate(batch.expectedShipDate)}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Phương thức thanh toán</span>
                      <strong>{batch.paymentMethod || '—'}</strong>
                    </div>
                    <div className="sbm-detail-field">
                      <span>Tổng số lượng</span>
                      <strong>
                        {batch.instrumentCount ||
                          instrumentItems.reduce(
                            (sum, item) => sum + Number(item.quantity || 0),
                            0,
                          ) ||
                          0} đàn &amp; {batch.sparePartCount ||
                          sparePartItems.reduce(
                            (sum, item) => sum + Number(item.quantity || 0),
                            0,
                          ) ||
                          0} linh kiện</strong>
                    </div>
                    {batch.parentBatchCode && (
                      <div className="sbm-detail-field">
                        <span>Đơn PO cha</span>
                        <strong>
                          <span
                            style={{
                              color: '#7c3aed',
                              cursor: 'pointer',
                              textDecoration: 'underline',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            onClick={() =>
                              batch.parentBatchId &&
                              navigate(`/supplier-batch-management/orders/${batch.parentBatchId}`)
                            }
                          >
                            {batch.parentBatchCode}
                            <ExternalLink size={14} />
                          </span>
                        </strong>
                      </div>
                    )}
                  </div>
                  {batch.notes && (
                    <div className="sbm-detail-notes">
                      <span>Ghi chú</span>
                      <p>{batch.notes}</p>
                    </div>
                  )}
                </section>

                <section className="sbm-detail-section">
                  <div className="sbm-detail-section-heading">
                    <h2 className="sbm-section-title">Danh sách đàn</h2>
                    <span className="sbm-badge sbm-badge-purple">
                      {instrumentItems.length} dòng · {instrumentItems.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} cây
          </span>
                  </div>
                  <div className="sbm-detail-table-wrapper">
                    <table className="sbm-table sbm-detail-table">
                      <thead>
                        <tr>
                          <th>STT</th>
                          <th>Thương hiệu</th>
                          <th>Model</th>
                          <th>Loại nhạc cụ</th>
                          <th>Tình trạng</th>
                          <th>SL</th>
                          <th>Giá nhập</th>
                        </tr>
                      </thead>
                      <tbody>
                        {instrumentItems.length === 0 ? (
                          <tr>
                            <td
                              colSpan="7"
                              className="sbm-empty-cell"
                            >Đơn hàng chưa có đàn.</td>
                          </tr>
                        ) : (
                          instrumentItems.map((item, index) => {
                            const model = models.find(
                              (entry) => Number(entry.modelId) === Number(item.modelId),
                            );
                            const brand = brands.find(
                              (entry) => Number(entry.brandId) === Number(model?.brandId),
                            );
                            let brandName =
                              item.brandName || model?.brand?.brandName || brand?.brandName;
                            if (!brandName || brandName === '—') {
                              if (
                                item.instrumentName &&
                                item.modelName &&
                                item.instrumentName.endsWith(item.modelName)
                              ) {
                                brandName = item.instrumentName
                                  .slice(0, -item.modelName.length)
                                  .trim();
                              }
                            }
                            if (!brandName) {
                              brandName = '—';
                            }
                            const modelName =
                              item.modelName || model?.modelName || item.instrumentName || '—';
                            const type = types.find(
                              (entry) =>
                                Number(entry.instrumentTypeId) ===
                                Number(item.instrumentTypeId || model?.instrumentTypeId),
                            );
                            const typeName =
                              item.instrumentTypeName ||
                              model?.instrumentType?.typeName ||
                              type?.typeName ||
                              '—';
                            return (
                              <tr key={item.batchItemId || index}>
                                <td data-label="STT">{index + 1}</td>
                                <td
                                  data-label="Thương hiệu"
                                  className="sbm-text-bold"
                                >
                                  {brandName}
                                </td>
                                <td data-label="Model">{modelName}</td>
                                <td data-label="Loại nhạc cụ">{typeName}</td>
                                <td data-label="Tình trạng">
                                  <span className="sbm-badge sbm-badge-gray">
                                    {formatCondition(item.condition)}
                                  </span>
                                </td>
                                <td
                                  data-label="Số lượng"
                                  className="sbm-text-bold"
                                >
                                  {item.quantity} cây</td>
                                <td data-label="Giá nhập">
                                  {formatPrice(item.proposedPurchasePrice)} đ</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="sbm-detail-section">
                  <div className="sbm-detail-section-heading">
                    <h2
                      className="sbm-section-title"
                      style={{ color: '#0e7c66' }}
                    >Danh sách linh kiện</h2>
                    <span
                      className="sbm-badge"
                      style={{
                        background: '#dcfce7',
                        color: '#0e7c66',
                        border: '1px solid #bbf7d0',
                      }}
                    >
                      {sparePartItems.length} dòng · {sparePartItems.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} linh kiện
            {sparePartItems.some((i) => i.packageQuantity)
                        ? ` (${sparePartItems.reduce((s, i) => s + (Number(i.packageQuantity) || 0), 0)} thùng)`
                        : ''}
                    </span>
                  </div>
                  <div className="sbm-detail-table-wrapper">
                    <table className="sbm-table sbm-detail-table">
                      <thead>
                        <tr>
                          <th>STT</th>
                          <th>Mã linh kiện</th>
                          <th>Loại / Danh mục</th>
                          <th>Tên linh kiện</th>
                          <th>Đơn vị</th>
                          <th>Quy cách đóng gói</th>
                          <th>Số lượng</th>
                          <th>Giá nhập</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sparePartItems.length === 0 ? (
                          <tr>
                            <td
                              colSpan="8"
                              className="sbm-empty-cell"
                            >Đơn hàng chưa có linh kiện.</td>
                          </tr>
                        ) : (
                          sparePartItems.map((item, index) => {
                            const sparePart = resolveSparePart(item);
                            const category =
                              item.partCategory ||
                              item.category ||
                              sparePart?.category ||
                              'Linh kiện';
                            const partCode = item.partCode || sparePart?.partCode || '—';
                            const partName =
                              item.partName || sparePart?.partName || item.instrumentName || '—';
                            const unit = item.partUnit || item.unit || sparePart?.unit || 'Cái';
                            const hasPkg = item.packageQuantity && item.quantityPerPackage;
                            return (
                              <tr key={item.batchItemId || index}>
                                <td data-label="STT">{index + 1}</td>
                                <td data-label="Mã linh kiện">
                                  <span className="sbm-id-badge">{partCode}</span>
                                </td>
                                <td data-label="Loại / Danh mục">{category}</td>
                                <td
                                  data-label="Tên linh kiện"
                                  className="sbm-text-bold"
                                >
                                  {partName}
                                </td>
                                <td data-label="Đơn vị">{unit}</td>
                                <td data-label="Quy cách đóng gói">
                                  {hasPkg ? (
                                    <span style={{ fontWeight: 600, color: '#2563eb' }}>
                                      {item.packageQuantity} thùng × {item.quantityPerPackage} {unit}
                                    </span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td
                                  data-label="Số lượng"
                                  className="sbm-text-bold"
                                  style={{ color: '#0e7c66' }}
                                >
                                  {item.quantity} {unit}
                                </td>
                                <td data-label="Giá nhập">
                                  {formatPrice(item.proposedPurchasePrice)} đ</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )
          )}
        </div>
      </main>
    </div>
  );
}
