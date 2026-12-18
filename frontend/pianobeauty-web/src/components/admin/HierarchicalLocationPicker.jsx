import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { isEmptyInstrumentLocation, pianoMechanism } from '../../utils/storageLocations';
import { floorCategory, openFloorZoneName } from '../../utils/warehouseFloorPlan';

const getLocationZoneInfo = (loc) => {
  const mechanism = floorCategory(loc);
  if (mechanism === 'ACOUSTIC') {
    return { key: 'PIANO_ACOUSTIC', label: loc.zone || 'Khu vực Đàn cơ', group: 'PIANO' };
  }
  if (mechanism === 'ELECTRIC') {
    return { key: 'PIANO_ELECTRIC', label: loc.zone || 'Khu vực Đàn điện', group: 'PIANO' };
  }
  if (mechanism === 'ACCESSORY') {
    return { key: 'ACCESSORY', label: loc.zone || 'Khu vực Phụ kiện', group: 'ACCESSORY' };
  }
  if (mechanism === 'LIQUIDATION') {
    return { key: 'PIANO_LIQUIDATION', label: loc.zone || 'Khu vực Đàn thanh lý', group: 'PIANO' };
  }
  const z = String(loc?.zone || '').toLowerCase();
  const d = String(loc?.description || '').toLowerCase();
  const c = String(loc?.locationCode || '').toUpperCase();
  const t = String(loc?.locationType || '').toUpperCase();

  if (
    z.includes('phụ kiện') ||
    z.includes('accessory') ||
    d.includes('phụ kiện') ||
    c.startsWith('PK') ||
    t === 'ACCESSORY'
  ) {
    return { key: 'ACCESSORY', label: 'Khu vực Phụ Kiện', group: 'ACCESSORY' };
  }
  if (
    z.includes('linh kiện') ||
    z.includes('spare') ||
    d.includes('linh kiện') ||
    c.startsWith('LK') ||
    t === 'SPARE_PART'
  ) {
    return { key: 'SPARE_PART', label: 'Khu vực Linh Kiện', group: 'SPARE_PART' };
  }
  if (z.includes('mới') || z.includes('new') || d.includes('đàn mới')) {
    return { key: 'PIANO_NEW', label: 'Khu vực Đàn Mới', group: 'PIANO' };
  }
  if (z.includes('cũ') || z.includes('used') || d.includes('đàn cũ')) {
    return { key: 'PIANO_USED', label: 'Khu vực Đàn Cũ', group: 'PIANO' };
  }
  if (z.includes('thanh lý') || z.includes('liquidation')) {
    return { key: 'PIANO_LIQUIDATION', label: 'Khu vực Đàn Thanh Lý', group: 'PIANO' };
  }
  return { key: 'PIANO_USED', label: loc?.zone || 'Khu vực Đàn Cũ', group: 'PIANO' };
};

const formatAccessorySlotStock = (stock) => {
  if (!stock) {
    return 'Chưa có dữ liệu tồn kho';
  }
  if (!stock.quantity) {
    return 'Trống';
  }
  return `${stock.quantity.toLocaleString('vi-VN')} ${stock.name || 'phụ kiện'}`;
};

