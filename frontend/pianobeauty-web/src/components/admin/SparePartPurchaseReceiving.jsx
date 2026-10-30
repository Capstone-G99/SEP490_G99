import { useEffect, useMemo, useState } from 'react';
import { Boxes, PackageOpen, Plus, Trash2, X, Truck, FileText, RefreshCw } from 'lucide-react';
import purchaseService from '../../api/sparePartPurchaseService';
import { apiErrorMessage } from '../../api/apiError';
import { calculatePurchasePreview } from '../../services/sparePartPurchasePreview';
import './SparePartPurchaseReceiving.css';

const money = (value) => Number(value || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' đ';
const today = () => { const date = new Date(); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const newBox = () => ({ key: crypto.randomUUID(), quantity: '', purchasePrice: '', locationId: '' });
const newLine = () => ({ key: crypto.randomUUID(), sparePartId: '', mode: 'existing', partName: '', category: 'Khác', unit: 'Cái', boxes: [newBox()] });

export default function SparePartPurchaseReceiving({ parts, locations, onClose, onCompleted }) {
  const [tab, setTab] = useState('create');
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
  const [viewing, setViewing] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const shelves = locations.filter(l => l.isActive !== false && String(l.locationType).toUpperCase() === 'SPARE_PART');
  const preview = useMemo(() => calculatePurchasePreview(lines, shipping, parts), [lines, shipping, parts]);
  useEffect(() => {
    let active = true;
    purchaseService.getAll().then(data => { if (active) setReceipts(data); })
      .catch(cause => { if (active) setError(apiErrorMessage(cause)); })
      .finally(() => { if (active) setLoadingHistory(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const escape = e => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [busy, onClose]);

  const updateLine = (key, patch) => setLines(old => old.map(line => line.key === key ? { ...line, ...patch } : line));
  const updateBox = (key, boxKey, patch) => setLines(old => old.map(line => line.key === key
    ? { ...line, boxes: line.boxes.map(box => box.key === boxKey ? { ...box, ...patch } : box) } : line));
  const submit = async event => {
    event.preventDefault();
    setError('');
    if (lines.some(line => line.mode === 'existing' && !line.sparePartId)) { setError('Chọn linh kiện có sẵn hoặc tạo linh kiện mới cho từng dòng.'); return; }
    setBusy(true);
    try {
      const result = await purchaseService.receive({ requestId, sourceName: source.trim(), orderReference: reference.trim() || null,
        receivedAt: new Date(receivedAt + 'T12:00:00').toISOString(), shippingCost: Number(shipping), notes: notes.trim() || null,
        lines: lines.map(line => ({ sparePartId: line.mode === 'existing' ? Number(line.sparePartId) : null,
          partName: line.partName.trim() || null, category: line.category, unit: line.unit,
          boxes: line.boxes.map(box => ({ quantity: Number(box.quantity), purchasePrice: Number(box.purchasePrice), locationId: Number(box.locationId) })) })) });
      setReceipts(old => [result, ...old.filter(receipt => receipt.id !== result.id)]);
      setViewing(result); setTab('history'); setLines([newLine()]); setShipping('0'); setNotes(''); setReference(''); setRequestId(crypto.randomUUID());
      await onCompleted(result);
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể hoàn tất phiếu nhập linh kiện.')); }
    finally { setBusy(false); }
  };

  return <div className="spr-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="spr-modal" role="dialog" aria-modal="true" aria-labelledby="spr-title">
      <header className="spr-header">
        <div className="spr-title"><span className="spr-icon"><PackageOpen size={24} /></span><div><h2 id="spr-title">Phiếu nhập kho linh kiện</h2><p>Mua ngoài · Quản lý theo thùng · Giá vốn bình quân</p></div></div>
        <button type="button" className="spr-icon-button" aria-label="Đóng" disabled={busy} onClick={onClose}><X size={20} /></button>
      </header>
      <nav className="spr-tabs" aria-label="Phiếu nhập linh kiện">
        <button type="button" disabled={busy} aria-current={tab === 'create' ? 'page' : undefined} onClick={() => { setTab('create'); setError(''); }}>Tạo phiếu nhập</button>
        <button type="button" disabled={busy} aria-current={tab === 'history' ? 'page' : undefined} onClick={() => { setTab('history'); setError(''); }}>Phiếu đã nhập ({receipts.length})</button>
      </nav>
      {tab === 'create' ? <form className="spr-form" onSubmit={submit}>
        <div className="spr-body">
          {error && <p className="spr-error" role="alert">{error}</p>}
          {!shelves.length && <p className="spr-error" role="status">Chưa có kệ linh kiện khả dụng. Vui lòng kiểm tra hoặc tạo kệ loại Linh kiện trong mục Vị trí lưu kho.</p>}
          <fieldset disabled={busy} className="spr-fields">
            <section className="spr-card">
              <h3><FileText size={17} /> Thông tin đơn mua</h3>
              <div className="spr-grid">
                <label>Nguồn mua <span>*</span><input required maxLength={255} value={source} onChange={event => setSource(event.target.value)} placeholder="Shopee, Lazada, cửa hàng…" /></label>
                <label>Mã đơn / Đường dẫn đơn hàng<input maxLength={255} value={reference} onChange={event => setReference(event.target.value)} placeholder="Mã đơn hoặc liên kết đơn mua" /></label>
                <label>Ngày nhập kho <span>*</span><input required type="date" value={receivedAt} onChange={event => setReceivedAt(event.target.value)} /></label>
                <label>Phí ship cả đơn (đ)<input required type="number" min="0" max="1000000000000" step="0.01" value={shipping} onChange={event => setShipping(event.target.value)} /></label>
              </div>
            </section>
            <div className="spr-section-heading"><h3><Boxes size={18} /> Linh kiện & thùng nhập</h3><button type="button" className="spr-button secondary" onClick={() => setLines(old => [...old, newLine()])} disabled={lines.length >= 50}><Plus size={15} /> Thêm loại linh kiện</button></div>
            {lines.map((line, index) => {
              const part = parts.find(p => String(p.sparePartId) === String(line.sparePartId));
              const calculated = preview.groups.find(group => group.lines.includes(line.key));
              return <section className="spr-card" key={line.key}>
                <div className="spr-line-heading"><h3>Loại {index + 1} · {line.boxes.length} thùng</h3><button type="button" className="spr-icon-button danger" disabled={lines.length === 1} aria-label={`Xóa loại ${index + 1}`} onClick={() => setLines(old => old.filter(item => item.key !== line.key))}><Trash2 size={16} /></button></div>
                <label className="spr-part-select">Linh kiện <span>*</span><select required value={line.mode === 'new' ? 'new' : line.sparePartId} onChange={event => updateLine(line.key, { sparePartId: event.target.value === 'new' ? '' : event.target.value, mode: event.target.value === 'new' ? 'new' : 'existing' })}>
                  <option value="">— Chọn linh kiện đã có trong kho —</option><option value="new">＋ Tạo loại linh kiện mới</option>
                  {parts.map(p => <option key={p.sparePartId} value={p.sparePartId}>{p.partName} · {p.partCode} · Tồn {p.stockQuantity} {p.unit}</option>)}
                </select></label>
                {line.mode === 'new' ? <div className="spr-grid new-part">
                  <label>Tên linh kiện mới <span>*</span><input required maxLength={200} value={line.partName} onChange={event => updateLine(line.key, { partName: event.target.value })} /></label>
                  <label>Phân loại<input maxLength={100} value={line.category} onChange={event => updateLine(line.key, { category: event.target.value })} /></label>
                  <label>Đơn vị tính <span>*</span><input required maxLength={30} value={line.unit} onChange={event => updateLine(line.key, { unit: event.target.value })} placeholder="Cái, bộ, sợi…" /></label>
                </div> : part && <p className="spr-hint">Tồn hiện tại: <strong>{part.stockQuantity} {part.unit}</strong> · Giá vốn: <strong>{money(part.unitPrice)} / {part.unit}</strong>. Đợt nhập này sẽ cộng vào cùng loại linh kiện.</p>}
                <div className="spr-boxes">
                  {line.boxes.map((box, boxIndex) => <div className="spr-box" key={box.key}>
                    <span className="spr-box-number">Thùng {boxIndex + 1}</span>
                    <label>Số lượng / thùng <span>*</span><input required type="number" min="1" max="1000000" step="1" value={box.quantity} onChange={event => updateBox(line.key, box.key, { quantity: event.target.value })} /></label>
                    <label>Giá nhập cả thùng (đ) <span>*</span><input required type="number" min="0" max="1000000000000" step="0.01" value={box.purchasePrice} onChange={event => updateBox(line.key, box.key, { purchasePrice: event.target.value })} /></label>
                    <label>Kệ lưu trữ <span>*</span><select required value={box.locationId} onChange={event => updateBox(line.key, box.key, { locationId: event.target.value })}><option value="">Chọn kệ linh kiện</option>{shelves.map(shelf => <option key={shelf.locationId} value={shelf.locationId}>{[shelf.zone, shelf.aisle, shelf.rack ? 'Ô ' + shelf.rack : shelf.locationName].filter(Boolean).join(' › ')} ({shelf.locationCode})</option>)}</select></label>
                    <button type="button" className="spr-icon-button danger" disabled={line.boxes.length === 1} aria-label={`Xóa thùng ${boxIndex + 1} loại ${index + 1}`} onClick={() => updateLine(line.key, { boxes: line.boxes.filter(item => item.key !== box.key) })}><Trash2 size={15} /></button>
                  </div>)}
                </div>
                <button type="button" className="spr-button secondary" disabled={line.boxes.length >= 200} onClick={() => updateLine(line.key, { boxes: [...line.boxes, { ...line.boxes.at(-1), key: crypto.randomUUID() }] })}><Plus size={14} /> Thêm thùng</button>
                <div className="spr-line-summary"><span>Nhập {line.boxes.reduce((sum, box) => sum + Number(box.quantity || 0), 0)} {part?.unit || line.unit}</span><span>Ship phân bổ / loại: <strong>{money(calculated?.allocatedShipping)}</strong></span><span>Giá bình quân dự kiến: <strong>{money(calculated?.averageUnitCost)} / {part?.unit || line.unit}</strong></span></div>
              </section>;
            })}
            <section className="spr-card spr-cost-note"><Truck size={19} /><p>Phí ship chia đều cho từng loại linh kiện, rồi chia theo tổng số lượng của loại đó. Giá vốn bình quân tính trên tồn cũ cộng số lượng nhập mới. Giá hiển thị là dự kiến; hệ thống tính lại theo tồn kho khi hoàn tất.</p></section>
            <label className="spr-notes">Ghi chú<textarea maxLength={2000} rows={2} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Thông tin đơn mua, quy cách hoặc lưu ý khi nhận hàng…" /></label>
          </fieldset>
        </div>
        <footer className="spr-footer"><div><span>Tiền hàng: {money(preview.goods)} · Ship: {money(shipping)}</span><strong>Tổng nhập: {money(preview.goods + preview.shipping)}</strong></div><div className="spr-footer-actions"><button type="button" className="spr-button secondary" disabled={busy} onClick={onClose}>Đóng</button><button type="submit" className="spr-button primary" disabled={busy || !shelves.length}>{busy ? <RefreshCw size={16} className="spr-spin" /> : <PackageOpen size={16} />}{busy ? 'Đang nhập kho…' : 'Hoàn tất nhập kho'}</button></div></footer>
      </form> : <div className="spr-body">
        {error && <p className="spr-error" role="alert">{error}</p>}
        {loadingHistory ? <p>Đang tải phiếu nhập…</p> : !receipts.length ? <p className="spr-empty">Chưa có phiếu nhập linh kiện mua ngoài.</p> : <>
          <div className="spr-table-wrap"><table><thead><tr><th>Phiếu nhập</th><th>Nguồn mua</th><th>Ngày nhập</th><th>Tổng chi phí</th><th /></tr></thead><tbody>{receipts.map(receipt => <tr key={receipt.id}><td><strong>{receipt.receiptCode}</strong></td><td>{receipt.sourceName}</td><td>{new Date(receipt.receivedAt).toLocaleDateString('vi-VN')}</td><td>{money(receipt.totalCost)}</td><td><button type="button" className="spr-button secondary" onClick={() => setViewing(receipt)}>Xem phiếu</button></td></tr>)}</tbody></table></div>
          {viewing && <section className="spr-card spr-receipt"><h3><FileText size={17} /> {viewing.receiptCode}</h3><p>{viewing.sourceName} {viewing.orderReference && ' · ' + viewing.orderReference} · <strong>Đã hoàn tất</strong></p><p>Tiền hàng {money(viewing.goodsTotal)} · Ship {money(viewing.shippingCost)} · Tổng {money(viewing.totalCost)}</p>
            {viewing.details.lines.map(line => <div className="spr-receipt-line" key={line.sparePartId}><h4>{line.partName} · {line.partCode}</h4><p>Nhập {line.receivedQuantity} {line.unit} · Tiền hàng {money(line.goodsAmount)} · Ship phân bổ {money(line.shippingAllocation)}</p><p>Tồn trước {line.previousQuantity} → Tồn sau {line.stockAfter} {line.unit} · Giá bình quân sau nhập <strong>{money(line.averageUnitCost)} / {line.unit}</strong></p><div className="spr-table-wrap"><table><thead><tr><th>Mã thùng</th><th>Số lượng</th><th>Giá mua thùng</th><th>Kệ lúc nhập</th></tr></thead><tbody>{line.boxes.map(box => <tr key={box.boxCode}><td>{box.boxCode}</td><td>{box.quantity} {line.unit}</td><td>{money(box.purchasePrice)}</td><td>{box.locationLabel}</td></tr>)}</tbody></table></div></div>)}
            {viewing.details.notes && <p>Ghi chú: {viewing.details.notes}</p>}
          </section>}
        </>}
      </div>}
    </section>
  </div>;
}
