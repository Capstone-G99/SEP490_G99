import { useEffect, useState } from 'react';
import { businessPut, conditionLabel, money } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { isOwner } from '../../pages/business/businessHooks';

const priceDigits = value => {
  const numeric = Number(value);
  return value == null || value === '' || !Number.isFinite(numeric) ? '' : String(numeric);
};

export default function SellingPriceEditor({ group, onSaved }) {
  const [price, setPrice] = useState(priceDigits(group.price));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setPrice(priceDigits(group.price)); }, [group.price]);

  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!/^\d+(?:\.\d{1,2})?$/.test(price.trim()) || !Number.isFinite(Number(price)) || Number(price) >= 10000000000000000) {
      setError('Giá bán phải từ 0, có tối đa 2 chữ số thập phân và không vượt giới hạn cho phép.');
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
      <label><span>Giá bán (VNĐ)</span><input aria-label={`Giá bán ${group.brandName} ${group.modelName} ${conditionLabel(group.condition)}`} required type="text" inputMode="decimal" autoComplete="off" value={price} onChange={e => setPrice(e.target.value)} disabled={busy} /></label>
      <button type="submit" className="im-btn im-btn-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu giá nhóm'}</button>
    </form>}
    {isOwner() && <small>Áp dụng cho đàn cùng Phân loại và Model, kể cả đàn nhập sau. Đàn đã đặt giá riêng sẽ giữ nguyên giá riêng.</small>}
    {error && <p role="alert" className="im-selling-price-error">{error}</p>}
  </div>;
}
