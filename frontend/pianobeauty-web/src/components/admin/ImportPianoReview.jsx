import { ReconciliationValue } from './ReconciliationItemCells.jsx';
import usePdfPassword from './usePdfPassword.jsx';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Plus, RotateCw, ScanText, Square, Trash2 } from 'lucide-react';
import { flushSync } from 'react-dom';
import { useImportPdfSource } from './ImportPdfPanel.jsx';
import { ImportPdfBand, ImportPdfPage, useImportPdfDocument } from './ImportPdfViewer.jsx';
import { getPdfComparisonBands } from '../../services/pdfComparisonBands.js';
import { contractCondition, editImportItem, manualFieldEditable, markImportChanges, parseItemEdit, pianoFields } from '../../services/importItemDraft.js';
import {
  changeImportRow,
  confirmImportChanges,
  getImportRowNumbers,
  hasUnconfirmedImportChanges,
  importReviewIssue,
  invalidImportFields,
  mergeImportOcrPage,
  getOcrPages,
  getAutomaticOcrPages,
} from '../../services/pdfImportReview.js';
import { parseOcrPrice } from '../../services/pdfOcrPrice.js';
import { documentDate } from '../../services/pdfOcrHeader.js';

const isLockedQuantity = (draft, item, field, meta) =>
  field === 'quantity' && !('invoiceDate' in draft) &&
  (meta?.manualCategory ? !manualFieldEditable(meta.manualCategory, field) : Boolean(contractCondition(item, meta)));

const reviewFields = [
  'maker',
  'modelNo',
  'usedInstrument',
  'condition',
  'serialNo',
  'year',
  'origin',
  'quantity',
  'price',
].map((field) => [field, pianoFields[field]]);

function ComparisonSourceBand({ widths, scrollPosition, onScroll, ...bandProps }) {
  const viewport = useRef(null);
  useLayoutEffect(() => {
    if (viewport.current) {
      viewport.current.scrollLeft = scrollPosition.current;
    }
  }, [scrollPosition]);
  return (
    <div
      className="import-data-scroll import-row-source-scroll"
      ref={viewport}
      onScroll={onScroll}
    >
      <div
        className="import-row-source-content"
        style={{ '--comparison-row-width': `${widths.reduce((sum, width) => sum + width, 0)}em` }}
      >
        <ImportPdfBand {...bandProps} />
      </div>
    </div>
  );
}

