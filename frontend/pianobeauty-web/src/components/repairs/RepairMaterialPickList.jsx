import { useMemo, useState } from 'react';
import { CheckCircle2, MapPin, Package, RotateCcw, X } from 'lucide-react';
import { autoAllocateContainers } from '../../utils/repairPickingHelper';
import { getRepairPickLimit, getRepairPickPlan } from '../../utils/repairPickSelection';

const boxOptionLabel = (box) =>
  `${box.boxCode || box.containerName} · ${box.locationFull} · Tồn ${box.quantity}`;

export default function RepairMaterialPickList({
  parts,
  stock,
  locations,
  busy,
  onConfirm,
  onViewLocation,
}) {
  const [draft, setDraft] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');
  const suggested = useMemo(
    () => autoAllocateContainers(parts, stock, locations, { allowRedistribution: true }),
    [parts, stock, locations],
  );
  const { lines, quantitiesByBox, picks, ready, requiresOverrideReason } = getRepairPickPlan(
    suggested,
    draft,
  );
  const reason = overrideReason.trim();

  const updateBox = (line, box, quantity, previousBox = box) => {
    const previous =
      draft ||
      Object.fromEntries(
        lines.map((line) => [
          line.repairPartId,
          Object.fromEntries(
            line.boxes
              .filter((box) => box.isSelected)
              .map((box) => [box.boxId, box.quantityPicked]),
          ),
        ]),
      );
    const boxes = { ...previous[line.repairPartId] };
    delete boxes[previousBox.boxId];
    if (quantity !== null) {
      const limit = getRepairPickLimit(line, box, quantitiesByBox, previousBox);
      const entered = Number(quantity);
      boxes[box.boxId] =
        quantity === '' || !Number.isFinite(entered)
          ? ''
          : Math.min(limit, Math.max(0, Math.floor(entered)));
    }
    setDraft({ ...previous, [line.repairPartId]: boxes });
  };

  const useSuggested = () => {
    setDraft(null);
    setOverrideReason('');
  };

  return (
    <section
      className="repair-picking-box repair-material-pick-list"
      aria-label="Phiếu chọn vị trí lấy linh kiện"
    >
      <div className="repair-picking-box-header">
        <div>
          <h3 className="repair-picking-box-title">
            <Package size={20} /> Phiếu chọn vị trí lấy linh kiện
          </h3>
          <p className="repair-picking-box-sub">
            Chọn thùng và số lượng cần lấy. Bấm vào vị trí để xem sơ đồ kho.
          </p>
        </div>
        <button
          type="button"
          className="repair-task-btn secondary"
          disabled={busy || draft === null}
          onClick={useSuggested}
        >
          <RotateCcw size={15} /> Dùng gợi ý
        </button>
      </div>
      {lines.map((line) => {
        const availableBoxes = line.boxes.filter((box) => !box.isSelected);
        const boxesToAdd = availableBoxes.filter(
          (box) => getRepairPickLimit(line, box, quantitiesByBox) > 0,
        );
        const remaining = line.requiredQty - line.picked;
        return (
          <fieldset
            key={line.repairPartId}
            disabled={busy}
            className="repair-material-pick-part"
          >
            <legend>{line.partName}</legend>
            <dl className={`repair-material-pick-summary${line.isComplete ? ' is-complete' : ''}`}>
              <div>
                <dt>Theo báo cáo</dt>
                <dd>{line.requiredQty}</dd>
              </div>
              <div>
                <dt>Đã chọn</dt>
                <dd>{line.picked}</dd>
              </div>
              <div>
                <dt>{remaining < 0 ? 'Vượt báo cáo' : 'Còn thiếu'}</dt>
                <dd>{Math.abs(remaining)}</dd>
              </div>
            </dl>
            {line.boxes.length === 0 && <p>Chưa có thùng hoặc kệ có tồn kho cho linh kiện này.</p>}
            {line.boxes
              .filter((box) => box.isSelected)
              .map((box) => {
                const boxName = box.boxCode || box.containerName;
                const limit = getRepairPickLimit(line, box, quantitiesByBox);
                const canReplace = availableBoxes.some(
                  (candidate) => getRepairPickLimit(line, candidate, quantitiesByBox, box) > 0,
                );
                const invalid = !box.valid || Number(box.quantityPicked) > limit;
                return (
                  <div
                    key={box.boxId}
                    className="repair-material-pick-box"
                  >
                    <div className="repair-material-pick-location">
                      <span className="repair-material-pick-label">Thùng và vị trí</span>
                      <select
                        aria-label={`Thùng lấy ${line.partName} tại ${box.locationFull}`}
                        value={box.boxId}
                        disabled={!canReplace}
                        onChange={(event) => {
                          const nextBox = availableBoxes.find(
                            (candidate) => String(candidate.boxId) === event.target.value,
                          );
                          if (!nextBox) {
                            return;
                          }
                          updateBox(line, nextBox, box.quantityPicked, box);
                        }}
                      >
                        <option value={box.boxId}>{boxName}</option>
                        {availableBoxes.map((candidate) => (
                          <option
                            key={candidate.boxId}
                            value={candidate.boxId}
                            disabled={
                              getRepairPickLimit(line, candidate, quantitiesByBox, box) === 0
                            }
                          >
                            {boxOptionLabel(candidate)}
                          </option>
                        ))}
                      </select>
                      <small>
                        {box.locationId ? (
                          <button
                            type="button"
                            className="repair-storage-map-link"
                            aria-haspopup="dialog"
                            onClick={() =>
                              onViewLocation({
                                id: box.locationId,
                                label: `${boxName} · ${box.locationFull}`,
                              })
                            }
                          >
                            <MapPin size={14} /> {box.locationFull}
                          </button>
                        ) : (
                          box.locationFull
                        )} · Tồn {box.quantity}
                      </small>
                    </div>
                    <label className="repair-material-pick-quantity">
                      <span className="repair-material-pick-label">Số lượng lấy</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        max={limit}
                        value={box.quantityPicked}
                        aria-label={`Số lượng ${line.partName} lấy từ ${boxName} tại ${box.locationFull}`}
                        aria-invalid={invalid}
                        onChange={(event) => updateBox(line, box, event.target.value)}
                      />
                      <small>Tối đa {limit}</small>
                    </label>
                    <button
                      type="button"
                      className="repair-material-pick-remove"
                      aria-label={`Bỏ chọn ${boxName}`}
                      onClick={() => updateBox(line, box, null)}
                    >
                      <X size={16} />
                    </button>
                    {invalid && (
                      <small className="repair-material-pick-error">
                        Điều chỉnh số lượng theo báo cáo và tồn kho của thùng.
                      </small>
                    )}
                  </div>
                );
              })}
            {boxesToAdd.length > 0 && (
              <div className="repair-material-pick-alternatives">
                <select
                  aria-label={`Thêm thùng cho ${line.partName}`}
                  value=""
                  onChange={(event) => {
                    const box = boxesToAdd.find(
                      (candidate) => String(candidate.boxId) === event.target.value,
                    );
                    if (!box) {
                      return;
                    }
                    updateBox(line, box, getRepairPickLimit(line, box, quantitiesByBox));
                  }}
                >
                  <option value="">Thêm thùng</option>
                  {boxesToAdd.map((box) => (
                    <option
                      key={box.boxId}
                      value={box.boxId}
                    >
                      {boxOptionLabel(box)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {remaining === 0 && availableBoxes.length > 0 && (
              <p className="repair-material-pick-split-hint">
                Giảm số lượng ở thùng đang chọn để chia sang thùng khác.
              </p>
            )}
          </fieldset>
        );
      })}
      {requiresOverrideReason && (
        <label className="repair-material-pick-reason">
          Lý do đổi thùng hoặc số lượng *
          <textarea
            required
            maxLength={300}
            rows={2}
            value={overrideReason}
            disabled={busy}
            onChange={(event) => setOverrideReason(event.target.value)}
          />
        </label>
      )}
      <div className="repair-material-pick-actions">
        <p
          role="status"
          className={ready ? 'is-ready' : undefined}
        >
          {ready
            ? 'Đã chọn đủ số lượng theo báo cáo.'
            : 'Cần chọn đúng số lượng báo cáo cho từng linh kiện.'}
        </p>
        <button
          type="button"
          className="repair-task-btn success"
          disabled={busy || !ready || (requiresOverrideReason && !reason)}
          onClick={() => onConfirm(picks, requiresOverrideReason ? reason : null)}
        >
          <CheckCircle2 size={16} /> Xác nhận lấy linh kiện và bắt đầu sửa
        </button>
      </div>
    </section>
  );
}
