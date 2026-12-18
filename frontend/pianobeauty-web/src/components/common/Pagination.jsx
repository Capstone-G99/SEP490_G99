import './Pagination.css';

export function PaginationSummary({ count, total, label = 'mục' }) {
  return (
    <span className="pb-pagination-summary">
      Hiển thị <strong>{count}</strong> trên tổng số <strong>{total}</strong> {label}
    </span>
  );
}

export function getPaginationPages(page, totalPages) {
  const total = Math.max(1, totalPages);
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const current = Math.max(1, Math.min(page, total));
  const middle =
    current <= 3
      ? [2, 3]
      : current >= total - 2
        ? [total - 2, total - 1]
        : [current - 1, current, current + 1];
  const pages = [1, ...middle, total];
  return pages.flatMap((number, index) =>
    index && number - pages[index - 1] > 1 ? [`gap-${number}`, number] : [number],
  );
}

export default function Pagination({
  page,
  totalPages,
  onChange,
  disabled = false,
  label = 'Phân trang',
}) {
  const total = Math.max(1, totalPages);
  const current = Math.max(1, Math.min(page, total));
  return (
    <nav
      className="pb-pagination"
      aria-label={label}
    >
      <button
        type="button"
        className="pb-pagination-arrow"
        aria-label="Trang trước"
        disabled={disabled || current === 1}
        onClick={() => onChange(current - 1)}
      >
        ‹
      </button>
      {getPaginationPages(current, total).map((item) =>
        typeof item === 'number' ? (
          <button
            type="button"
            key={item}
            aria-label={`Trang ${item}`}
            aria-current={item === current ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        ) : (
          <span
            key={item}
            aria-hidden="true"
          >
            …
          </span>
        ),
      )}
      <button
        type="button"
        className="pb-pagination-arrow"
        aria-label="Trang sau"
        disabled={disabled || current === total}
        onClick={() => onChange(current + 1)}
      >
        ›
      </button>
    </nav>
  );
}
