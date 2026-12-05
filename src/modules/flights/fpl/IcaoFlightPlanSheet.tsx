import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Locale, t } from '../../../i18n/catalog';
import { emptyPlan, type PlanForm } from './flight-plan';
import {
  icaoCellCounts,
  icaoEquipment,
  icaoFields,
  icaoFlightPlan,
  equipmentState,
  survivalUnavailable,
  toggleEquipment,
  type EquipmentKey,
} from './icao-flight-plan';
import { inacEquipment, inacFields, inacFlightPlan } from './inac-flight-plan';
import { CharacterCells } from './CharacterCells';
import './icao-flight-plan.css';

type SheetField = readonly [keyof PlanForm, number, number, number, number, string, number, string?];
type SheetMark = readonly [EquipmentKey, string, number, number, string];

const choices = {
  rules: [
    ['I', 'I · IFR'],
    ['V', 'V · VFR'],
    ['Y', 'Y · IFR first'],
    ['Z', 'Z · VFR first'],
  ],
  flightType: [
    ['S', 'S'],
    ['N', 'N'],
    ['G', 'G'],
    ['M', 'M'],
    ['X', 'X'],
  ],
  wake: [
    ['L', 'L'],
    ['M', 'M'],
    ['H', 'H'],
  ],
};

export function IcaoFlightPlanSheet({
  locale,
  form,
  onChange,
}: {
  locale: Locale;
  form: PlanForm;
  onChange: (form: PlanForm) => void;
}) {
  const copy = t(locale).flightsForm;
  const inac = form.format === 'inac';
  const fields = (inac ? inacFields : icaoFields) as readonly SheetField[];
  const equipment = (inac ? inacEquipment : icaoEquipment) as readonly SheetMark[];
  const sheetW = inac ? 1160 : 900;
  const sheetH = inac ? 1500 : 1265;
  const background = useMemo(() => (inac ? inacFlightPlan : icaoFlightPlan)(emptyPlan(), '', false).svg, [inac]);
  const scroll = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [zoom, setZoom] = useState('fit');
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const update = () => {
      const css = getComputedStyle(el);
      setWidth(el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, []);
  const scale = zoom === 'fit' ? Math.min(1, Math.max(1, width) / sheetW) : Number(zoom);
  const position = (x: number, y: number, w: number, h: number) => ({
    left: `${(x / sheetW) * 100}%`,
    top: `${(y / sheetH) * 100}%`,
    width: `${(w / sheetW) * 100}%`,
    height: `${(h / sheetH) * 100}%`,
  });
  const pending = equipment.filter(([key]) => equipmentState(form, key) === 'unknown');
  function set(key: keyof PlanForm, value: string) {
    onChange({ ...form, [key]: value });
  }
  return (
    <section className="icao-editor" aria-label={inac ? copy.formatInac : copy.formatIcao}>
      <div className="icao-instructions">
        <p>{copy.icaoWriteHint}</p>
        <label className="icao-delegation">
          <input type="checkbox" checked={form.delegated} onChange={(event) => onChange({ ...form, delegated: event.target.checked })} />
          {copy.icaoDelegated}
        </label>
        <label className="icao-zoom">
          {copy.icaoScale}
          <select value={zoom} onChange={(event) => setZoom(event.target.value)}>
            <option value="fit">{copy.icaoScaleFit}</option>
            <option value="1">100 %</option>
            <option value="1.25">125 %</option>
            <option value="1.5">150 %</option>
          </select>
        </label>
      </div>
      <div ref={scroll} className="icao-scroll" tabIndex={0}>
        <div className="icao-size" style={{ width: sheetW * scale, height: sheetH * scale }}>
          <div className={`icao-sheet ${inac ? 'inac-sheet' : ''}`} style={{ width: sheetW, height: sheetH, transform: `scale(${scale})` }}>
            <div className="icao-background" aria-hidden="true" dangerouslySetInnerHTML={{ __html: background }} />
            {inac
              ? (['national', 'international'] as const).map((value, i) => (
                  <button
                    key={value}
                    type="button"
                    className="inac-scope"
                    style={position(i ? 677 : 279, 163, 28, 31)}
                    aria-pressed={form.scope === value}
                    aria-label={value === 'national' ? copy.scopeNational : copy.scopeInternational}
                    onClick={() => set('scope', form.scope === value ? '' : value)}
                  >
                    {form.scope === value ? '×' : ''}
                  </button>
                ))
              : null}
            {fields.map(([key, x, y, w, h, label, max, kind]) => {
              const disabled = (kind === 'ats' && !form.delegated) || (kind === 'dinghy' && form.dinghies === 'no') || (key === 'remarks' && form.remarksNone);
              const common = {
                id: `icao-${key}`,
                'aria-label': label,
                title: label,
                disabled,
                value: String(form[key]),
                style: position(x, y, w, h),
                className: `icao-field ${kind === 'route' ? 'icao-route' : kind === 'area' ? 'icao-area' : ''}`,
                onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
                  set(key, kind === 'name' ? event.target.value : event.target.value.toUpperCase()),
              };
              if (key in choices) {
                return (
                  <select key={key} {...common}>
                    <option value=""> </option>
                    {choices[key as keyof typeof choices].map(([value, text]) => (
                      <option key={value} value={value} title={text}>
                        {value}
                      </option>
                    ))}
                  </select>
                );
              }
              const count = icaoCellCounts[key];
              if (count) {
                return (
                  <div key={key} className="icao-cell-field" style={position(x, y, w, h)}>
                    <CharacterCells label={label} count={count} value={String(form[key])} disabled={disabled} onChange={(value) => set(key, value)} />
                  </div>
                );
              }
              if (kind === 'route' || kind === 'area' || key === 'addressees' || key === 'filedBy') {
                return <textarea key={key} {...common} maxLength={max} spellCheck={false} />;
              }
              return <input key={key} {...common} autoComplete="off" spellCheck={false} maxLength={max} />;
            })}
            <button
              type="button"
              className={`icao-equipment ${survivalUnavailable(form) ? 'is-unavailable' : ''}`}
              style={inac ? position(165, 1062, 28, 23) : position(72, 888, 27, 27)}
              onClick={() => {
                const value = survivalUnavailable(form) ? 'unknown' : 'no';
                onChange({ ...form, survivalP: value, survivalD: value, survivalM: value, survivalJ: value });
              }}
            >
              <span>S</span>
              {survivalUnavailable(form) ? <span className="icao-cross" aria-hidden="true" /> : null}
            </button>
            {equipment.map(([key, letter, x, y, label]) => {
              const state = equipmentState(form, key);
              const inherited = (key.startsWith('jacket') && key !== 'jackets' && form.jackets === 'no') || (key === 'dinghyCover' && form.dinghies === 'no');
              return (
                <button
                  type="button"
                  key={key}
                  className={`icao-equipment ${state === 'no' ? 'is-unavailable' : ''}`}
                  style={position(x, y, inac ? 28 : 27, inac ? 23 : 27)}
                  aria-label={label}
                  disabled={inherited}
                  onClick={() => onChange(toggleEquipment(form, key))}
                >
                  <span>{letter}</span>
                  {state === 'no' ? <span className="icao-cross" aria-hidden="true" /> : null}
                  {state === 'unknown' ? <small className="icao-pending">?</small> : null}
                </button>
              );
            })}
            <button
              type="button"
              className="icao-equipment"
              style={inac ? position(108, 1267, 28, 23) : position(36, 1061, 27, 27)}
              aria-pressed={form.remarksNone}
              disabled={Boolean(form.remarks.trim())}
              onClick={() => onChange({ ...form, remarksNone: !form.remarksNone })}
            >
              <span>N</span>
              {form.remarksNone ? <span className="icao-cross" aria-hidden="true" /> : null}
            </button>
          </div>
        </div>
      </div>
      <div className="icao-confirm">
        <span>{pending.length ? `${pending.length} ${copy.equipmentUnknown}` : copy.equipmentReviewed}</span>
        <button
          type="button"
          className="ghost btn-compact"
          disabled={!pending.length}
          onClick={() => {
            const updated = { ...form };
            for (const [key] of pending) (updated as Record<string, unknown>)[key] = 'yes';
            onChange(updated);
          }}
        >
          {copy.confirmEquipment}
        </button>
      </div>
    </section>
  );
}
