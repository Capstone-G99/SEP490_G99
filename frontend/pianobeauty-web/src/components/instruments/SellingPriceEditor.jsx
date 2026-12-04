import { useEffect, useState } from 'react';
import { businessPut, conditionLabel, money } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { isOwner } from '../../pages/business/businessHooks';

const priceDigits = value => {
  const numeric = Number(value);
  return value == null || value === '' || !Number.isFinite(numeric) ? '' : String(Math.max(0, Math.trunc(numeric)));
};
const formatPriceInput = value => value ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(value)) : '';

export default function SellingPriceEditor({ group, onSaved }) {
  const [price, setPrice] = useState(priceDigits(group.price));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setPrice(priceDigits(group.price)); }, [group.price]);

  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!price.trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setError('Vui lòng nhập giá bán hợp lệ.');
      return;
    }
    setBusy(true); setError('');
    try {
      await businessPut('instrument-selling-prices', { brandId: group.brandId, modelId: group.modelId, condition: group.condition, price: Number(price) });
      await onSaved();
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể lưu giá bán.')); }
    finally { setBusy(false); }
  };

  return <div className="im-selling-price-group">
    <div><strong>{group.brandName} · {group.modelName} · {conditionLabel(group.condition)}</strong><span>Giá bán chung: {money(group.price)}</span></div>
    {isOwner() && <form onSubmit={save}>
      <label><span>Giá bán (VNĐ)</span><input aria-label={`Giá bán ${group.brandName} ${group.modelName} ${conditionLabel(group.condition)}`} required type="text" inputMode="numeric" autoComplete="off" value={formatPriceInput(price)} onChange={e => setPrice(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} disabled={busy} /></label>
      <button type="submit" className="im-btn im-btn-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu giá nhóm'}</button>
    </form>}
    {isOwner() && <small>Áp dụng cho đàn cùng Phân loại và Model, kể cả đàn nhập sau. Đàn đã đặt giá riêng sẽ giữ nguyên giá riêng.</small>}
    {error && <p role="alert" className="im-selling-price-error">{error}</p>}
  </div>;
}
