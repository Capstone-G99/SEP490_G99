import { RefreshCw } from 'lucide-react';
import './UnifiedLoading.css';

export default function UnifiedLoading({
  message = 'Đang tải dữ liệu...',
  compact = false,
  className = '',
}) {
  return (
    <div
      className={`unified-loading${compact ? ' unified-loading--compact' : ''}${className ? ` ${className}` : ''}`}
      role="status"
      aria-live="polite"
    >
      <RefreshCw
        className="unified-loading__spinner"
        size={compact ? 19 : 26}
        aria-hidden="true"
      />
      <span>{message}</span>
    </div>
  );
}

export function UnifiedTableLoading({ colSpan, message, compact = false }) {
  return (
    <tr className="unified-loading-row">
      <td colSpan={colSpan}>
        <UnifiedLoading
          message={message}
          compact={compact}
        />
      </td>
    </tr>
  );
}
