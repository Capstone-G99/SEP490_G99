import { useEffect, useId, useRef, useState } from 'react';
import { MapPin, Search, RefreshCw } from 'lucide-react';
import instrumentService from '../../api/instrumentService.js';
import {
  getLocationTraceState,
  traceLocationLabel,
} from '../../services/inventoryLocationTrace.js';
import './InstrumentLocationTrace.css';

const instrumentLabel = (item) =>
  `${item.serialNumber || item.inventoryNumber || 'Chưa có Serial'} · ${item.modelName || 'Chưa có model'}${item.brandName ? ` · ${item.brandName}` : ''}`;

export default function InstrumentLocationTrace({
  instrument,
  location,
  trace,
  locations = [],
  readOnly = false,
  onChange,
}) {
  const id = useId();
  const targetId = instrument.instrumentId || instrument.id;
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [queries, setQueries] = useState({});
  const [openSearch, setOpenSearch] = useState(null);
  const [activeOption, setActiveOption] = useState(0);
  const suggestionsRef = useRef(null);
  const enabled = trace?.enabled === true;
  useEffect(() => {
    suggestionsRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeOption, openSearch]);
  useEffect(() => {
    if (!enabled || readOnly) {
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    instrumentService
      .getEveryItem()
      .then((items) => {
        if (active) {
          setCatalog(items);
        }
      })
      .catch(() => {
        if (active) {
          setError('Không thể tải danh sách đàn để đối chiếu.');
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
  }, [enabled, readOnly, attempt]);
  const state = getLocationTraceState(trace, targetId);
  const write = (steps) => {
    const next = { enabled: true, steps };
    onChange?.({ ...next, ...getLocationTraceState(next, targetId) });
  };
  const chooseObservation = (index, observation) => {
    const step = trace.steps[index];
    write([
      ...trace.steps.slice(0, index),
      { locationId: step.locationId, locationLabel: step.locationLabel, observation },
    ]);
    setQueries({});
    setOpenSearch(null);
  };
  const chooseInstrument = (index, value) => {
    const chosen = catalog.find((item) => String(item.instrumentId) === value);
    if (!chosen) {
      return;
    }
    const current = trace.steps[index];
    const nextLocation = locations.find(
      (item) => String(item.locationId) === String(chosen.locationId),
    );
    const next = [
      ...trace.steps.slice(0, index),
      {
        locationId: current.locationId,
        locationLabel: current.locationLabel,
        observation: 'instrument',
        observedInstrumentId: chosen.instrumentId,
        observedInstrumentName:
          chosen.modelName || chosen.model?.modelName || chosen.inventoryNumber,
        observedSerialNumber: chosen.serialNumber || '',
        observedInstrumentStatus: chosen.status || '',
        expectedLocationId: chosen.locationId || null,
        expectedLocationLabel: nextLocation
          ? traceLocationLabel(nextLocation)
          : chosen.locationName || 'Chưa có vị trí lưu kho',
      },
    ];
    if (
      String(chosen.instrumentId) !== String(targetId) &&
      chosen.locationId &&
      !next.some((step) => String(step.locationId) === String(chosen.locationId))
    ) {
      next.push({
        locationId: chosen.locationId,
        locationLabel: next[next.length - 1].expectedLocationLabel,
        observation: '',
      });
    }
    write(next);
    setQueries({});
    setOpenSearch(null);
  };
  if (readOnly && !enabled) {
    return null;
  }
  return (
    <section
      className={`instrument-location-trace${readOnly ? ' ilt-readonly' : ''}`}
      aria-label="Đối chiếu đàn đặt nhầm vị trí"
    >
      {!readOnly && (
        <label className="ilt-enable">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => {
              setQueries({});
              setOpenSearch(null);
              onChange?.(
                event.target.checked
                  ? {
                      enabled: true,
                      outcome: 'pending',
                      steps: [
                        {
                          locationId: location.locationId,
                          locationLabel: traceLocationLabel(location),
                          observation: 'instrument',
                        },
                      ],
                    }
                  : undefined,
              );
            }}
          />
      Có đàn khác đang để nhầm tại vị trí này
    </label>
      )}
      {enabled && (
        <>
          <h4>
            <MapPin
              size={16}
              aria-hidden="true"
            /> Chuỗi đối chiếu vị trí {readOnly && (
              <span className="ilt-step-count">{trace.steps?.length || 0} bước kiểm tra</span>
            )}
          </h4>
          {!readOnly && (
            <p>Ghi nhận đàn thực tế tại từng ô, rồi kiểm tra vị trí trong hồ sơ của đàn đó.</p>
          )}
          {loading && <p role="status">Đang tải danh sách đàn…</p>}
          {error && (
            <p role="alert">
              {error} <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RefreshCw size={14} /> Thử lại</button>
            </p>
          )}
          <ol className="ilt-steps">
            {(trace.steps || []).map((step, index) => {
              const observation = index === 0 ? 'instrument' : step.observation;
              const query = String(queries[index] || '')
                .toLocaleLowerCase('vi-VN')
                .trim();
              const priorIds = new Set(
                trace.steps.slice(0, index).map((item) => String(item.observedInstrumentId)),
              );
              const options = catalog.filter(
                (item) =>
                  !priorIds.has(String(item.instrumentId)) &&
                  (index > 0 || String(item.instrumentId) !== String(targetId)) &&
                  (!query ||
                    [item.serialNumber, item.modelName, item.brandName, item.inventoryNumber].some(
                      (value) =>
                        String(value || '')
                          .toLocaleLowerCase('vi-VN')
                          .includes(query),
                    )),
              );
              const selected = catalog.find(
                (item) => String(item.instrumentId) === String(step.observedInstrumentId),
              );
              const searchValue =
                queries[index] ??
                (selected
                  ? instrumentLabel(selected)
                  : step.observedInstrumentId
                    ? `${step.observedSerialNumber || 'Chưa có Serial'} · ${step.observedInstrumentName || 'Đàn'}`
                    : '');
              const suggestionsOpen = openSearch === index && Boolean(query) && !loading && !error;
              return (
                <li key={`${index}-${step.locationId}`}>
                  {readOnly ? (
                    <>
                      <div className="ilt-step-heading">
                        <span className="ilt-step-number">{index + 1}</span>
                        <div>
                          <small>Vị trí kiểm tra</small>
                          <strong>{step.locationLabel || 'Vị trí chưa có tên'}</strong>
                        </div>
                      </div>
                      <div
                        className={`ilt-observation${String(step.observedInstrumentId) === String(targetId) ? ' ilt-target-found' : ''}`}
                      >
                        <span>
                          {step.observation === 'empty'
                            ? 'Kết quả kiểm tra'
                            : 'Đàn thực tế tại vị trí'}
                        </span>
                        <strong>
                          {step.observation === 'empty'
                            ? 'Ô trống, không có đàn'
                            : step.observedInstrumentId
                              ? step.observedInstrumentName || 'Đàn'
                              : 'Chưa đối chiếu xong'}
                        </strong>
                        {step.observedInstrumentId && (
                          <span>Serial: <b>{step.observedSerialNumber || '—'}</b>
                            {String(step.observedInstrumentId) === String(targetId) && (
                              <em>Đàn đang kiểm kê</em>
                            )}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <strong>
                      {index + 1}. {step.locationLabel || 'Vị trí chưa có tên'}
                    </strong>
                  )}
                  {!readOnly && (
                    <>
                      {index > 0 && (
                        <>
                          <label htmlFor={`${id}-observation-${index}`}>Thực tế tại vị trí này</label>
                          <select
                            id={`${id}-observation-${index}`}
                            value={step.observation || ''}
                            onChange={(event) => chooseObservation(index, event.target.value)}
                          >
                            <option value="">Chọn kết quả kiểm tra</option>
                            <option value="instrument">Có đàn tại vị trí này</option>
                            <option value="empty">Ô trống, không có đàn</option>
                          </select>
                        </>
                      )}
                      {observation === 'instrument' && (
                        <>
                          <div className="ilt-autocomplete">
                            <label className="ilt-search">
                              <Search
                                size={15}
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                role="combobox"
                                aria-autocomplete="list"
                                aria-expanded={suggestionsOpen}
                                aria-controls={
                                  suggestionsOpen ? `${id}-suggestions-${index}` : undefined
                                }
                                aria-activedescendant={
                                  suggestionsOpen && options[activeOption]
                                    ? `${id}-suggestion-${index}-${activeOption}`
                                    : undefined
                                }
                                aria-label={`Tìm đàn tại bước ${index + 1}`}
                                placeholder="Tìm theo Serial, model hoặc hãng..."
                                autoComplete="off"
                                value={searchValue}
                                onChange={(event) => {
                                  setQueries((previous) => ({
                                    ...previous,
                                    [index]: event.target.value,
                                  }));
                                  setOpenSearch(index);
                                  setActiveOption(0);
                                  if (step.observedInstrumentId) {
                                    write([
                                      ...trace.steps.slice(0, index),
                                      {
                                        locationId: step.locationId,
                                        locationLabel: step.locationLabel,
                                        observation: 'instrument',
                                      },
                                    ]);
                                  }
                                }}
                                onFocus={() => {
                                  setOpenSearch(index);
                                  setActiveOption(0);
                                }}
                                onBlur={() => setOpenSearch(null)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Escape') {
                                    event.preventDefault();
                                    setOpenSearch(null);
                                  }
                                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    setOpenSearch(index);
                                    setActiveOption((value) =>
                                      options.length
                                        ? (value +
                                            (event.key === 'ArrowDown' ? 1 : -1) +
                                            options.length) %
                                          options.length
                                        : 0,
                                    );
                                  }
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    if (suggestionsOpen && options[activeOption]) {
                                      chooseInstrument(
                                        index,
                                        String(options[activeOption].instrumentId),
                                      );
                                    }
                                  }
                                }}
                              />
                            </label>
                            {suggestionsOpen && (
                              <div
                                className="ilt-suggestions"
                                id={`${id}-suggestions-${index}`}
                                role="listbox"
                                aria-label="Đàn khớp từ khóa"
                                ref={suggestionsRef}
                              >
                                {options.map((item, optionIndex) => (
                                  <button
                                    type="button"
                                    role="option"
                                    tabIndex={-1}
                                    id={`${id}-suggestion-${index}-${optionIndex}`}
                                    key={item.instrumentId}
                                    aria-selected={optionIndex === activeOption}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() =>
                                      chooseInstrument(index, String(item.instrumentId))
                                    }
                                  >
                                    {instrumentLabel(item)}
                                    {['lost', 'không tìm thấy', 'bị mất'].includes(
                                      String(item.status || '').toLowerCase(),
                                    )
                                      ? ' · Không tìm thấy'
                                      : ''}
                                  </button>
                                ))}
                                {!options.length && (
                                  <p role="status">Không có đàn khớp với từ khóa.</p>
                                )}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )}
                  {step.observedInstrumentId &&
                    String(step.observedInstrumentId) !== String(targetId) && (
                      <small>Vị trí theo hồ sơ của đàn này: {step.expectedLocationLabel || 'Chưa có vị trí lưu kho'}
                      </small>
                    )}
                </li>
              );
            })}
          </ol>
          <p
            className={`ilt-outcome outcome-${state.outcome}`}
            role="status"
          >
            {state.outcome === 'found'
              ? `Đã tìm thấy đàn đang kiểm kê tại: ${state.foundLocationLabel}.`
              : state.outcome === 'replacement_found'
                ? `Đã ghi nhận đàn ${state.foundInstrumentName || ''} đang ở trạng thái Không tìm thấy tại vị trí này. Đàn đang kiểm kê sẽ được chuyển thành Không tìm thấy khi duyệt.`
                : state.outcome === 'not_found'
                  ? 'Đối chiếu kết thúc ở ô trống. Đàn đang kiểm kê được ghi nhận Không tìm thấy.'
                  : state.error ||
                    'Chưa đối chiếu xong. Tiếp tục kiểm tra tại vị trí cuối cùng ở trên.'}
          </p>
        </>
      )}
    </section>
  );
}
