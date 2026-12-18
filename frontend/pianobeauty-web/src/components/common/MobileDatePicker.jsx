import { useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatCalendarDate } from '../../utils/dateUtils';
import './MobileDatePicker.css';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DAY_OFFSETS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function calendarDate(year, month, day = 1) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

const isoDate = (date) => date.toISOString().slice(0, 10);
const displayDate = (value) => value.split('-').reverse().join('/');
const isValidYear = (year) => Number.isInteger(year) && year >= 1 && year <= 9999;
const utcDate = (value) => new Date(`${value}T00:00:00Z`);
const clampDate = (value, min, max) => (value < min ? min : value > max ? max : value);

export default function MobileDatePicker({
  id,
  label,
  value,
  onChange,
  min = '0001-01-01',
  max = '9999-12-31',
  clearLabel = 'Xóa bộ lọc',
}) {
  const triggerRef = useRef(null);
  const dialogRef = useRef(null);
  const activeDayRef = useRef(null);
  const focusDay = useRef(false);
  const today = formatCalendarDate(new Date()).split('/').reverse().join('-');
  const [cursor, setCursor] = useState(() => utcDate(clampDate(value || today, min, max)));
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth();
  const dayOfMonth = cursor.getUTCDate();
  const monthStart = calendarDate(year, month);
  const monthKey = isoDate(monthStart).slice(0, 7);
  const minMonth = min.slice(0, 7);
  const maxMonth = max.slice(0, 7);
  const minYear = Number(min.slice(0, 4));
  const maxYear = Number(max.slice(0, 4));
  const canChoose = (date) => date >= min && date <= max;
  const firstColumn = (monthStart.getUTCDay() + 6) % 7;
  const daysInMonth = calendarDate(year, month + 1, 0).getUTCDate();
  const weekCount = Math.ceil((firstColumn + daysInMonth) / 7);
  const dialogId = `${id}-calendar`;
  const titleId = `${dialogId}-title`;

  useLayoutEffect(() => {
    if (focusDay.current) {
      focusDay.current = false;
      activeDayRef.current?.focus();
    }
  }, [cursor]);

  const showCalendar = () => {
    setCursor(utcDate(clampDate(value || today, min, max)));
    dialogRef.current.showModal();
  };

  const chooseDate = (date) => {
    if (date && !canChoose(date)) {
      return;
    }
    onChange(date);
    dialogRef.current.close();
  };

  const changeMonth = (nextYear, nextMonth, moveFocus = false) => {
    const target = calendarDate(nextYear, nextMonth);
    if (!isValidYear(target.getUTCFullYear())) {
      return;
    }
    const lastDay = calendarDate(nextYear, nextMonth + 1, 0).getUTCDate();
    focusDay.current = moveFocus;
    const date = calendarDate(nextYear, nextMonth, Math.min(dayOfMonth, lastDay));
    setCursor(utcDate(clampDate(isoDate(date), min, max)));
  };

  const handleDayKey = (event) => {
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      changeMonth(year, month + (event.key === 'PageUp' ? -1 : 1), true);
      return;
    }

    const offset = DAY_OFFSETS[event.key];
    if (offset === undefined) {
      return;
    }
    event.preventDefault();
    const target = calendarDate(year, month, dayOfMonth + offset);
    if (isValidYear(target.getUTCFullYear()) && canChoose(isoDate(target))) {
      focusDay.current = true;
      setCursor(target);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className="mobile-date-trigger"
        aria-label={`${label}: ${value ? displayDate(value) : 'Chưa chọn'}`}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        onClick={showCalendar}
      >
        <span>{value ? displayDate(value) : 'dd/MM/yyyy'}</span>
        <CalendarDays
          size={17}
          aria-hidden="true"
        />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        className="mobile-date-dialog"
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus({ preventScroll: true })}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            dialogRef.current.close();
          }
        }}
      >
        <div className="mobile-date-panel">
          <div className="mobile-date-heading">
            <h2 id={titleId}>Chọn {label.toLocaleLowerCase('vi')}</h2>
            <button
              type="button"
              aria-label="Đóng lịch"
              onClick={() => dialogRef.current.close()}
            >
              <X
                size={18}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="mobile-date-nav">
            <button
              type="button"
              aria-label="Tháng trước"
              disabled={monthKey <= minMonth}
              onClick={() => changeMonth(year, month - 1)}
            >
              <ChevronLeft
                size={19}
                aria-hidden="true"
              />
            </button>
            <select
              aria-label="Tháng"
              value={month}
              onChange={(event) => changeMonth(year, Number(event.target.value))}
            >
              {Array.from({ length: 12 }, (_, index) => {
                const key = isoDate(calendarDate(year, index)).slice(0, 7);
                return (
                  <option
                    key={index}
                    value={index}
                    disabled={key < minMonth || key > maxMonth}
                  >
                    Tháng {index + 1}
                  </option>
                );
              })}
            </select>
            <input
              key={year}
              aria-label="Năm"
              type="number"
              inputMode="numeric"
              min={minYear}
              max={maxYear}
              defaultValue={year}
              onBlur={(event) => {
                const nextYear = event.target.valueAsNumber;
                if (!Number.isInteger(nextYear) || nextYear < minYear || nextYear > maxYear) {
                  event.target.value = year;
                } else if (nextYear !== year) {
                  changeMonth(nextYear, month);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
              }}
            />
            <button
              type="button"
              aria-label="Tháng sau"
              disabled={monthKey >= maxMonth}
              onClick={() => changeMonth(year, month + 1)}
            >
              <ChevronRight
                size={19}
                aria-hidden="true"
              />
            </button>
          </div>

          <div
            className="mobile-date-grid"
            role="group"
            aria-label={`Tháng ${month + 1}, năm ${year}`}
          >
            {WEEKDAYS.map((weekday) => (
              <span
                key={weekday}
                className="mobile-date-weekday"
                aria-hidden="true"
              >
                {weekday}
              </span>
            ))}
            {Array.from({ length: weekCount * 7 }, (_, index) => {
              const day = index - firstColumn + 1;
              if (day < 1 || day > daysInMonth) {
                return (
                  <span
                    key={index}
                    aria-hidden="true"
                  />
                );
              }
              const date = isoDate(calendarDate(year, month, day));
              const active = day === dayOfMonth;
              return (
                <button
                  key={index}
                  type="button"
                  className="mobile-date-day"
                  ref={active ? activeDayRef : null}
                  tabIndex={active ? 0 : -1}
                  disabled={!canChoose(date)}
                  aria-label={displayDate(date)}
                  aria-pressed={date === value}
                  aria-current={date === today ? 'date' : undefined}
                  onClick={() => chooseDate(date)}
                  onKeyDown={handleDayKey}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mobile-date-actions">
            <button
              type="button"
              onClick={() => chooseDate('')}
              disabled={!value}
            >
              {clearLabel}
            </button>
            <button
              type="button"
              onClick={() => chooseDate(today)}
              disabled={!canChoose(today)}
            >
              Hôm nay
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
