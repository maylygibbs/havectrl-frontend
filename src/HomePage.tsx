import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { Locale, t } from './i18n/catalog';
import { operationalStatusLabel } from './modules/flights/flight-labels';
import { NavIcon } from './navIcons';

export type HomeModule =
  | 'crew'
  | 'aircraft'
  | 'flights'
  | 'operations'
  | 'maintenance'
  | 'sms'
  | 'communication'
  | 'library'
  | 'training';

type TechnicalGroup = { state: string; count: number };

type HomeTodayItem = {
  id: string;
  kind: 'status' | 'action';
  module: HomeModule;
  value: number;
  tone: 'muted' | 'info' | 'ok' | 'warn';
};

export type HomeData = {
  updatedAt: string;
  date: string;
  base: string;
  bases: string[];
  available: Record<string, boolean>;
  nextAssignment: {
    activity: string;
    startsAt: string;
    endsAt: string;
    flightCode: string | null;
    origin: string | null;
    destination: string | null;
    registration: string | null;
    route: string | null;
  } | null;
  counts: {
    crew?: number | null;
    aircraft?: number | null;
    flightsToday?: number | null;
    serviceRequests?: number | null;
    maintenanceDue?: number | null;
    communication?: number | null;
    library?: number | null;
    training?: number | null;
    openSmsReports?: number | null;
  };
  today: HomeTodayItem[];
  flights: {
    id?: string;
    code: string;
    origin: string;
    destination: string;
    status: string;
    eobt?: string;
    flight_date?: string;
    registration?: string;
  }[];
  fleet: {
    total: number;
    simulators: number;
    technical: TechnicalGroup[];
    unknownTechnical: number;
    movement: { ground: number; unknown: number };
  };
  alerts: {
    key: string;
    type: string;
    module: HomeModule;
    title: string;
    subject: string;
    dueOn: string | null;
    acknowledged: boolean;
  }[];
  tasks: { id: string; module: HomeModule; title: string; subject: string; status: string }[];
  activity: { at: string; kind: string; module: HomeModule; text: string }[];
  smsPublished: { id: string; title: string }[];
  systemStatus: { level: string; tracking: string; weather: string; banner: string };
};

type Props = {
  locale: Locale;
  token: string;
  brandingName?: string;
  onOpenModule: (id: HomeModule) => void;
};

