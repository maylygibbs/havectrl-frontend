import { useMemo, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { Autocomplete } from '../../ui/Autocomplete';
import { StatusPill } from '../../ui/ModuleChrome';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { TablePager } from '../../ui/TablePager';
import { TableSearchBar } from '../../ui/TableSearchBar';
import { usePagedResource } from '../../ui/usePagedResource';
import { licenseAlert } from './crew-utils';

function teamName(copy: ReturnType<typeof t>, team: string) {
  if (team === 'operations') return copy.crew.teamOperations;
  if (team === 'maintenance') return copy.crew.teamMaintenance;
  if (team === 'cabin') return copy.crew.teamCabin;
  return team;
}

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddWorker?: () => void;
  empty: string;
};

export function CrewDirectory({ locale, token, reloadToken = 0, selectedId, onSelect, onAddWorker, empty }: Props) {
  const copy = t(locale);
  const [baseFilter, setBaseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [positionFilter, setPositionFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [horizon, setHorizon] = useState(30);
  const extraQuery = useMemo(
    () => ({
      status: statusFilter === 'all' ? '' : statusFilter,
      base: baseFilter,
      position: positionFilter,
      team: teamFilter,
    }),
    [statusFilter, baseFilter, positionFilter, teamFilter],
  );
  const list = usePagedResource('/crew', token, reloadToken, undefined, extraQuery);
  const items = list.items.map((row) => ({
    id: String(row.id),
    title: String(row.full_name ?? '—'),
    employeeCode: String(row.employee_code ?? '—'),
    position: String(row.position ?? '—'),
    base: String(row.base ?? '—'),
    team: String(row.team ?? ''),
    licenseExpires: String(row.license_expires ?? ''),
    status: String(row.status ?? 'active'),
    photoId: String(row.photo_id ?? '') || null,
  }));
  const bases = useMemo(
    () => [...new Set(items.map((item) => item.base).filter(Boolean).concat(baseFilter ? [baseFilter] : []))].sort(),
    [items, baseFilter],
  );
  const positions = useMemo(
    () =>
      [...new Set(items.map((item) => item.position).filter(Boolean).concat(positionFilter ? [positionFilter] : []))].sort(),
    [items, positionFilter],
  );
  const teams = useMemo(
    () => [...new Set(items.map((item) => item.team).filter(Boolean).concat(teamFilter ? [teamFilter] : []))].sort(),
    [items, teamFilter],
  );

  return (
    <aside className="crew-directory panel-light">
      <header className="panel-head crew-directory-head">
        <h2>{copy.crew.directory}</h2>
        {onAddWorker ? (
          <button
            type="button"
            className="crew-add-worker"
            aria-label={copy.crew.addUser}
            onClick={onAddWorker}
          >
            <PeoplePlusIcon />
            <span className="users-tip">{copy.crew.addUser}</span>
          </button>
        ) : null}
      </header>

      {list.total > 0 || list.q ? <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} id="crew-dir-search" /> : null}

      <div className="magic-filters" role="group" aria-label={copy.crew.status}>
        <button type="button" className={`magic-chip${statusFilter === 'all' ? ' is-on' : ''}`} onClick={() => setStatusFilter('all')}>
          {copy.crew.filterAll}
        </button>
        <button type="button" className={`magic-chip${statusFilter === 'active' ? ' is-on' : ''}`} onClick={() => setStatusFilter('active')}>
          {copy.crew.filterActive}
        </button>
        <button type="button" className={`magic-chip${statusFilter === 'inactive' ? ' is-on' : ''}`} onClick={() => setStatusFilter('inactive')}>
          {copy.crew.filterInactive}
        </button>
      </div>
      <div className="crew-filters" role="group" aria-label={copy.crew.filters}>
        <Autocomplete
          options={bases.map((value) => ({ value, label: value }))}
          values={baseFilter ? [baseFilter] : []}
          placeholder={copy.crew.allBases}
          emptyLabel={copy.empty}
          onChange={(values) => setBaseFilter(values[0] ?? '')}
        />
        <Autocomplete
          options={positions.map((value) => ({ value, label: value }))}
          values={positionFilter ? [positionFilter] : []}
          placeholder={copy.crew.allPositions}
          emptyLabel={copy.empty}
          onChange={(values) => setPositionFilter(values[0] ?? '')}
        />
        <Autocomplete
          options={teams.map((value) => ({ value, label: teamName(copy, value) }))}
          values={teamFilter ? [teamFilter] : []}
          placeholder={copy.crew.allTeams}
          emptyLabel={copy.empty}
          onChange={(values) => setTeamFilter(values[0] ?? '')}
        />
        <div className="crew-horizon">
          <p className="crew-horizon-label">{copy.crew.horizon}</p>
          <p className="status">{copy.crew.horizonHint}</p>
          <div className="magic-filters" role="group" aria-label={copy.crew.horizon}>
            {[7, 30, 60, 90].map((days) => (
              <button
                key={days}
                type="button"
                className={`magic-chip${horizon === days ? ' is-on' : ''}`}
                onClick={() => setHorizon(days)}
              >
                {copy.crew.horizonDays.replace('{days}', String(days))}
              </button>
            ))}
          </div>
        </div>
        {baseFilter || statusFilter !== 'all' || positionFilter || teamFilter ? (
          <button
            type="button"
            className="ghost btn-compact"
            onClick={() => {
              setBaseFilter('');
              setStatusFilter('all');
              setPositionFilter('');
              setTeamFilter('');
            }}
          >
            {copy.crew.clearFilters}
          </button>
        ) : null}
      </div>

      {list.loading && items.length === 0 ? (
        <p className="status">{copy.loading}</p>
      ) : list.total === 0 ? (
        <p className="status">{empty}</p>
      ) : (
        <>
          <ul className="crew-directory-list">
            {items.map((item) => {
              const alert = licenseAlert(item.licenseExpires, horizon);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={item.id === selectedId ? 'crew-directory-item on' : 'crew-directory-item'}
                    onClick={() => onSelect(item.id)}
                  >
                    <PersonAvatar name={item.title} photoId={item.photoId} token={token} />
                    <span className="crew-directory-body">
                      <span className="crew-directory-name">{item.title}</span>
                      <span className="crew-directory-meta">
                        {item.employeeCode} · {item.position}
                      </span>
                      <span className="crew-directory-meta">{item.base}</span>
                    </span>
                    <span className="crew-directory-badges">
                      {alert === 'warn' || alert === 'expired' ? (
                        <span className={`crew-alert crew-alert-${alert}`} title={copy.crew.licenseAlert}>
                          !
                        </span>
                      ) : null}
                      <StatusPill
                        status={item.status}
                        label={item.status === 'inactive' ? copy.crew.statusInactive : copy.crew.statusActive}
                      />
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

function PeoplePlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="2.6" />
      <circle cx="15.2" cy="9" r="2.2" />
      <path d="M3.4 19c1.3-2.8 3.5-4.2 5.6-4.2 1.6 0 3 .7 4.2 1.9" />
      <path d="M18.6 15.2v5.2M16 17.8h5.2" />
    </svg>
  );
}
