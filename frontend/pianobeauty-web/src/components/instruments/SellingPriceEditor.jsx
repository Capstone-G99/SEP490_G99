import { useEffect, useState } from 'react';
import { businessPut, conditionLabel, money } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { isOwner } from '../../pages/business/businessHooks';

const priceDigits = (value) => {
  const numeric = Number(value);
  return value == null || value === '' || !Number.isFinite(numeric)
    ? ''
    : String(Math.max(0, Math.trunc(numeric)));
};
// This form sends a JSON number. Keep the cap at the largest exact integer
// below the database limit so JavaScript cannot round it into an invalid value.
const MAX_PRICE = '9999999999999998';
const exceedsMaxPrice = (value) =>
  value.length > MAX_PRICE.length || (value.length === MAX_PRICE.length && value > MAX_PRICE);
const formatPriceInput = (value) => (value ? value.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '');

export default function SellingPriceEditor({ group, onSaved }) {
  const [price, setPrice] = useState(priceDigits(group.price));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setPrice(priceDigits(group.price));
  }, [group.price]);

  const save = async (event) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    if (!price.trim() || !/^\d+$/.test(price)) {
      setError('Vui lòng nhập giá bán là số nguyên không âm.');
      return;
    }
    if (exceedsMaxPrice(price)) {
      setError(`Giá bán nhóm tối đa là 9.999.999.999.999.998 VNĐ.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await businessPut('instrument-selling-prices', {
        brandId: group.brandId,
        modelId: group.modelId,
        condition: group.condition,
        price: Number(price),
      });
      await onSaved();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu giá bán.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="im-selling-price-group">
      <div>
        <strong>
          {group.brandName} · {group.modelName} · {conditionLabel(group.condition)}
        </strong>
        <span>Giá bán chung: {money(group.price)}</span>
      </div>
      {isOwner() && (
        <form onSubmit={save}>
          <label>
            <span>Giá bán (VNĐ)</span>
            <input
              aria-label={`Giá bán ${group.brandName} ${group.modelName} ${conditionLabel(group.condition)}`}
              aria-invalid={Boolean(error)}
              required
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={formatPriceInput(price)}
              onChange={(e) => {
                const nextPrice = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
                setPrice(nextPrice);
                setError(
                  exceedsMaxPrice(nextPrice)
                    ? 'Giá bán nhóm tối đa là 9.999.999.999.999.998 VNĐ.'
                    : '',
                );
              }}
              disabled={busy}
            />
          </label>
          <button
            type="submit"
            className="im-btn im-btn-primary"
            disabled={busy}
          >
            {busy ? 'Đang lưu...' : 'Lưu giá nhóm'}
          </button>
        </form>
      )}
      {isOwner() && (
        <small>
          Áp dụng cho đàn cùng Phân loại và Model, kể cả đàn nhập sau. Đàn đã đặt giá riêng sẽ giữ
          nguyên giá riêng.
        </small>
      )}
      {error && (
        <p
          role="alert"
          className="im-selling-price-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
