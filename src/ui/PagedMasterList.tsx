import { Locale, t } from '../i18n/catalog';
import { StatusPill } from './ModuleChrome';
import { TablePager } from './TablePager';
import { TableSearchBar } from './TableSearchBar';
import { usePagedResource } from './usePagedResource';

export function PagedMasterList({
  path,
  token,
  reloadToken = 0,
  title,
  selectedId,
  onSelect,
  empty,
  locale,
  mapItem,
}: {
  path: string;
  token: string;
  reloadToken?: number;
  title: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  empty: string;
  locale: Locale;
  mapItem: (row: Record<string, unknown>) => { id: string; title: string; subtitle?: string; status?: string };
}) {
  const copy = t(locale);
  const list = usePagedResource(path, token, reloadToken);
  const items = list.items.map(mapItem);

  return (
    <aside className="master-list panel-light">
      <header className="panel-head">
        <h2>{title}</h2>
      </header>
      {list.total > 0 || list.q ? <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} /> : null}
      {list.loading && items.length === 0 ? (
        <p className="status">{copy.loading}</p>
      ) : list.total === 0 ? (
        <p className="status">{empty}</p>
      ) : (
        <>
          <ul className="master-items">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={item.id === selectedId ? 'master-item on' : 'master-item'}
                  onClick={() => onSelect(item.id)}
                >
                  <span className="master-item-title">{item.title}</span>
                  {item.subtitle ? <span className="master-item-sub">{item.subtitle}</span> : null}
                  {item.status ? <StatusPill status={item.status} /> : null}
                </button>
              </li>
            ))}
          </ul>
          <TablePager
            locale={locale}
            page={list.page}
            pageSize={list.pageSize}
            total={list.total}
            onPage={list.setPage}
          />
        </>
      )}
    </aside>
  );
}
