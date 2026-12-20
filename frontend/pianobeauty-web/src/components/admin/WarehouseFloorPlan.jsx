import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Settings2,
  X,
  Save,
  Undo2,
  MousePointer2,
  Minus,
  Pentagon,
  Tag,
  Plus,
  Trash2,
  RotateCw,
  Hand,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { warehouseFloorPlanService } from '../../api/warehouseFloorPlanService';
import { warehouseLocationService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { FLOOR_CATEGORIES, isStorageFloorArea, isOpenFloorStorage, floorCategory, blankFloorPlan, floorId, snapFloor, mergeFloorRows, findFloorLocationBounds, findFloorRowPlacement, compatibleFloorRow, moveFloorRow, resizeFloorRow, resizeFloorArea, fitsFloorArea, validateFloorPlan, referenceFloorPlan } from '../../utils/warehouseFloorPlan';
import { instrumentHoldLabel } from '../../utils/storageLocations';
import {
  areaPoints,
  pointInPolygon,
  segmentEntersPolygon,
  wallAreaConflict,
  polygonBounds,
  polygonError,
  polygonLabelPosition,
  transformFloorArea,
} from '../../utils/floorGeometry';
import { floorObstacleError } from '../../utils/floorPlanValidation';
import { floorRowError, positiveInteger } from '../../utils/floorRowValidation';
import {
  getFloorPianoCells,
  getFloorPianoFrame,
  layoutFloorPianoCells,
} from '../../utils/floorPianoCells';
import {
  floorLayoutHasStock,
  floorObjectHasStock,
  getFloorRowQuantity,
  layoutFloorRacks,
} from '../../utils/floorStorageRows';
import './WarehouseFloorPlan.css';

const clone = (value) => structuredClone(value);
const canAddFloorRow = (area) => isStorageFloorArea(area) && !isOpenFloorStorage(area.category);
const pointsAttribute = (points) => points.map((p) => `${p.x},${p.y}`).join(' ');
const RESIZE_HANDLES = [
  ['nw', 'góc trên trái', 0, 0],
  ['ne', 'góc trên phải', 1, 0],
  ['se', 'góc dưới phải', 1, 1],
  ['sw', 'góc dưới trái', 0, 1],
];
const words = (text, length = 22) =>
  String(text)
    .split(/\s+/)
    .reduce((lines, word) => {
      if (!lines.length || `${lines.at(-1)} ${word}`.length > length) {
        lines.push(word);
      } else {
        lines[lines.length - 1] += ` ${word}`;
      }
      return lines;
    }, []);
function SvgLabel({ text, x, y, limit = 22, maxLines = Infinity, lineHeight = 18, ...props }) {
  const lines = words(text, limit);
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    visible[visible.length - 1] = `${visible.at(-1).slice(0, -1)}…`;
  }
  return (
    <text
      x={x}
      y={y}
      {...props}
    >
      {visible.map((line, i) => (
        <tspan
          key={i}
          x={x}
          dy={i ? lineHeight : 0}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

function Drawing({
  document,
  selected,
  onPick,
  onPointerDown,
  editing,
  selecting = true,
  dragging,
  activeTab,
  locations = [],
  occupancy = {},
}) {
  const canPickRow = !editing && Boolean(onPick);
  const pick = (event, collection, item) => {
    if (editing && selecting) {
      event.stopPropagation();
      onPick({ collection, id: item.id });
      onPointerDown?.(event, collection, item);
    }
  };
  const selectedClass = (id) => (selected?.id === id ? ' selected' : '');
  return (
    <>
      {document.areas.map((area) => {
        const category = FLOOR_CATEGORIES[area.category];
        const label = polygonLabelPosition(areaPoints(area));
        const isOpenZone = isOpenFloorStorage(area.category);
        const locationIds =
          isOpenZone && canPickRow && activeTab !== 'SPARE_PART'
            ? locations
                .filter(
                  (loc) =>
                    loc.isActive !== false &&
                    floorCategory(loc) === area.category &&
                    findFloorLocationBounds(document, locations, { id: loc.locationId }) === area,
                )
                .map((loc) => loc.locationId)
            : [];
        const openZone = locationIds.length ? () => onPick({ locationIds }) : undefined;
        return (
          <g
            key={area.id}
            className={`wfp-area${selectedClass(area.id)}`}
            onPointerDown={(e) => pick(e, 'areas', area)}
            role={openZone ? 'button' : undefined}
            tabIndex={openZone ? 0 : undefined}
            aria-label={openZone ? area.name : undefined}
            onClick={openZone}
            onKeyDown={
              openZone &&
              ((e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openZone();
                }
              })
            }
          >
            <polygon
              points={pointsAttribute(areaPoints(area))}
              fill={category?.fill}
              stroke={category?.color}
              strokeDasharray="8 5"
            />
            <SvgLabel
              text={
                category?.isWorkspace || isOpenZone
                  ? area.name
                  : `${area.name} · ${category?.label || ''}`
              }
              x={label.x}
              y={label.y}
              limit={Math.max(6, Math.floor(label.width / 8))}
              fill={category?.color}
            />
          </g>
        );
      })}
      {document.walls.map((w) => (
        <g
          key={w.id}
          className={`wfp-wall${selectedClass(w.id)}`}
          onPointerDown={(e) => pick(e, 'walls', w)}
        >
          <line
            x1={w.x1}
            y1={w.y1}
            x2={w.x2}
            y2={w.y2}
            stroke="transparent"
            strokeWidth="18"
          />
          <line
            x1={w.x1}
            y1={w.y1}
            x2={w.x2}
            y2={w.y2}
            stroke="#475569"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      ))}
      {document.tags.map((tag) => (
        <g
          key={tag.id}
          className={`wfp-tag ${tag.kind.toLowerCase()}${selectedClass(tag.id)}`}
          onPointerDown={(e) => pick(e, 'tags', tag)}
        >
          <rect
            x={tag.x - 65}
            y={tag.y - 20}
            width="130"
            height={Math.max(36, words(tag.label, 18).length * 18 + 16)}
            rx="8"
          />
          <SvgLabel
            text={`${tag.kind === 'DOOR' ? '↔ ' : tag.kind === 'PATH' ? '↗ ' : ''}${tag.label}`}
            x={tag.x}
            y={tag.y + 3}
            limit={18}
            textAnchor="middle"
          />
        </g>
      ))}
      {document.rows
        .filter((row) => row.areaId || dragging === row.id)
        .map((row) => {
          const area = document.areas.find((a) => a.id === row.areaId);
          const visible =
            editing ||
            !activeTab ||
            (activeTab === 'SPARE_PART') === (area?.category === 'SPARE_PART');
          if (!visible || isOpenFloorStorage(area?.category) || isOpenFloorStorage(row.category)) {
            return null;
          }
          const quantity = getFloorRowQuantity(row, locations, occupancy);
          const color = FLOOR_CATEGORIES[area?.category]?.color || '#ef4444';
          const isPiano = Boolean(FLOOR_CATEGORIES[area?.category]?.hasCells);
          const isRack = area?.category === 'SPARE_PART';
          const hasUnits = isPiano || isRack;
          const pianoFrame = hasUnits ? getFloorPianoFrame(row) : null;
          const sideLabel = pianoFrame?.sideLabel;
          const labelLimit = sideLabel
            ? Math.max(3, Math.floor((pianoFrame.labelWidth - 18) / 6.6))
            : Math.max(3, Math.floor((row.width - 24) / 8));
          const labelLines = sideLabel ? Math.min(2, words(row.name, labelLimit).length) : 1;
          const pianoCells = isPiano
            ? layoutFloorPianoCells(row, getFloorPianoCells(row, locations, occupancy))
            : [];
          const racks = isRack ? layoutFloorRacks(row, locations, occupancy) : [];
          return (
            <g
              key={row.id}
              tabIndex={editing || canPickRow ? 0 : undefined}
              role={editing || canPickRow ? 'button' : 'group'}
              aria-label={`Dãy ${row.name}${area ? `, ${area.name}` : ', chưa đặt vào khu vực'}`}
              className={`wfp-row${selectedClass(row.id)}`}
              onPointerDown={(e) => pick(e, 'rows', row)}
              onClick={canPickRow ? () => onPick(row) : undefined}
              onKeyDown={(e) => {
                if (canPickRow && ['Enter', ' '].includes(e.key)) {
                  e.preventDefault();
                  onPick(row);
                }
              }}
            >
              <rect
                x={row.x}
                y={row.y}
                width={row.width}
                height={row.height}
                rx="7"
                fill="white"
                stroke={color}
                strokeWidth="2"
              />
              <rect
                x={row.x + 4}
                y={row.y + 4}
                width="5"
                height={row.height - 8}
                rx="2"
                fill={color}
              />
              <title>
                {row.name} · {hasUnits
                  ? `${row.count} ${isRack ? 'kệ' : 'ô'}`
                  : `${quantity} ${area?.category === 'ACCESSORY' ? 'phụ kiện' : 'đàn'}`}
              </title>
              {sideLabel && (
                <line
                  x1={pianoFrame.left - 6}
                  x2={pianoFrame.left - 6}
                  y1={row.y + 5}
                  y2={row.y + row.height - 5}
                  stroke="#e2e8f0"
                  pointerEvents="none"
                />
              )}
              <SvgLabel
                text={row.name}
                x={row.x + 17}
                y={
                  sideLabel
                    ? row.y + (row.height - (labelLines - 1) * 14) / 2 + 4
                    : row.y + (hasUnits ? 18 : row.height < 64 ? 16 : 24)
                }
                limit={labelLimit}
                maxLines={sideLabel ? 2 : hasUnits ? 1 : row.height >= 80 ? 2 : 1}
                lineHeight={sideLabel ? 14 : 18}
                style={sideLabel ? { fontSize: 12 } : undefined}
                fill="#0f172a"
                fontWeight="700"
              />
              {isPiano ? (
                pianoCells.map((cell) => (
                  <rect
                    key={cell.id}
                    className={`wfp-piano-cell ${cell.instrumentHold ? 'held' : cell.occupied ? 'occupied' : 'empty'}`}
                    role="img"
                    aria-label={`Ô ${cell.number}: ${cell.instrumentHold ? instrumentHoldLabel(cell.instrumentHold) : cell.occupied ? 'Đang có đàn' : 'Còn trống'}${cell.preview ? ' (xem trước)' : ''}`}
                    x={cell.x}
                    y={cell.y}
                    width={cell.size}
                    height={cell.size}
                    rx={Math.min(2, cell.size * 0.12)}
                    fill={cell.instrumentHold ? '#f59e0b' : cell.occupied ? '#6d28d9' : '#22c55e'}
                    stroke={cell.instrumentHold ? '#92400e' : cell.occupied ? '#4c1d95' : '#15803d'}
                    strokeWidth={Math.min(1, cell.size * 0.06)}
                  >
                    <title>Ô {cell.number}: {cell.instrumentHold
                        ? instrumentHoldLabel(cell.instrumentHold)
                        : cell.occupied
                          ? 'Đang có đàn'
                          : 'Còn trống'}
                    </title>
                  </rect>
                ))
              ) : isRack ? (
                racks.map((rack) => (
                  <g
                    key={rack.id}
                    role="img"
                    aria-label={`${rack.label}: ${rack.occupied ? 'Đang có hàng' : 'Trống'}`}
                  >
                    <rect
                      className="wfp-rack-cell"
                      x={rack.x}
                      y={rack.y}
                      width={rack.width}
                      height={rack.height}
                      rx={Math.min(3, rack.width * 0.08, rack.height * 0.08)}
                      fill={rack.occupied ? '#6d28d9' : '#fdf2f8'}
                      stroke={rack.occupied ? '#4c1d95' : color}
                      strokeWidth={Math.min(1.5, rack.width * 0.06, rack.height * 0.06)}
                    />
                    <title>
                      {rack.label}: {rack.occupied ? 'Đang có hàng' : 'Trống'}
                    </title>
                    {rack.width >= 24 && rack.height >= 18 && (
                      <text
                        x={rack.x + rack.width / 2}
                        y={rack.y + rack.height / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={rack.occupied ? 'white' : '#9d174d'}
                        style={{
                          fontSize: Math.min(
                            12,
                            (rack.width / Math.max(4, rack.label.length)) * 1.5,
                            rack.height * 0.45,
                          ),
                        }}
                      >
                        {rack.label}
                      </text>
                    )}
                  </g>
                ))
              ) : (
                <text
                  x={row.x + 17}
                  y={row.y + row.height - 8}
                  fill="#475569"
                  style={{
                    fontSize: Math.min(
                      12,
                      ((row.width - 24) / (String(quantity).length + 10)) * 1.6,
                    ),
                  }}
                >
                  {quantity} {area?.category === 'ACCESSORY' ? 'phụ kiện' : 'đàn'}
                </text>
              )}
            </g>
          );
        })}
    </>
  );
}

export function WarehouseFloorPlanEditor({ document, locations, occupancy, onClose, onSave }) {
  const [draft, setDraft] = useState(() => mergeFloorRows(clone(document), locations));
  const initial = useRef(JSON.stringify(mergeFloorRows(document, locations)));
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tool, setTool] = useState('select');
  const [tagKind, setTagKind] = useState('ROOM');
  const [areaKind, setAreaKind] = useState('ACOUSTIC');
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [gesture, setGesture] = useState(null);
  const [polygonPoints, setPolygonPoints] = useState([]);
  const polygonRef = useRef([]);
  const [hoverPoint, setHoverPoint] = useState(null);
  const [vertexX, setVertexX] = useState(100),
    [vertexY, setVertexY] = useState(100);
  const [canvasScale, setCanvasScale] = useState(1);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [templatePrompt, setTemplatePrompt] = useState(false);
  const [clearPrompt, setClearPrompt] = useState(false);
  const [rowName, setRowName] = useState('');
  const [rowCount, setRowCount] = useState(6);
  const [rowArea, setRowArea] = useState('');
  const svgRef = useRef(null),
    dialogRef = useRef(null),
    closeRef = useRef(null);
  const toolsRef = useRef(null),
    canvasPanelRef = useRef(null),
    inspectorRef = useRef(null);
  const dirty = initial.current !== JSON.stringify(draft) || polygonPoints.length > 0;
  const item = selected ? draft[selected.collection].find((x) => x.id === selected.id) : null;
  const removalBlocked =
    selected && floorObjectHasStock(selected.collection, item, draft, locations, occupancy);
  const clearBlocked = floorLayoutHasStock(draft, locations, occupancy);
  const area =
    item && selected.collection === 'rows' ? draft.areas.find((a) => a.id === item.areaId) : null;
  const isRackRow = (area?.category ?? item?.sourceType) === 'SPARE_PART';
  const rowCategory = draft.areas.find((a) => a.id === rowArea)?.category;
  const unplacedRows = draft.rows.filter((row) => !row.areaId && !isOpenFloorStorage(row.category));
  const newRow = {
    id: '',
    name: rowName.trim(),
    locationIds: [],
    count: Number(rowCount),
    capacity: 10,
    x: 0,
    y: 0,
    width: 160,
    height: 80,
    areaId: null,
  };
  const newRowError = floorRowError(newRow, draft.rows);
  const newNameError = floorRowError({ ...newRow, count: 1 }, draft.rows);
  const newCountInvalid = !positiveInteger(newRow.count, 200);
  const showRowError = !!newRowError && (!!rowName.trim() || newCountInvalid);
  const commit = (next) => {
    setHistory((h) => [...h.slice(-39), clone(draft)]);
    setDraft(next);
    setError('');
  };
  const patch = (updates) => {
    if (selected.collection === 'rows') {
      const invalid = floorRowError({ ...item, ...updates }, draft.rows);
      if (invalid) {
        setError(invalid);
        return;
      }
    }
    if (
      selected.collection === 'areas' &&
      FLOOR_CATEGORIES[updates.category]?.isWorkspace &&
      draft.rows.some((row) => row.areaId === item.id)
    ) {
      setError('Hãy bỏ các dãy khỏi khu vực trước khi chuyển thành khu vực làm đàn.');
      return;
    }
    if (
      selected.collection === 'areas' &&
      ['width', 'height'].some(
        (key) => key in updates && (!Number.isFinite(updates[key]) || updates[key] < 40),
      )
    ) {
      return;
    }
    const changed =
      selected.collection === 'areas' ? transformFloorArea(item, updates) : { ...item, ...updates };
    const next = {
      ...draft,
      [selected.collection]: draft[selected.collection].map((x) =>
        x.id === selected.id ? changed : x,
      ),
    };
    if (
      selected.collection === 'areas' &&
      ['x', 'y', 'width', 'height'].some((key) => key in updates)
    ) {
      const dx = changed.x - item.x,
        dy = changed.y - item.y;
      next.rows = draft.rows.map((r) =>
        r.areaId === item.id ? { ...r, x: r.x + dx, y: r.y + dy } : r,
      );
    }
    if (['areas', 'walls'].includes(selected.collection)) {
      const invalid = floorObstacleError(next.areas, next.walls);
      if (invalid) {
        setError(invalid);
        return;
      }
    }
    commit(next);
    if (
      selected.collection === 'areas' &&
      FLOOR_CATEGORIES[updates.category]?.isWorkspace &&
      rowArea === item.id
    ) {
      setRowArea('');
    }
  };
  const askClose = () => {
    if (saving) {
      return;
    }
    if (dirty) {
      setDiscard(true);
    } else {
      onClose();
    }
  };
  useEffect(() => {
    const previous = documentOwner().activeElement;
    const overflow = documentOwner().body.style.overflow;
    documentOwner().body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      documentOwner().body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);
  useEffect(() => {
    const svg = svgRef.current;
    const observer = new ResizeObserver(() =>
      setCanvasScale(svg.getBoundingClientRect().width / draft.width),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, [draft.width]);
  const setPoints = (points) => {
    polygonRef.current = points;
    setPolygonPoints(points);
  };
  const snap = (value) => snapFloor(value, draft.gridSize, draft.snapToGrid);
  const point = (event) => {
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(draft.width, snap(((event.clientX - rect.left) * draft.width) / rect.width)),
      ),
      y: Math.max(
        0,
        Math.min(draft.height, snap(((event.clientY - rect.top) * draft.height) / rect.height)),
      ),
    };
  };
  const finishPolygon = (points = polygonRef.current) => {
    const invalid = polygonError(points);
    if (invalid) {
      setError(invalid);
      return;
    }
    const area = {
      id: floorId(),
      ...polygonBounds(points),
      points: clone(points),
      category: areaKind,
      name: `${FLOOR_CATEGORIES[areaKind].defaultName || `Khu vực ${FLOOR_CATEGORIES[areaKind].label}`}${draft.areas.some((a) => a.category === areaKind) ? ` ${draft.areas.filter((a) => a.category === areaKind).length + 1}` : ''}`,
    };
    const obstacleError = floorObstacleError([...draft.areas, area], draft.walls);
    if (obstacleError) {
      setError(obstacleError);
      return;
    }
    commit({ ...draft, areas: [...draft.areas, area] });
    setSelected({ collection: 'areas', id: area.id });
    if (canAddFloorRow(area)) {
      setRowArea(area.id);
    }
    setTool('select');
    setPoints([]);
    setHoverPoint(null);
  };
  const addVertex = (p) => {
    const points = polygonRef.current;
    if (
      points.length >= 3 &&
      Math.hypot(p.x - points[0].x, p.y - points[0].y) * canvasScale <= 12
    ) {
      finishPolygon(points);
      return;
    }
    const conflict = draft.areas.find(
      (area) =>
        pointInPolygon(p, areaPoints(area), false) ||
        (points.length > 0 && segmentEntersPolygon(points.at(-1), p, areaPoints(area))),
    );
    if (conflict) {
      setError(
        `Không thể vẽ đỉnh hoặc cạnh vào khu vực "${conflict.name}". Hãy chọn khoảng trống.`,
      );
      return;
    }
    if (points.length && Math.hypot(p.x - points.at(-1).x, p.y - points.at(-1).y) < 0.01) {
      return;
    }
    if (points.length >= 64) {
      setError('Tối đa 64 đỉnh. Hãy khép kín khu vực.');
      return;
    }
    setPoints([...points, p]);
    setError('');
  };
  const begin = (event, collection, object) => {
    if (tool !== 'select' || event.button !== 0 || saving) {
      return;
    }
    event.preventDefault();
    svgRef.current.setPointerCapture(event.pointerId);
    setHistory((h) => [...h.slice(-39), clone(draft)]);
    setGesture({
      kind: 'move',
      collection,
      id: object.id,
      start: point(event),
      original: clone(draft),
    });
  };
  const beginResize = (event, handle) => {
    if (saving || tool !== 'select' || event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    svgRef.current.setPointerCapture(event.pointerId);
    setHistory((h) => [...h.slice(-39), clone(draft)]);
    setGesture({
      kind: 'resize',
      collection: selected.collection,
      handle,
      id: item.id,
      start: point(event),
      original: clone(draft),
    });
  };
  const canvasDown = (event) => {
    if (event.button !== 0 || saving) {
      return;
    }
    const p = point(event);
    if (tool === 'area') {
      event.preventDefault();
      setSelected(null);
      addVertex(p);
      return;
    }
    if (tool === 'select') {
      setSelected(null);
      return;
    }
    if (tool === 'tag') {
      const tag = {
        id: floorId(),
        kind: tagKind,
        label: { ROOM: 'Phòng mới', DOOR: 'Cửa', PATH: 'Lối đi' }[tagKind],
        ...p,
      };
      commit({ ...draft, tags: [...draft.tags, tag] });
      setSelected({ collection: 'tags', id: tag.id });
      setTool('select');
      return;
    }
    const conflict = draft.areas.find((area) => pointInPolygon(p, areaPoints(area), false));
    if (conflict) {
      setError(`Không thể bắt đầu đường chia trong khu vực "${conflict.name}".`);
      return;
    }
    event.preventDefault();
    svgRef.current.setPointerCapture(event.pointerId);
    setGesture({ kind: tool, start: p, end: p });
    setSelected(null);
  };
  const canvasMove = (event) => {
    if (!gesture) {
      if (tool === 'area' && polygonRef.current.length) {
        setHoverPoint(point(event));
      }
      return;
    }
    const p = point(event);
    if (gesture.kind === 'resize') {
      if (gesture.collection === 'areas') {
        const area = gesture.original.areas.find((a) => a.id === gesture.id);
        const resized = resizeFloorArea(area, gesture.handle, p.x - gesture.start.x, p.y - gesture.start.y, gesture.original);
        setDraft({ ...gesture.original, areas: gesture.original.areas.map((a) => a.id === area.id ? resized : a) });
        return;
      }
      const row = gesture.original.rows.find((r) => r.id === gesture.id);
      const resized = resizeFloorRow(
        row,
        gesture.handle,
        p.x - gesture.start.x,
        p.y - gesture.start.y,
        gesture.original,
      );
      setDraft({
        ...gesture.original,
        rows: gesture.original.rows.map((r) => (r.id === row.id ? resized : r)),
      });
      return;
    }
    if (gesture.kind !== 'move') {
      setGesture({ ...gesture, end: p });
      return;
    }
    const { original, collection, id, start } = gesture;
    const object = original[collection].find((x) => x.id === id);
    let dx = p.x - start.x,
      dy = p.y - start.y;
    let moved;
    if (collection === 'rows') {
      moved = moveFloorRow(object, object.x + dx, object.y + dy, original);
    } else if (collection === 'walls') {
      dx = Math.max(
        -Math.min(object.x1, object.x2),
        Math.min(original.width - Math.max(object.x1, object.x2), dx),
      );
      dy = Math.max(
        -Math.min(object.y1, object.y2),
        Math.min(original.height - Math.max(object.y1, object.y2), dy),
      );
      moved = {
        ...object,
        x1: object.x1 + dx,
        x2: object.x2 + dx,
        y1: object.y1 + dy,
        y2: object.y2 + dy,
      };
    } else {
      const x = Math.max(0, Math.min(original.width - (object.width || 0), object.x + dx));
      const y = Math.max(0, Math.min(original.height - (object.height || 0), object.y + dy));
      moved = collection === 'areas' ? transformFloorArea(object, { x, y }) : { ...object, x, y };
      dx = x - object.x;
      dy = y - object.y;
    }
    const next = {
      ...original,
      [collection]: original[collection].map((x) => (x.id === id ? moved : x)),
    };
    if (collection === 'areas') {
      next.rows = original.rows.map((r) =>
        r.areaId === id ? { ...r, x: r.x + dx, y: r.y + dy } : r,
      );
    }
    setDraft(next);
  };
  const canvasUp = (event) => {
    if (!gesture) {
      return;
    }
    if (svgRef.current.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
    if (gesture.kind === 'wall') {
      const end = gesture.end;
      if (Math.abs(end.x - gesture.start.x) + Math.abs(end.y - gesture.start.y) >= 10) {
        const wall = {
          id: floorId(),
          x1: gesture.start.x,
          y1: gesture.start.y,
          x2: end.x,
          y2: end.y,
        };
        const invalid = floorObstacleError(draft.areas, [wall]);
        if (invalid) {
          setError(invalid);
        } else {
          commit({ ...draft, walls: [...draft.walls, wall] });
          setSelected({ collection: 'walls', id: wall.id });
        }
      }
    }
    if (gesture.kind === 'move' && ['areas', 'walls'].includes(gesture.collection)) {
      const invalid = floorObstacleError(draft.areas, draft.walls);
      if (invalid) {
        setDraft(gesture.original);
        setHistory((h) => h.slice(0, -1));
        setError(invalid);
      }
    }
    setGesture(null);
  };
  const remove = () => {
    if (!selected) {
      return;
    }
    if (removalBlocked) {
      setError('Không thể xóa khu vực hoặc dãy đang có hàng hoặc giữ chỗ.');
      return;
    }
    let next = {
      ...draft,
      [selected.collection]: draft[selected.collection].filter((x) => x.id !== selected.id),
    };
    if (selected.collection === 'areas') {
      next.rows = next.rows.filter((r) => r.areaId !== selected.id);
    }
    commit(next);
    setSelected(null);
  };
  const place = (row, areaId) => {
    const invalid = floorRowError(row, draft.rows);
    if (invalid) {
      setError(invalid);
      return false;
    }
    const target = draft.areas.find((a) => a.id === areaId);
    if (!target || !compatibleFloorRow(row, target)) {
      setError('Chọn khu vực phù hợp với cấu trúc dãy.');
      return false;
    }
    const candidate = findFloorRowPlacement(row, areaId, draft);
    if (!candidate) {
      setError(
        'Khu vực không còn khoảng trống tối thiểu 40 × 40 cho dãy. Hãy di chuyển dãy khác hoặc mở rộng khu vực.',
      );
      return false;
    }
    commit({
      ...draft,
      rows: draft.rows.some((r) => r.id === row.id)
        ? draft.rows.map((r) => (r.id === row.id ? candidate : r))
        : [...draft.rows, candidate],
    });
    setSelected({ collection: 'rows', id: row.id });
    return true;
  };
  const addRow = (event) => {
    event.preventDefault();
    if (newRowError) {
      setError(newRowError);
      return;
    }
    if (!draft.areas.some((a) => a.id === rowArea && canAddFloorRow(a))) {
      setError('Chọn khu vực có bố trí dãy trước khi tạo dãy.');
      return;
    }
    if (place({ ...newRow, id: floorId() }, rowArea)) {
      setRowName('');
    }
  };
  const save = async () => {
    if (polygonRef.current.length) {
      setError('Hãy khép kín hoặc hủy khu vực đang vẽ trước khi lưu.');
      return;
    }
    const invalid = validateFloorPlan(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu sơ đồ kho.'));
      setSaving(false);
    }
  };
  const keyDown = (event) => {
    if (event.key === 'Tab') {
      const focusable = [
        ...dialogRef.current.querySelectorAll(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]',
        ),
      ].filter((e) => e.getClientRects().length);
      if (event.shiftKey && documentOwner().activeElement === focusable[0]) {
        event.preventDefault();
        focusable.at(-1)?.focus();
      } else if (!event.shiftKey && documentOwner().activeElement === focusable.at(-1)) {
        event.preventDefault();
        focusable[0]?.focus();
      }
    }
    if (event.key === 'Escape') {
      if (polygonRef.current.length) {
        setPoints([]);
        setHoverPoint(null);
        setError('');
      } else if (gesture) {
        setDraft(gesture.original || draft);
        setGesture(null);
      } else {
        askClose();
      }
      return;
    }
    if (event.target.closest('input,select,textarea,button') || saving) {
      return;
    }
    if (tool === 'area' && event.key === 'Enter' && polygonRef.current.length >= 3) {
      event.preventDefault();
      finishPolygon();
      return;
    }
    if (['Delete', 'Backspace'].includes(event.key) && item) {
      event.preventDefault();
      remove();
    }
    if (
      selected?.collection === 'rows' &&
      item &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
    ) {
      event.preventDefault();
      const step = (draft.snapToGrid ? draft.gridSize : 1) * (event.shiftKey ? 5 : 1);
      patch(
        moveFloorRow(
          item,
          item.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
          item.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
          draft,
        ),
      );
    }
  };
  const loadTemplate = () => {
    commit({
      ...referenceFloorPlan(draft.revision),
      rows: draft.rows.map((r) => ({ ...r, areaId: null })),
    });
    setPoints([]);
    setSelected(null);
    setTemplatePrompt(false);
    setZoom(0.6);
  };
  const clearLayout = () => {
    if (clearBlocked) {
      setError('Không thể xóa bố cục vì còn hàng hoặc vị trí giữ chỗ.');
      setClearPrompt(false);
      return;
    }
    commit({
      ...draft,
      areas: [],
      walls: [],
      tags: [],
      rows: draft.rows.filter((row) => !row.areaId),
    });
    setPoints([]);
    setHoverPoint(null);
    setSelected(null);
    setRowArea('');
    setTool('select');
    setClearPrompt(false);
  };
  return createPortal(
    <div className="wfp-backdrop">
      <section
        className="wfp-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wfp-title"
        ref={dialogRef}
        onKeyDown={keyDown}
      >
        <header>
          <div>
            <span className="wfp-eyebrow">VỊ TRÍ LƯU KHO</span>
            <h2 id="wfp-title">Cấu hình mặt bằng kho</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="wfp-icon"
            aria-label="Đóng cấu hình mặt bằng"
            onClick={askClose}
            disabled={saving}
          >
            <X size={20} />
          </button>
        </header>
        <nav
          className="wfp-mobile-jump"
          aria-label="Các phần trong cấu hình mặt bằng"
        >
          <button
            type="button"
            onClick={() => toolsRef.current?.scrollIntoView({ block: 'start' })}
          >Công cụ</button>
          <button
            type="button"
            onClick={() => canvasPanelRef.current?.scrollIntoView({ block: 'start' })}
          >Khung vẽ</button>
          <button
            type="button"
            onClick={() => inspectorRef.current?.scrollIntoView({ block: 'start' })}
          >Thuộc tính</button>
        </nav>
        <fieldset
          disabled={saving}
          className="wfp-workspace"
        >
          <aside
            className="wfp-tools"
            ref={toolsRef}
          >
            <h3>1. Chia mặt bằng</h3>
            <div className="wfp-tool-buttons">
              {[
                ['select', MousePointer2, 'Chọn / di chuyển'],
                ['wall', Minus, 'Vẽ đường chia'],
                ['area', Pentagon, 'Vẽ khu vực lưu trữ'],
                ['tag', Tag, 'Gắn tag'],
              ].map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  className={tool === key ? 'active' : ''}
                  aria-pressed={tool === key}
                  onClick={() => {
                    setTool(key);
                    setSelected(null);
                    setPoints([]);
                    setHoverPoint(null);
                  }}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
            {tool === 'area' && (
              <label>Loại khu vực<select
                  value={areaKind}
                  onChange={(e) => setAreaKind(e.target.value)}
                >
                  {Object.entries(FLOOR_CATEGORIES).map(([key, c]) => (
                    <option
                      key={key}
                      value={key}
                    >
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tool === 'area' && (
              <div className="wfp-polygon-tools">
                <p className="wfp-help">Bấm từng đỉnh để nối cạnh liên tục. Bấm lại đỉnh đầu, nhấn Enter hoặc chọn Khép kín để tự nối cạnh cuối.</p>
                <strong>{polygonPoints.length} đỉnh đã chọn</strong>
                <div className="wfp-coordinates">
                  <label>X đỉnh<input
                      type="number"
                      min="0"
                      max={draft.width}
                      value={vertexX}
                      onChange={(e) => setVertexX(Number(e.target.value))}
                    />
                  </label>
                  <label>Y đỉnh<input
                      type="number"
                      min="0"
                      max={draft.height}
                      value={vertexY}
                      onChange={(e) => setVertexY(Number(e.target.value))}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      vertexX < 0 ||
                      vertexX > draft.width ||
                      vertexY < 0 ||
                      vertexY > draft.height
                    ) {
                      setError('Đỉnh phải nằm trong khung vẽ.');
                      return;
                    }
                    addVertex({ x: snap(vertexX), y: snap(vertexY) });
                  }}
                >Thêm đỉnh theo tọa độ</button>
                <button
                  type="button"
                  className="wfp-primary"
                  disabled={polygonPoints.length < 3}
                  onClick={() => finishPolygon()}
                >Khép kín khu vực</button>
                <button
                  type="button"
                  disabled={!polygonPoints.length}
                  onClick={() => setPoints(polygonPoints.slice(0, -1))}
                >Lùi một đỉnh</button>
                <button
                  type="button"
                  disabled={!polygonPoints.length}
                  onClick={() => {
                    setPoints([]);
                    setHoverPoint(null);
                  }}
                >Hủy vẽ khu vực</button>
              </div>
            )}
            {tool === 'tag' && (
              <label>Loại tag<select
                  value={tagKind}
                  onChange={(e) => setTagKind(e.target.value)}
                >
                  <option value="ROOM">Phòng</option>
                  <option value="DOOR">Cửa</option>
                  <option value="PATH">Lối đi</option>
                </select>
              </label>
            )}
            <p className="wfp-help">
              {tool === 'wall'
                ? 'Kéo từ điểm đầu đến điểm cuối để vẽ tường hoặc đường phân chia.'
                : tool === 'area'
                  ? 'Khu vực có thể có hình bất kỳ, gồm các góc lõm. Các cạnh không được tự cắt nhau.'
                  : tool === 'tag'
                    ? 'Chạm lên mặt bằng để đặt tag, rồi sửa tên bên dưới.'
                    : 'Kéo đối tượng để đổi vị trí. Chọn dãy rồi kéo cạnh/góc để đổi kích thước; phím mũi tên để căn chỉnh.'}
            </p>
            <button
              type="button"
              className="wfp-text-button"
              onClick={() => setTemplatePrompt(true)}
            >Nạp bố trí tham khảo theo ảnh</button>
            {templatePrompt && (
              <div className="wfp-inline-confirm">
                <p>Thay phần vẽ bằng bố trí tham khảo? Các dãy hiện có sẽ về danh sách chưa bố trí.</p>
                <button
                  type="button"
                  onClick={loadTemplate}
                >Nạp bố trí</button>
                <button
                  type="button"
                  onClick={() => setTemplatePrompt(false)}
                >Giữ bản vẽ</button>
              </div>
            )}
            <button
              type="button"
              className="wfp-remove"
              onClick={() => setClearPrompt(true)}
              disabled={
                clearBlocked || (!draft.areas.length && !draft.walls.length && !draft.tags.length)
              }
              title={
                clearBlocked ? 'Không thể xóa khi bố cục còn hàng hoặc vị trí giữ chỗ.' : undefined
              }
            >
              <Trash2 size={16} /> Xóa tất cả bố cục</button>
            {clearBlocked && (
              <p className="wfp-help">Không thể xóa tất cả khi bố cục còn hàng hoặc vị trí giữ chỗ.</p>
            )}
            {clearPrompt && (
              <div className="wfp-inline-confirm">
                <p>Xóa tất cả khu vực, dãy đã bố trí, đường chia và tag? Các vị trí tương ứng sẽ ngừng sử dụng khi lưu cấu hình.</p>
                <button
                  type="button"
                  className="wfp-remove"
                  onClick={clearLayout}
                >Xóa bố cục</button>
                <button
                  type="button"
                  onClick={() => setClearPrompt(false)}
                >Hủy</button>
              </div>
            )}
            <h3>2. Tạo và bố trí dãy</h3>
            <form onSubmit={addRow}>
              <label>Tên dãy<input
                  value={rowName}
                  maxLength={50}
                  onChange={(e) => setRowName(e.target.value)}
                  placeholder="VD: A1, Yamaha…"
                  aria-invalid={!!rowName.trim() && !!newNameError}
                  aria-describedby={showRowError ? 'wfp-new-row-error' : undefined}
                  required
                />
              </label>
              <label>Khu vực<select
                  value={rowArea}
                  onChange={(e) => setRowArea(e.target.value)}
                  required
                >
                  <option value="">Chọn khu vực lưu trữ</option>
                  {draft.areas.filter(canAddFloorRow).map((a) => (
                    <option
                      key={a.id}
                      value={a.id}
                    >
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              {(!rowArea ||
                FLOOR_CATEGORIES[rowCategory]?.hasCells ||
                rowCategory === 'SPARE_PART') && (
                <label>
                  {rowCategory === 'SPARE_PART' ? 'Số kệ' : 'Số ô'}
                  <input
                    type="number"
                    min="1"
                    max="200"
                    step="1"
                    value={rowCount}
                    onChange={(e) => setRowCount(e.target.value)}
                    aria-invalid={newCountInvalid}
                    aria-describedby={showRowError ? 'wfp-new-row-error' : undefined}
                    required
                  />
                </label>
              )}
              {showRowError && (
                <p
                  className="wfp-error"
                  id="wfp-new-row-error"
                  role="alert"
                >
                  {newCountInvalid ? 'Số ô / số kệ phải là số nguyên từ 1 đến 200.' : newRowError}
                </p>
              )}
              <button
                type="submit"
                className="wfp-add"
                disabled={!!newRowError || !rowArea}
              >
                <Plus size={16} />Tạo dãy</button>
            </form>
            <div className="wfp-unplaced">
              <h4>Dãy chưa bố trí ({unplacedRows.length})</h4>
              <p className="wfp-help">Kéo dãy vào vùng tương ứng hoặc chọn dãy để đặt bằng danh sách khu vực.</p>
              {unplacedRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', row.id)}
                  onClick={() => {
                    setSelected({ collection: 'rows', id: row.id });
                    setTool('select');
                  }}
                  className={selected?.id === row.id ? 'active' : ''}
                >
                  <strong>{row.name}</strong>
                  <small>
                    {row.zone || 'Dãy mới'} · {row.count} vị trí</small>
                </button>
              ))}
            </div>
          </aside>
          <div
            className="wfp-canvas-panel"
            ref={canvasPanelRef}
          >
            <div className="wfp-canvas-bar">
              <span>Khung vẽ · {draft.width} × {draft.height}
              </span>
              <button
                type="button"
                disabled={!history.length && !polygonPoints.length}
                onClick={() => {
                  if (polygonPoints.length) {
                    setPoints(polygonPoints.slice(0, -1));
                    return;
                  }
                  setDraft(history.at(-1));
                  setHistory((h) => h.slice(0, -1));
                  setSelected(null);
                }}
              >
                <Undo2 size={16} />Hoàn tác</button>
              <label>Thu phóng<select
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                >
                  {[0.4, 0.6, 0.8, 1, 1.25, 1.5, 2].map((z) => (
                    <option
                      key={z}
                      value={z}
                    >
                      {z * 100}%</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`wfp-pan-toggle${isPanning ? ' active' : ''}`}
                aria-pressed={isPanning}
                onClick={() => setIsPanning((value) => !value)}
              >
                <Hand size={16} />
                {isPanning ? 'Quay lại chỉnh sửa' : 'Vuốt khung vẽ'}
              </button>
              <div className="wfp-grid-controls">
                <label>
                  <input
                    type="checkbox"
                    checked={draft.showGrid}
                    onChange={(e) => commit({ ...draft, showGrid: e.target.checked })}
                  />Hiện lưới</label>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.snapToGrid}
                    onChange={(e) => commit({ ...draft, snapToGrid: e.target.checked })}
                  />Bám lưới</label>
                <label>Bước lưới<select
                    value={draft.gridSize}
                    onChange={(e) => commit({ ...draft, gridSize: Number(e.target.value) })}
                  >
                    {[5, 10, 20, 40, 50, 100].map((size) => (
                      <option
                        key={size}
                        value={size}
                      >
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="wfp-canvas-scroll">
              <svg
                ref={svgRef}
                className={`wfp-canvas tool-${tool}${isPanning ? ' is-panning' : ''}`}
                viewBox={`0 0 ${draft.width} ${draft.height}`}
                style={{
                  width: `${zoom * 100}%`,
                  '--wfp-canvas-min-width': `${320 * zoom}px`,
                  aspectRatio: `${draft.width}/${draft.height}`,
                }}
                aria-label="Khung vẽ mặt bằng kho"
                role="group"
                tabIndex={0}
                onPointerDown={canvasDown}
                onPointerMove={canvasMove}
                onPointerUp={canvasUp}
                onPointerCancel={() => {
                  if (gesture?.original) {
                    setDraft(gesture.original);
                  }
                  setGesture(null);
                }}
                onDoubleClick={() => {
                  if (tool === 'area' && polygonRef.current.length >= 3) {
                    finishPolygon();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const row = draft.rows.find((r) => r.id === e.dataTransfer.getData('text/plain'));
                  if (row) {
                    const p = point(e);
                    const moved = moveFloorRow(
                      row,
                      p.x - row.width / 2,
                      p.y - row.height / 2,
                      draft,
                    );
                    if (!moved.areaId) {
                      setError('Thả toàn bộ dãy vào khu vực phù hợp.');
                    } else {
                      commit({
                        ...draft,
                        rows: draft.rows.map((r) => (r.id === row.id ? moved : r)),
                      });
                      setSelected({ collection: 'rows', id: row.id });
                    }
                  }
                }}
              >
                <defs>
                  <pattern
                    id="wfp-edit-grid"
                    width={draft.gridSize}
                    height={draft.gridSize}
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d={`M ${draft.gridSize} 0 L 0 0 0 ${draft.gridSize}`}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth=".7"
                    />
                  </pattern>
                </defs>
                <rect
                  width={draft.width}
                  height={draft.height}
                  fill="white"
                />
                {draft.showGrid && (
                  <rect
                    className="wfp-grid"
                    width={draft.width}
                    height={draft.height}
                    fill="url(#wfp-edit-grid)"
                    pointerEvents="none"
                  />
                )}
                <Drawing
                  document={draft}
                  locations={locations}
                  occupancy={occupancy}
                  editing
                  selecting={tool === 'select'}
                  selected={selected}
                  dragging={gesture?.id}
                  onPick={setSelected}
                  onPointerDown={begin}
                />
                {gesture?.kind === 'wall' && (
                  <line
                    x1={gesture.start.x}
                    y1={gesture.start.y}
                    x2={gesture.end.x}
                    y2={gesture.end.y}
                    stroke={
                      wallAreaConflict(
                        {
                          x1: gesture.start.x,
                          y1: gesture.start.y,
                          x2: gesture.end.x,
                          y2: gesture.end.y,
                        },
                        draft.areas,
                      )
                        ? '#dc2626'
                        : '#4f46e5'
                    }
                    strokeWidth="5"
                    pointerEvents="none"
                  />
                )}
                {!!polygonPoints.length && (
                  <g className="wfp-polygon-preview">
                    {polygonPoints.length >= 3 && (
                      <polygon
                        points={pointsAttribute(polygonPoints)}
                        fill="#4f46e514"
                        stroke="#a5b4fc"
                        strokeDasharray="5 5"
                        pointerEvents="none"
                      />
                    )}
                    <polyline
                      points={pointsAttribute(polygonPoints)}
                      fill="none"
                      stroke="#4f46e5"
                      strokeWidth={2 / canvasScale}
                      pointerEvents="none"
                    />
                    {hoverPoint && (
                      <line
                        x1={polygonPoints.at(-1).x}
                        y1={polygonPoints.at(-1).y}
                        x2={hoverPoint.x}
                        y2={hoverPoint.y}
                        stroke="#6366f1"
                        strokeDasharray="5 4"
                        pointerEvents="none"
                      />
                    )}
                    {polygonPoints.map((p, i) => (
                      <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={(i ? 4 : 8) / canvasScale}
                        fill={i ? 'white' : '#4f46e5'}
                        stroke="#4f46e5"
                        strokeWidth={2 / canvasScale}
                        onPointerDown={
                          i
                            ? undefined
                            : (e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (polygonPoints.length >= 3) {
                                  finishPolygon();
                                }
                              }
                        }
                      />
                    ))}
                  </g>
                )}
                {tool === 'select' && (selected?.collection === 'areas' || (selected?.collection === 'rows' && item?.areaId)) && item && (
                  <g className="wfp-resize-handles">
                    {RESIZE_HANDLES.map(([handle, label, hx, hy]) => (
                      <circle
                        key={handle}
                        cx={item.x + item.width * hx}
                        cy={item.y + item.height * hy}
                        r={5 / canvasScale}
                        fill="white"
                        stroke="#4f46e5"
                        strokeWidth={2 / canvasScale}
                        tabIndex={0}
                        role="button"
                        aria-label={`Đổi kích thước ${selected.collection === 'areas' ? 'khu vực' : 'dãy'} ${item.name}: ${label}`}
                        style={{ cursor: `${handle}-resize` }}
                        onPointerDown={(e) => beginResize(e, handle)}
                        onKeyDown={(e) => {
                          if (
                            !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
                          ) {
                            return;
                          }
                          e.preventDefault();
                          e.stopPropagation();
                          const step =
                            (draft.snapToGrid ? draft.gridSize : 1) * (e.shiftKey ? 5 : 1);
                          const resize = selected.collection === 'areas' ? resizeFloorArea : resizeFloorRow;
                          const resized = resize(
                              item,
                              handle,
                              e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0,
                              e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0,
                              draft,
                            );
                          if (selected.collection === 'areas') {
                            if (resized !== item) commit({ ...draft, areas: draft.areas.map((area) => area.id === item.id ? resized : area) });
                          } else {
                            patch(resized);
                          }
                        }}
                      />
                    ))}
                  </g>
                )}
              </svg>
            </div>
            {!draft.areas.length && !draft.walls.length && !draft.tags.length && (
              <p className="wfp-canvas-hint">Vẽ khu vực bằng các đỉnh nối tiếp; chọn đỉnh đầu hoặc Khép kín để hoàn tất. Bật lưới để căn chỉnh.</p>
            )}
          </div>
          <aside
            className="wfp-inspector"
            ref={inspectorRef}
          >
            <h3>Thuộc tính</h3>
            {!item ? (
              <>
                <p className="wfp-help">Chọn một đối tượng trên sơ đồ để chỉnh sửa.</p>
                <label>Chiều rộng khung<input
                    type="number"
                    min="400"
                    max="4000"
                    step="10"
                    value={draft.width}
                    onChange={(e) => commit({ ...draft, width: Number(e.target.value) })}
                  />
                </label>
                <label>Chiều cao khung<input
                    type="number"
                    min="400"
                    max="4000"
                    step="10"
                    value={draft.height}
                    onChange={(e) => commit({ ...draft, height: Number(e.target.value) })}
                  />
                </label>
                <p className="wfp-help">Sơ đồ mô tả bố trí, không quy đổi theo mét.</p>
              </>
            ) : (
              <>
                {selected.collection !== 'walls' && (
                  <label>
                    {selected.collection === 'tags' ? 'Nội dung tag' : 'Tên'}
                    <input
                      value={item.name ?? item.label}
                      maxLength={selected.collection === 'rows' ? 50 : 80}
                      onChange={(e) =>
                        patch({
                          [selected.collection === 'tags' ? 'label' : 'name']: e.target.value,
                        })
                      }
                    />
                  </label>
                )}
                {selected.collection === 'areas' && (
                  <label>Loại khu vực<select
                      value={item.category}
                      onChange={(e) => patch({ category: e.target.value })}
                    >
                      {Object.entries(FLOOR_CATEGORIES).map(([k, c]) => (
                        <option
                          key={k}
                          value={k}
                        >
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {selected.collection === 'areas' &&
                  FLOOR_CATEGORIES[item.category]?.isWorkspace && (
                    <p className="wfp-help">Khu vực làm việc chung, không chia dãy, ô hoặc kệ.</p>
                  )}
                {selected.collection === 'areas' && isOpenFloorStorage(item.category) && (
                  <p className="wfp-help">Lưu trữ tập trung theo khu vực. Dùng cùng tên khu ở tab vị trí lưu trữ để liên kết với sơ đồ.</p>
                )}
                {selected.collection === 'tags' && (
                  <label>Loại tag<select
                      value={item.kind}
                      onChange={(e) => patch({ kind: e.target.value })}
                    >
                      <option value="ROOM">Phòng</option>
                      <option value="DOOR">Cửa</option>
                      <option value="PATH">Lối đi</option>
                    </select>
                  </label>
                )}
                {selected.collection === 'rows' && (
                  <>
                    <label>Đặt vào khu vực<select
                        value={item.areaId || ''}
                        onChange={(e) =>
                          e.target.value ? place(item, e.target.value) : patch({ areaId: null })
                        }
                      >
                        <option value="">Chưa bố trí</option>
                        {draft.areas
                          .filter((a) => compatibleFloorRow(item, a))
                          .map((a) => (
                            <option
                              key={a.id}
                              value={a.id}
                            >
                              {a.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <p className="wfp-help">
                      {area?.category === 'SPARE_PART'
                        ? 'Khu vực → Dãy → Kệ'
                        : FLOOR_CATEGORIES[area?.category]?.hasCells
                          ? 'Khu vực → Dãy → Ô'
                          : area
                            ? 'Khu vực → Dãy'
                            : 'Chọn khu vực phù hợp.'}
                    </p>
                    <label>
                      {isRackRow ? 'Số kệ' : 'Số ô / vị trí'}
                      <input
                        type="number"
                        min="1"
                        max={Math.max(200, item.locationIds.length)}
                        step="1"
                        disabled={
                          item.locationIds.length
                            ? !area || !isRackRow
                            : !!area && !FLOOR_CATEGORIES[area.category]?.hasCells && !isRackRow
                        }
                        value={
                          area && ['ACCESSORY', 'LIQUIDATION'].includes(area.category)
                            ? 1
                            : item.count
                        }
                        onChange={(e) => patch({ count: Number(e.target.value) })}
                      />
                    </label>
                    {area?.category === 'SPARE_PART' && !item.locationIds.length && (
                      <label>Sức chứa mỗi kệ (thùng)<input
                          type="number"
                          min="1"
                          max="1000"
                          step="1"
                          value={item.capacity}
                          onChange={(e) => patch({ capacity: Number(e.target.value) })}
                        />
                      </label>
                    )}
                    {!!item.locationIds.length && (
                      <p className="wfp-help">
                        {isRackRow
                          ? 'Khi giảm số lượng, hệ thống bỏ các kệ được tạo sau cùng nếu các kệ đó đang trống.'
                          : 'Dãy có sẵn giữ nguyên mã ô và hàng đang lưu. Thêm ô tại danh sách vị trí.'}
                      </p>
                    )}
                  </>
                )}
                <div className="wfp-coordinates">
                  {(selected.collection === 'walls'
                    ? ['x1', 'y1', 'x2', 'y2']
                    : selected.collection === 'tags'
                      ? ['x', 'y']
                      : ['x', 'y', 'width', 'height']
                  ).map((key) => (
                    <label key={key}>
                      {{ width: 'Rộng', height: 'Cao' }[key] || key.toUpperCase()}
                      <input
                        type="number"
                        step="10"
                        value={item[key]}
                        onChange={(e) => patch({ [key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
                {selected.collection === 'rows' && (
                  <button
                    type="button"
                    className="wfp-text-button"
                    onClick={() => patch({ width: item.height, height: item.width })}
                  >
                    <RotateCw size={16} />Xoay dãy 90°</button>
                )}
                <button
                  type="button"
                  className="wfp-remove"
                  onClick={remove}
                  disabled={removalBlocked}
                  title={
                    removalBlocked ? 'Không thể xóa khi còn hàng hoặc vị trí giữ chỗ.' : undefined
                  }
                >
                  <Trash2 size={16} />Xóa đối tượng</button>
                {removalBlocked && (
                  <p
                    className="wfp-help"
                    role="status"
                  >Không thể xóa vì khu vực hoặc dãy còn hàng hoặc vị trí giữ chỗ.</p>
                )}
                <p className="wfp-help">Xóa khu vực hoặc dãy cũng ngừng sử dụng các vị trí kho tương ứng khi lưu cấu hình.</p>
              </>
            )}
          </aside>
        </fieldset>
        <footer>
          {error && (
            <p
              className="wfp-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {discard ? (
            <div className="wfp-discard">
              <span>Bạn có thay đổi chưa lưu.</span>
              <button
                type="button"
                onClick={() => setDiscard(false)}
              >Tiếp tục chỉnh sửa</button>
              <button
                type="button"
                className="wfp-remove"
                onClick={onClose}
              >Bỏ thay đổi và đóng</button>
            </div>
          ) : (
            <>
              <p>
                {dirty ? 'Có thay đổi chưa lưu' : 'Cấu hình được lưu dùng chung'} · {draft.areas.length} khu vực · {draft.rows.filter((r) => r.areaId).length} dãy đã bố trí</p>
              <div>
                <button
                  type="button"
                  onClick={askClose}
                  disabled={saving}
                >Hủy</button>
                <button
                  type="button"
                  className="wfp-primary"
                  onClick={save}
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving ? 'Đang lưu…' : 'Lưu cấu hình'}
                </button>
              </div>
            </>
          )}
        </footer>
      </section>
    </div>,
    documentOwner().body,
  );
}
const documentOwner = () => window.document;

function FloorLocationPin({ bounds: { x, y, width, height }, label }) {
  const markerRadius = Math.max(2.5, Math.min(5, width * 0.22, height * 0.22));
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  return (
    <g
      className="wfp-location-pin"
      role="img"
      aria-label={`Vị trí đã ghim: ${label}`}
    >
      <title>{label}</title>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="2"
        fill="#fecaca"
        fillOpacity=".55"
        stroke="#dc2626"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={centerX}
        cy={centerY}
        r={markerRadius}
        fill="#dc2626"
        stroke="#fff"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={centerX}
        cy={centerY}
        r={markerRadius * 0.34}
        fill="#fff"
      />
    </g>
  );
}

export default function WarehouseFloorPlan({
  locations,
  activeTab,
  occupancy,
  onSelectRow,
  onLocationsChanged,
  targetLocation,
  startAtLocation = false,
}) {
  const [document, setDocument] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [editing, setEditing] = useState(false);
  const [mapLocations, setMapLocations] = useState([]);
  const [isViewZoomed, setIsViewZoomed] = useState(startAtLocation);
  const [viewScale, setViewScale] = useState(1);
  const [isViewDragging, setIsViewDragging] = useState(false);
  const viewScrollRef = useRef(null);
  const viewSvgRef = useRef(null);
  const zoomAnchorRef = useRef(null);
  const viewDragRef = useRef(null);
  const suppressViewClickRef = useRef(false);
  const handleViewWheel = (event) => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }
    event.preventDefault();
    const container = viewScrollRef.current;
    if (!container) {
      return;
    }
    const svg = viewSvgRef.current;
    if (!svg) {
      return;
    }
    const rect = svg.getBoundingClientRect();
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    const next = Math.min(4, Math.max(0.75, Number((viewScale * factor).toFixed(3))));
    if (next === viewScale) {
      return;
    }
    zoomAnchorRef.current = {
      x: event.clientX,
      y: event.clientY,
      ratioX: (event.clientX - rect.left) / rect.width,
      ratioY: (event.clientY - rect.top) / rect.height,
    };
    setViewScale(next);
  };
  useEffect(() => {
    const container = viewScrollRef.current;
    if (!container) {
      return undefined;
    }
    container.addEventListener('wheel', handleViewWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleViewWheel);
  }, [viewScale, loading, document?.revision]);
  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current,
      container = viewScrollRef.current,
      svg = viewSvgRef.current;
    if (!anchor || !container || !svg) {
      return;
    }
    const rect = svg.getBoundingClientRect();
    container.scrollLeft += rect.left + anchor.ratioX * rect.width - anchor.x;
    container.scrollTop += rect.top + anchor.ratioY * rect.height - anchor.y;
    zoomAnchorRef.current = null;
  }, [viewScale]);
  const handleViewPointerDown = (event) => {
    if (event.button !== 0) {
      return;
    }
    const container = viewScrollRef.current;
    if (!container) {
      return;
    }
    viewDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
      moved: false,
    };
    container.setPointerCapture?.(event.pointerId);
  };
  const handleViewPointerMove = (event) => {
    const drag = viewDragRef.current,
      container = viewScrollRef.current;
    if (!drag || !container || drag.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) {
      return;
    }
    drag.moved = true;
    suppressViewClickRef.current = true;
    setIsViewDragging(true);
    event.preventDefault();
    container.scrollLeft = drag.scrollLeft - dx;
    container.scrollTop = drag.scrollTop - dy;
  };
  const finishViewDrag = (event) => {
    const drag = viewDragRef.current,
      container = viewScrollRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    if (container?.hasPointerCapture?.(event.pointerId)) {
      container.releasePointerCapture(event.pointerId);
    }
    viewDragRef.current = null;
    setIsViewDragging(false);
    if (drag.moved) {
      setTimeout(() => {
        suppressViewClickRef.current = false;
      }, 0);
    }
  };
  const handleViewClickCapture = (event) => {
    if (!suppressViewClickRef.current) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [plan, options] = await Promise.all([
        warehouseFloorPlanService.get(),
        targetLocation ? warehouseLocationService.getOptions() : [],
      ]);
      setMapLocations(options);
      setDocument(plan);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải cấu hình mặt bằng.'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  const visibleLocations = targetLocation ? mapLocations : locations;
  const visibleOccupancy = targetLocation
    ? Object.fromEntries(
        mapLocations.map((loc) => [
          loc.locationId,
          loc.locationType === 'SPARE_PART' ? loc.boxCount : loc.instrumentCount,
        ]),
      )
    : occupancy;
  const current = document ? mergeFloorRows(document, visibleLocations) : null;
  const marker =
    current && targetLocation
      ? findFloorLocationBounds(current, visibleLocations, targetLocation)
      : null;
  let view = document && { x: 0, y: 0, width: document.width, height: document.height };
  if (marker) {
    if (isViewZoomed) {
      const width = Math.min(document.width, Math.max(420, marker.width + 80));
      const height = Math.min(document.height, Math.max(300, marker.height + 100));
      view = {
        x: marker.x + (marker.width - width) / 2,
        y: marker.y + (marker.height - height) / 2,
        width,
        height,
      };
    } else {
      view = { x: -12, y: -44, width: document.width + 24, height: document.height + 56 };
    }
  }
  return (
    <section className={`wfp-section${targetLocation ? ' wfp-focus-section' : ''}`}>
      {!targetLocation && (
        <div className="wfp-section-header">
          <div>
            <span className="wfp-eyebrow">MẶT BẰNG THỰC TẾ</span>
            <h2>Sơ đồ bố trí kho</h2>
            <p>Phòng, cửa, lối đi và các khu vực lưu trữ.</p>
          </div>
          <div>
            <button
              type="button"
              className="wfp-primary"
              disabled={loading || !!error}
              onClick={() => setEditing(true)}
            >
              <Settings2 size={17} />Cấu hình mặt bằng</button>
          </div>
        </div>
      )}
      {error ? (
        <p
          className="wfp-error"
          role="alert"
        >
          {error} <button
            type="button"
            onClick={load}
          >Thử lại</button>
        </p>
      ) : loading ? (
        <p
          className="wfp-empty"
          role="status"
        >Đang tải mặt bằng…</p>
      ) : (
        <>
          {!document.revision ? (
            <div className="wfp-empty">
              <Pentagon size={28} />
              <h3>Chưa cấu hình mặt bằng kho</h3>
              {!targetLocation && (
                <>
                  <p>Mở cấu hình để vẽ đường chia, gắn tag và bố trí dãy theo kho thực tế.</p>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                  >Mở khung vẽ trắng</button>
                </>
              )}
            </div>
          ) : (
            <>
              {targetLocation ? (
                <div className="wfp-focus-controls">
                  {marker ? (
                    <button
                      type="button"
                      aria-controls="wfp-saved-view"
                      onClick={() => {
                        setViewScale(1);
                        setIsViewZoomed((value) => !value);
                      }}
                    >
                      {isViewZoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />} {isViewZoomed ? 'Xem toàn bộ kho' : 'Về vị trí đã ghim'}
                    </button>
                  ) : (
                    <p role="status">Vị trí này chưa có trên sơ đồ kho đã lưu.</p>
                  )}
                </div>
              ) : (
                <div className="wfp-mobile-view-controls">
                  <button
                    type="button"
                    aria-pressed={isViewZoomed}
                    aria-controls="wfp-saved-view"
                    onClick={() => {
                      setViewScale(1);
                      setIsViewZoomed((value) => !value);
                    }}
                  >
                    {isViewZoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />} {isViewZoomed ? 'Vừa màn hình' : 'Phóng to sơ đồ'}
                  </button>
                  {isViewZoomed && <span>Vuốt trong sơ đồ để xem các khu vực.</span>}
                </div>
              )}
              <div
                ref={viewScrollRef}
                id="wfp-saved-view"
                className={`wfp-view-scroll${!targetLocation && isViewZoomed ? ' is-zoomed' : ''}${isViewDragging ? ' is-dragging' : ''}`}
                onPointerDown={handleViewPointerDown}
                onPointerMove={handleViewPointerMove}
                onPointerUp={finishViewDrag}
                onPointerCancel={finishViewDrag}
                onClickCapture={handleViewClickCapture}
                title="Lăn chuột để cuộn; giữ Ctrl và lăn để thu phóng; kéo để di chuyển sơ đồ"
              >
                <svg
                  ref={viewSvgRef}
                  className="wfp-view"
                  viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
                  style={{
                    aspectRatio: `${view.width}/${view.height}`,
                    width: `${viewScale * 100}%`,
                    ...(viewScale > 1 ? { maxHeight: 'none' } : {}),
                  }}
                  role="group"
                  aria-label="Mặt bằng kho đã lưu"
                >
                  <defs>
                    <pattern
                      id="wfp-view-grid"
                      width={current.gridSize}
                      height={current.gridSize}
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d={`M ${current.gridSize} 0 L 0 0 0 ${current.gridSize}`}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth=".7"
                      />
                    </pattern>
                  </defs>
                  <rect
                    width={current.width}
                    height={current.height}
                    fill="white"
                  />
                  {current.showGrid && (
                    <rect
                      width={current.width}
                      height={current.height}
                      fill="url(#wfp-view-grid)"
                      pointerEvents="none"
                    />
                  )}
                  <Drawing
                    document={current}
                    activeTab={activeTab}
                    locations={visibleLocations}
                    occupancy={visibleOccupancy}
                    onPick={onSelectRow}
                  />
                  {marker && (
                    <FloorLocationPin
                      bounds={marker}
                      label={targetLocation.label}
                    />
                  )}
                </svg>
              </div>
              <div className="wfp-legend">
                {Object.entries(FLOOR_CATEGORIES).map(([key, c]) => (
                  <span key={key}>
                    <i style={{ background: c.color }} />
                    {c.label}
                  </span>
                ))}
                <span>
                  <i style={{ background: '#22c55e' }} />Ô trống</span>
                <span>
                  <i style={{ background: '#6d28d9' }} />Ô đang có đàn</span>
                <span>
                  <i style={{ background: '#f59e0b' }} />Ô giữ chỗ</span>
                {targetLocation ? (
                  marker && (
                    <span>
                      <i style={{ background: '#dc2626' }} />Vị trí đang tìm</span>
                  )
                ) : (
                  <span>Chọn dãy để xem vị trí lưu kho.</span>
                )}
              </div>
            </>
          )}
        </>
      )}
      {editing && (
        <WarehouseFloorPlanEditor
          document={document || blankFloorPlan()}
          locations={locations}
          occupancy={occupancy}
          onClose={() => setEditing(false)}
          onSave={async (draft) => {
            const saved = await warehouseFloorPlanService.save(draft);
            setDocument(saved);
            setEditing(false);
            await onLocationsChanged();
          }}
        />
      )}
    </section>
  );
}
