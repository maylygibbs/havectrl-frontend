import { Locale, t } from '../i18n/catalog';

export function TablePager({
  locale,
  page,
  pageSize,
  total,
  onPage,
}: {
  locale: Locale;
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const copy = t(locale);
  const pages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const current = Math.min(page, pages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(total, current * pageSize);
  const status = copy.pagerStatus
    .replace('{from}', String(from))
    .replace('{to}', String(to))
    .replace('{total}', String(total));

  return (
    <div className="table-pager">
      <button type="button" className="ghost btn-compact" disabled={current <= 1} onClick={() => onPage(current - 1)}>
        {copy.pagerPrev}
      </button>
      <span className="status">{status}</span>
      <button type="button" className="ghost btn-compact" disabled={current >= pages} onClick={() => onPage(current + 1)}>
        {copy.pagerNext}
      </button>
    </div>
  );
}
