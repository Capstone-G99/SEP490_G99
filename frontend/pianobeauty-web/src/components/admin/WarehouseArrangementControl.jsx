import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ChevronDown, GripVertical, Move, Sparkles, X } from 'lucide-react';
import warehouseTransferService from '../../services/warehouseTransferService';
import { apiErrorMessage } from '../../api/apiError';
import {
  arrangementNameKey,
  orderArrangementCells,
  planManualArrangement,
  planSmartArrangement,
} from '../../utils/warehouseArrangement';
import MobileSelect from '../common/MobileSelect';

const getCellName = (cell) => {
  const name = cell.locationName?.trim();
  if (name) {
    return name;
  }
  const rack = String(cell.rack || '').trim();
  return rack ? (/^Ô(?:\s|$)/i.test(rack) ? rack : `Ô ${rack}`) : cell.locationCode;
};

const makeRequestId = () => {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export default function WarehouseArrangementControl({ labelZone, onAssigned }) {
  const fieldId = useId();
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const dialogRef = useRef(null);
  const assigning = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState(null);
  const [options, setOptions] = useState(null);
  const [reload, setReload] = useState(0);
  const [zone, setZone] = useState('');
  const [aisle, setAisle] = useState('');
  const [source, setSource] = useState(null);
  const [staged, setStaged] = useState([]);
  const [requestId, setRequestId] = useState(null);
  const [staffId, setStaffId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const outside = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menuOpen]);

  useEffect(() => {
    if (!mode) {
      return;
    }
    if (!dialogRef.current.open) {
      dialogRef.current.showModal();
    }
    let active = true;
    warehouseTransferService
      .getArrangementOptions()
      .then((result) => {
        if (active) {
          setOptions(result);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(apiErrorMessage(cause, 'Không thể tải các ô kho và nhân viên.'));
        }
      });
    return () => {
      active = false;
    };
  }, [mode, reload]);

  const zones = useMemo(() => {
    const groups = new Map();
    for (const cell of options?.cells || []) {
      const zoneKey = `zone:${arrangementNameKey(cell.zone)}`;
      if (!groups.has(zoneKey)) {
        groups.set(zoneKey, { label: labelZone(cell), aisles: new Map() });
      }
      const { aisles } = groups.get(zoneKey);
      const aisleKey = `aisle:${arrangementNameKey(cell.aisle)}`;
      if (!aisles.has(aisleKey)) {
        aisles.set(aisleKey, { label: cell.aisle || 'Dãy chung', cells: [] });
      }
      aisles.get(aisleKey).cells.push(cell);
    }
    return groups;
  }, [options, labelZone]);
  const aisles = zones.get(zone)?.aisles;
  const cells = orderArrangementCells(aisles?.get(aisle)?.cells || []);
  const moves = mode === 'SMART' ? planSmartArrangement(cells) : staged.flat();
  const stagedCells = useMemo(() => {
    const changes = new Map();
    staged.forEach((group, index) => {
      for (const move of group) {
        const { from, to } = move;
        changes.set(from.locationId, {
          ...changes.get(from.locationId),
          step: index + 1,
          outgoing: move,
        });
        changes.set(to.locationId, {
          ...changes.get(to.locationId),
          step: index + 1,
          incoming: move,
        });
      }
    });
    return changes;
  }, [staged]);
  const resetPlan = () => {
    setSource(null);
    setStaged([]);
    setRequestId(null);
    setError('');
  };
  const close = () => {
    setMode(null);
    resetPlan();
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  };
  const start = (nextMode) => {
    resetPlan();
    setZone('');
    setAisle('');
    setDeadline('');
    setStaffId('');
    setOptions(null);
    setMenuOpen(false);
    setMode(nextMode);
  };
  const chooseCell = (cell) => {
    if (!source || source.locationId === cell.locationId) {
      setSource(source ? null : cell);
      return;
    }
    const group = planManualArrangement(source, cell);
    if (group.length) {
      setStaged((previous) => [...previous, group]);
    }
    setSource(null);
  };
  const assign = async (event) => {
    event.preventDefault();
    if (assigning.current || !options || !requestId || !moves.length) {
      return;
    }
    const due = new Date(`${deadline}:00+07:00`);
    if (!staffId || !Number.isFinite(due.getTime()) || due <= new Date()) {
      setError('Chọn nhân viên kho và hạn hoàn thành trong tương lai.');
      return;
    }
    assigning.current = true;
    setSaving(true);
    setError('');
    try {
      const task = await warehouseTransferService.assignArrangement({
        requestId,
        mode,
        assignedStaffId: Number(staffId),
        deadline: due.toISOString(),
        moves: moves.map(({ instrument, from, to }) => ({
          instrumentId: instrument.instrumentId,
          fromLocationId: from.locationId,
          toLocationId: to.locationId,
        })),
      });
      close();
      onAssigned?.(task);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể giao nhiệm vụ sắp xếp kho.'));
    } finally {
      assigning.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="wl-arrangement-menu"
        ref={menuRef}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setMenuOpen(false);
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          className="wl-btn wl-arrangement-trigger"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Move size={18} /> Sắp xếp kho <ChevronDown size={15} />
        </button>
        {menuOpen && (
          <div
            className="wl-arrangement-menu-panel"
            role="menu"
          >
            <button
              type="button"
              className="wl-arrangement-option"
              role="menuitem"
              onClick={() => start('MANUAL')}
            >
              <span className="wl-arrangement-option-icon manual">
                <GripVertical size={18} />
              </span>
              <span>
                <strong>Sắp xếp thủ công</strong>
                <small>Chuyển đàn vào ô trống hoặc đổi chỗ hai đàn</small>
              </span>
            </button>
            <button
              type="button"
              className="wl-arrangement-option"
              role="menuitem"
              onClick={() => start('SMART')}
            >
              <span className="wl-arrangement-option-icon smart">
                <Sparkles size={18} />
              </span>
              <span>
                <strong>Sắp xếp thông minh</strong>
                <small>Ghép lần lượt từng đàn với ô trống gần nhất trong dãy</small>
              </span>
            </button>
            <Link
              className="wl-arrangement-option"
              role="menuitem"
              to="/staff/transfer-tasks"
            >
              <strong>Xem nhiệm vụ điều chuyển</strong>
            </Link>
          </div>
        )}
      </div>

      {mode && (
        <dialog
          ref={dialogRef}
          className="wl-arrange-dialog"
          aria-labelledby="wl-arrange-title"
          onCancel={(event) => {
            event.preventDefault();
            if (!saving) {
              close();
            }
          }}
        >
          <form
            className="wl-arrange-form"
            onSubmit={assign}
          >
            <header className="im-modal-header">
              <h2
                className="im-modal-title"
                id="wl-arrange-title"
              >
                {requestId
                  ? 'Xem trước và giao việc'
                  : mode === 'MANUAL'
                    ? 'Sắp xếp kho thủ công'
                    : 'Sắp xếp kho thông minh'}
              </h2>
              <button
                type="button"
                className="im-close-btn"
                aria-label="Đóng"
                disabled={saving}
                onClick={close}
              >
                <X size={20} />
              </button>
            </header>
            <div className="im-modal-body wl-arrange-body">
              {error && (
                <div
                  role="alert"
                  className="wl-arrange-error"
                >
                  {error}
                </div>
              )}
              {!options && !error && <p role="status">Đang tải sơ đồ kho và nhân viên…</p>}
              {options && !zones.size && <p>Chưa có ô lưu đàn để sắp xếp.</p>}
              {options && !requestId && (
                <>
                  <div className="wl-arrange-fields">
                    <div className="wl-arrange-field">
                      <label htmlFor={`${fieldId}-zone`}>Khu vực</label>
                      <MobileSelect
                        id={`${fieldId}-zone`}
                        label="Khu vực"
                        value={zone}
                        onChange={(value) => {
                          setZone(value);
                          setAisle('');
                          resetPlan();
                        }}
                        options={[
                          { value: '', label: 'Chọn khu vực' },
                          ...[...zones].map(([value, item]) => ({ value, label: item.label })),
                        ]}
                      />
                    </div>
                    <div className="wl-arrange-field">
                      <label htmlFor={`${fieldId}-aisle`}>Dãy</label>
                      <MobileSelect
                        id={`${fieldId}-aisle`}
                        label="Dãy"
                        disabled={!zone}
                        value={aisle}
                        onChange={(value) => {
                          setAisle(value);
                          resetPlan();
                        }}
                        options={[
                          { value: '', label: 'Chọn dãy' },
                          ...[...(aisles || [])].map(([value, item]) => ({
                            value,
                            label: item.label,
                          })),
                        ]}
                      />
                    </div>
                  </div>
                  {aisle && mode === 'MANUAL' && (
                    <>
                      <p
                        id={`${fieldId}-cell-help`}
                        role="status"
                      >
                        {source
                          ? `Đã chọn ${getCellName(source)}. Chọn ô có mũi tên để chuyển hoặc đổi chỗ.`
                          : 'Chọn một ô có đàn, sau đó chọn ô đích trong cùng dãy.'}
                      </p>
                      <div className="wl-arrange-cells">
                        {cells.map((cell) => {
                          const change = stagedCells.get(cell.locationId);
                          const disabled =
                            cell.blocked || Boolean(change) || (!source && !cell.instrument);
                          const isTarget =
                            !disabled && planManualArrangement(source, cell).length > 0;
                          return (
                            <button
                              key={cell.locationId}
                              type="button"
                              aria-pressed={source?.locationId === cell.locationId}
                              className={
                                change
                                  ? 'wl-arrange-cell-planned'
                                  : isTarget
                                    ? 'wl-arrange-cell-target'
                                    : undefined
                              }
                              aria-describedby={isTarget ? `${fieldId}-cell-help` : undefined}
                              disabled={disabled}
                              onClick={() => chooseCell(cell)}
                            >
                              {isTarget && (
                                <span
                                  className="wl-arrange-target-arrow"
                                  aria-hidden="true"
                                >
                                  <ArrowDown size={22} />
                                </span>
                              )}
                              <strong>{getCellName(cell)}</strong>
                              <span>
                                {change && 'Hiện tại: '}
                                {cell.blocked
                                  ? 'Không khả dụng'
                                  : cell.instrument
                                    ? `${cell.instrument.instrumentName} · ${cell.instrument.serialNumber}`
                                    : 'Ô trống'}
                              </span>
                              {change && (
                                <span className="wl-arrange-cell-change">
                                  <span className="wl-arrange-step-badge">
                                    #{change.step} · {change.incoming && change.outgoing ? 'Đổi chỗ' : 'Chuyển đàn'}
                                  </span>
                                  {change.outgoing && (
                                    <small>
                                      Chuyển tới: <strong>{getCellName(change.outgoing.to)}</strong>
                                    </small>
                                  )}
                                  {change.incoming && (
                                    <small>
                                      Nhận từ: <strong>{getCellName(change.incoming.from)}</strong>
                                    </small>
                                  )}
                                  <small>Sau sắp xếp: <strong>
                                      {change.incoming
                                        ? `${change.incoming.instrument.instrumentName} · ${change.incoming.instrument.serialNumber}`
                                        : 'Ô trống'}
                                    </strong>
                                  </small>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {staged.length > 0 && (
                        <section
                          className="wl-arrange-plan"
                          aria-labelledby={`${fieldId}-plan-title`}
                        >
                          <h3 id={`${fieldId}-plan-title`}>
                            Phương án đã chọn ({staged.length} thao tác)
                          </h3>
                          <ol className="wl-arrange-steps">
                            {staged.map((group, index) => (
                              <li key={group[0].from.locationId}>
                                <strong className="wl-arrange-step-badge">
                                  #{index + 1} · {group.length > 1 ? 'Đổi chỗ' : 'Chuyển đàn'}
                                </strong>
                                {group.map(({ instrument, from, to }) => (
                                  <div
                                    className="wl-arrange-step-move"
                                    key={instrument.instrumentId}
                                  >
                                    <span>
                                      {instrument.instrumentName}
                                      <small>Serial: {instrument.serialNumber}</small>
                                    </span>
                                    <span className="wl-arrange-step-route">
                                      <span>{getCellName(from)}</span>
                                      <ArrowRight
                                        size={16}
                                        aria-label="sang"
                                      />
                                      <span>{getCellName(to)}</span>
                                    </span>
                                  </div>
                                ))}
                              </li>
                            ))}
                          </ol>
                        </section>
                      )}
                      {staged.length > 0 && (
                        <button
                          type="button"
                          className="im-btn im-btn-outline"
                          onClick={() => {
                            setSource(null);
                            setStaged((previous) => previous.slice(0, -1));
                          }}
                        >
                          Bỏ thao tác cuối
                        </button>
                      )}
                    </>
                  )}
                  {aisle && (
                    <p role="status">
                      {moves.length
                        ? `${moves.length} đàn sẽ đổi vị trí trong dãy này.`
                        : mode === 'SMART'
                          ? 'Dãy này không có đàn và ô trống khả dụng để ghép.'
                          : 'Chưa chọn cặp ô để sắp xếp.'}
                    </p>
                  )}
                  {moves.length > 500 && (
                    <p role="alert">Một nhiệm vụ chỉ chứa tối đa 500 lượt chuyển đàn.</p>
                  )}
                </>
              )}
              {options && requestId && (
                <>
                  <p>
                    <strong>
                      {zones.get(zone)?.label} · {aisles?.get(aisle)?.label}
                    </strong>
                  </p>
                  <ul className="wl-arrange-moves">
                    {moves.map(({ instrument, from, to }) => (
                      <li key={instrument.instrumentId}>
                        <span>
                          <strong>{instrument.instrumentName}</strong>
                          <small>Serial: {instrument.serialNumber}</small>
                        </span>
                        <span>
                          {getCellName(from)}
                          <ArrowRight
                            size={16}
                            aria-label="sang"
                          />
                          {getCellName(to)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="wl-arrange-fields">
                    <div className="wl-arrange-field">
                      <label htmlFor={`${fieldId}-staff`}>Nhân viên kho</label>
                      <MobileSelect
                        id={`${fieldId}-staff`}
                        label="Nhân viên kho"
                        disabled={saving}
                        value={staffId}
                        onChange={(value) => {
                          setStaffId(value);
                          setRequestId(makeRequestId());
                        }}
                        options={[
                          { value: '', label: 'Chọn nhân viên thực hiện' },
                          ...options.staff.map((staff) => ({
                            value: String(staff.userId),
                            label: `${staff.fullName} (${staff.username})`,
                          })),
                        ]}
                      />
                    </div>
                    <label>
                      Hạn hoàn thành (giờ Việt Nam)
                      <input
                        required
                        disabled={saving}
                        type="datetime-local"
                        value={deadline}
                        onChange={(event) => {
                          setDeadline(event.target.value);
                          setRequestId(makeRequestId());
                        }}
                      />
                    </label>
                  </div>
                  {!options.staff.length && <p>Chưa có tài khoản nhân viên kho đang hoạt động.</p>}
                  <p>Vị trí trên hệ thống cập nhật sau khi nhân viên xác nhận đã thực hiện xong.</p>
                </>
              )}
            </div>
            <footer className="im-modal-footer">
              {error && (
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  disabled={saving}
                  onClick={() => {
                    resetPlan();
                    setAisle('');
                    setOptions(null);
                    setReload((value) => value + 1);
                  }}
                >
                  Tải lại sơ đồ
                </button>
              )}
              {requestId ? (
                <>
                  <button
                    type="button"
                    className="im-btn im-btn-outline back-action-button"
                    disabled={saving}
                    onClick={() => {
                      setRequestId(null);
                      setError('');
                    }}
                  >
                    Quay lại
                  </button>
                  <button
                    type="submit"
                    className="im-btn im-btn-primary"
                    disabled={saving || !staffId || !deadline}
                  >
                    {saving ? 'Đang giao…' : 'Giao nhiệm vụ'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="im-btn im-btn-primary"
                  disabled={!moves.length || moves.length > 500}
                  onClick={() => setRequestId(makeRequestId())}
                >
                  Xem trước
                </button>
              )}
            </footer>
          </form>
        </dialog>
      )}
    </>
  );
}
