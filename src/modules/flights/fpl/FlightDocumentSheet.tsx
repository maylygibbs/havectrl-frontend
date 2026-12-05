import { useEffect, useMemo, useRef, useState } from 'react';
import { Locale, t } from '../../../i18n/catalog';
import { emptyPlan, type PlanForm, type PlanRecord } from './flight-plan';
import { printManifest, printMessage } from './flight-plan-print';
import { blankPassenger, manifestFields, messageChoices, messageFields, passengerColumns, populatedPassengers } from './flight-document-layout';
import { CharacterCells } from './CharacterCells';
import './icao-flight-plan.css';

export function FlightDocumentSheet({
  locale,
  kind,
  data,
  form,
  onChange,
  registration,
}: {
  locale: Locale;
  kind: 'message' | 'manifest';
  data: PlanRecord;
  form: PlanForm;
  onChange: (data: PlanRecord | ((current: PlanRecord) => PlanRecord)) => void;
  registration: string;
}) {
  const copy = t(locale).flightsForm;
  const scroll = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(1120);
  const [zoom, setZoom] = useState('fit');
  const [page, setPage] = useState(0);
  const width = kind === 'message' ? 1120 : 800;
  const height = kind === 'message' ? 745 : 1140;
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const update = () => {
      const css = getComputedStyle(el);
      setAvailable(el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, []);
  const scale = zoom === 'fit' ? Math.min(1, available / width) : Number(zoom);
  const template = useMemo(() => {
    const blank = { form: emptyPlan(), message: '', date: '', reference: '', passengers: [], registration: '', blank: true };
    return (kind === 'message' ? printMessage(blank) : printManifest(blank))[0];
  }, [kind]);
  const count = (populatedPassengers(data.passengers || []) as unknown[]).length;
  function set(key: keyof PlanForm, value: string) {
    onChange({ ...data, form: { ...form, [key]: value } });
  }
  function passenger(row: number, key: string, value: string) {
    const rows = [...(data.passengers || [])];
    const index = page * 20 + row;
    while (rows.length <= index) rows.push(blankPassenger());
    rows[index] = { ...rows[index], [key]: value };
    onChange({ ...data, form, passengers: rows });
  }
  const pos = (x: number, y: number, w: number, h: number) => ({
    left: `${(x / width) * 100}%`,
    top: `${(y / height) * 100}%`,
    width: `${(w / width) * 100}%`,
    height: `${(h / height) * 100}%`,
  });
  return (
    <section className="flight-document-editor">
      <div className="fpl-toolbar">
        <label className="icao-zoom">
          {copy.icaoScale}
          <select value={zoom} onChange={(event) => setZoom(event.target.value)}>
            <option value="fit">{copy.icaoScaleFit}</option>
            <option value="1">100 %</option>
            <option value="1.25">125 %</option>
          </select>
        </label>
        {kind === 'manifest' ? (
          <div className="flight-page-controls">
            <button type="button" className="ghost btn-compact" disabled={!page} onClick={() => setPage(page - 1)}>
              {copy.prevSheet}
            </button>
            <span>
              {copy.sheetOf.replace('{page}', String(page + 1)).replace('{count}', String(count))}
            </span>
            <button type="button" className="ghost btn-compact" disabled={page >= 4} onClick={() => setPage(page + 1)}>
              {copy.nextSheet}
            </button>
          </div>
        ) : null}
      </div>
      {kind === 'message' ? (
        <label className="icao-delegation">
          <input type="checkbox" checked={form.delegated} onChange={(event) => onChange({ ...data, form: { ...form, delegated: event.target.checked } })} />
          {copy.icaoDelegated}
        </label>
      ) : null}
      <div ref={scroll} className="icao-scroll">
        <div className="icao-size" style={{ width: width * scale, height: height * scale }}>
          <div className="flight-document-paper" style={{ width, height, transform: `scale(${scale})` }}>
            <div className="icao-background" aria-hidden="true" dangerouslySetInnerHTML={{ __html: template }} />
            {(kind === 'message' ? messageFields : manifestFields)
              .filter((field) => !(kind === 'message' && field.key === 'addressees'))
              .map((field) => {
                const disabled = Boolean(field.ats && !form.delegated);
                const value = disabled ? '' : field.key === 'registration' ? registration : String(form[field.key] ?? '');
                const onValue = (next: string) => {
                  if (field.key !== 'registration') {
                    set(
                      field.key as keyof PlanForm,
                      field.key === 'filedBy' || field.key === 'company' || field.key === 'pic' || field.key === 'fo' ? next : next.toUpperCase(),
                    );
                  }
                };
                return (
                  <div key={field.key} className="flight-document-field" style={pos(field.x, field.y, field.w, field.h)}>
                    {field.cells ? (
                      <CharacterCells label={field.label} value={value} count={field.cells} disabled={disabled} onChange={onValue} />
                    ) : field.area ? (
                      <textarea aria-label={field.label} maxLength={field.max} disabled={disabled} value={value} onChange={(event) => onValue(event.target.value)} spellCheck={false} />
                    ) : (
                      <input
                        aria-label={field.label}
                        readOnly={field.key === 'registration'}
                        maxLength={field.max}
                        disabled={disabled}
                        value={value}
                        onChange={(event) => onValue(event.target.value)}
                        autoComplete="off"
                      />
                    )}
                  </div>
                );
              })}
            {kind === 'message'
              ? Array.from({ length: 7 }, (_, i) => {
                  const tokens = form.addressees.split(' ');
                  return (
                    <div key={`address-${i}`} className="flight-document-field" style={pos(100 + (i * 970) / 7, 113, 970 / 7, 28)}>
                      <input
                        aria-label={`${copy.atsAddressee} ${i + 1}`}
                        maxLength={8}
                        disabled={!form.delegated}
                        value={form.delegated ? tokens[i] || '' : ''}
                        onChange={(event) => {
                          while (tokens.length < 7) tokens.push('');
                          tokens[i] = event.target.value.toUpperCase().replace(/\s/g, '');
                          set('addressees', tokens.join(' ').trimEnd());
                        }}
                      />
                    </div>
                  );
                })
              : null}
            {kind === 'message'
              ? messageChoices.map(([message, x]) => (
                  <button
                    key={message}
                    type="button"
                    className="flight-message-choice"
                    style={pos(x, 276, 36, 35)}
                    aria-pressed={data.message === message}
                    onClick={() => onChange({ ...data, form, message })}
                  >
                    {data.message === message ? '✓' : ''}
                  </button>
                ))
              : null}
            {kind === 'manifest' ? (
              <>
                {Array.from({ length: 20 }, (_, row) => (
                  <div key={row}>
                    {passengerColumns.map(([key, label, x, w]) => (
                      <div key={key} className="flight-document-field" style={pos(x, 369 + row * 26, w, 26)}>
                        <input
                          aria-label={`${label} ${page * 20 + row + 1}`}
                          maxLength={key === 'name' || key === 'surname' ? 120 : 80}
                          value={data.passengers?.[page * 20 + row]?.[key] || ''}
                          onChange={(event) => passenger(row, key, event.target.value)}
                          autoComplete="off"
                        />
                      </div>
                    ))}
                  </div>
                ))}
                <span className="flight-manifest-total" style={pos(660, 890, 114, 25)}>
                  {count}
                </span>
              </>
            ) : null}
            <div className="flight-document-rules" aria-hidden="true" dangerouslySetInnerHTML={{ __html: template }} />
          </div>
        </div>
      </div>
    </section>
  );
}
