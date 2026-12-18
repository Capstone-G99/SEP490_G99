import { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  PackageCheck,
  PackageSearch,
  RefreshCw,
  Search,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { Header } from '../../components/header/Header';
import Sidebar from '../../components/sidebar/Sidebar';
import { UnifiedTableLoading } from '../../components/common/UnifiedLoading';
import { apiErrorMessage } from '../../api/apiError';
import instrumentService from '../../api/instrumentService';
import {
  instrumentModelService,
  instrumentTypeService,
  warehouseService,
} from '../../api/masterDataService';
import './PersonnelManagement.css';
import './WarehouseManagement.css';

const STOCK_STATUSES = new Set(['Available', 'Reserved', 'Out-for-repair']);

export default function WarehouseManagement() {
  const [warehouses, setWarehouses] = useState([]);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [warehouseResult, typeResult, modelResult, instrumentResult] = await Promise.all([
        warehouseService.getAll(),
        instrumentTypeService.getAll(),
        instrumentModelService.getAll(),
        instrumentService.getEveryItem(),
      ]);
      setWarehouses(warehouseResult);
      setTypes(typeResult);
      setModels(modelResult);
      setInstruments(instrumentResult);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải dữ liệu tồn kho.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const warehouse = warehouses[0] || null;
  const rows = useMemo(() => {
    const typeById = new Map(types.map((type) => [type.instrumentTypeId, type]));
    const counts = new Map();
    instruments.forEach((instrument) => {
      if (!STOCK_STATUSES.has(instrument.status)) {
        return;
      }
      const current = counts.get(instrument.modelId) || {
        total: 0,
        available: 0,
        reserved: 0,
        repair: 0,
      };
      current.total += 1;
      if (instrument.status === 'Available') {
        current.available += 1;
      }
      if (instrument.status === 'Reserved') {
        current.reserved += 1;
      }
      if (instrument.status === 'Out-for-repair') {
        current.repair += 1;
      }
      counts.set(instrument.modelId, current);
    });

    return models
      .map((model) => ({
        modelId: model.modelId,
        modelName: model.modelName,
        typeName: typeById.get(model.instrumentTypeId)?.typeName || 'Chưa phân loại',
        ...(counts.get(model.modelId) || { total: 0, available: 0, reserved: 0, repair: 0 }),
      }))
      .sort(
        (left, right) =>
          left.typeName.localeCompare(right.typeName, 'vi') ||
          left.modelName.localeCompare(right.modelName, 'vi'),
      );
  }, [instruments, models, types, warehouse]);

  const visibleRows = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    return rows.filter(
      (row) =>
        !keyword ||
        row.typeName.toLocaleLowerCase('vi').includes(keyword) ||
        row.modelName.toLocaleLowerCase('vi').includes(keyword),
    );
  }, [rows, search]);

  const summary = useMemo(
    () =>
      rows.reduce(
        (result, row) => ({
          total: result.total + row.total,
          available: result.available + row.available,
          reserved: result.reserved + row.reserved,
          repair: result.repair + row.repair,
        }),
        { total: 0, available: 0, reserved: 0, repair: 0 },
      ),
    [rows],
  );

  return (
    <div className="personnel-management-page warehouse-management-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="personnel-content wm-content">
          <section className="wm-page-header">
            <div>
              <div className="wm-eyebrow">
                <Warehouse size={16} /> Quản lý tồn kho
              </div>
              <h1>Danh Sách Tồn Kho Theo Model</h1>
              <p>
                Theo dõi số lượng đàn thực tế{warehouse ? ` tại ${warehouse.warehouseName}.` : '.'}
              </p>
            </div>
          </section>

          {error && (
            <div
              className="wm-error"
              role="alert"
            >
              {error}
            </div>
          )}

          <section className="wm-kpi-grid">
            <article>
              <span className="wm-kpi-icon purple">
                <Boxes size={21} />
              </span>
              <div>
                <small>TỔNG ĐÀN TRONG KHO</small>
                <strong>{summary.total}</strong>
                <span>{rows.length} dòng Model</span>
              </div>
            </article>
            <article>
              <span className="wm-kpi-icon green">
                <PackageCheck size={21} />
              </span>
              <div>
                <small>CÓ THỂ XUẤT KHO</small>
                <strong>{summary.available}</strong>
                <span>Trạng thái Available</span>
              </div>
            </article>
            <article>
              <span className="wm-kpi-icon blue">
                <PackageSearch size={21} />
              </span>
              <div>
                <small>ĐÃ GIỮ CHỖ</small>
                <strong>{summary.reserved}</strong>
                <span>Trạng thái Reserved</span>
              </div>
            </article>
            <article>
              <span className="wm-kpi-icon orange">
                <Wrench size={21} />
              </span>
              <div>
                <small>ĐANG SỬA CHỮA</small>
                <strong>{summary.repair}</strong>
                <span>Chưa thể xuất kho</span>
              </div>
            </article>
          </section>

          <section className="wm-table-card">
            <div className="wm-toolbar">
              <label>
                <Search size={18} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm loại nhạc cụ hoặc Model..."
                />
              </label>
            </div>
            <div className="wm-table-wrap">
              <table className="wm-table">
                <thead>
                  <tr>
                    <th>Loại nhạc cụ</th>
                    <th>Model</th>
                    <th>Tổng hiện có</th>
                    <th>Có thể xuất</th>
                    <th>Đã giữ chỗ</th>
                    <th>Đang sửa chữa</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <UnifiedTableLoading
                      colSpan={6}
                      message="Đang tải dữ liệu kho..."
                    />
                  ) : visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="wm-empty"
                      >
                        <PackageSearch size={30} />
                        Không tìm thấy Model phù hợp.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => (
                      <tr key={row.modelId}>
                        <td data-label="Loại nhạc cụ">
                          <strong>{row.typeName}</strong>
                        </td>
                        <td data-label="Model">
                          <strong className="wm-model-name">{row.modelName}</strong>
                        </td>
                        <td data-label="Tổng hiện có">
                          <span className="wm-count total">{row.total} cây</span>
                        </td>
                        <td data-label="Có thể xuất">
                          <span className="wm-count available">{row.available} cây</span>
                        </td>
                        <td data-label="Đã giữ chỗ">
                          <span className="wm-count reserved">{row.reserved} cây</span>
                        </td>
                        <td data-label="Đang sửa chữa">
                          <span className="wm-count repair">{row.repair} cây</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <footer className="wm-table-footer">
              Hiển thị <b>{visibleRows.length}</b> / {rows.length} Model
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
