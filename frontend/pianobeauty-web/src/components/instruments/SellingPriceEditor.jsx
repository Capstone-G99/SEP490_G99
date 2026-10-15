import { useEffect, useState } from 'react';
import { businessPut, conditionLabel, money } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { isOwner } from '../../pages/business/businessHooks';

export default function SellingPriceEditor({ group, onSaved }) {
  const [price, setPrice] = useState(group.price == null ? '' : String(group.price));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setPrice(group.price == null ? '' : String(group.price)); }, [group.price]);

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
      <label><span>Giá bán (VNĐ)</span><input aria-label={`Giá bán ${group.brandName} ${group.modelName} ${conditionLabel(group.condition)}`} required type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} disabled={busy} /></label>
      <button type="submit" className="im-btn im-btn-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu giá nhóm'}</button>
    </form>}
    {isOwner() && <small>Áp dụng cho tất cả nhạc cụ cùng thương hiệu, model và tình trạng, ở mọi trạng thái, kể cả sản phẩm nhập sau.</small>}
    {error && <p role="alert" className="im-selling-price-error">{error}</p>}
  </div>;
}
