import { FormEvent, useEffect, useState } from 'react';
import { Locale, t } from '../i18n/catalog';
import { Modal } from '../ui/Modal';
import { DataTable } from '../ui/table';
import { BanIcon, CloseIcon, PlusIcon } from './flights/flight-icons';
import { logStatusLabel, operationalStatusLabel } from './flights/flight-labels';

export type FlightLogForm = {
  blockMinutes: string;
  flightMinutes: string;
  cycles: string;
  pilotName: string;
  reviewStatus: string;
  notes: string;
  crewWorkerId: string;
  functionCode: string;
  book: string;
  nightMinutes: string;
  instrumentMinutes: string;
};

type Props = {
  locale: Locale;
  detail: Record<string, unknown>;
  canWrite?: boolean;
  onAddLeg: (flightId: string, body: { origin: string; destination: string; eet: string }) => Promise<boolean>;
  onDeleteLeg: (legId: string) => Promise<boolean>;
  onSaveLog: (flightId: string, form: FlightLogForm) => Promise<boolean>;
  crewOptions: { id: string; full_name: string }[];
  onClose?: () => void;
};

export function FlightDetailPanel({ locale, detail, canWrite = true, onAddLeg, onDeleteLeg, onSaveLog, crewOptions, onClose }: Props) {
  const copy = t(locale);
  const flightId = String(detail.id);
  const legs = (detail.legs as Record<string, unknown>[]) ?? [];
  const [legOpen, setLegOpen] = useState(false);
  const [legOrigin, setLegOrigin] = useState('');
  const [legDestination, setLegDestination] = useState('');
  const [legEet, setLegEet] = useState('');
  const [logForm, setLogForm] = useState<FlightLogForm>(emptyLogForm());

  useEffect(() => {
    const log = detail.log as Record<string, unknown> | null | undefined;
    setLogForm({
      blockMinutes: String(log?.block_minutes ?? ''),
      flightMinutes: String(log?.flight_minutes ?? ''),
      cycles: String(log?.cycles ?? ''),
      pilotName: String(log?.pilot_name ?? ''),
      reviewStatus: String(log?.review_status ?? 'pending'),
      notes: String(log?.notes ?? ''),
      crewWorkerId: '',
      functionCode: 'PIC',
      book: String(log?.book ?? ''),
      nightMinutes: String(log?.night_minutes ?? '0'),
      instrumentMinutes: String(log?.instrument_minutes ?? '0'),
    });
  }, [detail.id, detail.log]);

  const log = detail.log as Record<string, unknown> | null | undefined;
  const duties: [string, string][] = [
    ['PIC', copy.flightsForm.dutyPic],
    ['SIC', copy.flightsForm.dutySic],
    ['CABIN', copy.flightsForm.dutyCabin],
    ['TECH', copy.flightsForm.dutyTech],
    ['DISP', copy.flightsForm.dutyDisp],
    ['PAX', copy.flightsForm.dutyPax],
    ['SIM', copy.flightsForm.dutySim],
  ];

  async function submitLeg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await onAddLeg(flightId, {
      origin: legOrigin,
      destination: legDestination,
      eet: legEet,
    });
    if (ok) {
      setLegOpen(false);
      setLegOrigin('');
      setLegDestination('');
      setLegEet('');
    }
  }

  async function submitLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSaveLog(flightId, logForm);
  }

  const flightTone = detail.status === 'arrived' ? 'ok' : detail.status === 'cancelled' ? 'warn' : detail.status === 'planned' ? 'muted' : 'info';
  const review = String(log?.review_status ?? 'pending');
  const logTone = review === 'reviewed' || review === 'confirmed' ? 'ok' : 'warn';

  return (
    <div className="log-sheet">
      <header className="log-identity">
        <div>
          <div className="log-identity-title">
            <strong>{text(detail.code)}</strong>
            <span className="log-route">{text(detail.origin)} <span aria-hidden="true">→</span> {text(detail.destination)}</span>
          </div>
          <p className="log-meta">
            {text(detail.registration)} · {text(detail.model)} · {text(detail.flight_date)}
            {detail.eobt ? <> · {copy.flightsForm.plannedOffBlock} {text(detail.eobt)}</> : null}
          </p>
        </div>
        <div className="log-identity-side">
          <div className="log-state">
            <span>{copy.flightsForm.flightState}</span>
            <strong className={`pill pill-${flightTone}`}>{operationalStatusLabel(locale, detail.status)}</strong>
          </div>
          <div className="log-state">
            <span>{copy.flightsForm.logState}</span>
            <strong className={`pill pill-${logTone}`}>{logStatusLabel(locale, review)}</strong>
          </div>
          {onClose ? (
            <button type="button" className="ghost settings-icon-button" aria-label={copy.flightsForm.closeFlight} onClick={onClose}>
              <CloseIcon />
              <span className="users-tip">{copy.flightsForm.closeFlight}</span>
            </button>
          ) : null}
        </div>
      </header>

      <form className="log-form" onSubmit={canWrite ? submitLog : (event) => event.preventDefault()}>
      <div className="log-body">
        <section>
          <h3>{copy.flightsForm.logEntry}</h3>
            <div className="log-times">
              <label htmlFor="log-block">
                {copy.flightsForm.blockMinutes}
                <input id="log-block" type="number" min={0} value={logForm.blockMinutes} onChange={(e) => setLogForm({ ...logForm, blockMinutes: e.target.value })} required />
              </label>
              <label htmlFor="log-flight-min">
                {copy.flightsForm.flightMinutes}
                <input id="log-flight-min" type="number" min={0} value={logForm.flightMinutes} onChange={(e) => setLogForm({ ...logForm, flightMinutes: e.target.value })} required />
              </label>
              <label htmlFor="log-night">
                {copy.flightsForm.nightMinutes}
                <input id="log-night" type="number" min={0} value={logForm.nightMinutes} onChange={(e) => setLogForm({ ...logForm, nightMinutes: e.target.value })} />
              </label>
              <label htmlFor="log-ifr">
                {copy.flightsForm.instrumentMinutes}
                <input id="log-ifr" type="number" min={0} value={logForm.instrumentMinutes} onChange={(e) => setLogForm({ ...logForm, instrumentMinutes: e.target.value })} />
              </label>
              <label htmlFor="log-cycles">
                {copy.flightsForm.cycles}
                <input id="log-cycles" type="number" min={0} value={logForm.cycles} onChange={(e) => setLogForm({ ...logForm, cycles: e.target.value })} required />
              </label>
            </div>
            <div className="log-crew">
              <label htmlFor="log-pilot">
                {copy.flightsForm.pilotName}
                <input id="log-pilot" value={logForm.pilotName} onChange={(e) => setLogForm({ ...logForm, pilotName: e.target.value })} required />
              </label>
              <label htmlFor="log-book">
                {copy.flightsForm.book}
                <input id="log-book" value={logForm.book} onChange={(e) => setLogForm({ ...logForm, book: e.target.value })} />
              </label>
              <label htmlFor="log-review">
                {copy.flightsForm.reviewStatus}
                <select id="log-review" value={logForm.reviewStatus} onChange={(e) => setLogForm({ ...logForm, reviewStatus: e.target.value })}>
                  <option value="pending">{copy.flightsForm.logPending}</option>
                  <option value="confirmed">{copy.flightsForm.logConfirmed}</option>
                  <option value="reviewed">{copy.flightsForm.logReviewed}</option>
                </select>
              </label>
              <label htmlFor="log-crew">
                {copy.flightsForm.logCrew}
                <select
                  id="log-crew"
                  value={logForm.crewWorkerId}
                  onChange={(e) => {
                    const crewWorkerId = e.target.value;
                    const worker = crewOptions.find((item) => item.id === crewWorkerId);
                    setLogForm({
                      ...logForm,
                      crewWorkerId,
                      pilotName: logForm.pilotName || worker?.full_name || '',
                    });
                  }}
                >
                  <option value="">{copy.crew.selectWorker}</option>
                  {crewOptions.map((worker) => (
                    <option key={worker.id} value={worker.id}>{worker.full_name}</option>
                  ))}
                </select>
              </label>
              <label htmlFor="log-function">
                {copy.crew.position}
                <select id="log-function" value={logForm.functionCode} onChange={(e) => setLogForm({ ...logForm, functionCode: e.target.value })}>
                  {duties.map(([code, label]) => (
                    <option key={code} value={code}>{label} ({code})</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="status">{copy.flightsForm.logConfirmHint}</p>
            <label htmlFor="log-notes">
              {copy.crew.notes}
              <textarea id="log-notes" rows={3} value={logForm.notes} onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })} />
            </label>
        </section>

        <section className="log-legs">
          <header className="panel-head">
            <h3>{copy.flightsForm.legs}</h3>
            {canWrite ? (
              <button type="button" className="ghost settings-icon-button" aria-label={copy.flightsForm.addLeg} onClick={() => setLegOpen(true)}>
                <PlusIcon />
                <span className="users-tip">{copy.flightsForm.addLeg}</span>
              </button>
            ) : null}
          </header>
          {legs.length === 0 ? (
            <p className="status module-note">{copy.flightsForm.emptyLegs}</p>
          ) : (
            <DataTable rows={legs} columns={['sequence', 'origin', 'destination', 'eet']} locale={locale} searchable={false} />
          )}
          {canWrite && legs.length > 0 ? (
            <div className="actions">
              {legs.map((leg) => (
                <button
                  key={String(leg.id)}
                  type="button"
                  className="ghost danger settings-icon-button"
                  aria-label={`${copy.softDelete} ${String(leg.sequence)}`}
                  onClick={() => onDeleteLeg(String(leg.id))}
                >
                  <BanIcon />
                  <span className="users-tip">{copy.softDelete} {String(leg.sequence)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      </div>
      {canWrite ? (
        <div className="actions">
          <button type="submit">{copy.flightsForm.saveLog}</button>
        </div>
      ) : null}
      </form>

      <Modal open={legOpen} title={copy.flightsForm.addLeg} closeLabel={copy.cancel} onClose={() => setLegOpen(false)}>
        <form className="stack" onSubmit={submitLeg}>
          <label htmlFor="leg-origin">{copy.flightsForm.origin}</label>
          <input
            id="leg-origin"
            value={legOrigin}
            onChange={(e) => setLegOrigin(e.target.value)}
            maxLength={4}
            required
          />
          <label htmlFor="leg-dest">{copy.flightsForm.destination}</label>
          <input
            id="leg-dest"
            value={legDestination}
            onChange={(e) => setLegDestination(e.target.value)}
            maxLength={4}
            required
          />
          <label htmlFor="leg-eet">{copy.flightsForm.eet}</label>
          <input id="leg-eet" value={legEet} onChange={(e) => setLegEet(e.target.value)} placeholder="0100" />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setLegOpen(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.create}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function text(value: unknown) {
  const raw = value == null ? '' : String(value).trim();
  return raw || '—';
}

function emptyLogForm(): FlightLogForm {
  return {
    blockMinutes: '',
    flightMinutes: '',
    cycles: '',
    pilotName: '',
    reviewStatus: 'pending',
    crewWorkerId: '',
    functionCode: 'PIC',
    notes: '',
    book: '',
    nightMinutes: '0',
    instrumentMinutes: '0',
  };
}
