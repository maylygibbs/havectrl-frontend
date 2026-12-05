import { useEffect, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { CopyIcon, SwapIcon, TrashIcon } from './flight-icons';
import { FUEL_TYPES, MAGNITUDES, Magnitude, UNITS, convertUnit } from './unit-convert';

const STORAGE_KEY = 'havectrl:unit-converter';

type Entry = { origin: string; result: string };

export function UnitConverterPanel({ locale }: { locale: Locale }) {
  const copy = t(locale).converter;
  const [magnitude, setMagnitude] = useState<Magnitude>('time');
  const [from, setFrom] = useState('HH:MM');
  const [to, setTo] = useState('h');
  const [raw, setRaw] = useState('01:30');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState<Entry[]>([]);
  const [fuel, setFuel] = useState(FUEL_TYPES[0]?.id ?? '');

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]') as Entry[];
      if (Array.isArray(saved)) setHistory(saved.slice(0, 12));
    } catch {
      setHistory([]);
    }
  }, []);

  const units = UNITS[magnitude];
  const result = convertUnit(magnitude, raw, from, to, fuel);
  const labels: Record<Magnitude, string> = {
    time: copy.time,
    length: copy.length,
    speed: copy.speed,
    verticalSpeed: copy.verticalSpeed,
    mass: copy.mass,
    volume: copy.volume,
    temperature: copy.temperature,
    pressure: copy.pressure,
    fuel: copy.fuel,
    flow: copy.flow,
  };

  function chooseMagnitude(next: Magnitude) {
    setMagnitude(next);
    setFrom(UNITS[next][0]);
    setTo(UNITS[next][1]);
    setRaw(next === 'time' ? '01:30' : '1');
    setNotice('');
  }

  function remember(origin: string, converted: string) {
    const next = [{ origin, result: converted }, ...history].slice(0, 12);
    setHistory(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* the conversion still stands */
    }
  }

  async function copyResult() {
    if (!result.ok) return;
    const text = `${result.estimated ? '≈ ' : ''}${result.text} ${result.unit}`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice(copy.copied);
      remember(`${raw.trim()} ${from}`, text);
    } catch {
      setNotice(copy.copyFailed);
    }
  }

  return (
    <div className="stack">
      <div className="magic-filters" role="group" aria-label={copy.value}>
        {MAGNITUDES.map((item) => (
          <button
            key={item}
            type="button"
            className={`magic-chip${magnitude === item ? ' is-on' : ''}`}
            onClick={() => chooseMagnitude(item)}
          >
            {labels[item]}
          </button>
        ))}
      </div>
      {magnitude === 'time' ? <p className="status">{copy.timeHint}</p> : null}
      <div className="converter-values">
        <label htmlFor="convert-value">
          {copy.value} · {from}
          <input
            id="convert-value"
            value={raw}
            inputMode={from === 'HH:MM' ? 'text' : 'decimal'}
            onChange={(event) => {
              setRaw(event.target.value);
              setNotice('');
            }}
          />
        </label>
        <button
          type="button"
          className="ghost settings-icon-button"
          aria-label={copy.swap}
          onClick={() => {
            if (!result.ok) return;
            const previous = from;
            setFrom(to);
            setTo(previous);
            setRaw(result.text);
            setNotice('');
          }}
        >
          <SwapIcon />
          <span className="users-tip">{copy.swap}</span>
        </button>
        <label htmlFor="convert-result">
          {copy.result} · {to}
          <input id="convert-result" readOnly value={result.ok ? result.text : ''} placeholder="—" />
        </label>
      </div>
      <div className="converter-units">
        <label htmlFor="convert-from">
          {copy.from}
          <select id="convert-from" value={from} onChange={(event) => setFrom(event.target.value)}>
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="convert-to">
          {copy.to}
          <select id="convert-to" value={to} onChange={(event) => setTo(event.target.value)}>
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </label>
      </div>
      {magnitude === 'fuel' ? (
        <label htmlFor="convert-fuel">
          {copy.fuelType}
          <select id="convert-fuel" value={fuel} onChange={(event) => setFuel(event.target.value)}>
            {FUEL_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id}
              </option>
            ))}
          </select>
          <small className="status">{copy.fuelHint}</small>
        </label>
      ) : null}
      {result.ok && result.estimated ? <p className="status">{copy.estimated}</p> : null}
      {!result.ok && result.reason === 'unit' && magnitude === 'flow' ? <p className="error">{copy.incompatible}</p> : null}
      {!result.ok && (result.reason === 'invalid' || result.reason === 'range') ? (
        <p className="error">{copy.invalidValue}</p>
      ) : null}
      <div className="actions">
        <button type="button" className="btn-with-icon" onClick={copyResult} disabled={!result.ok}>
          <CopyIcon />
          {copy.copyResult}
        </button>
        <button
          type="button"
          className="ghost settings-icon-button"
          aria-label={copy.clear}
          onClick={() => {
            setRaw('');
            setNotice('');
          }}
        >
          <TrashIcon />
          <span className="users-tip">{copy.clear}</span>
        </button>
      </div>
      {notice ? <p className="status">{notice}</p> : null}
      <h3>{copy.history}</h3>
      {history.length === 0 ? <p className="status module-note">{copy.emptyHistory}</p> : null}
      {history.length > 0 ? (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{copy.from}</th>
                  <th>{copy.result}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((entry, index) => (
                  <tr key={`${index}-${entry.origin}-${entry.result}`}>
                    <td>{entry.origin}</td>
                    <td>{entry.result}</td>
                    <td>
                      <button
                        type="button"
                        className="ghost settings-icon-button"
                        aria-label={`${copy.copyResult} ${entry.result}`}
                        onClick={() => {
                          void navigator.clipboard.writeText(entry.result).then(
                            () => setNotice(copy.copied),
                            () => setNotice(copy.copyFailed),
                          );
                        }}
                      >
                        <CopyIcon />
                        <span className="users-tip">{copy.copyResult}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="ghost btn-with-icon"
            onClick={() => {
              setHistory([]);
              try {
                sessionStorage.removeItem(STORAGE_KEY);
              } catch {
                /* the list is already empty */
              }
            }}
          >
            <TrashIcon />
            {copy.clearHistory}
          </button>
        </>
      ) : null}
      <h3>{copy.frequent}</h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{copy.conversion}</th>
              <th>{copy.result}</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['1 NM', '1.852 km'],
              ['1 kt', '1.852 km/h'],
              ['0 °C', '32 °F'],
              ['1 US gal', '3.785411784 L'],
              ['1 Imperial gal', '4.54609 L'],
              ['1 lb', '0.45359237 kg'],
            ].map(([origin, converted]) => (
              <tr key={origin}>
                <td>{origin}</td>
                <td>{converted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
