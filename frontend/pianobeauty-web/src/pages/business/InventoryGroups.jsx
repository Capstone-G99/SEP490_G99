import { useState } from 'react';
import { warehouseLocationService } from '../../api/masterDataService';
import { Link } from 'react-router-dom';
import BusinessLayout from './BusinessLayout';
import { isOwner, useBusinessLoad } from './businessHooks';
import {
  businessGet,
  businessPut,
  businessPost,
  money,
  conditionLabel,
  inventoryStatusLabel,
} from '../../api/businessService';

export default function InventoryGroups({ parts = false }) {
  const state = useBusinessLoad(async () => {
    const [groups, sources, locations] = await Promise.all([
      businessGet(`business-inventory/${parts ? 'part' : 'instrument'}-groups`),
      parts && isOwner() ? businessGet('business-inventory/part-lot-sources') : Promise.resolve([]),
      parts ? warehouseLocationService.getAll() : Promise.resolve([]),
    ]);
    return {
      groups,
      sources,
      locations: Array.isArray(locations) ? locations : locations.items || [],
    };
  }, [parts]);
  const [search, setSearch] = useState('');
  const [legacy, setLegacy] = useState({});
  const [prices, setPrices] = useState({});
  const items = (state.data?.groups || []).filter((g) =>
    `${g.partName || ''} ${g.brandName || ''} ${g.modelName || ''} ${g.condition || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <BusinessLayout
      title={
        parts
          ? 'Kho linh kiện theo giá nhập PO'
          : 'Kho đàn theo Condition – Brand – Model – Version'
      }
      state={state}
    >
      <label>
        Tìm kiếm
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tên, thương hiệu, tình trạng"
        />
      </label>
      <p>
        <Link
          to={
            parts
              ? '/warehouse-management/parts/catalog'
              : '/warehouse-management/instruments/individual'
          }
        >
          Danh mục và chi tiết sản phẩm
        </Link>
      </p>
      {!items.length && !state.busy && <p className="business-empty">Chưa có tồn kho phù hợp.</p>}
      {items.map((g, index) =>
        parts ? (
          <details key={g.sparePartId}>
            <summary>
              {g.partCode} · {g.partName} — {g.stockQuantity} {g.unit}
            </summary>
            {g.unreconciledQuantity !== 0 && (
              <p className="business-warning">
                {g.unreconciledQuantity} đơn vị tồn cũ cần đối chiếu nguồn PO/giá nhập trước khi
                dùng cho sửa chữa.
              </p>
            )}
            {isOwner() && g.unreconciledQuantity > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = legacy[g.sparePartId] || {};
                  state.run(() =>
                    businessPost('business-inventory/part-lots/reconcile', {
                      sparePartId: g.sparePartId,
                      batchItemId: Number(f.batchItemId),
                      containerName: f.containerName,
                      quantity: Number(f.quantity),
                      locationId: Number(f.locationId),
                      receivedAt: f.receivedAt,
                    }),
                  );
                }}
              >
                <label>
                  PO nguồn
                  <select
                    required
                    value={legacy[g.sparePartId]?.batchItemId || ''}
                    onChange={(e) =>
                      setLegacy({
                        ...legacy,
                        [g.sparePartId]: { ...legacy[g.sparePartId], batchItemId: e.target.value },
                      })
                    }
                  >
                    <option value="">Chọn PO đã đối chiếu</option>
                    {(state.data?.sources || [])
                      .filter((s) => s.sparePartId === g.sparePartId)
                      .map((s) => (
                        <option
                          key={s.batchItemId}
                          value={s.batchItemId}
                        >
                          {s.purchaseOrder} · {money(s.unitCost)}
                        </option>
                      ))}
                  </select>
                </label>
                {[
                  ['containerName', 'Tên thùng', 'text'],
                  ['quantity', 'Số đơn vị', 'number'],
                  ['receivedAt', 'Ngày nhập gốc', 'date'],
                ].map(([key, label, type]) => (
                  <label key={key}>
                    {label}
                    <input
                      required
                      type={type}
                      min={type === 'number' ? 1 : undefined}
                      max={key === 'quantity' ? g.unreconciledQuantity : undefined}
                      value={legacy[g.sparePartId]?.[key] || ''}
                      onChange={(e) =>
                        setLegacy({
                          ...legacy,
                          [g.sparePartId]: { ...legacy[g.sparePartId], [key]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Vị trí lưu kho
                  <select
                    required
                    value={legacy[g.sparePartId]?.locationId || ''}
                    onChange={(e) =>
                      setLegacy({
                        ...legacy,
                        [g.sparePartId]: { ...legacy[g.sparePartId], locationId: e.target.value },
                      })
                    }
                  >
                    <option value="">Chọn vị trí</option>
                    {(state.data?.locations || [])
                      .filter((l) => l.isActive !== false)
                      .map((l) => (
                        <option
                          key={l.locationId}
                          value={l.locationId}
                        >
                          {l.locationCode} · {l.locationName}
                        </option>
                      ))}
                  </select>
                </label>
                <button>Đối chiếu tồn cũ với PO</button>
              </form>
            )}
            {g.prices.map((p) => (
              <details key={p.unitCost}>
                <summary>
                  {money(p.unitCost)} / {g.unit} — {p.containers} thùng · {p.quantity} đơn vị
                </summary>
                <div className="business-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Thùng</th>
                        <th>PO</th>
                        <th>Còn lại</th>
                        <th>Vị trí</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.lots.map((l) => (
                        <tr key={l.sparePartLotId}>
                          <td>{l.containerName}</td>
                          <td>{l.purchaseOrder || 'Ngoài PO'}</td>
                          <td>{l.remainingQuantity}</td>
                          <td>
                            {state.data.locations.find((p) => p.locationId === l.locationId)
                              ?.locationCode || 'Chưa có vị trí'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </details>
        ) : (
          <details key={`${g.priceVersionId}-${index}`}>
            <summary>
              {conditionLabel(g.condition)} · {g.brandName} · {g.modelName} · V{g.version || '?'} — {g.quantity} đàn {g.isSurplus ? '· Nhập dư' : ''}
            </summary>
            <p>
              Giá nhập: <b>{money(g.purchasePrice)}</b> · Giá bán: <b>{money(g.sellingPrice)}</b>
            </p>
            {g.legacy && (
              <p className="business-warning">
                Dữ liệu cũ chưa có phiên bản giá. Cần chạy chuyển đổi dữ liệu.
              </p>
            )}
            {isOwner() && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  state.run(() =>
                    businessPut('instrument-selling-prices', {
                      brandId: g.brandId,
                      modelId: g.modelId,
                      condition: g.priceGroupCondition,
                      price: Number(prices[`${g.brandId}:${g.modelId}:${g.priceGroupCondition}`]),
                    }),
                  );
                }}
              >
                <label>
                  Giá bán chung: {g.brandName} · {g.modelName} · {conditionLabel(g.priceGroupCondition)}
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={prices[`${g.brandId}:${g.modelId}:${g.priceGroupCondition}`] ?? ''}
                    onChange={(e) =>
                      setPrices({
                        ...prices,
                        [`${g.brandId}:${g.modelId}:${g.priceGroupCondition}`]: e.target.value,
                      })
                    }
                  />
                </label>
                <button>Lưu giá nhóm</button>
              </form>
            )}
            <div className="business-table">
              <table>
                <thead>
                  <tr>
                    <th>Mã kho</th>
                    <th>Serial</th>
                    <th>Trạng thái</th>
                    <th>Ngày nhập</th>
                    <th>Giá vốn hiện tại</th>
                  </tr>
                </thead>
                <tbody>
                  {g.instruments.map((i) => (
                    <tr key={i.instrumentId}>
                      <td>{i.inventoryNumber}</td>
                      <td>{i.serialNumber || '—'}</td>
                      <td>{inventoryStatusLabel(i.status)}</td>
                      <td>{new Date(i.receivedAt).toLocaleDateString('vi-VN')}</td>
                      <td>{money(i.currentCostPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ),
      )}
    </BusinessLayout>
  );
}
