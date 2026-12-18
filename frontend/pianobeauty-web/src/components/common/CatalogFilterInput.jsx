import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';

const normalize = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .trim()
    .toLocaleLowerCase('vi-VN');

// Typing searches existing choices; only selecting a suggestion commits its ID.
export default function CatalogFilterInput({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  variant = 'filter',
  id,
  required = false,
}) {
  const listId = useId();
  const inputRef = useRef(null);
  const optionRefs = useRef([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [popupStyle, setPopupStyle] = useState(null);
  const isForm = variant === 'form';
  const selected = options.find((option) => String(option.value) === String(value));
  const normalizedQuery = normalize(query);
  const matches = options.filter((option) => {
    if (!option.searchText) {
      return normalize(option.label).includes(normalizedQuery);
    }
    const searchable = normalize(`${option.label} ${option.searchText}`);
    return normalizedQuery.split(/\s+/).every((word) => searchable.includes(word));
  });

  useLayoutEffect(() => {
    if (!open || !isForm || disabled) {
      return undefined;
    }
    // Form dialogs scroll and clip their contents. Anchor the suggestions to
    // the input in a portal so every database choice remains reachable.
    const positionPopup = () => {
      const rect = inputRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const showAbove = below < Math.min(160, matches.length * 40 + 12) && above > below;
      const width = Math.min(rect.width, window.innerWidth - 24);
      setPopupStyle({
        position: 'fixed',
        zIndex: 1100,
        width,
        minWidth: 0,
        maxWidth: window.innerWidth - 24,
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        right: 'auto',
        top: showAbove ? 'auto' : rect.bottom + 6,
        bottom: showAbove ? window.innerHeight - rect.top + 6 : 'auto',
        maxHeight: Math.max(48, Math.min(248, showAbove ? above : below)),
      });
    };
    positionPopup();
    window.addEventListener('resize', positionPopup);
    window.addEventListener('scroll', positionPopup, true);
    return () => {
      window.removeEventListener('resize', positionPopup);
      window.removeEventListener('scroll', positionPopup, true);
    };
  }, [open, isForm, disabled, matches.length]);

  useEffect(() => {
    const option = open && optionRefs.current[highlight];
    const list = option?.parentElement;
    if (!list) {
      return;
    }
    const optionRect = option.getBoundingClientRect();
    const listRect = list.getBoundingClientRect();
    if (optionRect.top < listRect.top) {
      list.scrollTop += optionRect.top - listRect.top;
    } else if (optionRect.bottom > listRect.bottom) {
      list.scrollTop += optionRect.bottom - listRect.bottom;
    }
  }, [highlight, open, query]);

  const showOptions = () => {
    setQuery('');
    setHighlight(0);
    setOpen(true);
  };
  const select = (option) => {
    onChange(String(option.value));
    setOpen(false);
    setQuery('');
  };

  const suggestions = open && !disabled && (
    <div
      className="md-filter-options"
      style={isForm ? popupStyle : undefined}
      id={listId}
      role="listbox"
      aria-label={`Gợi ý ${label}`}
    >
      {matches.map((option, index) => (
        <button
          type="button"
          role="option"
          tabIndex={-1}
          key={option.value}
          id={`${listId}-${index}`}
          ref={(node) => {
            optionRefs.current[index] = node;
          }}
          aria-selected={String(option.value) === String(value)}
          className={`md-filter-option ${index === highlight ? 'is-highlighted' : ''}`}
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => setHighlight(index)}
          onClick={() => select(option)}
        >
          <span>{option.label}</span>
          {String(option.value) === String(value) && (
            <Check
              size={15}
              aria-hidden="true"
            />
          )}
        </button>
      ))}
      {!matches.length && (
        <p
          className="md-filter-no-results"
          role="status"
        >
          Không có gợi ý phù hợp.
        </p>
      )}
    </div>
  );

  return (
    <div
      className={`md-filter-autocomplete ${isForm ? 'md-catalog-form' : ''} ${value ? 'has-selection' : ''}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <div className="md-filter-input-wrap">
        <input
          ref={inputRef}
          id={id}
          className={`${isForm ? 'md-form-select' : 'md-select'} md-filter-input`}
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-required={required || undefined}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && matches[highlight] ? `${listId}-${highlight}` : undefined}
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={open ? query : value ? selected?.label || '' : ''}
          onFocus={showOptions}
          onClick={() => {
            if (!open) {
              showOptions();
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlight(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (!open) {
                showOptions();
                return;
              }
              if (matches.length) {
                setHighlight(
                  (index) =>
                    (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) %
                    matches.length,
                );
              }
            } else if (event.key === 'Enter' && open) {
              event.preventDefault();
              if (matches[highlight]) {
                select(matches[highlight]);
              }
            } else if (event.key === 'Escape' && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
        />
        {value && (
          <button
            type="button"
            className="md-filter-clear"
            aria-label={`${isForm ? 'Xóa lựa chọn' : 'Xóa lọc'} ${label}`}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onChange('');
              setQuery('');
              setHighlight(0);
              setOpen(false);
              inputRef.current?.focus();
            }}
          >
            <X
              size={14}
              aria-hidden="true"
            />
          </button>
        )}
        <button
          type="button"
          className="md-filter-toggle"
          aria-label={`${open ? 'Đóng' : 'Mở'} gợi ý ${label}`}
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) {
              setOpen(false);
            } else {
              inputRef.current?.focus();
              showOptions();
            }
          }}
        >
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </button>
      </div>
      {isForm ? popupStyle && createPortal(suggestions, document.body) : suggestions}
    </div>
  );
}
