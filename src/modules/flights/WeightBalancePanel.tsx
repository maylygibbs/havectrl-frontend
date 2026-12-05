import { FormEvent, useEffect, useState } from 'react';
import { api, uploadFile } from '../../api';
import { Locale, t } from '../../i18n/catalog';
import { FileField } from '../../ui/FileField';
import { MetricIcon } from '../../ui/MetricIcon';
import { BanIcon, CloseIcon, PlusIcon } from './flight-icons';

type Station = { name: string; mass: number; arm: number };

export function WeightBalancePanel({
  locale,
  token,
  flight,
  initial,
  onClose,
  onNotice,
  onError,
}: {
  locale: Locale;
  token: string;
  flight: Record<string, unknown>;
  initial: Record<string, unknown> | null;
  onClose: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const copy = t(locale).flightsForm;
  const flightId = String(flight.id ?? '');
  const [source, setSource] = useState('');
  const [basicMass, setBasicMass] = useState('0');
  const [basicArm, setBasicArm] = useState('0');
  const [maxMass, setMaxMass] = useState('0');
  const [minCg, setMinCg] = useState('0');
  const [maxCg, setMaxCg] = useState('0');
  const [stations, setStations] = useState<Station[]>([]);
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [storedFile, setStoredFile] = useState('');
  const [result, setResult] = useState<Record<string, unknown> | null>(initial);

  useEffect(() => {
    setSource(String(initial?.source ?? ''));
    setBasicMass(String(initial?.basic_mass ?? '0'));
    setBasicArm(String(initial?.basic_arm ?? '0'));
    setMaxMass(String(initial?.max_mass ?? '0'));
    setMinCg(String(initial?.min_cg ?? '0'));
    setMaxCg(String(initial?.max_cg ?? '0'));
    setStations(Array.isArray(initial?.stations) ? (initial.stations as Station[]) : []);
    setNotes(String(initial?.notes ?? ''));
    setResult(initial);
    setFile(null);
    const wbId = String(initial?.id ?? '');
    if (!wbId) {
      setStoredFile('');
      return;
    }
    let cancel = false;
    api<{ items?: { original_name?: string }[] }>(`/files?module=flights&entityId=${encodeURIComponent(wbId)}`, token)
      .then((page) => {
        if (!cancel) setStoredFile(String(page.items?.[0]?.original_name ?? ''));
      })
      .catch(() => {
        if (!cancel) setStoredFile('');
      });
    return () => {
      cancel = true;
    };
  }, [flightId, initial, token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const saved = await api<Record<string, unknown>>(`/flights/${flightId}/weight-balance`, token, {
        method: 'PUT',
        body: JSON.stringify({
          source,
          basicMass: Number(basicMass),
          basicArm: Number(basicArm),
          maxMass: Number(maxMass),
          minCg: Number(minCg),
          maxCg: Number(maxCg),
          stations,
          notes,
        }),
      });
      if (file) {
        const data = new FormData();
        data.set('file', file);
        data.set('module', 'flights');
        data.set('entityId', String(saved.id ?? flightId));
        await uploadFile('/files', token, data);
        setStoredFile(file.name);
      }
      setResult(saved);
      onNotice(t(locale).saved);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const route = `${text(flight.origin)} → ${text(flight.destination)}`;

  return (
    <div className="log-sheet">
      <header className="log-identity">
        <div>
          <div className="log-identity-title">
            <strong>{text(flight.code)}</strong>
            <span className="log-route">{route}</span>
          </div>
          <p className="log-meta">
            {text(flight.registration)} · {text(flight.model)} · {text(flight.flight_date)}
          </p>
        </div>
        <button type="button" className="ghost settings-icon-button" aria-label={copy.closeFlight} onClick={onClose}>
          <CloseIcon />
          <span className="users-tip">{copy.closeFlight}</span>
        </button>
      </header>
      <form className="wb-sheet" onSubmit={submit}>
        <p className="status">{copy.wbHint}</p>
        <label htmlFor="wb-src">
          {copy.wbSource}
          <input id="wb-src" value={source} onChange={(event) => setSource(event.target.value)} required />
        </label>
        <div className="wb-limits">
          <label>
            {copy.wbBasicMass}
            <input type="number" step="any" value={basicMass} onChange={(event) => setBasicMass(event.target.value)} />
          </label>
          <label>
            {copy.wbBasicArm}
            <input type="number" step="any" value={basicArm} onChange={(event) => setBasicArm(event.target.value)} />
          </label>
          <label>
            {copy.wbMaxMass}
            <input type="number" step="any" value={maxMass} onChange={(event) => setMaxMass(event.target.value)} />
          </label>
          <label>
            {copy.wbMinCg}
            <input type="number" step="any" value={minCg} onChange={(event) => setMinCg(event.target.value)} />
          </label>
          <label>
            {copy.wbMaxCg}
            <input type="number" step="any" value={maxCg} onChange={(event) => setMaxCg(event.target.value)} />
          </label>
        </div>
        {stations.map((row, index) => (
          <div className="wb-station" key={index}>
            <label>
              {copy.wbStation}
              <input value={row.name} onChange={(event) => setStations(stations.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))} />
            </label>
            <label>
              {copy.wbMass}
              <input type="number" step="any" value={row.mass} onChange={(event) => setStations(stations.map((item, i) => (i === index ? { ...item, mass: Number(event.target.value) } : item)))} />
            </label>
            <label>
              {copy.wbArm}
              <input type="number" step="any" value={row.arm} onChange={(event) => setStations(stations.map((item, i) => (i === index ? { ...item, arm: Number(event.target.value) } : item)))} />
            </label>
            <button type="button" className="ghost danger settings-icon-button" aria-label={copy.wbRemove} onClick={() => setStations(stations.filter((_, i) => i !== index))}>
              <BanIcon />
              <span className="users-tip">{copy.wbRemove}</span>
            </button>
          </div>
        ))}
        <button type="button" className="ghost settings-icon-button" aria-label={copy.wbAdd} onClick={() => setStations([...stations, { name: '', mass: 0, arm: 0 }])}>
          <PlusIcon />
          <span className="users-tip">{copy.wbAdd}</span>
        </button>
        {result ? (
          <div className="comm-kpis">
            <article>
              <b>{Number(result.mass).toFixed(2)} kg</b>
              <span className="metric-label">
                <MetricIcon name="mass" />
                <span>{copy.wbMass}</span>
              </span>
            </article>
            <article>
              <b>{Number(result.moment).toFixed(2)} kg·m</b>
              <span className="metric-label">
                <MetricIcon name="moment" />
                <span>{copy.wbMoment}</span>
              </span>
            </article>
            <article>
              <b>{Number(result.cg).toFixed(3)} m</b>
              <span className="metric-label">
                <MetricIcon name="cg" />
                <span>{copy.wbCg}</span>
              </span>
            </article>
            <article>
              <b>{result.within_limits || result.withinLimits ? copy.wbInside : copy.wbOutside}</b>
              <span className="metric-label">
                <MetricIcon name={result.within_limits || result.withinLimits ? 'ok' : 'alert'} />
                <span>{copy.wbNoClearance}</span>
              </span>
            </article>
          </div>
        ) : null}
        <label htmlFor="wb-file">{copy.wbFile}</label>
        <FileField id="wb-file" file={file} locale={locale} onChange={setFile} />
        {storedFile ? <p className="status">{copy.wbStored}: {storedFile}</p> : null}
        <label htmlFor="wb-notes">
          {t(locale).columns.notes}
          <textarea id="wb-notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <div className="actions">
          <button type="submit">{copy.saveWb}</button>
        </div>
      </form>
    </div>
  );
}

function text(value: unknown) {
  const raw = value == null ? '' : String(value).trim();
  return raw || '—';
}
