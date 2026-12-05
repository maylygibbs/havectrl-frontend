import { Locale, t } from '../../i18n/catalog';
import { DataPanel } from '../../ui/ModuleChrome';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { cellText } from '../../ui/table';

type Report = {
  flightMinutes: number;
  blockMinutes: number;
  creditedMinutes: number;
  nightMinutes: number;
  instrumentMinutes: number;
  simulatorMinutes: number;
  partialHistory: boolean;
  windows: { months: number; flightMinutes: number; simulatorMinutes: number }[];
  byMonth: { month: string; flightMinutes: number; simulatorMinutes: number }[];
  byRegistration: { registration: string; minutes: number }[];
  byFunction: { functionCode: string; minutes: number }[];
};

type Props = {
  locale: Locale;
  token?: string;
  detail: Record<string, unknown> | null;
  fileAccess?: boolean;
  onExport: (kind: 'profile' | 'schedule' | 'experience') => void;
  onAddPrevious: (
    origin: string,
    minutes: string,
    asOf: string,
    category: string,
    night: string,
    instrument: string,
  ) => Promise<boolean>;
};

function hoursLabel(value: number) {
  return `${(value / 60).toFixed(1)} h`;
}

export function CrewExperiencePanel({ locale, token, detail, fileAccess = true, onExport, onAddPrevious }: Props) {
  const copy = t(locale);
  if (!detail) {
    return <p className="status">{copy.crew.selectWorker}</p>;
  }
  if (!fileAccess) {
    return <p className="status">{copy.crew.fileClosed}</p>;
  }
  const report = (detail.experienceReport as Report | undefined) ?? {
    flightMinutes: 0,
    blockMinutes: 0,
    creditedMinutes: 0,
    nightMinutes: 0,
    instrumentMinutes: 0,
    simulatorMinutes: 0,
    partialHistory: false,
    windows: [],
    byMonth: [],
    byRegistration: [],
    byFunction: [],
  };
  const peak = Math.max(1, ...report.byMonth.map((row) => Math.max(row.flightMinutes, row.simulatorMinutes)));
  const previous = (detail.previousExperience as Record<string, unknown>[] | undefined) ?? [];
  const windows = [...report.windows].sort((a, b) => a.months - b.months);
  const windowLabel = (months: number) =>
    months === 12 ? copy.crew.window12 : months === 6 ? copy.crew.window6 : copy.crew.window3;
  const monthName = (month: string) =>
    new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale === 'es' ? 'es-VE' : 'en-GB', {
      month: 'short',
      timeZone: 'UTC',
    });
  const name = cellText(detail.full_name);
  const employmentStatus = String(detail.status ?? 'active') === 'inactive' ? copy.crew.statusInactive : copy.crew.statusActive;

  return (
    <div className="crew-experience-panel">
      <header className="crew-profile-header">
        <PersonAvatar name={name} large photoId={detail.photo_id ? String(detail.photo_id) : null} token={token} />
        <div className="crew-profile-title">
          <h2>{name}</h2>
          <p>
            {cellText(detail.position)} · {cellText(detail.base)}
          </p>
          <small>{cellText(detail.employee_code)}</small>
          <span className={`pill pill-${String(detail.status) === 'inactive' ? 'muted' : 'ok'}`}>{employmentStatus}</span>
        </div>
        <div className="actions crew-profile-actions">
          <button type="button" className="ghost btn-compact" onClick={() => onExport('experience')}>
            {copy.crew.exportPdf}
          </button>
        </div>
      </header>
      <header className="crew-experience-summary panel-light">
        <div>
          <p className="muted-label">{copy.crew.flightMinutes}</p>
          <p className="crew-exp-total">{hoursLabel(report.flightMinutes)}</p>
        </div>
        <div>
          <p className="muted-label">{copy.crew.blockMinutes}</p>
          <p>{hoursLabel(report.blockMinutes)}</p>
        </div>
        <div>
          <p className="muted-label">{copy.crew.creditedMinutes}</p>
          <p>{hoursLabel(report.creditedMinutes)}</p>
        </div>
        <div>
          <p className="muted-label">{copy.crew.nightMinutes}</p>
          <p>{hoursLabel(report.nightMinutes)}</p>
        </div>
        <div>
          <p className="muted-label">{copy.crew.instrumentMinutes}</p>
          <p>{hoursLabel(report.instrumentMinutes)}</p>
        </div>
        <div>
          <p className="muted-label">{copy.crew.simulatorMinutes}</p>
          <p>{hoursLabel(report.simulatorMinutes)}</p>
        </div>
      </header>
      {report.partialHistory ? <p className="status">{copy.crew.partialHistory}</p> : null}
      <DataPanel title={copy.crew.monthlyHours}>
        <p className="crew-exp-caption">{copy.crew.monthlyChartHint}</p>
        <div className="crew-month-legend">
          <span><i className="crew-month-swatch" /> {copy.crew.flightBar}</span>
          <span><i className="crew-month-swatch is-simulator" /> {copy.crew.simulatorBar}</span>
        </div>
        <div className="crew-exp-chart" role="img" aria-label={copy.crew.monthlyHours}>
          {report.byMonth.map((row) => (
            <div className="crew-exp-col" key={row.month} title={`${monthName(row.month)} · ${copy.crew.flightBar} ${hoursLabel(row.flightMinutes)} · ${copy.crew.simulatorBar} ${hoursLabel(row.simulatorMinutes)}`}>
              <div className="crew-exp-bars">
                <span className="crew-exp-bar" style={{ height: row.flightMinutes ? `${Math.max(8, Math.round((row.flightMinutes / peak) * 100))}%` : 0 }} />
                <span className="crew-exp-bar is-simulator" style={{ height: row.simulatorMinutes ? `${Math.max(8, Math.round((row.simulatorMinutes / peak) * 100))}%` : 0 }} />
              </div>
              <span className="crew-exp-tick">{monthName(row.month)}</span>
            </div>
          ))}
        </div>
      </DataPanel>
      <DataPanel title={copy.crew.recentWindows}>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{copy.crew.windowPeriod}</th>
                <th>{copy.crew.flightMinutes}</th>
                <th>{copy.crew.simulatorMinutes}</th>
              </tr>
            </thead>
            <tbody>
              {windows.map((row) => (
                <tr key={row.months}>
                  <td>{windowLabel(row.months)}</td>
                  <td>{hoursLabel(row.flightMinutes)}</td>
                  <td>{hoursLabel(row.simulatorMinutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataPanel>
      <DataPanel title={copy.crew.byRegistration}>
        {report.byRegistration.length === 0 ? (
          <p className="status">{copy.empty}</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{copy.columns.registration}</th>
                <th>{copy.crew.flightMinutes}</th>
              </tr>
            </thead>
            <tbody>
              {report.byRegistration.map((row) => (
                <tr key={row.registration}>
                  <td>{row.registration}</td>
                  <td>{hoursLabel(row.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DataPanel>
      <DataPanel title={copy.crew.byFunction}>
        {report.byFunction.length === 0 ? (
          <p className="status">{copy.empty}</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{copy.crew.dutyRole}</th>
                <th>{copy.crew.flightMinutes}</th>
              </tr>
            </thead>
            <tbody>
              {report.byFunction.map((row) => (
                <tr key={row.functionCode}>
                  <td>{row.functionCode}</td>
                  <td>{hoursLabel(row.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DataPanel>
      <DataPanel title={copy.crew.previousExperience}>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            const hours = Number(data.get('hours') ?? '');
            const minutes = Number.isFinite(hours) ? String(Math.round(hours * 60)) : '';
            void onAddPrevious(
              String(data.get('origin') ?? ''),
              minutes,
              String(data.get('asOf') ?? ''),
              String(data.get('category') ?? 'flight'),
              String(data.get('night') ?? '0'),
              String(data.get('instrument') ?? '0'),
            ).then((saved) => {
              if (saved) form.reset();
            });
          }}
        >
          <label>
            {copy.crew.issuer}
            <input name="origin" required />
          </label>
          <label>
            {copy.crew.experienceCategory}
            <select name="category" defaultValue="flight">
              <option value="flight">{copy.crew.categoryFlight}</option>
              <option value="simulator">{copy.crew.categorySimulator}</option>
              <option value="technical">{copy.crew.categoryTechnical}</option>
              <option value="dispatch">{copy.crew.categoryDispatch}</option>
              <option value="cabin">{copy.crew.categoryCabin}</option>
              <option value="line">{copy.crew.categoryLine}</option>
            </select>
          </label>
          <label>
            {copy.crew.experienceHours}
            <input name="hours" type="number" min="0.1" step="0.1" required />
          </label>
          <label>
            {copy.crew.nightMinutes}
            <input name="night" type="number" min="0" step="0.1" defaultValue="0" />
          </label>
          <label>
            {copy.crew.instrumentMinutes}
            <input name="instrument" type="number" min="0" step="0.1" defaultValue="0" />
          </label>
          <label>
            {copy.crew.effectiveOn}
            <input name="asOf" type="date" />
          </label>
          <button type="submit">{copy.crew.addPreviousExperience}</button>
        </form>
        {previous.length === 0 ? (
          <p className="status">{copy.empty}</p>
        ) : (
          <ul>
            {previous.map((row) => (
              <li key={String(row.id)}>
                {cellText(row.origin)} · {previousCategoryLabel(copy, String(row.category ?? 'flight'))} · {hoursLabel(Number(row.flight_minutes ?? 0))} · {cellText(row.as_of) || '—'} · {previousReviewLabel(copy, String(row.review_status ?? ''))}
              </li>
            ))}
          </ul>
        )}
      </DataPanel>
    </div>
  );
}

function previousCategoryLabel(copy: ReturnType<typeof t>, category: string) {
  if (category === 'simulator') return copy.crew.categorySimulator;
  if (category === 'technical') return copy.crew.categoryTechnical;
  if (category === 'dispatch') return copy.crew.categoryDispatch;
  if (category === 'cabin') return copy.crew.categoryCabin;
  if (category === 'line') return copy.crew.categoryLine;
  return copy.crew.categoryFlight;
}

function previousReviewLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'accepted') return copy.crew.reviewAccepted;
  if (status === 'pending_review') return copy.crew.reviewPending;
  if (status === 'rejected') return copy.crew.reviewRejected;
  return status || '—';
}
