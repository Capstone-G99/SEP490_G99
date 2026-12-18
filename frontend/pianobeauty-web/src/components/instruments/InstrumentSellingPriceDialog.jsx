import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import instrumentSellingPriceService from '../../api/instrumentSellingPriceService';
import { apiErrorMessage } from '../../api/apiError';
import { money, conditionLabel } from '../../api/businessService';

const MAX_SELLING_PRICE = 9999999999999999;

export default function InstrumentSellingPriceDialog({ instrument, onSaved, onClose }) {
  const dialogRef = useRef(null);
  const id = useId();
  const [configuration, setConfiguration] = useState(null);
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialogRef.current.showModal();
    let active = true;
    instrumentSellingPriceService
      .getInstrument(instrument.instrumentId)
      .then((result) => {
        if (!active) {
          return;
        }
        setConfiguration(result);
        setPrice(result.sellingPrice == null ? '' : String(result.sellingPrice));
      })
      .catch((cause) => {
        if (active) {
          setError(apiErrorMessage(cause, 'Không thể tải cấu hình giá bán.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [instrument.instrumentId]);

  const save = async (event, useGroup = false) => {
    event.preventDefault();
    if (busy || !configuration) {
      return;
    }
    const amount = Number(price);
    if (
      !useGroup &&
      (!/^\d+(\.\d{1,2})?$/.test(price.trim()) ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > MAX_SELLING_PRICE)
    ) {
      setError(
        `Giá bán riêng phải từ 0 đến ${MAX_SELLING_PRICE.toLocaleString('vi-VN')} VNĐ và có tối đa 2 chữ số thập phân.`,
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (useGroup) {
        await instrumentSellingPriceService.resetInstrument(instrument.instrumentId);
      } else {
        await instrumentSellingPriceService.setInstrument(instrument.instrumentId, amount);
      }
      await onSaved();
      onClose();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu giá bán.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="im-instrument-price-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onClose();
        }
      }}
    >
      <form onSubmit={save}>
        <header className="im-modal-header">
          <h2
            className="im-modal-title"
            id={`${id}-title`}
          >
            Giá bán riêng của đàn
          </h2>
          <button
            type="button"
            className="im-close-btn"
            aria-label="Đóng cấu hình giá bán"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="im-modal-body">
          <p>
            <strong>
              {instrument.brand} · {instrument.model}
            </strong>
            <br />
            Serial: {instrument.serial || instrument.id}
          </p>
          {loading && <p role="status">Đang tải giá bán…</p>}
          {error && (
            <p
              id={`${id}-price-error`}
              className="im-selling-price-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {configuration && (
            <>
              <div className="im-price-summary">
                <span>Giá nhóm · {conditionLabel(instrument.raw?.priceGroupCondition || instrument.raw?.condition)}
                </span>
                <strong>{money(configuration.groupSellingPrice)}</strong>
              </div>
              <p>
                Giá đang áp dụng: <strong>{money(configuration.sellingPrice)}</strong> (
                {configuration.sellingPriceOverride == null ? 'theo giá nhóm' : 'giá riêng'}).
              </p>
              <label
                className="im-individual-price-field"
                htmlFor={`${id}-price`}
              >
                Giá bán riêng (VNĐ)
                <input
                  id={`${id}-price`}
                  type="number"
                  min="0"
                  max={MAX_SELLING_PRICE}
                  step="0.01"
                  required
                  value={price}
                  disabled={busy}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-price-error` : undefined}
                  onChange={(event) => {
                    const nextPrice = event.target.value;
                    setPrice(nextPrice);
                    const nextAmount = Number(nextPrice);
                    if (
                      nextPrice &&
                      Number.isFinite(nextAmount) &&
                      nextAmount > MAX_SELLING_PRICE
                    ) {
                      setError(
                        `Giá bán riêng không được vượt quá ${MAX_SELLING_PRICE.toLocaleString('vi-VN')} VNĐ.`,
                      );
                    } else if (error) {
                      setError('');
                    }
                  }}
                />
              </label>
              <p className="im-price-hint">
                Giá riêng chỉ áp dụng cho đàn này và được giữ khi giá nhóm thay đổi. Chọn “Dùng giá
                nhóm” để bỏ giá riêng.
              </p>
            </>
          )}
        </div>
        <footer className="im-modal-footer">
          <button
            type="button"
            className="im-btn im-btn-outline"
            disabled={busy}
            onClick={onClose}
          >
            Hủy bỏ
          </button>
          {configuration?.sellingPriceOverride != null && (
            <button
              type="button"
              className="im-btn im-btn-outline"
              disabled={busy}
              onClick={(event) => save(event, true)}
            >
              Dùng giá nhóm
            </button>
          )}
          <button
            type="submit"
            className="im-btn im-btn-primary"
            disabled={busy || loading || !configuration}
          >
            {busy ? 'Đang lưu…' : 'Lưu giá riêng'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
