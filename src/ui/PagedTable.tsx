import type { ReactNode } from 'react';
import { columnLabel, Locale, t } from '../i18n/catalog';
import { TablePager } from './TablePager';
import { TableSearchBar } from './TableSearchBar';
import { usePagedResource } from './usePagedResource';
import { cellText } from './table';

function FolderIcon({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {open ? (
        <>
          <path d="M3 10h18l-1.6 8H4.6z" />
          <path d="M3 10V8h6l2-2h8v2" />
        </>
      ) : (
        <path d="M4 6h7l2 2h7v10H4z" />
      )}
    </svg>
  );
}

export function PagedTable({
  path,
  token,
  reloadToken = 0,
  columns,
  locale,
  onOpen,
  searchable = true,
  extraQuery,
  renderActions,
  renderCell,
  selectedId,
}: {
  path: string;
  token: string;
  reloadToken?: number;
  columns: string[];
  locale: Locale;
  onOpen?: (id: string, row: Record<string, unknown>) => void;
  searchable?: boolean;
  extraQuery?: Record<string, string>;
  renderActions?: (row: Record<string, unknown>) => ReactNode;
  renderCell?: (column: string, row: Record<string, unknown>) => ReactNode;
  compactOpen?: boolean;
  selectedId?: string | null;
}) {
  const copy = t(locale);
  const list = usePagedResource(path, token, reloadToken, undefined, extraQuery);

  return (
    <div className="table-stack">
      {searchable ? <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="status">{copy.loading}</p>
      ) : list.total === 0 ? (
        <p className="status">{copy.empty}</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column}>{columnLabel(locale, column)}</th>
                  ))}
                  {onOpen || renderActions ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {list.items.map((row, index) => {
                  const open = selectedId != null && selectedId !== '' && String(row.id) === String(selectedId);
                  return (
                  <tr key={String(row.id ?? index)} className={open ? 'is-open' : undefined} aria-current={open ? 'true' : undefined}>
                    {columns.map((column) => (
                      <td key={column}>{renderCell ? renderCell(column, row) : cellText(row[column])}</td>
                    ))}
                    {onOpen || renderActions ? (
                      <td>
                        {renderActions ? renderActions(row) : null}
                        {onOpen ? (
                          <button
                            type="button"
                            className="ghost settings-icon-button"
                            aria-label={copy.open}
                            aria-pressed={open}
                            onClick={() => onOpen(String(row.id), row)}
                          >
                            <FolderIcon open={open} />
                            <span className="users-tip">{copy.open}</span>
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePager
            locale={locale}
            page={list.page}
            pageSize={list.pageSize}
            total={list.total}
            onPage={list.setPage}
          />
        </>
      )}
    </div>
  );
}
