import { useRef, useState } from 'react';
import { Locale, t } from '../../../i18n/catalog';
import { editingPlanForm, planIssues, type PlanForm, type PlanRecord } from './flight-plan';
import { flightPrintDocument, type PrintKind } from './flight-plan-print';
import { FlightDocumentSheet } from './FlightDocumentSheet';
import { IcaoFlightPlanSheet } from './IcaoFlightPlanSheet';
import { PrintIcon } from '../flight-icons';

export type { PlanRecord };

export function FlightPlanEditor({
  locale,
  data,
  onChange,
  registration,
  onSave,
  busy,
}: {
  locale: Locale;
  data: PlanRecord;
  onChange: (data: PlanRecord | ((current: PlanRecord) => PlanRecord)) => void;
  registration: string;
  onSave: () => Promise<void>;
  busy: boolean;
}) {
  const copy = t(locale).flightsForm;
  const form = editingPlanForm(data);
  const [tab, setTab] = useState<PrintKind>(data.message === 'FPL' ? 'fpl' : 'message');
  const [preview, setPreview] = useState<PrintKind | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const issues = planIssues(form, data.message, true);
  const doc = preview ? flightPrintDocument({ ...data, form, registration }, preview) : '';

  function choose(next: PrintKind) {
    setTab(next);
    if (next === 'fpl' && data.message !== 'FPL') onChange({ ...data, form, message: 'FPL' });
  }

  function issueText(code: string) {
    if (code.startsWith('missingTag:')) return copy.issues.missingTag.replace('{tag}', code.slice('missingTag:'.length));
    return copy.issues[code as keyof typeof copy.issues] || code;
  }

  return (
    <div className="fpl-editor">
      <div className="module-tabs" role="tablist">
        <button type="button" className={tab === 'fpl' ? 'module-tab on' : 'module-tab'} onClick={() => choose('fpl')}>
          {copy.fplSheet}
        </button>
        <button type="button" className={tab === 'message' ? 'module-tab on' : 'module-tab'} onClick={() => choose('message')}>
          {copy.atsMessages}
        </button>
        <button type="button" className={tab === 'manifest' ? 'module-tab on' : 'module-tab'} onClick={() => choose('manifest')}>
          {copy.manifest}
        </button>
      </div>
      <div className="crew-ficha-head">
        <p className="status">{tab === 'fpl' ? (form.format === 'inac' ? copy.formatInac : copy.formatIcao) : tab === 'message' ? copy.atsHint : copy.manifestHint}</p>
        <div className="wk-actions">
          <button type="button" className="btn-compact" disabled={busy} onClick={() => void onSave()}>
            {copy.savePlan}
          </button>
          <button type="button" className="ghost settings-icon-button" aria-label={copy.previewPrint} onClick={() => setPreview(tab)}>
            <PrintIcon />
            <span className="users-tip">{copy.previewPrint}</span>
          </button>
        </div>
      </div>
      {tab !== 'manifest' ? (
        <div className="person-fields">
          <label>
            {copy.docStatus}
            <select value={data.status} onChange={(event) => onChange({ ...data, form, status: event.target.value })}>
              <option value="draft">{copy.statusDraft}</option>
              <option value="prepared">{copy.statusPrepared}</option>
              <option value="presented">{copy.statusPresented}</option>
              <option value="accepted">{copy.statusAccepted}</option>
              <option value="cancelled">{copy.statusCancelled}</option>
            </select>
          </label>
          <label>
            {copy.filingEvidence}
            <input value={data.evidence} onChange={(event) => onChange({ ...data, form, evidence: event.target.value })} />
          </label>
          <label>
            {t(locale).columns.notes}
            <input value={data.notes} onChange={(event) => onChange({ ...data, form, notes: event.target.value })} />
          </label>
        </div>
      ) : null}
      {tab === 'fpl' ? (
        <>
          <label className="fpl-format-selector">
            {copy.planFormat}
            <select value={form.format} onChange={(event) => onChange({ ...data, form: { ...form, format: event.target.value as PlanForm['format'] } })}>
              <option value="icao">{copy.formatIcaoShort}</option>
              <option value="inac">{copy.formatInacShort}</option>
            </select>
            <small>{copy.formatKeep}</small>
          </label>
          <IcaoFlightPlanSheet locale={locale} form={form} onChange={(next) => onChange({ ...data, form: next })} />
        </>
      ) : null}
      {tab === 'message' ? (
        <FlightDocumentSheet locale={locale} kind="message" data={data} form={form} onChange={onChange} registration={registration} />
      ) : null}
      {tab === 'manifest' ? (
        <FlightDocumentSheet locale={locale} kind="manifest" data={data} form={form} onChange={onChange} registration={registration} />
      ) : null}
      {tab !== 'manifest' ? (
        <details className="fpl-validation">
          <summary>{issues.length ? `${issues.length} ${copy.fieldsToReview}` : copy.checksOk}</summary>
          {issues.length ? (
            <ul>
              {issues.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p>{copy.notAtsAccept}</p>
          )}
        </details>
      ) : null}
      {preview ? (
        <div className="overlay fpl-print-overlay">
          <section className="fpl-print-dialog" role="dialog" aria-modal="true">
            <div className="fpl-print-tools">
              <strong>
                {preview === 'fpl' ? `${copy.fplSheet} · ${form.format === 'inac' ? copy.formatInacShort : copy.formatIcaoShort}` : preview === 'manifest' ? copy.manifest : data.message}
              </strong>
              <div className="actions">
                <button type="button" className="ghost" onClick={() => setPreview(null)}>
                  {t(locale).cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    frame.current?.contentWindow?.focus();
                    frame.current?.contentWindow?.print();
                  }}
                >
                  {copy.previewPrint}
                </button>
              </div>
            </div>
            <iframe ref={frame} title={copy.previewPrint} srcDoc={doc} />
          </section>
        </div>
      ) : null}
    </div>
  );
}
