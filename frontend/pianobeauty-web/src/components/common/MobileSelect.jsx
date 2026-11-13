import { useState, useEffect, useRef, useId } from "react";
import { ChevronDown, Check } from "lucide-react";
import "./MobileSelect.css";

export default function MobileSelect({ value, onChange, options, label, id }) {
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const closeOutside = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const option = list?.children[activeIndex];
    if (!option) return;
    const listRect = list.getBoundingClientRect();
    const optionRect = option.getBoundingClientRect();
    if (optionRect.top < listRect.top) list.scrollTop += optionRect.top - listRect.top;
    else if (optionRect.bottom > listRect.bottom) list.scrollTop += optionRect.bottom - listRect.bottom;
  }, [activeIndex, open]);

  const choose = index => {
    onChange(options[index].value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="sc-mobile-status-filter" ref={rootRef} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        id={id}
        type="button"
        ref={triggerRef}
        className="sc-status-filter sc-mobile-status-trigger"
        aria-label={`${label}: ${options[selectedIndex]?.label || "—"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => { setActiveIndex(selectedIndex); setOpen(!open); }}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex(selectedIndex);
            setOpen(true);
          }
        }}
      >
        <span>{options[selectedIndex]?.label || "—"}</span><ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          className="sc-mobile-status-menu"
          role="listbox"
          aria-label={label}
          aria-activedescendant={`${menuId}-${activeIndex}`}
          tabIndex={0}
          ref={listRef}
          onKeyDown={event => {
            if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(event.key)) event.preventDefault();
            if (event.key === "ArrowDown") setActiveIndex(index => (index + 1) % options.length);
            if (event.key === "ArrowUp") setActiveIndex(index => (index + options.length - 1) % options.length);
            if (event.key === "Home") setActiveIndex(0);
            if (event.key === "End") setActiveIndex(options.length - 1);
            if (event.key === "Enter" || event.key === " ") choose(activeIndex);
            if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
          }}
        >
          {options.map((option, index) => (
            <div
              key={option.value}
              id={`${menuId}-${index}`}
              role="option"
              aria-selected={option.value === value}
              className={`sc-mobile-status-option ${index === activeIndex ? "is-active" : ""}`}
              onMouseDown={event => event.preventDefault()}
              onClick={() => choose(index)}
              onPointerMove={event => { if (event.pointerType === "mouse") setActiveIndex(index); }}
            >
              <span>{option.label}</span>{option.value === value && <Check size={16} aria-hidden="true" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