function ComparisonData({ comparing, widths, scrollPosition, onScroll, heading, children }) {
  const viewport = useRef(null);
  const table = useRef(null);
  useLayoutEffect(() => {
    if (viewport.current) {
      viewport.current.scrollLeft = scrollPosition.current;
    }
  }, [scrollPosition]);
  useLayoutEffect(() => {
    const element = table.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const cells = element.rows[0]?.cells;
      if (!cells?.length) {
        return;
      }
      const first = cells[0].getBoundingClientRect().width;
      const second = cells[1]?.getBoundingClientRect().width || 0;
      element.style.setProperty('--data-first-width', `${first}px`);
      element.style.setProperty('--data-second-offset', `${first + second}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [comparing, widths]);
  if (!comparing) {
    return children;
  }
  const Group = heading ? 'thead' : 'tbody';
  const totalWidth = widths.reduce((sum, value) => sum + value, 0);
  return (
    <td
      className="import-comparison-data"
      colSpan={widths.length}
    >
      <div
        className="import-data-scroll"
        ref={viewport}
        onScroll={onScroll}
        tabIndex={heading ? 0 : undefined}
        aria-label={heading ? 'Cuộn ngang bảng dữ liệu trích xuất' : undefined}
      >
        <table
          ref={table}
          className="import-data-table"
          style={{ width: `${totalWidth}em` }}
        >
          <colgroup>
            {widths.map((width, index) => (
              <col
                key={index}
                style={{ width: `${(width / totalWidth) * 100}%` }}
              />
            ))}
          </colgroup>
          <Group>
            <tr>{children}</tr>
          </Group>
        </table>
      </div>
    </td>
  );
}

function revealReviewControl(target) {
  if (!target) {
    return;
  }
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', inline: 'nearest' });
}

export function focusImportReview(event) {
  const container =
    event?.currentTarget?.closest(
      '.sc-modal-container, .inv-modal-container, .sc-rec-modal-container',
    ) || document;
  const activeError = container.querySelector('.import-review-table [aria-invalid="true"]');
  if (activeError) {
    revealReviewControl(activeError);
    return;
  }
  const review = container.querySelector('.import-review-scroll');
  if (review && !review.dispatchEvent(new Event('focus-import-issue', { cancelable: true }))) {
    return;
  }
  const target = container.querySelector(
    '.import-header-field [aria-invalid="true"]',
  ) || container.querySelector(
    '.import-review-messages strong[role="status"]',
  );
  revealReviewControl(target);
}

export function ImportReviewMessages({ draft }) {
  const issue = importReviewIssue(draft);
  const printedAmount = draft?.pdfReview?.printedAmount;
  const amountMismatch = printedAmount != null && printedAmount !== draft.totalAmount;
  if (!issue && !amountMismatch) return null;
  return (
    <div className="import-review-messages">
      {issue && <strong role="status" tabIndex={-1}>{issue}</strong>}
      {amountMismatch && (
        <div className="ocr-total-review">
          Tổng PDF {printedAmount} · Tổng các dòng {draft.totalAmount} {draft.currency}
        </div>
      )}
    </div>
  );
}

export function ConfirmImportChangesButton({ draft, onChange, disabled, invalidItem }) {
  return (
    <button
      type="button"
      className="ocr-action import-confirm-changes"
      disabled={disabled || !hasUnconfirmedImportChanges(draft)}
      onClick={(event) => {
        const confirmed = invalidItem ? draft : confirmImportChanges(draft);
        if (confirmed === draft) {
          focusImportReview(event);
          return;
        }
        onChange(confirmed);
      }}
    >
      <Check size={16} aria-hidden="true" /> Xác nhận thay đổi
    </button>
  );
}

const contractDateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

export function ImportHeaderField({ draft, field, label, onChange, required, disabled }) {
  const rawValue = draft[field] ?? '';
  const value = field === 'contractDate' ? documentDate(String(rawValue)) : rawValue;
  const readOnly = field === 'contractNo' || field === 'invoiceNo';
  function handleChange(event) {
    onChange(markImportChanges({
      ...draft,
      [field]: event.target.value,
      ...(draft.pdfReview && {
        pdfReview: {
          ...draft.pdfReview,
          headerEdited: { ...draft.pdfReview.headerEdited, [field]: true },
        },
      }),
    }));
  }

  return (
    <label className="import-header-field">
      <span>{label}</span>
      {field === 'contractDate' && value && (
        <time aria-hidden="true" dateTime={value}>
          {contractDateFormat.format(new Date(value))}
        </time>
      )}
      <input
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={Boolean(required && !String(value).trim())}
        type={
          field.endsWith('Date') && (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) ? 'date' : 'text'
        }
        onChange={readOnly ? undefined : handleChange}
        onClick={field === 'contractDate' ? (event) => event.currentTarget.showPicker?.() : undefined}
      />
    </label>
  );
}

export default function ImportPianoReview({
  draft,
  items = draft?.items,
  onChange,
  onInvalid,
  children,
  disabled,
  session,
  showHeader = true,
  renderSerialNote,
}) {
  const reviewId = useId();
  const recoveredPdf = usePdfPassword('review-ocr');
  const root = useRef(null);
  const comparisonTable = useRef(null);
  const resizePointer = useRef(null);
  const [sourceWidth, setSourceWidth] = useState(43);
  const dataScrollPosition = useRef(0);
  function syncDataScroll(event) {
    const position = event.currentTarget.scrollLeft;
    if (Math.abs(dataScrollPosition.current - position) < 1) {
      return;
    }
    dataScrollPosition.current = position;
    root.current?.querySelectorAll('.import-data-scroll').forEach((viewport) => {
      if (Math.abs(viewport.scrollLeft - position) >= 1) {
        viewport.scrollLeft = position;
      }
    });
  }
  const changeSourceWidth = (value) => setSourceWidth(Math.min(65, Math.max(25, value)));
  const resizeSource = (event) => {
    if (resizePointer.current !== event.pointerId) {
      return;
    }
    const bounds = comparisonTable.current?.getBoundingClientRect();
    if (bounds?.width) {
      changeSourceWidth(((event.clientX - bounds.left) / bounds.width) * 100);
    }
  };
  const pdf = useImportPdfSource();
  const file = pdf?.file;
  const pdfOpen = pdf?.open;
  const review = draft?.pdfReview;
  const comparing = Boolean(pdfOpen && review);
  const {
    pdfDocument,
    error: pdfError,
    passwordPanel,
  } = useImportPdfDocument(file, session, comparing);
  const pageBands = useMemo(() => {
    const byPage = new Map();
    review?.rows.forEach((row, index) => {
      if (!byPage.has(row.page)) {
        byPage.set(row.page, []);
      }
      byPage.get(row.page).push({ ...row, index });
    });
    return (
      review?.pages.map((page) => ({
        ...page,
        bands: getPdfComparisonBands(byPage.get(page.number) ?? []),
      })) ?? []
    );
  }, [review]);

  const returnFocus = useRef(null);
  useLayoutEffect(() => {
    if (comparing) {
      return;
    }
    const table = root.current?.querySelector('table');
    if (!table) {
      return;
    }
    const headers = [...table.querySelectorAll('thead th')].slice(0, 3);
    const pane = root.current.closest('.sc-modal-body, .inv-modal-body, .sc-rec-modal-body');
    let frame;
    const measure = () => {
      const widths = headers.map((header) => header.getBoundingClientRect().width);
      table.style.setProperty('--stt-width', `${widths[0]}px`);
      table.style.setProperty('--maker-offset', `${widths[0] + widths[1]}px`);
      const bounds = table.getBoundingClientRect();
      const headingHeight = (table.caption?.offsetHeight || 0) + (table.tHead?.offsetHeight || 0);
      const top = Math.max(0, pane?.getBoundingClientRect().top || 0);
      const offset = Math.min(
        Math.max(0, bounds.height - headingHeight),
        Math.max(0, top - bounds.top),
      );
      table.style.setProperty('--review-heading-offset', `${offset}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    headers.forEach((header) => observer.observe(header));
    observer.observe(table);
    if (pane) {
      observer.observe(pane);
    }
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [draft, items, comparing]);
  const [cancelling, setCancelling] = useState(false);
  const [addPage, setAddPage] = useState(null);
  const addedRowPage = addPage ?? review?.rows.at(-1)?.page ?? review?.pages[0]?.number;
  const scannedPages = getOcrPages(draft);
  const pendingScans = scannedPages.filter((p) => p.status === 'pending');
  const editable = pdfOpen || Boolean(review || (!children && items?.length));
  const [edit, setEdit] = useState(null);
  const editor = useRef(null);
  useLayoutEffect(() => {
    if (edit?.reveal) {
      revealReviewControl(editor.current);
    } else {
      editor.current?.focus({ preventScroll: true });
    }
  }, [edit?.index, edit?.field, edit?.reveal]);
  useLayoutEffect(() => {
    if (!edit && returnFocus.current) {
      root.current?.querySelector(`[data-cell="${returnFocus.current}"]`)?.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  });
  const job = useRef(null);
  const latest = useRef({ draft, onChange });
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  useLayoutEffect(() => {
    latest.current = { draft, onChange };
  }, [draft, onChange]);
  useLayoutEffect(() => {
    setRunning(false);
    setCancelling(false);
    setMessage('');
    setEdit(null);
    setAddPage(null);
    return () => {
      job.current?.abort();
      job.current = null;
    };
  }, [file]);
  useEffect(() => {
    if (session?.autoOcr === false || !file || !review) {
      return;
    }
    const timer = setTimeout(() => {
      recognize(getAutomaticOcrPages(latest.current.draft));
    }, 0);
    return () => clearTimeout(timer);
  }, [session, file, review]);
  async function recognize(numbers) {
    const selected = getOcrPages(latest.current.draft)
      .filter((page) => numbers.includes(page.number))
      .map((page) => page.number);
    if (!file || !selected.length || job.current) {
      return;
    }
    const controller = new AbortController();
    job.current = controller;
    setCancelling(false);
    setRunning(true);
    setMessage('Đang chuẩn bị OCR…');
    const ocrSession =
      session?.file === file && session.isClosed === false
        ? session
        : recoveredPdf.session.current?.file === file &&
            recoveredPdf.session.current.isClosed === false
          ? recoveredPdf.session.current
          : recoveredPdf.create(file);
    try {
      const { recognizeImportDocument } = await import('../../services/pdfPageOcr.js');
      const { brandService, instrumentModelService } =
        await import('../../api/masterDataService.js');
      const catalog = await Promise.allSettled([
        brandService.getAll(),
        instrumentModelService.getAll(),
      ]);
      const brands =
        catalog[0].status === 'fulfilled' && Array.isArray(catalog[0].value)
          ? catalog[0].value
          : [];
      const models =
        catalog[1].status === 'fulfilled' && Array.isArray(catalog[1].value)
          ? catalog[1].value
          : [];
      controller.signal.throwIfAborted();
      await recognizeImportDocument(file, {
        session: ocrSession,
        pageNumbers: selected,
        signal: controller.signal,
        brands,
        models,
        currency: latest.current.draft.currency,
        onPage(n, total) {
          setMessage(`Đang nhận dạng trang ${n}/${total}…`);
        },
        onResult(result) {
          if (controller.signal.aborted) {
            return;
          }
          const next = mergeImportOcrPage(latest.current.draft, result.page, result);
          flushSync(() => latest.current.onChange(next));
        },
      });
      if (!controller.signal.aborted) {
        setMessage(
          catalog.some((result) => result.status === 'rejected')
            ? 'Đã xử lý OCR. Chưa tải đủ danh mục để gợi ý model. Kiểm tra từng trang trước khi lưu.'
            : 'Đã xử lý xong. Kiểm tra từng trang trước khi lưu.',
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(`Lỗi nhận dạng: ${error.message || error}. Bạn có thể thử lại.`);
      }
    } finally {
      if (job.current === controller) {
        job.current = null;
        setRunning(false);
        setCancelling(false);
        if (controller.signal.aborted) {
          setMessage('Đã hủy OCR. Các trang đã xử lý được giữ lại.');
        }
      }
    }
  }
  disabled = disabled || running;
  const editingRow = edit && review?.rows[edit.index];
  const optionalBlank = editingRow?.manualContract && edit.field !== 'quantity' &&
    !contractCondition(draft.items[edit.index], editingRow) && !edit.text.trim();
  const parsed = edit && (optionalBlank
    ? { value: ['price', 'year'].includes(edit.field) ? null : '' }
    : parseItemEdit(edit.field, edit.text, editingRow?.method === 'manual'));
  useEffect(() => {
    onInvalid(Boolean(running || (editable && parsed?.error)));
    return () => onInvalid(false);
  }, [editable, parsed?.error, running, onInvalid]);

  const documentItems = review ? draft.items : items;
  const showTable = comparing || (!children && editable);
  useEffect(() => {
    const element = root.current;
    if (!element) {
      return;
    }
    function revealMissingRow(event) {
      if (
        element
          .closest('.import-extracted-pane')
          ?.querySelector('.import-header-field [aria-invalid="true"]')
      ) {
        return;
      }
      const index = draft.items.findIndex(
        (item, index) => invalidImportFields(item, review?.rows[index]).length > 0,
      );
      if (index < 0) {
        const target = !draft.items.length
          ? element.querySelector('[data-add-row]')
          : null;
        if (target) {
          event.preventDefault();
          revealReviewControl(target);
        }
        return;
      }
      event.preventDefault();
      const item = draft.items[index];
      const [field] = invalidImportFields(item, review?.rows[index]);
      if (isLockedQuantity(draft, item, field, review?.rows[index])) return;
      if (pdf && !pdfOpen && children) {
        pdf.toggle();
      }
      setEdit({ index, field, text: String(item[field] ?? ''), reveal: true });
    }
    element.addEventListener('focus-import-issue', revealMissingRow);
    return () => element.removeEventListener('focus-import-issue', revealMissingRow);
  }, [draft, review, pdfOpen, pdf, children]);
  if (!editable || (!review && !documentItems?.length)) {
    return children ?? null;
  }
  const indexes = new Map(draft.items.map((item, index) => [item, index]));
  const rowNumbers = getImportRowNumbers(draft);
  function apply() {
    if (!edit || parsed.error) {
      return;
    }
    // A Save click can immediately follow blur. Publish the draft before its handler runs.
    flushSync(() => {
      if (parsed.value !== draft.items[edit.index][edit.field]) {
        onChange(editImportItem(draft, edit.index, edit.field, parsed.value));
      }
      setEdit(null);
    });
  }

  function removeRow(button, index, page) {
    const position = [...root.current.querySelectorAll('.ocr-action-danger')].indexOf(button);
    const keepEditing = edit && edit.index !== index;
    flushSync(() => {
      if (edit) {
        returnFocus.current = null;
        if (!keepEditing) {
          setEdit(null);
        } else if (edit.index > index) {
          setEdit({ ...edit, index: edit.index - 1 });
        }
      }
      onChange(changeImportRow(draft, page, index));
    });
    if (keepEditing && editor.current) {
      editor.current.focus({ preventScroll: true });
      return;
    }
    const buttons = root.current?.querySelectorAll('.ocr-action-danger');
    const target = buttons?.[Math.min(position, buttons.length - 1)] ||
      root.current?.querySelector('[data-add-row]');
    target?.focus({ preventScroll: true });
  }

  const fieldCount = reviewFields.length + 1 + Number(Boolean(review));
  const dataWidths = (() => {
    const context = document.createElement('canvas').getContext('2d');
    context.font = '600 10px "Inter", sans-serif';
    const fit = (values) =>
      Math.ceil(Math.max(...values.map((value) => context.measureText(String(value)).width)) + 8) /
      10;
    const display = (field, value) => {
      if (field === 'condition') {
        return value === 'New' ? 'Đàn mới' : 'Đàn cũ';
      }
      if (field === 'price' && value != null && String(value).trim()) {
        return `${draft.currency === 'JPY' ? '¥' : draft.currency === 'USD' ? '$' : draft.currency + ' '}${Number(value).toLocaleString()}`;
      }
      return String(value ?? '') || '—';
    };
    return [
      fit(['STT', ...rowNumbers]),
      ...reviewFields.map(([field, label]) =>
        fit([
          label + (field === 'price' && draft.currency ? ` (${draft.currency})` : ''),
          ...draft.items.map((item) => display(field, item[field])),
        ]),
      ),
      ...(review ? [fit(['Thao tác'])] : []),
    ];
  })();
  const dataProps = {
    comparing,
    widths: dataWidths,
    scrollPosition: dataScrollPosition,
    onScroll: syncDataScroll,
  };
  const actionsDisabled = disabled || Boolean(parsed?.error);

  function renderPageControls(page, loadError) {
    const canOcr = file && scannedPages.some((scan) => scan.number === page.number);
    return (
      <div
        className="import-document-page-controls"
        data-review-page={page.number}
      >
        <strong>Trang {page.number}</strong>
        {page.status === 'pending' && page.reason && <span>{page.reason}</span>}
        {loadError && <span role="alert">{loadError}</span>}
        {canOcr && (
          <button
            type="button"
            className="ocr-action"
            disabled={actionsDisabled}
            aria-label={`Nhận dạng trang ${page.number}`}
            onClick={() => recognize([page.number])}
          >
            {page.ocrAttempted ? (
              <RotateCw
                size={16}
                aria-hidden="true"
              />
            ) : (
              <ScanText
                size={16}
                aria-hidden="true"
              />
            )}
            {page.ocrAttempted ? 'Nhận dạng lại' : 'Nhận dạng trang'}
          </button>
        )}
      </div>
    );
  }

  function renderDataHeaders() {
    return (
      <>
        <th scope="col">STT</th>
        {reviewFields.map(([key, label]) => (
          <th
            scope="col"
            key={key}
          >
            {label}
            {key === 'price' && draft.currency ? ` (${draft.currency})` : ''}
          </th>
        ))}
        {review && <th scope="col">Thao tác</th>}
      </>
    );
  }

  function renderDocumentHeader() {
    const invoice = 'invoiceDate' in draft;
    const fields = [
      [invoice ? 'invoiceNo' : 'contractNo', invoice ? 'Số Invoice' : 'Số hợp đồng', true],
      [invoice ? 'invoiceDate' : 'contractDate', invoice ? 'Ngày hóa đơn' : 'Ngày ký', true],
      ['portOfLoading', 'Cảng đi'],
      ['portOfDischarge', 'Cảng đến'],
      ['sellerName', 'Bên bán', true],
      ['currency', 'Tiền tệ', true],
      ['buyerName', 'Bên mua'],
      ['buyerAddress', 'Địa chỉ bên mua'],
      ['buyerTaxCode', 'Mã số thuế'],
      ['buyerTel', 'Điện thoại bên mua'],
    ];
    return (
      <div className="import-comparison-metadata-sections">
        {[
          ['Thông tin chứng từ', fields.slice(0, 6)],
          ['Thông tin bên mua', fields.slice(6)],
        ].map(([title, sectionFields]) => (
          <section key={title}>
            <h5>{title}</h5>
            <div className="import-comparison-metadata-grid">
              {sectionFields.map(([field, label, required]) => (
                <div
                  key={field}
                  className={
                    field === 'buyerName' || field === 'buyerAddress'
                      ? 'import-comparison-wide-field'
                      : undefined
                  }
                >
                  <ImportHeaderField
                    {...{ draft, field, label, required, onChange }}
                    disabled={disabled || running}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  function renderDocumentTotal() {
    const quantity = draft.items?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) || 0;
    return (
      <div className="import-comparison-totals">
        <div className="import-comparison-total">
          <strong>Tổng số sản phẩm:</strong>
          <span>{quantity.toLocaleString('vi-VN')} sản phẩm</span>
        </div>
        <div className="import-comparison-total">
          <strong>Tổng tiền:</strong>
          <span>
            {Number(draft.totalAmount || 0).toLocaleString('vi-VN')} {draft.currency}
          </span>
        </div>
      </div>
    );
  }

  function renderItem(item, band, sourcePage, raster) {
    const index = band?.row.index ?? indexes.get(item);
    const meta = review?.rows[index];
    const invalidFields = review ? invalidImportFields(item, meta) : [];
    return (
      <tr
        className="import-comparison-item"
        role="row"
        key={meta?.id ?? index}
        data-source-page={meta?.page}
      >
        {comparing && (
          <td
            role="cell"
            className="import-comparison-source"
          >
            {band.start == null ? (
              <span className="import-unlocated-source">
                {meta?.method === 'manual'
                  ? 'Dòng bổ sung'
                  : 'Chưa xác định được vị trí trên bản gốc'}
              </span>
            ) : (
              <ComparisonSourceBand
                widths={dataWidths}
                scrollPosition={dataScrollPosition}
                onScroll={syncDataScroll}
                raster={raster}
                aspect={sourcePage.aspect}
                band={band}
                label={`Bản gốc, trang ${sourcePage.number}, dòng ${item.no ?? index + 1}`}
              />
            )}
          </td>
        )}
        <ComparisonData {...dataProps}>
          <td
            role="cell"
            data-label="STT"
            title={meta ? `Trang PDF ${meta.page}` : undefined}
          >
            {rowNumbers[index] ?? '—'}
          </td>
          {reviewFields.map(([field, label]) => {
            const active = edit?.index === index && edit.field === field;
            const contractStatus = field === 'condition' && !('invoiceDate' in draft);
            if (meta?.manualCategory === 'ACCESSORY' && !manualFieldEditable(meta.manualCategory, field)) {
              return <td key={field} role="cell" data-label={label} />;
            }
            const value = contractStatus ? contractCondition(item, meta) : item[field] ?? '';
            if (contractStatus && meta?.manualContract) {
              return (
                <td key={field} role="cell" data-label={label}>
                  <select
                    aria-label={`${label}, dòng ${index + 1}`}
                    value={value}
                    disabled={disabled}
                    onChange={event => onChange(editImportItem(draft, index, field, event.target.value))}
                  >
                    <option value="">—</option>
                    <option value="Used">Đàn cũ</option>
                    <option value="New">Đàn mới</option>
                  </select>
                </td>
              );
            }
            const invalid = active ? Boolean(parsed?.error) : invalidFields.includes(field);
            if (isLockedQuantity(draft, item, field, meta)) {
              return (
                <td key={field} role="cell" data-label={label} className={invalid ? 'import-field-invalid' : undefined}>
                  <ReconciliationValue field={field} value={value} currency={draft.currency} />
                  {invalid && <small>Kiểm tra lại số lượng trong file gốc</small>}
                </td>
              );
            }
            const control = {
              ref: editor,
              value: edit?.text ?? '',
              'aria-label': label,
              'aria-invalid': Boolean(parsed?.error),
              onChange: (e) => setEdit({ ...edit, text: e.target.value }),
              onBlur: () => {
                returnFocus.current = null;
                apply();
              },
              'aria-describedby': parsed?.error ? `${reviewId}-error` : undefined,
              onKeyDown: (e) => {
                if (e.key === 'Escape' || e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    setEdit(null);
                  } else {
                    apply();
                  }
                }
              },
            };
            return (
              <td
                role="cell"
                key={field}
                data-label={label}
                className={invalid ? 'import-field-invalid' : undefined}
              >
                {active ? (
                  <>
                    {field === 'condition' ? (
                      <select {...control} onChange={contractStatus ? event => {
                        onChange(editImportItem(draft, index, field, event.target.value));
                        setEdit(null);
                      } : control.onChange}>
                        {contractStatus ? <option value="">—</option> : meta?.method === 'manual' && (
                          <option value="" disabled>Chọn tình trạng</option>
                        )}
                        <option value="Used">Đàn cũ</option>
                        <option value="New">Đàn mới</option>
                      </select>
                    ) : (
                      <input {...control} />
                    )}
                    {parsed?.error && (
                      <small
                        id={`${reviewId}-error`}
                        role="alert"
                      >
                        {parsed.error}
                      </small>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="ocr-cell-edit"
                    data-cell={`${index}-${field}`}
                    aria-label={`Sửa ${label}, dòng ${index + 1}${invalid ? ', cần kiểm tra' : ''}`}
                    disabled={disabled || Boolean(parsed?.error)}
                    onClick={() => {
                      returnFocus.current = `${index}-${field}`;
                      setEdit({ index, field, text: String(value) });
                    }}
                  >
                    {contractStatus && !value ? '—' : invalid && !String(value).trim() ? 'Cần nhập' : (
                      <ReconciliationValue field={field} value={value} currency={draft.currency} />
                    )}
                  </button>
                )}
                {field === 'serialNo' && renderSerialNote?.(item, index + 1)}
                {pdfOpen &&
                  review?.pages.find((p) => p.number === meta?.page)?.status === 'pending' &&
                  (meta?.reviewFields?.includes(field) || meta?.cells?.[field]?.alternative) && (
                    <small title={`OCR: ${meta.cells?.[field]?.text || '—'}`}>Cần kiểm tra</small>
                  )}
                {pdfOpen && meta?.cells?.[field]?.alternative?.text && (
                  <small>
            Cách đọc khác: <button
                      type="button"
                      className="ocr-candidate"
                      aria-label={`Chọn ${meta.cells[field].alternative.text} cho ${label}, dòng ${index + 1}`}
                      disabled={disabled || Boolean(parsed?.error)}
                      onClick={() => {
                        returnFocus.current = `${index}-${field}`;
                        const candidate = meta.cells[field].alternative.text;
                        const price =
                          field === 'price' ? parseOcrPrice(candidate, draft.currency) : null;
                        setEdit({ index, field, text: String(price ?? candidate) });
                      }}
                    >
                      {meta.cells[field].alternative.text}
                    </button>
                  </small>
                )}
                {pdfOpen &&
                  meta?.cells?.[field]?.suggestions?.map((candidate) => (
                    <small key={candidate}>
            Model theo hãng: <button
                        type="button"
                        className="ocr-candidate"
                        aria-label={`Chọn model ${candidate}, dòng ${index + 1}`}
                        disabled={disabled || Boolean(parsed?.error)}
                        onClick={() => {
                          returnFocus.current = `${index}-${field}`;
                          setEdit({ index, field, text: candidate });
                        }}
                      >
                        {candidate}
                      </button>
                    </small>
                  ))}
              </td>
            );
          })}
          {review && (
            <td
              role="cell"
              data-label="Thao tác"
            >
              <button
                type="button"
                className="ocr-action ocr-action-danger"
                disabled={disabled}
                aria-label={`Bỏ dòng ${index + 1}`}
                title={`Bỏ dòng ${index + 1}`}
                onClick={(event) => removeRow(event.currentTarget, index, meta.page)}
              >
                <Trash2
                  size={16}
                  aria-hidden="true"
                />
              </button>
            </td>
          )}
        </ComparisonData>
      </tr>
    );
  }

  return (
    <div
      className="import-review-scroll"
      ref={root}
      aria-busy={running}
    >
      {recoveredPdf.panel}
      {passwordPanel}
      {running && (
        <div
          className="invoice-ocr-loading"
          role="status"
          aria-live="polite"
        >
          <Loader2
            className="invoice-ocr-spinner"
            size={22}
            aria-hidden="true"
          />
          <div className="import-ocr-loading-content">
            <strong>
              {cancelling
                ? 'Đang hủy OCR…'
                : `Đang nhận dạng ${'invoiceDate' in draft ? 'Commercial Invoice' : 'Sales Contract'}`}
            </strong>
            <p>{message || 'Đang chuẩn bị OCR…'}</p>
            <div
              className="import-ocr-loading-track"
              aria-hidden="true"
            >
              <span />
            </div>
          </div>
          <button
            type="button"
            className="ocr-action"
            disabled={cancelling}
            onClick={() => {
              setCancelling(true);
              job.current?.abort();
            }}
          >
            <Square
              size={16}
              aria-hidden="true"
            /> {cancelling ? 'Đang hủy…' : 'Hủy OCR'}
          </button>
        </div>
      )}
      {message && !running && (
        <p
          className="ocr-status"
          role="status"
        >
          {message}
        </p>
      )}
      {review && (showHeader || pendingScans.length > 1) && (
        <fieldset
          className="import-page-review"
          disabled={disabled}
        >
          <legend>Rà soát chứng từ</legend>
          {showHeader && (
            <div className="import-review-header-fields">
              {[
                ['invoiceNo', 'Số Invoice', true],
                ['invoiceDate', 'Ngày hóa đơn', true],
                ['sellerName', 'Bên bán', true],
                ['buyerName', 'Bên mua'],
                ['currency', 'Tiền tệ', true],
                ['portOfLoading', 'Cảng đi'],
                ['portOfDischarge', 'Cảng đến'],
              ].map(([field, label, required]) => (
                <ImportHeaderField
                  key={field}
                  {...{ draft, field, label, required, onChange }}
                />
              ))}
            </div>
          )}
          {file && pendingScans.length > 1 && (
            <button
              type="button"
              className="ocr-action"
              disabled={actionsDisabled}
              onClick={() => recognize(pendingScans.map((page) => page.number))}
            >
              <ScanText
                size={16}
                aria-hidden="true"
              /> Nhận dạng các trang scan cần kiểm tra
      </button>
          )}
        </fieldset>
      )}
      {!comparing &&
        pageBands
          .filter(
            (page) =>
              page.status === 'pending' || scannedPages.some((scan) => scan.number === page.number),
          )
          .map((page) => (
            <div
              className="import-detached-page-controls"
              key={page.number}
            >
              {renderPageControls(page)}
            </div>
          ))}
      {showTable ? (
        <>
          <div
            id={comparing ? pdf.id : undefined}
            className={comparing ? 'import-document-comparison' : 'ocr-table-scroll'}
            tabIndex={comparing ? undefined : 0}
            role="region"
            aria-label={
              comparing ? 'Đối chiếu bản gốc và dữ liệu trích xuất' : 'Bảng dữ liệu trích xuất'
            }
          >
            {comparing && (
              <div className="import-document-toolbar">
                <strong>Đối chiếu bản gốc và dữ liệu trích xuất</strong>
                {pdf.url && (
                  <a
                    className="ocr-action"
                    href={pdf.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >Mở bản gốc trong tab mới</a>
                )}
                {pdfError && <span role="alert">{pdfError}</span>}
                {!pdfError && !pdfDocument && <span role="status">Đang tải bản gốc…</span>}
              </div>
            )}
            <div
              ref={comparisonTable}
              className={comparing ? 'import-comparison-table-frame' : undefined}
              style={comparing ? { '--import-source-width': `${sourceWidth}%` } : undefined}
            >
              {comparing && (
                <div
                  className="import-comparison-resizer"
                  role="separator"
                  tabIndex={0}
                  aria-label="Điều chỉnh độ rộng PDF gốc và dữ liệu trích xuất"
                  aria-orientation="vertical"
                  aria-valuemin={25}
                  aria-valuemax={65}
                  aria-valuenow={Math.round(sourceWidth)}
                  aria-valuetext={`PDF gốc ${Math.round(sourceWidth)}%, dữ liệu ${Math.round(100 - sourceWidth)}%`}
                  title="Kéo để chỉnh độ rộng hai bên. Dùng phím mũi tên để điều chỉnh."
                  onPointerDown={(event) => {
                    if (event.button !== 0) {
                      return;
                    }
                    event.preventDefault();
                    resizePointer.current = event.pointerId;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    event.currentTarget.focus({ preventScroll: true });
                  }}
                  onPointerMove={resizeSource}
                  onPointerUp={(event) => {
                    if (resizePointer.current !== event.pointerId) {
                      return;
                    }
                    resizeSource(event);
                    resizePointer.current = null;
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }}
                  onLostPointerCapture={() => {
                    resizePointer.current = null;
                  }}
                  onPointerCancel={() => {
                    resizePointer.current = null;
                  }}
                  onKeyDown={(event) => {
                    const values = {
                      ArrowLeft: sourceWidth - 2,
                      ArrowRight: sourceWidth + 2,
                      Home: 25,
                      End: 65,
                    };
                    if (!(event.key in values)) {
                      return;
                    }
                    event.preventDefault();
                    changeSourceWidth(values[event.key]);
                  }}
                >
                  <span aria-hidden="true">⋮</span>
                </div>
              )}
              <table
                role="table"
                className={
                  comparing
                    ? 'import-review-table import-paired-table'
                    : 'import-review-table import-standalone-table'
                }
              >
                {comparing && (
                  <colgroup>
                    <col className="import-source-column" />
                    <col span={fieldCount} />
                  </colgroup>
                )}
                {!comparing && <caption>Dòng hàng trích xuất · Chọn ô để sửa</caption>}
                {!comparing && (
                  <thead role="rowgroup">
                    <tr role="row">{renderDataHeaders()}</tr>
                  </thead>
                )}
                {comparing ? (
                  pageBands.map((page) => (
                    <ImportPdfPage
                      key={page.number}
                      pdfDocument={pdfDocument}
                      number={page.number}
                    >
                      {(raster) => (
                        <>
                          <tr
                            role="row"
                            className="import-document-page-header"
                          >
                            <td
                              role="cell"
                              colSpan={fieldCount + 1}
                            >
                              {renderPageControls(page, raster?.error)}
                            </td>
                          </tr>
                          {page.bands[0]?.row && (
                            <>
                              {page.number === pageBands[0]?.number && (
                                <tr>
                                  <td />
                                  <td
                                    className="import-comparison-metadata"
                                    colSpan={fieldCount}
                                  >
                                    {renderDocumentHeader()}
                                  </td>
                                </tr>
                              )}
                              <tr className="import-document-field-headers">
                                <td />
                                <ComparisonData
                                  {...dataProps}
                                  heading
                                >
                                  {renderDataHeaders()}
                                </ComparisonData>
                              </tr>
                            </>
                          )}
                          {page.bands.map((band, bandIndex) =>
                            band.row ? (
                              renderItem(draft.items[band.row.index], band, page, raster)
                            ) : bandIndex === 0 ? (
                              <Fragment key={band.start}>
                                <tr
                                  role="row"
                                  className="import-document-page-fragment"
                                >
                                  <td
                                    role="cell"
                                    rowSpan={2}
                                    className="import-comparison-source"
                                  >
                                    <ImportPdfBand
                                      raster={raster}
                                      aspect={page.aspect}
                                      band={band}
                                      label={`Nội dung bản gốc, trang ${page.number}`}
                                    />
                                  </td>
                                  <td
                                    className={
                                      page.number === pageBands[0]?.number
                                        ? 'import-comparison-metadata'
                                        : 'import-unpaired-data'
                                    }
                                    colSpan={fieldCount}
                                  >
                                    {page.number === pageBands[0]?.number && renderDocumentHeader()}
                                    {page.bands.length === 1 &&
                                      page.number === pageBands.at(-1)?.number &&
                                      renderDocumentTotal()}
                                  </td>
                                </tr>
                                <tr className="import-document-field-headers">
                                  <ComparisonData
                                    {...dataProps}
                                    heading
                                  >
                                    {renderDataHeaders()}
                                  </ComparisonData>
                                </tr>
                              </Fragment>
                            ) : (
                              <tr
                                role="row"
                                key={band.start}
                                className="import-document-page-fragment"
                              >
                                <td
                                  role="cell"
                                  className="import-comparison-source"
                                >
                                  <ImportPdfBand
                                    raster={raster}
                                    aspect={page.aspect}
                                    band={band}
                                    label={`Nội dung bản gốc, trang ${page.number}`}
                                  />
                                </td>
                                <td
                                  className={
                                    bandIndex === page.bands.length - 1 &&
                                    page.number === pageBands.at(-1)?.number
                                      ? 'import-comparison-metadata'
                                      : 'import-unpaired-data'
                                  }
                                  colSpan={fieldCount}
                                >
                                  {bandIndex === page.bands.length - 1 &&
                                    page.number === pageBands.at(-1)?.number &&
                                    renderDocumentTotal()}
                                </td>
                              </tr>
                            ),
                          )}
                          {page.number === pageBands.at(-1)?.number && page.bands.at(-1)?.row && (
                            <tr>
                              <td />
                              <td
                                className="import-comparison-metadata"
                                colSpan={fieldCount}
                              >
                                {renderDocumentTotal()}
                              </td>
                            </tr>
                          )}
                        </>
                      )}
                    </ImportPdfPage>
                  ))
                ) : (
                  <tbody role="rowgroup">
                    {!documentItems?.length && (
                      <tr>
                        <td colSpan={fieldCount}>Chưa có dòng hàng.</td>
                      </tr>
                    )}
                    {documentItems?.map((item) => renderItem(item))}
                  </tbody>
                )}
              </table>
            </div>
          </div>
          {!comparing && review && renderDocumentTotal()}
          {review && (
            <div className="ocr-review-footer">
              {review.pages.length > 1 && (
                <label className="ocr-page-select">Trang của dòng mới
          <select
                    value={addedRowPage}
                    disabled={actionsDisabled}
                    onChange={(event) => setAddPage(Number(event.target.value))}
                  >
                    {review.pages.map((page) => (
                      <option
                        key={page.number}
                        value={page.number}
                      >
                        {page.number}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {('invoiceDate' in draft
                ? [['Thêm dòng']]
                : [['Thêm đàn', 'PIANO'], ['Thêm phụ kiện', 'ACCESSORY']]
              ).map(([label, category]) => (
                <button
                  key={label}
                  type="button"
                  className="ocr-action"
                  data-add-row
                  disabled={actionsDisabled}
                  aria-label={`${label} vào trang ${addedRowPage}`}
                  onClick={() => {
                    const next = changeImportRow(draft, addedRowPage, undefined, category);
                    const index = next.pdfReview.rows.findIndex(row => row.id === review.nextId);
                    onChange(next);
                    returnFocus.current = `${index}-usedInstrument`;
                    setEdit({ index, field: 'usedInstrument', text: '', reveal: true });
                  }}
                >
                  <Plus size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        children
      )}
    </div>
  );
}
