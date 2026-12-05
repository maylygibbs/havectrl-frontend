import { useEffect, useMemo, useRef, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { Autocomplete } from '../../ui/Autocomplete';
import { TablePager } from '../../ui/TablePager';
import { TableSearchBar } from '../../ui/TableSearchBar';
import { usePagedResource } from '../../ui/usePagedResource';
import { AssetPhoto } from './AssetPhoto';
import { expiryAlert } from './aircraft-utils';

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  kind: string;
  selectedId: string | null;
  bases: string[];
  onSelect: (id: string) => void;
  onVisibleIds?: (kind: string, ids: string[]) => void;
  onAdd?: () => void;
};

export function AircraftDirectory({ locale, token, reloadToken = 0, kind, selectedId, bases, onSelect, onVisibleIds, onAdd }: Props) {
  const copy = t(locale);
  const [baseFilter, setBaseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [recordFilter, setRecordFilter] = useState('');
  const [useFilter, setUseFilter] = useState('');
  const extraQuery = useMemo(
    () => ({
      kind,
      status: statusFilter,
      recordStatus: recordFilter,
      base: baseFilter,
      use: useFilter,
    }),
    [kind, statusFilter, recordFilter, baseFilter, useFilter],
  );
  const list = usePagedResource('/aircraft', token, reloadToken, undefined, extraQuery);
  const items = list.items.map((row) => ({
    id: String(row.id),
    kind: String(row.kind ?? kind),
    registration: String(row.registration ?? '—'),
    model: String(row.model ?? '—'),
    base: String(row.base ?? '—'),
    technicalStatus: String(row.technical_status ?? 'unknown'),
    recordStatus: String(row.record_status ?? 'active'),
    operations: Boolean(row.operations),
    training: Boolean(row.training),
    photoId: String(row.photo_id ?? '') || null,
    nextExpiry: String(row.next_expiry ?? '') || null,
    openDiscrepancies: Number(row.open_discrepancies ?? 0),
  }));
  const baseOptions = useMemo(
    () => [...new Set([...bases, ...(baseFilter ? [baseFilter] : [])])].sort(),
    [bases, baseFilter],
  );
  const visibleKey = items
    .filter((item) => item.kind === kind)
    .map((item) => item.id)
    .join(',');
  const reported = useRef('');
  useEffect(() => {
    if (!onVisibleIds || list.loading) return;
    if (items.length > 0 && items.every((item) => item.kind !== kind)) return;
    const stamp = `${kind}:${visibleKey}`;
    if (reported.current === stamp) return;
    reported.current = stamp;
    onVisibleIds(kind, visibleKey ? visibleKey.split(',') : []);
  }, [items, kind, list.loading, onVisibleIds, visibleKey]);

  return (
    <aside className="crew-directory panel-light">
      <header className="panel-head crew-directory-head">
        <h2>{kind === 'simulator' ? copy.aircraftForm.simulators : copy.sections.fleet}</h2>
        {onAdd ? (
          <button type="button" className="crew-add-worker" aria-label={copy.aircraftForm.newAsset} onClick={onAdd}>
            <PlusIcon />
            <span className="users-tip">{copy.aircraftForm.newAsset}</span>
          </button>
        ) : null}
      </header>

      {list.total > 0 || list.q ? <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} id="aircraft-dir-search" /> : null}

      <div className="crew-filters" role="group" aria-label={copy.aircraftForm.filters}>
        <Autocomplete
          options={baseOptions.map((value) => ({ value, label: value }))}
          values={baseFilter ? [baseFilter] : []}
          placeholder={copy.aircraftForm.allBases}
          emptyLabel={copy.empty}
          onChange={(values) => setBaseFilter(values[0] ?? '')}
        />
        <select value={recordFilter} onChange={(event) => setRecordFilter(event.target.value)} aria-label={copy.aircraftForm.recordStatus}>
          <option value="">{copy.aircraftForm.allRecordStatuses}</option>
          <option value="draft">{copy.aircraftForm.recordDraft}</option>
          <option value="active">{copy.aircraftForm.recordActive}</option>
          <option value="archived">{copy.aircraftForm.recordArchived}</option>
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label={copy.aircraftForm.technicalStatus}>
          <option value="">{copy.aircraftForm.allStatuses}</option>
          <option value="unknown">{copy.aircraftForm.statusUnknown}</option>
          <option value="in_service">{copy.aircraftForm.statusInService}</option>
          <option value="in_maintenance">{copy.aircraftForm.statusInMaintenance}</option>
          <option value="restricted">{copy.aircraftForm.statusRestricted}</option>
          <option value="unavailable">{copy.aircraftForm.statusUnavailable}</option>
        </select>
        <select value={useFilter} onChange={(event) => setUseFilter(event.target.value)} aria-label={copy.aircraftForm.use}>
          <option value="">{copy.aircraftForm.allUses}</option>
          <option value="operations">{copy.aircraftForm.useOperations}</option>
          <option value="training">{copy.aircraftForm.useTraining}</option>
          <option value="inventory">{copy.aircraftForm.useInventory}</option>
        </select>
      </div>

      {list.loading || (items.length > 0 && items.every((item) => item.kind !== kind)) ? (
        <p className="status">{copy.loading}</p>
      ) : items.filter((item) => item.kind === kind).length === 0 ? (
        <p className="status">{kind === 'simulator' ? copy.aircraftForm.emptySimulators : copy.aircraftForm.emptyFleet}</p>
      ) : (
        <>
          <ul className="crew-directory-list">
            {items.filter((item) => item.kind === kind).map((item) => {
              const alert = expiryAlert(item.nextExpiry);
              return (
              <li key={item.id}>
                <button
                  type="button"
                  className={item.id === selectedId ? 'crew-directory-item on' : 'crew-directory-item'}
                  onClick={() => onSelect(item.id)}
                >
                  <AssetPhoto photoId={item.photoId} token={token} />
                  <span className="crew-directory-body">
                    <span className="crew-directory-name">{item.registration}</span>
                    <span className="crew-directory-meta">
                      {item.model} · {item.base}
                    </span>
                    <span className="crew-directory-meta">
                      {item.operations || item.training
                        ? [item.operations ? copy.aircraftForm.useOperations : '', item.training ? copy.aircraftForm.useTraining : '']
                            .filter(Boolean)
                            .join(' · ')
                        : copy.aircraftForm.useInventory}
                    </span>
                  </span>
                  <span className="crew-directory-badges">
                    {item.openDiscrepancies > 0 ? (
                      <span className="crew-alert crew-alert-expired" title={copy.aircraftForm.openFindings}>
                        {item.openDiscrepancies}
                      </span>
                    ) : null}
                    {alert ? (
                      <span className={`crew-alert crew-alert-${alert}`} title={copy.aircraftForm.expiryAlert}>
                        !
                      </span>
                    ) : null}
                    <span className={`ac-status-dot ac-status-${item.technicalStatus}`} title={technicalLabel(copy, item.technicalStatus)} />
                  </span>
                </button>
              </li>
              );
            })}
          </ul>
          <TablePager locale={locale} page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />
        </>
      )}
    </aside>
  );
}

function technicalLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'in_service') return copy.aircraftForm.statusInService;
  if (status === 'in_maintenance') return copy.aircraftForm.statusInMaintenance;
  if (status === 'restricted') return copy.aircraftForm.statusRestricted;
  if (status === 'unavailable') return copy.aircraftForm.statusUnavailable;
  return copy.aircraftForm.statusUnknown;
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
