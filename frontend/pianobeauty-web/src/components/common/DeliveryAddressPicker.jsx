import { useEffect, useId, useRef, useState } from 'react';
import { Check, ExternalLink, MapPin, Search, X } from 'lucide-react';
import addressService from '../../api/addressService';
import { apiErrorMessage } from '../../api/apiError';
import {
  hasDeliveryCoordinates as validPoint,
  composeDeliveryAddress,
  getDeliveryMapUrl,
} from '../../utils/deliveryAddress';
import 'leaflet/dist/leaflet.css';
import './DeliveryAddressPicker.css';

const DEFAULT_CENTER = [10.7769, 106.7009];
const ADDRESS_SEARCH_DELAY_MS = 220;
const REVERSE_GEOCODING_TIMEOUT_MS = 10000;
const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
const cancelled = (error) => error?.code === 'ERR_CANCELED' || error?.name === 'AbortError';

function AddressMapDialog({ address, location, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const libraryRef = useRef(null);
  const requestRef = useRef(null);
  const generation = useRef(0);
  const pickRef = useRef(null);
  const [point, setPoint] = useState(validPoint(location) ? location : null);
  const [draftAddress, setDraftAddress] = useState(
    validPoint(location) ? location.geocodedAddress || address : address,
  );
  const [addressDetails, setAddressDetails] = useState(location?.addressDetails || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [basemapUnavailable, setBasemapUnavailable] = useState(false);
  const id = useId();

  const placeMarker = (next) => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([next.latitude, next.longitude]);
    } else {
      const L = libraryRef.current;
      markerRef.current = L.marker([next.latitude, next.longitude], {
        draggable: true,
        autoPan: true,
        title: 'Ghim giao hàng, có thể kéo để đổi vị trí',
        icon: L.divIcon({
          className: 'delivery-map-pin',
          html: '<span></span>',
          iconSize: [28, 38],
          iconAnchor: [14, 38],
        }),
      })
        .addTo(map)
        .on('dragend', (event) => pickRef.current(event.target.getLatLng()));
    }
  };

  pickRef.current = async ({ lat, lng }) => {
    const wrapped = mapRef.current.wrapLatLng({ lat, lng });
    const next = {
      latitude: Number(wrapped.lat.toFixed(6)),
      longitude: Number(wrapped.lng.toFixed(6)),
    };
    if (!validPoint(next)) {
      return;
    }
    const current = ++generation.current;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REVERSE_GEOCODING_TIMEOUT_MS);
    // Keep the address already entered. Reverse geocoding is a convenience
    // and must not block saving a valid manually entered delivery address.
    setPoint(next);
    setError('');
    setBusy(true);
    placeMarker(next);
    try {
      const result = await addressService.reverse(next.latitude, next.longitude, controller.signal);
      if (current === generation.current) {
        setDraftAddress(result.label);
      }
    } catch (cause) {
      if (current === generation.current && (timedOut || !cancelled(cause))) {
        setError(
          'Dịch vụ tìm địa chỉ chưa phản hồi. Hãy nhập địa chỉ ở ô phía trên; tọa độ ghim vẫn được giữ để xác nhận.',
        );
      }
    } finally {
      window.clearTimeout(timeout);
      if (current === generation.current) {
        setBusy(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    let removeVectorBasemap;
    let rasterAdded = false;
    let rasterTimer;
    dialogRef.current.showModal();
    (async () => {
      try {
        const module = await import('leaflet');
        if (!active) {
          return;
        }
        const L = module.default || module;
        libraryRef.current = L;
        const initial = validPoint(location)
          ? [location.latitude, location.longitude]
          : DEFAULT_CENTER;
        const map = L.map(canvasRef.current, { scrollWheelZoom: false }).setView(
          initial,
          validPoint(location) ? 17 : 12,
        );
        mapRef.current = map;
        map.on('click', (event) => pickRef.current(event.latlng));
        if (validPoint(location)) {
          placeMarker(location);
        }
        setReady(true);

        const addRasterBasemap = () => {
          if (!active || rasterAdded) {
            return;
          }
          rasterAdded = true;
          removeVectorBasemap?.();
          removeVectorBasemap = undefined;
          const layer = L.tileLayer(import.meta.env.VITE_MAP_TILE_URL || OSM_TILE_URL, {
            maxZoom: 19,
            attribution: import.meta.env.VITE_MAP_ATTRIBUTION || OSM_ATTRIBUTION,
          });
          let loaded = false;
          layer.on('loading', () => {
            loaded = false;
            clearTimeout(rasterTimer);
            rasterTimer = setTimeout(() => {
              if (!loaded) {
                setBasemapUnavailable(true);
              }
            }, 8000);
          });
          layer.on('tileload', () => {
            loaded = true;
            setBasemapUnavailable(false);
          });
          layer.on('load', () => {
            clearTimeout(rasterTimer);
            setBasemapUnavailable(!loaded);
          });
          layer.addTo(map);
        };

        if (import.meta.env.VITE_MAP_TILE_URL) {
          addRasterBasemap();
        } else {
          try {
            const { addVectorBasemap } = await import('./deliveryMapBasemap');
            if (active) {
              // Defer removal until MapLibre finishes dispatching its event.
              removeVectorBasemap = addVectorBasemap(map, () => queueMicrotask(addRasterBasemap));
            }
          } catch {
            addRasterBasemap();
          }
        }
      } catch {
        if (active) {
          setError('Không thể mở bản đồ. Hãy đóng cửa sổ và nhập địa chỉ trực tiếp.');
        }
      }
    })();
    return () => {
      active = false;
      generation.current++;
      requestRef.current?.abort();
      clearTimeout(rasterTimer);
      removeVectorBasemap?.();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  const mapUrl = getDeliveryMapUrl(point);

  return (
    <dialog
      ref={dialogRef}
      className="delivery-map-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="delivery-map-header">
        <h3 id={`${id}-title`}>Chọn vị trí giao hàng</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bản đồ"
        >
          <X size={20} />
        </button>
      </header>
      <div className="delivery-map-body">
        <p>
          Kéo ghim đến cổng nhà, lối vào hoặc điểm nhận hàng thực tế, sau đó kiểm tra địa chỉ bên
          dưới.
        </p>
        <label htmlFor={`${id}-address`}>Số nhà, đường và địa chỉ gần ghim</label>
        <AddressAutocomplete
          id={`${id}-address`}
          value={draftAddress}
          placeholder="Nhập địa chỉ và chọn một gợi ý để đặt ghim"
          onChange={(value) => {
            generation.current++;
            requestRef.current?.abort();
            setBusy(false);
            setDraftAddress(value);
          }}
          onSelect={(item) => {
            generation.current++;
            requestRef.current?.abort();
            setBusy(false);
            setError('');
            setPoint(item);
            setDraftAddress(item.label);
            placeMarker(item);
            mapRef.current?.setView([item.latitude, item.longitude], 17);
          }}
          disabled={!ready}
        />
        <div
          ref={canvasRef}
          className="delivery-map-canvas"
          role="region"
          aria-label="Bản đồ chọn vị trí giao hàng"
        />
        {basemapUnavailable && (
          <div className="delivery-map-unavailable">
            <p role="status">Không tải được nền bản đồ. {mapUrl
                ? 'Bạn vẫn có thể xác nhận tọa độ đã chọn.'
                : 'Hãy chọn một địa chỉ gợi ý để đặt ghim.'}
            </p>
            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={14} />
                Mở tọa độ trên Google Maps
              </a>
            )}
          </div>
        )}
        <button
          type="button"
          className="delivery-map-center"
          disabled={!ready}
          onClick={() => pickRef.current(mapRef.current.getCenter())}
        >
          <MapPin size={16} />
          Chọn tâm bản đồ
        </button>
        {point && (
          <small className="delivery-map-coordinates">
            Tọa độ: {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
          </small>
        )}
        {busy && <p role="status">Đang tìm địa chỉ…</p>}
        {error && (
          <p
            className="delivery-address-error"
            role="status"
          >
            {error}
          </p>
        )}
        <label htmlFor={`${id}-details`}>Căn hộ, tầng, ngõ hoặc hướng dẫn giao hàng</label>
        <textarea
          id={`${id}-details`}
          rows={2}
          maxLength={1000}
          value={addressDetails}
          onChange={(event) => setAddressDetails(event.target.value)}
          placeholder="Ví dụ: Căn hộ A1203, tầng 12, nhận tại sảnh B…"
        />
      </div>
      <footer className="delivery-map-footer">
        <button
          type="button"
          onClick={onClose}
        >
          Hủy
        </button>
        <button
          type="button"
          className="primary"
          disabled={!ready || !validPoint(point) || !draftAddress.trim()}
          onClick={() =>
            onConfirm({
              address: composeDeliveryAddress(draftAddress, addressDetails),
              latitude: point.latitude,
              longitude: point.longitude,
              geocodedAddress: draftAddress.trim(),
              addressDetails: addressDetails.trim() || null,
            })
          }
        >
          Xác nhận địa chỉ
        </button>
      </footer>
    </dialog>
  );
}

function AddressAutocomplete({
  id,
  value,
  onChange,
  onSelect,
  disabled = false,
  inputRef,
  required = false,
  maxLength = 1000,
  placeholder,
}) {
  const listRef = useRef(null);
  const composing = useRef(false);
  const [focused, setFocused] = useState(false);
  const [searchText, setSearchText] = useState(null);
  const [searchResult, setSearchResult] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const text = focused && !disabled && searchText === value ? searchText.trim() : '';
  const query = text.length >= 3 && text.length <= 200 ? text : '';
  const result = query && searchResult?.query === query ? searchResult : null;
  const suggestions = result?.items ?? [];
  const busy = Boolean(query && !result);

  useEffect(() => {
    if (!query) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await addressService.search(query, controller.signal);
        if (!controller.signal.aborted) {
          setSearchResult({ query, items });
          setActiveIndex(items.length ? 0 : -1);
        }
      } catch (cause) {
        if (!controller.signal.aborted && !cancelled(cause)) {
          const error = apiErrorMessage(
            cause,
            'Chưa lấy được gợi ý. Bạn vẫn có thể nhập địa chỉ thủ công.',
          );
          setSearchResult({ query, error });
        }
      }
    }, ADDRESS_SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const list = listRef.current,
      option = list?.children[activeIndex];
    if (!option) {
      return;
    }
    const parent = list.getBoundingClientRect(),
      rect = option.getBoundingClientRect();
    if (rect.top < parent.top) {
      list.scrollTop += rect.top - parent.top;
    } else if (rect.bottom > parent.bottom) {
      list.scrollTop += rect.bottom - parent.bottom;
    }
  }, [activeIndex, result]);

  const updateInput = (nextValue) => {
    if (nextValue.trim() !== searchText?.trim()) {
      setSearchResult(null);
      setActiveIndex(-1);
    }
    setFocused(true);
    setSearchText(nextValue);
    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  const choose = (item) => {
    setSearchText(null);
    setFocused(false);
    onSelect(item);
  };

  return (
    <div
      className="delivery-address-autocomplete"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <div className="delivery-address-search">
        <MapPin
          size={16}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          required={required}
          maxLength={maxLength}
          autoComplete="off"
          value={value}
          disabled={disabled}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={suggestions.length > 0}
          aria-controls={suggestions.length ? `${id}-suggestions` : undefined}
          aria-activedescendant={
            activeIndex >= 0 && suggestions.length ? `${id}-option-${activeIndex}` : undefined
          }
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onChange={(event) => updateInput(event.currentTarget.value)}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            updateInput(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) {
              return;
            }
            if (event.key === 'Enter') {
              event.preventDefault();
            }
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              setSearchText(null);
              return;
            }
            if (!suggestions.length) {
              return;
            }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const direction = event.key === 'ArrowDown' ? 1 : -1;
              setActiveIndex(
                (index) => (index + direction + suggestions.length) % suggestions.length,
              );
            }
            if (event.key === 'Enter' && suggestions[activeIndex]) {
              choose(suggestions[activeIndex]);
            }
          }}
        />
      </div>
      {busy && <small role="status">Đang tìm địa chỉ…</small>}
      {result?.error && (
        <small
          className="delivery-address-error"
          role="status"
        >
          {result.error}
        </small>
      )}
      {result?.items?.length === 0 && (
        <small role="status">
          Không tìm thấy địa chỉ phù hợp. Hãy thêm phường/xã, tỉnh/thành phố hoặc chọn trên bản đồ.
        </small>
      )}
      {suggestions.length > 0 && (
        <div
          id={`${id}-suggestions`}
          ref={listRef}
          className="delivery-address-suggestions"
          role="listbox"
          aria-label="Địa chỉ gợi ý"
        >
          {suggestions.map((item, index) => (
            <button
              key={item.id}
              id={`${id}-option-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
              onPointerMove={(event) => {
                if (event.pointerType === 'mouse') {
                  setActiveIndex(index);
                }
              }}
            >
              <Search
                size={15}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DeliveryAddressPicker({ value, location, onChange, disabled = false }) {
  const id = useId();
  const inputRef = useRef(null);
  const [mapDraft, setMapDraft] = useState(null);

  return (
    <div className="handover-field-label handover-field-wide delivery-address-picker">
      <label htmlFor={`${id}-address`}>
        Địa chỉ giao hàng <b>*</b>
      </label>
      <div className="delivery-address-entry">
        <AddressAutocomplete
          id={`${id}-address`}
          inputRef={inputRef}
          value={value}
          required
          maxLength={2002}
          disabled={disabled}
          placeholder="Nhập số nhà, tên đường, phường/xã…"
          onChange={(address) =>
            onChange({
              address,
              latitude: null,
              longitude: null,
              geocodedAddress: null,
              addressDetails: null,
            })
          }
          onSelect={(item) =>
            setMapDraft({
              address: item.label,
              location: {
                latitude: item.latitude,
                longitude: item.longitude,
                geocodedAddress: item.label,
              },
            })
          }
        />
        <button
          type="button"
          className="delivery-address-map-button"
          disabled={disabled}
          title={validPoint(location) ? 'Chỉnh ghim và chi tiết' : 'Chọn trên bản đồ'}
          aria-label={
            validPoint(location) ? 'Chỉnh ghim và chi tiết trên bản đồ' : 'Chọn địa chỉ trên bản đồ'
          }
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setMapDraft({ address: value, location })}
        >
          <MapPin size={18} />
        </button>
      </div>
      {validPoint(location) && (
        <div className="delivery-address-tools">
          <span>
            <Check size={14} />
            Đã xác nhận vị trí
          </span>
          <a
            href={getDeliveryMapUrl(location)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={14} />
            Mở vị trí trên bản đồ
          </a>
        </div>
      )}
      {mapDraft && (
        <AddressMapDialog
          address={mapDraft.address}
          location={mapDraft.location}
          onClose={() => {
            setMapDraft(null);
            inputRef.current?.focus();
          }}
          onConfirm={(result) => {
            onChange(result);
            setMapDraft(null);
            inputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
