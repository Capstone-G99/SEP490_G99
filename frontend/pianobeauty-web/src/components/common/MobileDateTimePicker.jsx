import MobileDatePicker from './MobileDatePicker';
import MobileSelect from './MobileSelect';
import './MobileDateTimePicker.css';

const timeOptions = (count, placeholder) => [
  { value: '', label: placeholder },
  ...Array.from({ length: count }, (_, index) => {
    const value = String(index).padStart(2, '0');
    return { value, label: value };
  }),
];
const HOURS = timeOptions(24, 'Giờ');
const MINUTES = timeOptions(60, 'Phút');

export default function MobileDateTimePicker({ id, label, value, onChange, min }) {
  const [date = '', time = ''] = value.split('T');
  const [hour = '', minute = ''] = time.split(':');
  const update = (nextDate, nextHour, nextMinute) => {
    onChange(nextDate || nextHour || nextMinute ? `${nextDate}T${nextHour}:${nextMinute}` : '');
  };

  return (
    <div className="mobile-datetime-picker">
      <MobileDatePicker
        id={id}
        label={label}
        value={date}
        min={min?.slice(0, 10)}
        clearLabel="Xóa ngày giờ"
        onChange={(nextDate) => (nextDate ? update(nextDate, hour, minute) : onChange(''))}
      />
      <div
        className="mobile-datetime-time"
        role="group"
        aria-label={`${label} — giờ Việt Nam, định dạng 24 giờ`}
      >
        <MobileSelect
          id={`${id}-hour`}
          label="Giờ (0–23)"
          value={hour}
          options={HOURS}
          onChange={(nextHour) => update(date, nextHour, minute)}
        />
        <span aria-hidden="true">:</span>
        <MobileSelect
          id={`${id}-minute`}
          label="Phút (0–59)"
          value={minute}
          options={MINUTES}
          onChange={(nextMinute) => update(date, hour, nextMinute)}
        />
      </div>
      <small className="mobile-datetime-hint">Giờ Việt Nam · định dạng 24 giờ</small>
    </div>
  );
}
