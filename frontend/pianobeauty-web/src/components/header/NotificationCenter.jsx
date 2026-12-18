import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellOff,
  CheckCheck,
  Trash2,
  X,
  ArrowUpRight,
  Ship,
  Wrench,
  Truck,
  ClipboardList,
} from 'lucide-react';
import {
  notificationKey,
  notificationTimeLabel,
  notificationTimestamp,
} from '../../services/notificationRules';
import './NotificationCenter.css';

function NotificationIcon({ notification }) {
  const type = notification.type || '';
  const Icon = type.includes('PORT')
    ? Ship
    : type.includes('REPAIR') || type.includes('AFTER_SALES')
      ? Wrench
      : type.includes('INVENTORY')
        ? ClipboardList
        : type.includes('ORDER') || type.includes('TRANSFER')
          ? Truck
          : Bell;
  return (
    <span className="nc-icon">
      <Icon
        size={18}
        aria-hidden="true"
      />
    </span>
  );
}

function NotificationToast({ notification, duration, onDismiss, onSelect }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration);
  useEffect(() => {
    if (paused) {
      return;
    }
    const start = Date.now();
    const timer = setTimeout(onDismiss, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - start));
    };
  }, [paused, onDismiss]);
  return (
    <div
      className="nc-toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setPaused(false);
        }
      }}
    >
      <NotificationIcon notification={notification} />
      <button
        type="button"
        className="nc-toast-content"
        onClick={() => onSelect(notification)}
      >
        <span className="nc-toast-label">THÔNG BÁO MỚI</span>
        <strong>{notification.title}</strong>
        <span className="nc-toast-desc">{notification.desc}</span>
        <span className="nc-toast-link">
          Xem chi tiết <ArrowUpRight size={13} />
        </span>
      </button>
      <button
        type="button"
        className="nc-icon-button"
        aria-label="Đóng thông báo mới"
        onClick={onDismiss}
      >
        <X size={16} />
      </button>
    </div>
  );
}

const durationKey = 'pb_notification_popup_duration';
const readDuration = () => {
  try {
    const value = Number(localStorage.getItem(durationKey) ?? 3000);
    return [0, 3000, 5000, 8000].includes(value) ? value : 3000;
  } catch {
    return 3000;
  }
};

