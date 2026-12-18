import { useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../../utils/dateUtils';
import { Boxes, PackageOpen, Plus, Trash2, X, Truck, FileText, RefreshCw } from 'lucide-react';
import purchaseService from '../../api/sparePartPurchaseService';
import { apiErrorMessage } from '../../api/apiError';
import { calculatePurchasePreview } from '../../services/sparePartPurchasePreview';
import { sparePartReceiptToReceivingRecord } from '../../services/sparePartReceiptAdapter';
import ReceivingReceiptExportButton from './ReceivingReceiptExportButton';
import HierarchicalLocationPicker from './HierarchicalLocationPicker';
import './SparePartPurchaseReceiving.css';

const money = (value) =>
  Number(value || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' đ';
const formatReceiptLocation = (label) =>
  label
    ?.replace(/\s+\([^()]*\)$/, '')
    .replace(/\s*›\s*$/, '')
    .trim() || '—';
const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const newBox = () => ({
  key: crypto.randomUUID(),
  quantity: '',
  purchasePrice: '',
  locationId: '',
});
const newLine = () => ({
  key: crypto.randomUUID(),
  itemType: 'SPARE_PART',
  sparePartId: '',
  accessoryId: '',
  mode: 'existing',
  partName: '',
  category: 'Khác',
  unit: 'Cái',
  boxes: [newBox()],
});
const isAccessoryStorage = (location) => {
  const type = String(location?.locationType || '')
    .trim()
    .toUpperCase();
  const text = [
    location?.zone,
    location?.locationName,
    location?.description,
    location?.locationCode,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleUpperCase('vi');
  return (
    type === 'ACCESSORY' ||
    /PHỤ\s*KIỆN|ACCESSORY/.test(text) ||
    /^PK(?:-|\b)/.test(
      String(location?.locationCode || '')
        .trim()
        .toUpperCase(),
    )
  );
};
const isSparePartStorage = (location) => {
  const type = String(location?.locationType || '')
    .trim()
    .toUpperCase();
  const text = [location?.zone, location?.locationName, location?.description]
    .filter(Boolean)
    .join(' ')
    .toLocaleUpperCase('vi');
  const code = String(location?.locationCode || '')
    .trim()
    .toUpperCase();
  return type === 'SPARE_PART' || /LINH\s*KIỆN|SPARE/.test(text) || /^(?:LK|SP)-/.test(code);
};
const validMoney = (value) =>
  /^\d+(?:\.\d{1,2})?$/.test(String(value)) &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 1_000_000_000_000;
const sanitizeInteger = (value) => String(value).replace(/\D/g, '');
const sanitizeMoney = (value) => {
  const cleaned = String(value)
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const [whole = '', ...decimalParts] = cleaned.split('.');
  const decimals = decimalParts.join('').slice(0, 2);
  return decimalParts.length ? `${whole}.${decimals}` : whole;
};
const preventInvalidNumberKeys = (event, integerOnly = false) => {
  if (['-', '+', 'e', 'E'].includes(event.key) || (integerOnly && ['.', ','].includes(event.key))) {
    event.preventDefault();
  }
};
const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

export default function SparePartPurchaseReceiving({
  parts,
  accessories = [],
  locations,
  onClose,
  onCompleted = async () => {},
  initialReceipt = null,
}) {
  const [tab, setTab] = useState(initialReceipt ? 'history' : 'create');
  const [lines, setLines] = useState(() => [newLine()]);
  const [source, setSource] = useState('Shopee');
  const [reference, setReference] = useState('');
  const [receivedAt, setReceivedAt] = useState(today);
  const [shipping, setShipping] = useState('0');
  const [notes, setNotes] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipts, setReceipts] = useState([]);
  const [viewing, setViewing] = useState(initialReceipt);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const shelves = locations.filter(
    (location) =>
      location.isActive !== false && (isSparePartStorage(location) || isAccessoryStorage(location)),
  );
  const previewItems = useMemo(
    () => [
      ...parts,
      ...accessories.map((item) => ({
        ...item,
        sparePartId: `accessory:${item.accessoryId}`,
        partName: item.accessoryName,
        unitPrice: item.purchasePrice,
      })),
    ],
    [parts, accessories],
  );
  const previewLines = useMemo(
    () =>
      lines.map((line) =>
        line.itemType === 'ACCESSORY'
          ? {
              ...line,
              sparePartId:
                line.mode === 'existing' && line.accessoryId ? `accessory:${line.accessoryId}` : '',
            }
          : line,
      ),
    [lines],
  );
  const preview = useMemo(
    () => calculatePurchasePreview(previewLines, shipping, previewItems),
    [previewLines, shipping, previewItems],
  );
  useEffect(() => {
    let active = true;
    purchaseService
      .getAll()
      .then((data) => {
        if (active) {
          setReceipts(data);
          if (initialReceipt) {
            setViewing(
              data.find((receipt) => String(receipt.id) === String(initialReceipt.id)) ||
                initialReceipt,
            );
          }
        }
      })
      .catch((cause) => {
        if (active) {
          setError(apiErrorMessage(cause));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingHistory(false);
        }
      });
    return () => {
      active = false;
    };
  }, [initialReceipt]);
  useEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [busy, onClose]);

  const updateLine = (key, patch) =>
    setLines((old) => old.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  const updateBox = (key, boxKey, patch) =>
    setLines((old) =>
      old.map((line) =>
        line.key === key
          ? {
              ...line,
              boxes: line.boxes.map((box) => (box.key === boxKey ? { ...box, ...patch } : box)),
            }
          : line,
      ),
    );
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const errors = [];
    if (!source.trim()) {
      errors.push('Vui lòng nhập nguồn mua.');
    } else if (source.trim().length > 255) {
      errors.push('Nguồn mua không được vượt quá 255 ký tự.');
    }
    if (reference.trim().length > 255) {
      errors.push('Mã đơn hoặc đường dẫn không được vượt quá 255 ký tự.');
    }
    if (!receivedAt) {
      errors.push('Vui lòng chọn ngày nhập kho.');
    } else if (!validDate(receivedAt)) {
      errors.push('Ngày nhập kho không hợp lệ.');
    } else if (receivedAt > today()) {
      errors.push('Ngày nhập kho không được nằm trong tương lai.');
    }
    if (!validMoney(shipping)) {
      errors.push(
        'Phí ship phải là số từ 0 đến 1.000.000.000.000 và có tối đa 2 chữ số thập phân.',
      );
    }
    if (!lines.length || lines.length > 50) {
      errors.push('Phiếu nhập phải có từ 1 đến 50 mặt hàng.');
    }
    if (notes.length > 2000) {
      errors.push('Ghi chú không được vượt quá 2.000 ký tự.');
    }

    let totalQuantity = 0;
    let totalValue = Number(shipping) || 0;
    lines.forEach((line, lineIndex) => {
      const label = `Mặt hàng ${lineIndex + 1}`;
      const isAccessory = line.itemType === 'ACCESSORY';
      if (!['SPARE_PART', 'ACCESSORY'].includes(line.itemType)) {
        errors.push(`${label}: loại mặt hàng không hợp lệ.`);
      }
      if (line.mode === 'existing') {
        const selectedExists = isAccessory
          ? accessories.some((item) => String(item.accessoryId) === String(line.accessoryId))
          : parts.some((item) => String(item.sparePartId) === String(line.sparePartId));
        if (!selectedExists) {
          errors.push(
            `${label}: vui lòng chọn ${isAccessory ? 'phụ kiện' : 'linh kiện'} có trong danh mục.`,
          );
        }
      } else {
        if (!line.partName.trim()) {
          errors.push(`${label}: vui lòng nhập tên ${isAccessory ? 'phụ kiện' : 'linh kiện'} mới.`);
        } else if (line.partName.trim().length > 200) {
          errors.push(`${label}: tên mặt hàng không được vượt quá 200 ký tự.`);
        }
        if (!line.unit.trim()) {
          errors.push(`${label}: vui lòng nhập đơn vị tính.`);
        } else if (line.unit.trim().length > 30) {
          errors.push(`${label}: đơn vị tính không được vượt quá 30 ký tự.`);
        }
        if (line.category.trim().length > 100) {
          errors.push(`${label}: phân loại không được vượt quá 100 ký tự.`);
        }
      }
      if (!line.boxes.length || line.boxes.length > 200) {
        errors.push(`${label}: phải có từ 1 đến 200 ${isAccessory ? 'lô nhập' : 'thùng'}.`);
      }

      line.boxes.forEach((box, boxIndex) => {
        const boxLabel = `${label}, ${isAccessory ? 'lô' : 'thùng'} ${boxIndex + 1}`;
        const quantity = Number(box.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
          errors.push(`${boxLabel}: số lượng phải là số nguyên từ 1 đến 1.000.000.`);
        } else {
          totalQuantity += quantity;
        }
        if (!validMoney(box.purchasePrice)) {
          errors.push(
            `${boxLabel}: giá nhập phải từ 0 đến 1.000.000.000.000 và có tối đa 2 chữ số thập phân.`,
          );
        } else {
          totalValue += Number(box.purchasePrice);
        }
        const location = locations.find(
          (item) => String(item.locationId) === String(box.locationId),
        );
        if (!location || location.isActive === false) {
          errors.push(`${boxLabel}: vui lòng chọn vị trí lưu trữ đang hoạt động.`);
        } else if (isAccessory ? !isAccessoryStorage(location) : !isSparePartStorage(location)) {
          errors.push(`${boxLabel}: vị trí không phù hợp với loại mặt hàng.`);
        }
      });
    });
    if (totalQuantity > 2_147_483_647) {
      errors.push('Tổng số lượng nhập vượt giới hạn cho phép.');
    }
    if (totalValue >= 10_000_000_000_000_000) {
      errors.push('Tổng giá trị phiếu nhập vượt giới hạn cho phép.');
    }
    if (errors.length) {
      setError(`Vui lòng kiểm tra thông tin: ${errors.join(' • ')}`);
      return;
    }
    setBusy(true);
    try {
      const result = await purchaseService.receive({
        requestId,
        sourceName: source.trim(),
        orderReference: reference.trim() || null,
        receivedAt: new Date(receivedAt + 'T12:00:00').toISOString(),
        shippingCost: Number(shipping),
        notes: notes.trim() || null,
        lines: lines.map((line) => ({
          itemType: line.itemType,
          accessoryId:
            line.itemType === 'ACCESSORY' && line.mode === 'existing'
              ? Number(line.accessoryId)
              : null,
          sparePartId:
            line.itemType === 'SPARE_PART' && line.mode === 'existing'
              ? Number(line.sparePartId)
              : null,
          partName: line.partName.trim() || null,
          category: line.category,
          unit: line.unit,
          boxes: line.boxes.map((box) => ({
            quantity: Number(box.quantity),
            purchasePrice: Number(box.purchasePrice),
            locationId: Number(box.locationId),
          })),
        })),
      });
      setReceipts((old) => [result, ...old.filter((receipt) => receipt.id !== result.id)]);
      setViewing(result);
      setTab('history');
      setLines([newLine()]);
      setShipping('0');
      setNotes('');
      setReference('');
      setRequestId(crypto.randomUUID());
      await onCompleted(result);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể hoàn tất phiếu nhập linh kiện/phụ kiện.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="spr-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section
        className="spr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="spr-title"
      >
        <header className="spr-header">
          <div className="spr-title">
            <span className="spr-icon">
              <PackageOpen size={24} />
            </span>
            <div>
              <h2 id="spr-title">Phiếu nhập kho linh kiện & phụ kiện</h2>
              <p>Mua ngoài · Theo dõi vị trí · Giá vốn bình quân</p>
            </div>
          </div>
          <button
            type="button"
            className="spr-icon-button"
            aria-label="Đóng"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <nav
          className="spr-tabs"
          aria-label="Phiếu nhập linh kiện và phụ kiện"
        >
          <button
            type="button"
            disabled={busy}
            aria-current={tab === 'create' ? 'page' : undefined}
            onClick={() => {
              setTab('create');
              setError('');
            }}
          >Tạo phiếu nhập</button>
          <button
            type="button"
            disabled={busy}
            aria-current={tab === 'history' ? 'page' : undefined}
            onClick={() => {
              setTab('history');
              setError('');
            }}
          >Phiếu đã nhập ({receipts.length})</button>
        </nav>
        {tab === 'create' ? (
          <form
            className="spr-form"
            noValidate
            onSubmit={submit}
          >
            <div className="spr-body">
              {error && (
                <p
                  className="spr-error"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {!shelves.length && (
                <p
                  className="spr-error"
                  role="status"
                >Chưa có vị trí linh kiện hoặc phụ kiện khả dụng.</p>
              )}
              <fieldset
                disabled={busy}
                className="spr-fields"
              >
                <section className="spr-card">
                  <h3>
                    <FileText size={17} /> Thông tin đơn mua</h3>
                  <div className="spr-grid">
                    <label>Nguồn mua <span>*</span>
                      <input
                        required
                        maxLength={255}
                        value={source}
                        onChange={(event) => setSource(event.target.value)}
                        placeholder="Shopee, Lazada, cửa hàng…"
                      />
                    </label>
                    <label>Mã đơn / Đường dẫn đơn hàng<input
                        maxLength={255}
                        value={reference}
                        onChange={(event) => setReference(event.target.value)}
                        placeholder="Mã đơn hoặc liên kết đơn mua"
                      />
                    </label>
                    <label>Ngày nhập kho <span>*</span>
                      <input
                        required
                        type="date"
                        max={today()}
                        value={receivedAt}
                        onChange={(event) => setReceivedAt(event.target.value)}
                      />
                    </label>
                    <label>Phí ship cả đơn (đ)<input
                        required
                        type="text"
                        inputMode="decimal"
                        pattern="\d+(?:[.,]\d{1,2})?"
                        value={shipping}
                        onKeyDown={preventInvalidNumberKeys}
                        onChange={(event) => setShipping(sanitizeMoney(event.target.value))}
                      />
                    </label>
                  </div>
                </section>
                <div className="spr-section-heading">
                  <h3>
                    <Boxes size={18} /> Mặt hàng nhập kho</h3>
                  <button
                    type="button"
                    className="spr-button secondary"
                    onClick={() => setLines((old) => [...old, newLine()])}
                    disabled={lines.length >= 50}
                  >
                    <Plus size={15} /> Thêm mặt hàng</button>
                </div>
                {lines.map((line, index) => {
                  const part = parts.find(
                    (p) => String(p.sparePartId) === String(line.sparePartId),
                  );
                  const accessory = accessories.find(
                    (item) => String(item.accessoryId) === String(line.accessoryId),
                  );
                  const isAccessory = line.itemType === 'ACCESSORY';
                  const lineShelves = shelves.filter((shelf) =>
                    isAccessory ? isAccessoryStorage(shelf) : isSparePartStorage(shelf),
                  );
                  const calculated = preview.groups.find((group) => group.lines.includes(line.key));
                  return (
                    <section
                      className="spr-card"
                      key={line.key}
                    >
                      <div className="spr-line-heading">
                        <h3>Mặt hàng {index + 1} · {line.boxes.length} {isAccessory ? 'lần nhập' : 'thùng'}
                        </h3>
                        <button
                          type="button"
                          className="spr-icon-button danger"
                          disabled={lines.length === 1}
                          aria-label={`Xóa mặt hàng ${index + 1}`}
                          onClick={() =>
                            setLines((old) => old.filter((item) => item.key !== line.key))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <label className="spr-part-select">Loại mặt hàng <span>*</span>
                        <select
                          value={line.itemType}
                          onChange={(event) =>
                            updateLine(line.key, {
                              itemType: event.target.value,
                              sparePartId: '',
                              accessoryId: '',
                              mode: 'existing',
                            })
                          }
                        >
                          <option value="SPARE_PART">Linh kiện</option>
                          <option value="ACCESSORY">Phụ kiện</option>
                        </select>
                      </label>
                      {isAccessory ? (
                        <label className="spr-part-select">Phụ kiện <span>*</span>
                          <select
                            required
                            value={line.mode === 'new' ? 'new' : line.accessoryId}
                            onChange={(event) =>
                              updateLine(line.key, {
                                accessoryId: event.target.value === 'new' ? '' : event.target.value,
                                mode: event.target.value === 'new' ? 'new' : 'existing',
                              })
                            }
                          >
                            <option value="">— Chọn phụ kiện đã có trong kho —</option>
                            <option value="new">＋ Tạo phụ kiện mới chưa có trong kho</option>
                            {accessories.map((item) => (
                              <option
                                key={item.accessoryId}
                                value={item.accessoryId}
                              >
                                {item.accessoryName} · {item.accessoryCode} · Tồn {item.stockQuantity} {item.unit}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <label className="spr-part-select">Linh kiện <span>*</span>
                          <select
                            required
                            value={line.mode === 'new' ? 'new' : line.sparePartId}
                            onChange={(event) =>
                              updateLine(line.key, {
                                sparePartId: event.target.value === 'new' ? '' : event.target.value,
                                mode: event.target.value === 'new' ? 'new' : 'existing',
                              })
                            }
                          >
                            <option value="">— Chọn linh kiện đã có trong kho —</option>
                            <option value="new">＋ Tạo loại linh kiện mới</option>
                            {parts.map((p) => (
                              <option
                                key={p.sparePartId}
                                value={p.sparePartId}
                              >
                                {p.partName} · Tồn {p.stockQuantity} {p.unit}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {line.mode === 'new' ? (
                        <div className="spr-grid new-part">
                          <label>Tên {isAccessory ? 'phụ kiện' : 'linh kiện'} mới <span>*</span>
                            <input
                              required
                              maxLength={200}
                              value={line.partName}
                              onChange={(event) =>
                                updateLine(line.key, { partName: event.target.value })
                              }
                            />
                          </label>
                          <label>Phân loại<input
                              maxLength={100}
                              value={line.category}
                              onChange={(event) =>
                                updateLine(line.key, { category: event.target.value })
                              }
                            />
                          </label>
                          <label>Đơn vị tính <span>*</span>
                            <input
                              required
                              maxLength={30}
                              value={line.unit}
                              onChange={(event) =>
                                updateLine(line.key, { unit: event.target.value })
                              }
                              placeholder="Cái, bộ, sợi…"
                            />
                          </label>
                        </div>
                      ) : (
                        (part || accessory) && (
                          <p className="spr-hint">Tồn hiện tại: <strong>
                              {(part || accessory).stockQuantity} {(part || accessory).unit}
                            </strong> · Giá vốn: <strong>
                              {money(part?.unitPrice ?? accessory?.purchasePrice)} / {(part || accessory).unit}
                            </strong>. Đợt nhập này sẽ cộng vào cùng mặt hàng.</p>
                        )
                      )}
                      <div className="spr-boxes">
                        {line.boxes.map((box, boxIndex) => (
                          <div
                            className="spr-box"
                            key={box.key}
                          >
                            <span className="spr-box-number">
                              {isAccessory ? 'Lô' : 'Thùng'} {boxIndex + 1}
                            </span>
                            <label>
                              {isAccessory ? 'Số lượng' : 'Số lượng / thùng'} <span>*</span>
                              <input
                                required
                                type="text"
                                inputMode="numeric"
                                pattern="\d*"
                                value={box.quantity}
                                onKeyDown={(event) => preventInvalidNumberKeys(event, true)}
                                onChange={(event) =>
                                  updateBox(line.key, box.key, {
                                    quantity: sanitizeInteger(event.target.value),
                                  })
                                }
                              />
                            </label>
                            <label>
                              {isAccessory ? 'Tổng giá nhập (đ)' : 'Giá nhập cả thùng (đ)'} <span>*</span>
                              <input
                                required
                                type="text"
                                inputMode="decimal"
                                pattern="\d+(?:[.,]\d{1,2})?"
                                value={box.purchasePrice}
                                onKeyDown={preventInvalidNumberKeys}
                                onChange={(event) =>
                                  updateBox(line.key, box.key, {
                                    purchasePrice: sanitizeMoney(event.target.value),
                                  })
                                }
                              />
                            </label>
                            <div className="spr-location-field">
                              <label htmlFor={`spr-location-${box.key}`}>Vị trí lưu trữ <span>*</span>
                              </label>
                              <HierarchicalLocationPicker
                                id={`spr-location-${box.key}`}
                                value={box.locationId}
                                onChange={(locationId) =>
                                  updateBox(line.key, box.key, { locationId: locationId ?? '' })
                                }
                                itemCategory={line.itemType}
                                availableLocations={lineShelves}
                                disabled={busy || !lineShelves.length}
                                useWarehouseZones
                              />
                            </div>
                            <button
                              type="button"
                              className="spr-icon-button danger"
                              disabled={line.boxes.length === 1}
                              aria-label={`Xóa thùng ${boxIndex + 1} loại ${index + 1}`}
                              onClick={() =>
                                updateLine(line.key, {
                                  boxes: line.boxes.filter((item) => item.key !== box.key),
                                })
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="spr-button secondary"
                        disabled={line.boxes.length >= 200}
                        onClick={() =>
                          updateLine(line.key, {
                            boxes: [
                              ...line.boxes,
                              { ...line.boxes.at(-1), key: crypto.randomUUID() },
                            ],
                          })
                        }
                      >
                        <Plus size={14} /> Thêm {isAccessory ? 'lô' : 'thùng'}
                      </button>
                      <div className="spr-line-summary">
                        <span>Nhập {line.boxes.reduce((sum, box) => sum + Number(box.quantity || 0), 0)} {part?.unit || accessory?.unit || line.unit}
                        </span>
                        <span>Ship phân bổ / loại: <strong>{money(calculated?.allocatedShipping)}</strong>
                        </span>
                        <span>Giá bình quân dự kiến: <strong>
                            {money(calculated?.averageUnitCost)} / {part?.unit || accessory?.unit || line.unit}
                          </strong>
                        </span>
                      </div>
                    </section>
                  );
                })}
                <section className="spr-card spr-cost-note">
                  <Truck size={19} />
                  <p>Phí ship chia đều cho từng loại linh kiện/phụ kiện, rồi chia theo tổng số lượng của loại đó. Giá vốn bình quân tính trên tồn cũ cộng số lượng nhập mới. Giá hiển thị là dự kiến; hệ thống tính lại theo tồn kho khi hoàn tất.</p>
                </section>
                <label className="spr-notes">Ghi chú<textarea
                    maxLength={2000}
                    rows={2}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Thông tin đơn mua, quy cách hoặc lưu ý khi nhận hàng…"
                  />
                </label>
              </fieldset>
            </div>
            <footer className="spr-footer">
              <div>
                <span>Tiền hàng: {money(preview.goods)} · Ship: {money(shipping)}
                </span>
                <strong>Tổng nhập: {money(preview.goods + preview.shipping)}</strong>
              </div>
              <div className="spr-footer-actions">
                <button
                  type="button"
                  className="spr-button secondary"
                  disabled={busy}
                  onClick={onClose}
                >Đóng</button>
                <button
                  type="submit"
                  className="spr-button primary"
                  disabled={busy || !shelves.length}
                >
                  {busy ? (
                    <RefreshCw
                      size={16}
                      className="spr-spin"
                    />
                  ) : (
                    <PackageOpen size={16} />
                  )}
                  {busy ? 'Đang nhập kho…' : 'Hoàn tất nhập kho'}
                </button>
              </div>
            </footer>
          </form>
        ) : (
          <div className="spr-body">
            {error && (
              <p
                className="spr-error"
                role="alert"
              >
                {error}
              </p>
            )}
            {loadingHistory ? (
              <p>Đang tải phiếu nhập…</p>
            ) : !receipts.length ? (
              <p className="spr-empty">Chưa có phiếu nhập linh kiện/phụ kiện mua ngoài.</p>
            ) : (
              <>
                <div className="spr-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Phiếu nhập</th>
                        <th>Nguồn mua</th>
                        <th>Ngày nhập</th>
                        <th>Tổng chi phí</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {receipts.map((receipt) => (
                        <tr key={receipt.id}>
                          <td>
                            <strong>{receipt.receiptCode}</strong>
                          </td>
                          <td>{receipt.sourceName}</td>
                          <td>{formatDateTime(receipt.receivedAt)}</td>
                          <td>{money(receipt.totalCost)}</td>
                          <td>
                            <button
                              type="button"
                              className="spr-button secondary"
                              onClick={() => setViewing(receipt)}
                            >Xem phiếu</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {viewing && (
                  <section className="spr-card spr-receipt">
                    <h3>
                      <FileText size={17} /> {viewing.receiptCode}
                    </h3>
                    <p>
                      {viewing.sourceName} {viewing.orderReference && ' · ' + viewing.orderReference} · <strong>Đã hoàn tất</strong>
                    </p>
                    <p>Tiền hàng {money(viewing.goodsTotal)} · Ship {money(viewing.shippingCost)} · Tổng {money(viewing.totalCost)}
                    </p>
                    {viewing.details.lines.map((line) => (
                      <div
                        className="spr-receipt-line"
                        key={`${line.itemType || 'SPARE_PART'}-${line.accessoryId || line.sparePartId}`}
                      >
                        <h4>
                          {line.itemType === 'ACCESSORY' ? 'Phụ kiện · ' : 'Linh kiện · '}
                          {line.partName} · {line.partCode}
                        </h4>
                        <p>Nhập {line.receivedQuantity} {line.unit} · Tiền hàng {money(line.goodsAmount)} · Ship phân bổ {money(line.shippingAllocation)}
                        </p>
                        <p>Tồn trước {line.previousQuantity} → Tồn sau {line.stockAfter} {line.unit} · Giá bình quân sau nhập <strong>
                            {money(line.averageUnitCost)} / {line.unit}
                          </strong>
                        </p>
                        <div className="spr-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>{line.itemType === 'ACCESSORY' ? 'Mã dòng' : 'Mã thùng'}</th>
                                <th>Số lượng</th>
                                <th>Giá nhập</th>
                                <th>Vị trí lúc nhập</th>
                              </tr>
                            </thead>
                            <tbody>
                              {line.boxes.map((box) => (
                                <tr key={box.boxCode}>
                                  <td>{box.boxCode}</td>
                                  <td>
                                    {box.quantity} {line.unit}
                                  </td>
                                  <td>{money(box.purchasePrice)}</td>
                                  <td>{formatReceiptLocation(box.locationLabel)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                    {viewing.details.notes && <p>Ghi chú: {viewing.details.notes}</p>}
                    <ReceivingReceiptExportButton
                      receipt={sparePartReceiptToReceivingRecord(viewing)}
                      onError={setError}
                      className="spr-button secondary"
                    />
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