export function HomePage({ locale, token, brandingName, onOpenModule }: Props) {
  const copy = t(locale);
  const home = copy.home;
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [base, setBase] = useState('');
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activitySearch, setActivitySearch] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ date, base });
    void api<HomeData>(`/home?${query}`, token)
      .then((payload) => {
        if (!abort.signal.aborted) setData(payload);
      })
      .catch((err: unknown) => {
        if (!abort.signal.aborted) {
          setData(null);
          setError(err instanceof Error ? err.message : copy.empty);
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [token, date, base, reload, copy.empty]);

  const activityVisible = useMemo(() => {
    const rows = data?.activity ?? [];
    const q = activitySearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((item) => `${item.kind} ${item.text}`.toLowerCase().includes(q));
  }, [data?.activity, activitySearch]);

  const cards = (
    [
      data?.counts.crew != null
        ? { key: 'crew' as const, label: home.cardCrew, value: data.counts.crew, hint: home.cardCrewHint }
        : null,
      data?.counts.aircraft != null
        ? { key: 'aircraft' as const, label: home.cardAircraft, value: data.counts.aircraft, hint: home.cardAircraftHint }
        : null,
      data?.counts.flightsToday != null
        ? { key: 'flights' as const, label: home.cardFlights, value: data.counts.flightsToday, hint: home.cardFlightsHint }
        : null,
      data?.counts.serviceRequests != null
        ? { key: 'operations' as const, label: home.cardServices, value: data.counts.serviceRequests, hint: home.cardServicesHint }
        : null,
      data?.counts.maintenanceDue != null
        ? {
            key: 'maintenance' as const,
            label: home.cardMaintenance,
            value: data.counts.maintenanceDue,
            hint: home.cardMaintenanceHint,
          }
        : null,
      data?.counts.communication != null
        ? {
            key: 'communication' as const,
            label: home.cardCommunication,
            value: data.counts.communication,
            hint: home.cardCommunicationHint,
          }
        : null,
      data?.counts.library != null
        ? { key: 'library' as const, label: home.cardLibrary, value: data.counts.library, hint: home.cardLibraryHint }
        : null,
      data?.counts.training != null
        ? { key: 'training' as const, label: home.cardTraining, value: data.counts.training, hint: home.cardTrainingHint }
        : null,
    ] as const
  ).filter(Boolean) as { key: HomeModule; label: string; value: number; hint: string }[];

  async function acknowledge(key: string) {
    await api('/home/alerts/ack', token, { method: 'POST', body: JSON.stringify({ key }) });
    setReload((n) => n + 1);
  }

  function onFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReload((n) => n + 1);
  }

  const known = Boolean(data) && !loading && !error;
  const banner =
    error || !data
      ? home.sourceUnavailable
      : data.systemStatus.banner === 'externalUnavailable'
        ? home.externalUnavailable
        : data.systemStatus.banner === 'partial'
          ? home.partialData
          : home.internalOk;
  const technicalLabel: Record<string, string> = {
    in_service: home.inService,
    in_maintenance: home.inMaintenance,
    restricted: home.restricted,
    unavailable: home.unavailable,
    unknown: home.unknown,
  };

  return (
    <div className="home">
      <section className="hero" aria-label="HAVECTRL">
        <img className="hero-photo" src="/heroes/hero-home.jpeg" alt="" />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-brand">HAVECTRL</p>
          <h1 className="hero-title">{home.heroTitle}</h1>
          <p className="hero-sub">{home.heroSub}</p>
          <div className="hero-progress" aria-hidden="true" />
          {brandingName ? <p className="hero-tenant">{brandingName}</p> : null}
        </div>
        <p className="hero-meta">{home.heroCaption}</p>
      </section>

      <form className="home-filters" onSubmit={onFilter}>
        <label>
          {home.dateUtc}
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label>
          {home.base}
          <select value={base} onChange={(event) => setBase(event.target.value)}>
            <option value="">{home.allBases}</option>
            {(data?.bases ?? []).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <span className="home-updated">
          {loading ? home.updating : data?.updatedAt ? new Date(data.updatedAt).toLocaleTimeString() : '—'}
        </span>
        <button type="submit" className="ghost btn-compact home-refresh" disabled={loading}>
          <RefreshIcon />
          {home.refresh}
        </button>
      </form>

      {error ? (
        <p className="error" role="alert">
          {home.sourceUnavailable}
        </p>
      ) : null}

      {data?.nextAssignment ? (
        <section className="panel-light home-next">
          <header className="panel-head">
            <h2>{home.nextAssignment}</h2>
            <button type="button" className="ghost btn-compact" onClick={() => onOpenModule('crew')}>
              {home.openCrew}
            </button>
          </header>
          <p>
            <strong>{data.nextAssignment.flightCode || data.nextAssignment.activity}</strong>
            {' · '}
            {data.nextAssignment.origin || '—'} → {data.nextAssignment.destination || '—'}
            {' · '}
            {data.nextAssignment.registration || '—'}
          </p>
          <p className="status">{new Date(data.nextAssignment.startsAt).toLocaleString()}</p>
        </section>
      ) : null}

      {cards.length > 0 ? (
        <section className="metric-grid" aria-label={home.overview}>
          {cards.map((card) => (
            <button key={card.key} type="button" className="metric-card" onClick={() => onOpenModule(card.key)}>
              <span className="metric-label">
                <span className="metric-mark" data-icon={card.key}>
                  <NavIcon id={card.key} />
                </span>
                <span>{card.label}</span>
              </span>
              <strong className="metric-value">{loading ? '…' : card.value}</strong>
              <span className="metric-hint">{card.hint}</span>
            </button>
          ))}
        </section>
      ) : null}

      {(data?.today ?? []).length > 0 ? (
        <TodayBoard
          items={data?.today ?? []}
          loading={loading}
          copy={home}
          onOpenModule={onOpenModule}
        />
      ) : null}

      <div className="home-grid">
        <section className="panel-light">
          <header className="panel-head">
            <h2>{home.todaysFlights}</h2>
            {data?.available.flights ? (
              <button type="button" className="ghost btn-compact" onClick={() => onOpenModule('flights')}>
                {home.openFlights}
              </button>
            ) : null}
          </header>
          {!data?.available.flights ? (
            <p className="status">{home.widgetOmitted}</p>
          ) : loading ? (
            <p className="status">{home.loadingFlights}</p>
          ) : error ? (
            <p className="status">{home.sourceUnavailable}</p>
          ) : data.flights.length === 0 ? (
            <p className="status">{home.noFlights}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{home.colTime}</th>
                    <th>{home.colFlight}</th>
                    <th>{home.colRoute}</th>
                    <th>{home.colAircraft}</th>
                    <th>{home.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.flights.map((row) => (
                    <tr key={String(row.id ?? row.code)}>
                      <td>{row.eobt || '—'}</td>
                      <td>
                        <button type="button" className="linkish" onClick={() => onOpenModule('flights')}>
                          {row.code}
                        </button>
                      </td>
                      <td>
                        {row.origin} → {row.destination}
                      </td>
                      <td>{row.registration || '—'}</td>
                      <td>
                        <StatusPill status={row.status} label={operationalStatusLabel(locale, row.status)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="home-caption">{home.flightsCaption}</p>
        </section>

        <aside className="home-side">
          <section className="panel-light">
            <header className="panel-head">
              <h2>{home.fleetOverview}</h2>
              {data?.available.aircraft ? (
                <button type="button" className="ghost btn-compact" onClick={() => onOpenModule('aircraft')}>
                  {home.openAircraft}
                </button>
              ) : null}
            </header>
            {!data?.available.aircraft ? (
              <p className="status">{home.widgetOmitted}</p>
            ) : (
              <FleetDonut
                total={data.fleet.total}
                groups={data.fleet.technical}
                unknown={data.fleet.unknownTechnical}
                ground={data.fleet.movement.ground}
                simulators={data.fleet.simulators}
                labels={technicalLabel}
                copy={home}
                loading={loading}
              />
            )}
          </section>

          <section className="panel-light">
            <header className="panel-head">
              <h2>{home.alerts}</h2>
            </header>
            {!known || !data?.alerts.length ? (
              <p className="status">{loading ? home.updating : error ? home.sourceUnavailable : home.noAlerts}</p>
            ) : (
              <ul className="activity-list">
                {data.alerts.map((item) => (
                  <li key={item.key}>
                    <div>
                      <p>
                        <strong>{item.title}</strong> · {item.subject}
                        {item.dueOn ? ` · ${item.dueOn}` : ''}
                      </p>
                      <div className="actions">
                        <button type="button" className="ghost btn-compact" onClick={() => onOpenModule(item.module)}>
                          {home.open}
                        </button>
                        {!item.acknowledged ? (
                          <button type="button" className="ghost btn-compact" onClick={() => void acknowledge(item.key)}>
                            {home.acknowledge}
                          </button>
                        ) : (
                          <span className="status">{home.acknowledged}</span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="home-caption">{home.ackCaption}</p>
          </section>
        </aside>
      </div>

      <div className="home-grid">
        <section className="panel-light">
          <header className="panel-head">
            <h2>{home.myTasks}</h2>
          </header>
          {!data?.tasks.length ? (
            <p className="status">{loading ? home.updating : home.noTasks}</p>
          ) : (
            <ul className="activity-list">
              {data.tasks.map((item) => (
                <li key={`${item.module}-${item.id}`}>
                  <button type="button" className="linkish" onClick={() => onOpenModule(item.module)}>
                    {item.title} · {item.subject}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel-light">
          <header className="panel-head">
            <h2>{home.recentActivity}</h2>
          </header>
          {!activityVisible.length ? (
            <p className="status">{loading ? home.updating : home.noActivity}</p>
          ) : (
            <>
              <label className="home-activity-search">
                {copy.tableSearch}
                <input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} />
              </label>
              <ul className="activity-list">
                {activityVisible.map((item, index) => (
                  <li key={`${item.module}-${index}`}>
                    <span className="activity-dot" data-kind={item.kind} />
                    <button type="button" className="linkish" onClick={() => onOpenModule(item.module)}>
                      {item.text}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {data?.available.sms ? (
        <section className="panel-light home-sms">
          <header className="panel-head">
            <h2>SMS</h2>
            <button type="button" onClick={() => onOpenModule('sms')}>
              {home.reportSafety}
            </button>
          </header>
          {data.available.smsFile && data.counts.openSmsReports != null ? (
            <p>
              {home.openReports}: <strong>{data.counts.openSmsReports}</strong>
            </p>
          ) : (
            <p className="status">{home.smsReserved}</p>
          )}
          {data.smsPublished.length > 0 ? (
            <ul className="activity-list">
              {data.smsPublished.map((doc) => (
                <li key={doc.id}>
                  <button type="button" className="linkish" onClick={() => onOpenModule('sms')}>
                    {doc.title}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <footer className="system-bar" data-level={data?.systemStatus.level ?? 'partial'}>
        <span className="system-shield" aria-hidden="true" />
        <p>{banner}</p>
      </footer>
    </div>
  );
}

function todayLabel(copy: ReturnType<typeof t>['home'], id: string) {
  const labels: Record<string, string> = {
    'flights.planned': copy.todayPlanned,
    'flights.assigned': copy.todayAssigned,
    'flights.ready': copy.todayReady,
    'flights.departed': copy.todayDeparted,
    'flights.arrived': copy.todayArrived,
    'flights.cancelled': copy.todayCancelled,
    'flights.other': copy.todayOther,
    'flights.fplPending': copy.todayFplPending,
    'flights.logPending': copy.todayLogPending,
    'crew.unlinkedDuties': copy.todayUnlinkedDuties,
    'aircraft.restricted': copy.todayRestricted,
    'maintenance.discrepanciesOpen': copy.todayDiscrepanciesOpen,
    'maintenance.discrepanciesDeferred': copy.todayDiscrepanciesDeferred,
    'maintenance.inspectionsHorizon': copy.todayInspectionsHorizon,
    'maintenance.mxLogPending': copy.todayMxLogPending,
    'operations.expensesToReview': copy.todayExpensesReview,
    'operations.expensesReturned': copy.todayExpensesReturned,
    'communication.minutesToAck': copy.todayMinutesAck,
    'library.underReview': copy.todayLibraryReview,
    'training.toSign': copy.todayTrainingSign,
    'sms.actionsOverdue': copy.todaySmsActions,
  };
  return labels[id] ?? id;
}

function TodayBoard({
  items,
  loading,
  copy,
  onOpenModule,
}: {
  items: HomeTodayItem[];
  loading: boolean;
  copy: ReturnType<typeof t>['home'];
  onOpenModule: (id: HomeModule) => void;
}) {
  const statuses = items.filter((row) => row.kind === 'status');
  const actions = items.filter((row) => row.kind === 'action');
  return (
    <section className="panel-light home-today" aria-label={copy.todayByStatus}>
      <header className="panel-head">
        <h2>{copy.todayByStatus}</h2>
      </header>
      {statuses.length > 0 ? (
        <div className="home-today-group">
          <p className="home-today-label">{copy.todayFlights}</p>
          <div className="home-today-chips">
            {statuses.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`home-today-chip pill-${item.tone}`}
                onClick={() => onOpenModule(item.module)}
              >
                <NavIcon id={item.module} />
                <span>{todayLabel(copy, item.id)}</span>
                <strong>{loading ? '…' : item.value}</strong>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {actions.length > 0 ? (
        <div className="home-today-group">
          <p className="home-today-label">{copy.todayActions}</p>
          <div className="home-today-actions">
            {actions.map((item) => (
              <button
                key={item.id}
                type="button"
                className="home-today-tile"
                data-tone={item.tone}
                onClick={() => onOpenModule(item.module)}
              >
                <span className="metric-label">
                  <span className="metric-mark" data-icon={item.module}>
                    <NavIcon id={item.module} />
                  </span>
                  <span>{todayLabel(copy, item.id)}</span>
                </span>
                <strong className="metric-value">{loading ? '…' : item.value}</strong>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <p className="home-caption">{copy.todayCaption}</p>
    </section>
  );
}

function StatusPill({ status, label }: { status: string; label: string }) {
  const tone =
    status === 'arrived' || status === 'on_time'
      ? 'ok'
      : status === 'assigned' || status === 'ready'
        ? 'info'
        : status === 'planned' || status === 'scheduled'
          ? 'muted'
          : 'warn';
  return <span className={`pill pill-${tone}`}>{label}</span>;
}

function FleetDonut({
  total,
  groups,
  unknown,
  ground,
  simulators,
  labels,
  copy,
  loading,
}: {
  total: number;
  groups: TechnicalGroup[];
  unknown: number;
  ground: number;
  simulators: number;
  labels: Record<string, string>;
  copy: ReturnType<typeof t>['home'];
  loading: boolean;
}) {
  const colors: Record<string, string> = {
    in_service: '#22c55e',
    in_maintenance: '#eab308',
    restricted: '#f97316',
    unavailable: '#94a3b8',
    unknown: '#e2e8f0',
  };
  const denom = Math.max(total, 1);
  let cursor = 0;
  const stops: string[] = [];
  for (const group of groups.filter((row) => row.count > 0)) {
    const next = cursor + (group.count / denom) * 100;
    stops.push(`${colors[group.state] ?? '#e2e8f0'} ${cursor}% ${next}%`);
    cursor = next;
  }
  const gradient = `conic-gradient(${stops.length ? stops.join(', ') : '#e2e8f0 0 100%'})`;

  return (
    <div className="fleet">
      <div className="donut" style={{ background: gradient }} aria-hidden="true">
        <div className="donut-hole">
          <strong>{loading ? '…' : total}</strong>
          <span>{copy.fleetTotal}</span>
        </div>
      </div>
      <ul className="fleet-legend">
        {groups.map((row) => (
          <li key={row.state}>
            <span className={`swatch ${row.state}`} /> {labels[row.state] ?? row.state} · {row.count}
          </li>
        ))}
      </ul>
      {unknown > 0 ? (
        <p className="home-caption">
          {copy.unknownTechnical}: {unknown}
        </p>
      ) : null}
      <p className="home-caption">
        {copy.movementGround}: {ground} · {copy.airborneUnavailable}
      </p>
      {simulators > 0 ? (
        <p className="home-caption">
          {copy.fleetSimulators}: {simulators}
        </p>
      ) : null}
      <p className="home-caption">{copy.fleetCaption}</p>
    </div>
  );
}

function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}