export default function NotificationCenter({
  notifications,
  open,
  onClose,
  onSelect,
  onMarkAllRead,
  onDeleteRead,
  accountKey,
  liveReady,
}) {
  const [tab, setTab] = useState('all');
  const [duration, setDuration] = useState(readDuration);
  const [toasts, setToasts] = useState([]);
  const [, updateClock] = useState(0);
  const known = useRef(null);
  const account = useRef(accountKey);
  const panel = useRef(null);
  const unreadCount = notifications.filter((item) => !item.isRead).length;
  const readItems = notifications.filter((item) => item.isRead);

  useEffect(() => {
    const timer = setInterval(() => updateClock((value) => value + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (open) {
      panel.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const nextKeys = new Set(notifications.map(notificationKey));
    if (known.current === null || account.current !== accountKey) {
      known.current = nextKeys;
      account.current = accountKey;
      setToasts([]);
      return;
    }
    const added = notifications.filter(
      (item) => !item.isRead && !known.current.has(notificationKey(item)),
    );
    known.current = nextKeys;
    setToasts((previous) => {
      const pending = previous.filter((item) =>
        notifications.some((n) => notificationKey(n) === notificationKey(item) && !n.isRead),
      );
      return duration && liveReady
        ? [
            ...added.slice(0, 3).map((item) => ({ ...item, popupDuration: duration })),
            ...pending,
          ].slice(0, 3)
        : [];
    });
  }, [notifications, accountKey, duration, liveReady]);

  const dismiss = (key) =>
    setToasts((previous) => previous.filter((item) => notificationKey(item) !== key));
  const select = (notification) => {
    dismiss(notificationKey(notification));
    onSelect(notification);
    onClose();
  };
  const filtered = tab === 'unread' ? notifications.filter((item) => !item.isRead) : notifications;

  return (
    <>
      {open && (
        <section
          className="nc-panel"
          role="dialog"
          aria-labelledby="nc-title"
          tabIndex={-1}
          ref={panel}
        >
          <div className="nc-heading">
            <div>
              <h2 id="nc-title">
                Thông báo <span>{unreadCount}</span>
              </h2>
              <p>
                {unreadCount
                  ? `Bạn có ${unreadCount} thông báo chưa đọc`
                  : 'Bạn đã đọc tất cả thông báo'}
              </p>
            </div>
            <button
              type="button"
              className="nc-icon-button"
              onClick={onClose}
              aria-label="Đóng bảng thông báo"
            >
              <X size={19} />
            </button>
          </div>
          <div className="nc-toolbar">
            <div
              className="nc-tabs"
              role="group"
              aria-label="Lọc thông báo"
            >
              <button
                type="button"
                aria-pressed={tab === 'all'}
                onClick={() => setTab('all')}
              >
                Tất cả
              </button>
              <button
                type="button"
                aria-pressed={tab === 'unread'}
                onClick={() => setTab('unread')}
              >
                Chưa đọc <span>{unreadCount}</span>
              </button>
            </div>
            <div className="nc-toolbar-actions">
              <button
                type="button"
                className="nc-mark-read"
                disabled={!unreadCount}
                onClick={onMarkAllRead}
                title="Đánh dấu tất cả đã đọc"
              >
                <CheckCheck size={16} />
                <span>Đọc tất cả</span>
              </button>
              <button
                type="button"
                className="nc-mark-read nc-delete-read"
                disabled={!readItems.length}
                onClick={() => onDeleteRead(readItems)}
                title="Xóa tất cả thông báo đã đọc"
              >
                <Trash2 size={15} />
                <span>Xóa đã đọc</span>
              </button>
            </div>
          </div>
          <div className="nc-list">
            {!filtered.length ? (
              <div className="nc-empty">
                <BellOff size={30} />
                <strong>
                  {tab === 'unread' ? 'Không còn thông báo chưa đọc' : 'Chưa có thông báo'}
                </strong>
                <p>Thông báo mới sẽ xuất hiện tại đây.</p>
              </div>
            ) : (
              filtered.map((notification) => (
                <div
                  key={notificationKey(notification)}
                  className={`nc-item ${notification.isRead ? '' : 'nc-unread'}`}
                >
                  <button
                    type="button"
                    className="nc-item-open"
                    onClick={() => select(notification)}
                  >
                    <NotificationIcon notification={notification} />
                    <span className="nc-item-content">
                      <span className="nc-item-title">{notification.title}</span>
                      <span className="nc-item-desc">{notification.desc}</span>
                      <span
                        className="nc-item-time"
                        title={
                          notificationTimestamp(notification)
                            ? new Date(notificationTimestamp(notification)).toLocaleString('vi-VN')
                            : undefined
                        }
                      >
                        {notificationTimeLabel(notification)}
                      </span>
                    </span>
                    {!notification.isRead && (
                      <span
                        className="nc-unread-dot"
                        aria-label="Chưa đọc"
                      />
                    )}
                  </button>
                  {notification.isRead && (
                    <button
                      type="button"
                      className="nc-icon-button nc-item-delete"
                      aria-label={`Xóa thông báo ${notification.title}`}
                      title="Xóa thông báo đã đọc"
                      onClick={() => onDeleteRead([notification])}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
          <div className="nc-footer">
            <label htmlFor="nc-duration">Popup thông báo mới</label>
            <select
              id="nc-duration"
              value={duration}
              onChange={(event) => {
                const value = Number(event.target.value);
                setDuration(value);
                try {
                  localStorage.setItem(durationKey, String(value));
                } catch {
                  /* Keep the session preference. */
                }
              }}
            >
              <option value={3000}>3 giây</option>
              <option value={5000}>5 giây</option>
              <option value={8000}>8 giây</option>
              <option value={0}>Tắt popup</option>
            </select>
          </div>
        </section>
      )}
      {createPortal(
        <div
          className="nc-toast-stack"
          role="region"
          aria-label="Thông báo mới"
          aria-live="polite"
          aria-relevant="additions"
        >
          {toasts.map((notification) => (
            <NotificationToast
              key={notificationKey(notification)}
              notification={notification}
              duration={notification.popupDuration}
              onDismiss={() => dismiss(notificationKey(notification))}
              onSelect={select}
            />
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