export default function HierarchicalLocationPicker({
  id,
  value,
  onChange,
  itemCategory = 'PIANO',
  itemName = '',
  availableLocations = [],
  disabledLocationIds = new Set(),
  disabled = false,
  isCompact = false,
  useWarehouseZones = false,
}) {
  const cat = String(itemCategory || 'PIANO').toUpperCase();
  const isAccessory = cat === 'ACCESSORY';
  const isSparePart = cat === 'SPARE_PART';
  const isPiano = !isAccessory && !isSparePart;
  const slotName = isSparePart ? 'kệ' : 'ô';
  const mechanism = cat === 'PIANO' ? pianoMechanism(itemName) : null;
  const requiredZoneKey = mechanism ? `PIANO_${mechanism}` : '';

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const popoverId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 340 });

  const getZoneKey = useCallback(
    (loc) =>
      useWarehouseZones ? loc.zone?.trim() || 'Chưa phân khu' : getLocationZoneInfo(loc).key,
    [useWarehouseZones],
  );

  const candidateLocations = useMemo(() => {
    if (!Array.isArray(availableLocations)) {
      return [];
    }
    if (useWarehouseZones) {
      return availableLocations;
    }
    return availableLocations.filter((l) => {
      if (
        isPiano &&
        (!isEmptyInstrumentLocation(l) || disabledLocationIds.has(Number(l.locationId)))
      ) {
        return false;
      }
      const info = getLocationZoneInfo(l);
      if (isAccessory) {
        return l.isActive !== false && info.key === 'ACCESSORY';
      }
      if (requiredZoneKey) {
        return info.key === requiredZoneKey;
      }
      return ['PIANO_ACOUSTIC', 'PIANO_ELECTRIC', 'PIANO_NEW', 'PIANO_USED'].includes(info.key);
    });
  }, [
    availableLocations,
    isAccessory,
    isPiano,
    disabledLocationIds,
    requiredZoneKey,
    useWarehouseZones,
  ]);

  const zoneOptions = useMemo(() => {
    if (useWarehouseZones) {
      return [...new Set(candidateLocations.map(getZoneKey))]
        .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }))
        .map((zone) => ({ id: zone, label: zone }));
    }
    const pianoZones = [
      { id: 'PIANO_ACOUSTIC', label: 'Khu vực Đàn cơ' },
      { id: 'PIANO_ELECTRIC', label: 'Khu vực Đàn điện' },
    ];
    if (requiredZoneKey) {
      return pianoZones.filter(({ id }) => id === requiredZoneKey);
    }
    return [
      ...pianoZones,
      ...['PIANO_NEW', 'PIANO_USED']
        .filter((key) => candidateLocations.some((l) => getLocationZoneInfo(l).key === key))
        .map((key) => ({
          id: key,
          label:
            key === 'PIANO_NEW'
              ? 'Vị trí cũ — Mới (chưa phân loại)'
              : 'Vị trí cũ — Cũ (chưa phân loại)',
        })),
    ];
  }, [candidateLocations, requiredZoneKey, getZoneKey, useWarehouseZones]);

  const currentLocation = useMemo(() => {
    if (!value) {
      return null;
    }
    return availableLocations.find((l) => Number(l.locationId) === Number(value)) || null;
  }, [availableLocations, value]);

  const currentZoneKey = currentLocation ? getZoneKey(currentLocation) : '';
  const accessoryLocationsByZone = new Map();
  if (isAccessory) {
    for (const location of candidateLocations) {
      const zone = openFloorZoneName(location, 'ACCESSORY');
      if (!accessoryLocationsByZone.has(zone)) {
        accessoryLocationsByZone.set(zone, []);
      }
      accessoryLocationsByZone.get(zone).push(location);
    }
  }
  const initialZoneKey = requiredZoneKey || currentZoneKey || zoneOptions[0]?.id || '';

  const [userZoneKey, setUserZoneKey] = useState('');
  const [userAisle, setUserAisle] = useState('');

  const activeZoneKey = useMemo(() => {
    if (userZoneKey && zoneOptions.some((z) => z.id === userZoneKey)) {
      return userZoneKey;
    }
    return initialZoneKey;
  }, [userZoneKey, zoneOptions, initialZoneKey]);

  const locationsInActiveZone = useMemo(() => {
    return candidateLocations.filter((l) => getZoneKey(l) === activeZoneKey);
  }, [candidateLocations, activeZoneKey, getZoneKey]);

  const aisleOptions = useMemo(() => {
    const aisles = [...new Set(locationsInActiveZone.map((l) => l.aisle || 'Dãy chung'))];
    return aisles.sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [locationsInActiveZone]);

  const getAisleSlotStats = useCallback(
    (aisleName, locsList = locationsInActiveZone) => {
      const cells = locsList.filter((l) => (l.aisle || 'Dãy chung') === aisleName);
      const total = cells.length;
      if (isSparePart) {
        return { total, available: total, isFull: false };
      }
      const available = cells.filter((loc) => {
        const isCurrent = Number(value) === Number(loc.locationId);
        const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
        const isOccupiedInSession = disabledLocationIds.has(Number(loc.locationId));
        return isCurrent || (!isOccupiedInDb && !isOccupiedInSession);
      }).length;
      return { total, available, isFull: total > 0 && available === 0 };
    },
    [locationsInActiveZone, isSparePart, value, disabledLocationIds],
  );

  const findFirstAisleWithAvailableSlots = useCallback(
    (aisleList, locsList = locationsInActiveZone) => {
      if (!aisleList || aisleList.length === 0) {
        return '';
      }
      for (const a of aisleList) {
        const stats = getAisleSlotStats(a, locsList);
        if (!stats.isFull) {
          return a;
        }
      }
      return aisleList[0] || '';
    },
    [getAisleSlotStats, locationsInActiveZone],
  );

  const activeAisle = useMemo(() => {
    if (userAisle && aisleOptions.includes(userAisle)) {
      return userAisle;
    }
    if (currentLocation && currentZoneKey === activeZoneKey) {
      const a = currentLocation.aisle || 'Dãy chung';
      if (aisleOptions.includes(a)) {
        return a;
      }
    }
    return findFirstAisleWithAvailableSlots(aisleOptions, locationsInActiveZone);
  }, [
    userAisle,
    currentLocation,
    currentZoneKey,
    activeZoneKey,
    aisleOptions,
    locationsInActiveZone,
    findFirstAisleWithAvailableSlots,
  ]);

  const currentAisleStats = getAisleSlotStats(activeAisle);
  const nextAvailableAisle = useMemo(() => {
    if (!currentAisleStats.isFull) {
      return null;
    }
    return aisleOptions.find((a) => a !== activeAisle && !getAisleSlotStats(a).isFull) || null;
  }, [currentAisleStats, aisleOptions, activeAisle, getAisleSlotStats]);

  const cellLocations = useMemo(() => {
    if (!activeAisle) {
      return [];
    }
    return locationsInActiveZone.filter((l) => (l.aisle || 'Dãy chung') === activeAisle);
  }, [locationsInActiveZone, activeAisle]);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) {
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(340, window.innerWidth - 2 * margin);
    const height = Math.min(
      popoverRef.current?.offsetHeight || 360,
      window.innerHeight - 2 * margin,
    );
    const below = rect.bottom + 6;
    const above = rect.top - height - 6;
    const preferredTop =
      below + height > window.innerHeight - margin && above >= margin ? above : below;
    const top = Math.max(margin, Math.min(preferredTop, window.innerHeight - height - margin));
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    setCoords({ top, left, width });
  }, []);

  const closePopover = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    updateCoords();
    popoverRef.current?.focus({ preventScroll: true });

    const handleScrollOrResize = () => updateCoords();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePopover();
      }
    };
    const resizeObserver = new ResizeObserver(updateCoords);
    if (popoverRef.current) {
      resizeObserver.observe(popoverRef.current);
    }

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, updateCoords, closePopover]);

  const handleToggleOpen = () => {
    if (isOpen) {
      closePopover();
      return;
    }

    // Initialize only when opening. An effect tied to aisle/location changes
    // would overwrite the zone that the user manually selects while open.
    setUserZoneKey(initialZoneKey);
    const locs = candidateLocations.filter((l) => getZoneKey(l) === initialZoneKey);
    const aisles = [...new Set(locs.map((l) => l.aisle || 'Dãy chung'))].sort((a, b) =>
      a.localeCompare(b, 'vi', { numeric: true }),
    );
    setUserAisle(
      currentLocation && currentZoneKey === initialZoneKey
        ? currentLocation.aisle || 'Dãy chung'
        : findFirstAisleWithAvailableSlots(aisles, locs),
    );
    setIsOpen(true);
  };

  const handleZoneChange = (newZoneKey) => {
    setUserZoneKey(newZoneKey);
    const locs = candidateLocations.filter((l) => getZoneKey(l) === newZoneKey);
    const aisles = [...new Set(locs.map((l) => l.aisle || 'Dãy chung'))].sort((a, b) =>
      a.localeCompare(b, 'vi', { numeric: true }),
    );
    // Tự động chuyển lần lượt sang Dãy còn ô trống
    const bestAisle = findFirstAisleWithAvailableSlots(aisles, locs);
    setUserAisle(bestAisle);
  };

  const handleAisleChange = (newAisle) => {
    setUserAisle(newAisle);
  };

  const handleCellSelect = (newLocId) => {
    onChange(newLocId ? Number(newLocId) : null);
    closePopover();
  };

  const isAssigned = Boolean(value && currentLocation);

  const getSlotLabel = (loc) => {
    if (loc.rack) {
      if (isSparePart) {
        return /^kệ(?:\s|$)/i.test(loc.rack) ? loc.rack : `Kệ ${loc.rack}`;
      }
      return String(loc.rack).toLowerCase().includes('ô') ? loc.rack : `Ô ${loc.rack}`;
    }
    if (useWarehouseZones) {
      return loc.locationName && loc.locationName !== loc.locationCode
        ? loc.locationName
        : isSparePart
          ? 'Kệ lưu kho'
          : 'Vị trí lưu kho';
    }
    return loc.locationName || loc.locationCode || 'Ô 01';
  };

  const displayPath = (() => {
    if (!currentLocation) {
      return '';
    }
    if (isAccessory) {
      return openFloorZoneName(currentLocation, 'ACCESSORY');
    }
    const info = getLocationZoneInfo(currentLocation);
    let shortZone = 'Đàn Cũ';
    if (info.key === 'PIANO_NEW') {
      shortZone = 'Đàn Mới';
    } else if (info.key === 'PIANO_ACOUSTIC') {
      shortZone = 'Đàn cơ';
    } else if (info.key === 'PIANO_ELECTRIC') {
      shortZone = 'Đàn điện';
    } else if (info.key === 'SPARE_PART') {
      shortZone = 'Linh Kiện';
    }

    const aisle = currentLocation.aisle || 'Dãy chung';
    const cell = getSlotLabel(currentLocation);

    return `${useWarehouseZones ? currentZoneKey : shortZone} › ${aisle} › ${cell}`;
  })();

  return (
    <div
      className="sbm-hierarchical-location-picker"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        width: '100%',
        gap: '4px',
        position: 'relative',
      }}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? popoverId : undefined}
        disabled={disabled}
        onClick={handleToggleOpen}
        className="sbm-input"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          width: '100%',
          height: isCompact ? '32px' : '42px',
          minHeight: isCompact ? '32px' : '42px',
          padding: isCompact ? '4px 8px' : '0 14px',
          fontSize: '12px',
          fontWeight: isAssigned ? 600 : 400,
          borderRadius: isCompact ? '6px' : '10px',
          border: isAssigned ? '1px solid #86efac' : '1px solid #cbd5e1',
          background: isAssigned ? '#f0fdf4' : '#ffffff',
          color: isAssigned ? '#166534' : '#64748b',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.02)',
          boxSizing: 'border-box',
        }}
        title={isAssigned ? 'Nhấn để đổi vị trí khác' : 'Nhấn để chọn vị trí kho'}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {isAssigned ? (
            <>
              <span style={{ color: '#16a34a', fontSize: '12px', fontWeight: 700 }}>✓</span>
              <span style={{ fontWeight: 600, color: '#166534' }}>{displayPath}</span>
            </>
          ) : (
            <span style={{ color: '#94a3b8' }}>-- Chọn vị trí lưu kho --</span>
          )}
        </span>
        <ChevronDown
          size={14}
          style={{
            flexShrink: 0,
            color: '#64748b',
            opacity: 0.8,
            transform: isOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 99998,
                background: 'transparent',
              }}
              onClick={closePopover}
            />
            <div
              ref={popoverRef}
              id={popoverId}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${popoverId}-title`}
              tabIndex={-1}
              style={{
                position: 'fixed',
                top: coords.top,
                left: coords.left,
                width: `${coords.width}px`,
                maxHeight: 'min(430px, calc(100dvh - 24px))',
                boxSizing: 'border-box',
                zIndex: 99999,
                background: '#ffffff',
                borderRadius: '12px',
                boxShadow: '0 12px 36px rgba(0, 0, 0, 0.22), 0 3px 10px rgba(0, 0, 0, 0.08)',
                border: '1px solid #cbd5e1',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                fontFamily: 'inherit',
              }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key !== 'Tab') {
                  return;
                }
                const focusable = event.currentTarget.querySelectorAll(
                  'button:not(:disabled), select:not(:disabled)',
                );
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (
                  event.shiftKey &&
                  [first, event.currentTarget].includes(document.activeElement)
                ) {
                  event.preventDefault();
                  last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first?.focus();
                }
              }}
            >
              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  background: '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '13px' }}>📍</span>
                  <span
                    id={`${popoverId}-title`}
                    style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}
                  >
                    Chọn Vị Trí Lưu Kho
                  </span>
                  <span
                    style={{
                      fontSize: '10px',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: isAccessory ? '#faf5ff' : '#eff6ff',
                      color: isAccessory ? '#7e22ce' : '#1d4ed8',
                      border: `1px solid ${isAccessory ? '#e9d5ff' : '#bfdbfe'}`,
                      fontWeight: 600,
                    }}
                  >
                    {isAccessory ? 'Phụ kiện' : isSparePart ? 'Linh kiện' : 'Đàn Piano'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closePopover}
                  aria-label="Đóng chọn vị trí"
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '14px',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    lineHeight: 1,
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: '10px 12px', overflowY: 'auto', flex: 1, maxHeight: '340px' }}>
                {isAccessory ? (
                  <label
                    style={{
                      display: 'grid',
                      gap: '4px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#334155',
                    }}
                  >
                    Khu vực phụ kiện
                    <select
                      className="sbm-input"
                      value={isAssigned ? displayPath : ''}
                      onChange={(event) => {
                        const locations = accessoryLocationsByZone.get(event.target.value) || [];
                        const target =
                          locations.find((location) => !location.aisle) || locations[0];
                        if (target) {
                          handleCellSelect(target.locationId);
                        }
                      }}
                    >
                      <option value="">
                        {accessoryLocationsByZone.size
                          ? '-- Chọn khu vực --'
                          : 'Chưa có khu vực phụ kiện'}
                      </option>
                      {[...accessoryLocationsByZone].map(([zone, locations]) => {
                        const stock = locations.every((location) => location.accessoryStock)
                          ? {
                              quantity: locations.reduce(
                                (sum, location) => sum + location.accessoryStock.quantity,
                                0,
                              ),
                              name:
                                locations.length === 1
                                  ? locations[0].accessoryStock.name
                                  : 'phụ kiện',
                            }
                          : null;
                        return (
                          <option
                            key={zone}
                            value={zone}
                          >
                            {zone} — {formatAccessorySlotStock(stock)}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                ) : (
                  <>
                    {/* Step 1: Khu vực */}
                    <div style={{ marginBottom: '8px' }}>
                      <label
                        htmlFor={`${popoverId}-zone`}
                        style={{
                          display: 'block',
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#334155',
                          marginBottom: '3px',
                        }}
                      >
                        1. Khu Vực (Zone)
                      </label>
                      <select
                        id={`${popoverId}-zone`}
                        className="sbm-input"
                        style={{
                          width: '100%',
                          padding: '5px 8px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          fontWeight: 600,
                        }}
                        value={activeZoneKey}
                        onChange={(e) => handleZoneChange(e.target.value)}
                        disabled={zoneOptions.length <= 1}
                      >
                        {zoneOptions.map((z) => (
                          <option
                            key={z.id}
                            value={z.id}
                          >
                            {z.label}
                          </option>
                        ))}
                      </select>
                      {isPiano &&
                        (locationsInActiveZone.length === 0 ||
                          aisleOptions.every((aisle) => getAisleSlotStats(aisle).isFull)) && (
                          <p style={{ margin: '5px 0 0', fontSize: '11px', color: '#c2410c' }}>
                            Khu vực này không còn ô trống.
                            {zoneOptions.length > 1
                              ? ' Bạn có thể chọn khu vực khác thủ công.'
                              : ''}
                          </p>
                        )}
                    </div>

                    {/* Step 2: Dãy */}
                    <div style={{ marginBottom: '8px' }}>
                      <label
                        htmlFor={`${popoverId}-aisle`}
                        style={{
                          display: 'block',
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#334155',
                          marginBottom: '3px',
                        }}
                      >
                        2. Dãy (Aisle)
                      </label>
                      <select
                        id={`${popoverId}-aisle`}
                        className="sbm-input"
                        style={{
                          width: '100%',
                          padding: '5px 8px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          fontWeight: 500,
                        }}
                        value={activeAisle}
                        onChange={(e) => handleAisleChange(e.target.value)}
                        disabled={aisleOptions.length === 0}
                      >
                        {aisleOptions.length === 0 ? (
                          <option value="">-- Không có dãy --</option>
                        ) : (
                          aisleOptions.map((a) => {
                            const stats = getAisleSlotStats(a);
                            const suffix = isSparePart
                              ? ` — ${stats.total} kệ`
                              : stats.isFull
                                ? ' — (Hết ô trống)'
                                : ` — (Còn ${stats.available}/${stats.total} ô)`;
                            return (
                              <option
                                key={a}
                                value={a}
                              >
                                {a}
                                {suffix}
                              </option>
                            );
                          })
                        )}
                      </select>

                      {currentAisleStats.isFull && isPiano && (
                        <div
                          style={{
                            marginTop: '5px',
                            padding: '5px 8px',
                            background: '#fff7ed',
                            border: '1px solid #fed7aa',
                            borderRadius: '6px',
                            fontSize: '11px',
                            color: '#c2410c',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '6px',
                          }}
                        >
                          <span>⚠️ {activeAisle} đã hết ô trống.</span>
                          {nextAvailableAisle && (
                            <button
                              type="button"
                              style={{
                                background: '#ea580c',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '2px 7px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                              onClick={() => handleAisleChange(nextAvailableAisle)}
                            >
                              Chuyển sang {nextAvailableAisle} →
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Step 3: Ô */}
                    <div style={{ marginBottom: '4px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '3px',
                        }}
                      >
                        <label
                          htmlFor={`${popoverId}-slot`}
                          style={{ fontSize: '11px', fontWeight: 700, color: '#334155' }}
                        >
                          {isSparePart ? '3. Kệ lưu kho' : '3. Ô Lưu Kho (Rack / Slot)'}
                        </label>
                        <span
                          style={{
                            fontSize: '10.5px',
                            color: currentAisleStats.isFull && isPiano ? '#dc2626' : '#64748b',
                            fontWeight: currentAisleStats.isFull && isPiano ? 700 : 500,
                          }}
                        >
                          {cellLocations.length} {slotName}{' '}
                          {isPiano &&
                            (currentAisleStats.isFull
                              ? '(Đã kín)'
                              : `(Còn ${currentAisleStats.available} trống)`)}
                        </span>
                      </div>

                      <select
                        id={`${popoverId}-slot`}
                        className="sbm-input"
                        style={{
                          width: '100%',
                          padding: '5px 8px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          fontWeight: 600,
                          marginBottom: '6px',
                          borderColor: isAssigned ? '#86efac' : '#cbd5e1',
                        }}
                        value={value ? String(value) : ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v) {
                            handleCellSelect(v);
                          }
                        }}
                      >
                        <option value="">-- Chọn {slotName} lưu kho --</option>
                        {cellLocations.map((loc) => {
                          const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
                          const isOccupiedInSession = disabledLocationIds.has(
                            Number(loc.locationId),
                          );
                          const isCurrent = Number(value) === Number(loc.locationId);
                          const isDisabled =
                            !isCurrent && isPiano && (isOccupiedInDb || isOccupiedInSession);
                          const cellLabel = getSlotLabel(loc);
                          let suffix = '';
                          if (isCurrent) {
                            suffix = ' ✓ (Đang chọn)';
                          } else if (isPiano) {
                            if (isOccupiedInSession) {
                              suffix = ' (Đã chọn trong đợt)';
                            } else if (isOccupiedInDb) {
                              suffix = ` (${loc.instrumentCount} đàn đang có)`;
                            } else {
                              suffix = ' (Trống)';
                            }
                          }
                          return (
                            <option
                              key={loc.locationId}
                              value={loc.locationId}
                              disabled={isDisabled}
                            >
                              {cellLabel}
                              {suffix}
                            </option>
                          );
                        })}
                      </select>

                      {/* Quick 1-click slot tiles */}
                      {cellLocations.length === 0 ? (
                        <div
                          style={{
                            padding: '8px',
                            textAlign: 'center',
                            color: '#94a3b8',
                            fontSize: '11px',
                          }}
                        >
                          Không có {slotName} nào trong dãy này
                        </div>
                      ) : (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '4px',
                            maxHeight: '130px',
                            overflowY: 'auto',
                            padding: '2px',
                          }}
                        >
                          {cellLocations.map((loc) => {
                            const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
                            const isOccupiedInSession = disabledLocationIds.has(
                              Number(loc.locationId),
                            );
                            const isCurrent = Number(value) === Number(loc.locationId);
                            const isDisabled =
                              !isCurrent && isPiano && (isOccupiedInDb || isOccupiedInSession);
                            const cellLabel = getSlotLabel(loc);
                            let statusText = isPiano ? 'Trống' : '';
                            let statusColor = '#16a34a';
                            if (isCurrent) {
                              statusText = 'Đang chọn';
                              statusColor = '#166534';
                            } else if (isPiano && isOccupiedInSession) {
                              statusText = 'Đã chọn';
                              statusColor = '#dc2626';
                            } else if (isPiano && isOccupiedInDb) {
                              statusText = `${loc.instrumentCount} đàn`;
                              statusColor = '#ea580c';
                            }
                            return (
                              <button
                                key={loc.locationId}
                                type="button"
                                disabled={isDisabled}
                                onClick={() => {
                                  if (!isDisabled) {
                                    handleCellSelect(loc.locationId);
                                  }
                                }}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '5px 2px',
                                  borderRadius: '6px',
                                  border: isCurrent
                                    ? '1.5px solid #22c55e'
                                    : isDisabled
                                      ? '1px dashed #cbd5e1'
                                      : '1px solid #cbd5e1',
                                  background: isCurrent
                                    ? '#dcfce7'
                                    : isDisabled
                                      ? '#f8fafc'
                                      : '#ffffff',
                                  color: isCurrent ? '#15803d' : isDisabled ? '#94a3b8' : '#0f172a',
                                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                                  transition: 'all 0.15s ease',
                                  opacity: isDisabled ? 0.6 : 1,
                                }}
                                title={
                                  isDisabled ? `${cellLabel} (${statusText})` : `Chọn ${cellLabel}`
                                }
                              >
                                <span
                                  style={{ fontSize: '11px', fontWeight: isCurrent ? 700 : 600 }}
                                >
                                  {isCurrent && '✓ '}
                                  {cellLabel}
                                </span>
                                {statusText && (
                                  <span
                                    style={{ fontSize: '9px', color: statusColor, fontWeight: 500 }}
                                  >
                                    {statusText}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  background: '#f8fafc',
                  borderTop: '1px solid #e2e8f0',
                }}
              >
                {isAssigned ? (
                  <button
                    type="button"
                    onClick={() => handleCellSelect(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#dc2626',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '4px 6px',
                    }}
                  >
                    ✕ Hủy vị trí này
                  </button>
                ) : (
                  <span style={{ fontSize: '10.5px', color: '#64748b' }}>
                    Chọn {isAccessory ? 'khu vực' : `1 ${slotName}`} để lưu
                  </span>
                )}
                <button
                  type="button"
                  onClick={closePopover}
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    borderRadius: '5px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    cursor: 'pointer',
                    color: '#334155',
                  }}
                >
                  Đóng
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
