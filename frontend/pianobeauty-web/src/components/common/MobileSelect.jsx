import { useState, useEffect, useRef, useId } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import './MobileSelect.css';

export default function MobileSelect({
  value,
  onChange,
  options,
  label,
  id,
  disabled = false,
  triggerClassName = '',
  placeholder,
}) {
  const matchingIndex = options.findIndex((option) => option.value === value);
  const selectedIndex = matchingIndex < 0 && !placeholder ? 0 : matchingIndex;
  const displayLabel = options[selectedIndex]?.label || placeholder || '—';
  const initialActiveIndex = Math.max(0, selectedIndex);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(initialActiveIndex);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open || disabled) {
      return;
    }
    listRef.current?.focus();
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, disabled]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const list = listRef.current;
    const option = list?.children[activeIndex];
    if (!option) {
      return;
    }
    const listRect = list.getBoundingClientRect();
    const optionRect = option.getBoundingClientRect();
    if (optionRect.top < listRect.top) {
      list.scrollTop += optionRect.top - listRect.top;
    } else if (optionRect.bottom > listRect.bottom) {
      list.scrollTop += optionRect.bottom - listRect.bottom;
    }
  }, [activeIndex, open]);

  const choose = (index) => {
    const option = options[index];
    if (!option || option.disabled) {
      return;
    }
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const nextEnabledIndex = (start, direction) => {
    for (let step = 1; step <= options.length; step++) {
      const index = (start + direction * step + options.length) % options.length;
      if (!options[index].disabled) {
        return index;
      }
    }
    return activeIndex;
  };

  return (
    <div
      className="sc-mobile-status-filter"
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        id={id}
        type="button"
        disabled={disabled}
        ref={triggerRef}
        className={`sc-status-filter sc-mobile-status-trigger ${triggerClassName}`}
        aria-label={`${label}: ${displayLabel}`}
        aria-haspopup="listbox"
        aria-expanded={open && !disabled}
        aria-controls={open && !disabled ? menuId : undefined}
        onClick={() => {
          setActiveIndex(initialActiveIndex);
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex(initialActiveIndex);
            setOpen(true);
          }
        }}
      >
        <span>{displayLabel}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
        />
      </button>
      {open && !disabled && (
        <div
          id={menuId}
          className="sc-mobile-status-menu"
          role="listbox"
          aria-label={label}
          aria-activedescendant={`${menuId}-${activeIndex}`}
          tabIndex={0}
          ref={listRef}
          onKeyDown={(event) => {
            if (
              ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape'].includes(event.key)
            ) {
              event.preventDefault();
            }
            if (event.key === 'ArrowDown') {
              setActiveIndex((index) => nextEnabledIndex(index, 1));
            }
            if (event.key === 'ArrowUp') {
              setActiveIndex((index) => nextEnabledIndex(index, -1));
            }
            if (event.key === 'Home') {
              setActiveIndex(nextEnabledIndex(-1, 1));
            }
            if (event.key === 'End') {
              setActiveIndex(nextEnabledIndex(0, -1));
            }
            if (event.key === 'Enter' || event.key === ' ') {
              choose(activeIndex);
            }
            if (event.key === 'Escape') {
              setOpen(false);
              triggerRef.current?.focus();
            }
          }}
        >
          {options.map((option, index) => (
            <div
              key={option.value}
              id={`${menuId}-${index}`}
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.disabled || undefined}
              className={`sc-mobile-status-option ${index === activeIndex ? 'is-active' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(index)}
              onPointerMove={(event) => {
                if (event.pointerType === 'mouse' && !option.disabled) {
                  setActiveIndex(index);
                }
              }}
            >
              <span>{option.label}</span>
              {option.value === value && (
                <Check
                  size={16}
                  aria-hidden="true"
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
