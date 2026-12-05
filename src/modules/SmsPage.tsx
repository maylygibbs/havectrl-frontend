import { FormEvent, useEffect, useState } from 'react';
import { api, apiItems, uploadFile } from '../api';
import { Locale, t } from '../i18n/catalog';
import { DataPanel, ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { FileField } from '../ui/FileField';
import { MetricIcon } from '../ui/MetricIcon';
import { scrollToOpenedSection } from '../ui/scroll-section';
import { cellText } from '../ui/table';

type Tab = 'overview' | 'reports' | 'risks' | 'actions' | 'documents' | 'assurance' | 'training';
type Kind = 'report' | 'assessment' | 'risk' | 'action' | 'document' | 'indicator' | 'change' | 'training' | null;

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  canRead: boolean;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

const empty = () => ({
  title: '',
  narrative: '',
  anonymous: false,
  severity: 'medium',
  extract: '',
  note: '',
  reportId: '',
  hazard: '',
  consequence: '',
  likelihood: 'medium',
  assignedTo: '',
  dueOn: '',
  verification: '',
  body: '',
  deidentified: false,
  period: '',
  value: '',
  unit: '',
  changeKind: 'change',
  audience: '',
  crewRef: '',
  reason: '',
});

export function SmsPage({ locale, token, reloadToken = 0, canRead, onNotice, onError }: Props) {
  const copy = t(locale);
  const sms = copy.sms;
  const [tab, setTab] = useState<Tab>('overview');
  const [kind, setKind] = useState<Kind>(null);
  const [form, setForm] = useState(empty());
  const [epoch, setEpoch] = useState(0);
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [reports, setReports] = useState<{ value: string; label: string }[]>([]);
  const reload = reloadToken + epoch;

  useEffect(() => {
    void api<Record<string, unknown>>('/sms/overview', token)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [token, reload]);

  useEffect(() => {
    if (!canRead || (kind !== 'assessment' && kind !== 'risk' && kind !== 'action')) return;
    void apiItems('/sms/reports', token)
      .then((rows) => setReports(rows.map((row) => ({ value: String(row.id), label: String(row.title) }))))
      .catch(() => setReports([]));
  }, [canRead, kind, token, reload]);

  function open(next: Kind) {
    setForm(empty());
    setFile(null);
    setKind(next);
  }

  function bump() {
    setEpoch((n) => n + 1);
  }

  async function attach(entityId: string) {
    if (!file) return;
    const data = new FormData();
    data.set('file', file);
    data.set('module', 'sms');
    data.set('entityId', entityId);
    await uploadFile('/files', token, data);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (kind === 'report') {
        await api('/sms/reports', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            narrative: form.narrative,
            anonymous: form.anonymous,
            severity: form.severity,
          }),
        });
        onNotice(sms.sent);
      } else if (kind === 'assessment') {
        await api('/sms/assessments', token, {
          method: 'POST',
          body: JSON.stringify({
            reportId: form.reportId,
            title: form.title,
            note: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      } else if (kind === 'risk') {
        await api('/sms/risks', token, {
          method: 'POST',
          body: JSON.stringify({
            reportId: form.reportId || null,
            title: form.title,
            hazard: form.hazard,
            consequence: form.consequence,
            likelihood: form.likelihood,
            severity: form.severity,
            notes: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      } else if (kind === 'action') {
        await api('/sms/actions', token, {
          method: 'POST',
          body: JSON.stringify({
            reportId: form.reportId || null,
            title: form.title,
            assignedTo: form.assignedTo,
            dueOn: form.dueOn || null,
            notes: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      } else if (kind === 'document') {
        const saved = await api<{ id: string }>('/sms/documents', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            body: form.body,
            deidentified: form.deidentified,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
        onNotice(copy.created);
      } else if (kind === 'indicator') {
        await api('/sms/indicators', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            period: form.period,
            value: form.value,
            unit: form.unit,
            notes: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      } else if (kind === 'change') {
        await api('/sms/changes', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            kind: form.changeKind,
            note: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      } else if (kind === 'training') {
        await api('/sms/training-needs', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            audience: form.audience,
            crewRef: form.crewRef,
            notes: form.note,
            reason: form.reason || 'create',
          }),
        });
        onNotice(copy.created);
      }
      setKind(null);
      bump();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function openReport(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/sms/reports/${id}`, token);
      setDetail({ ...row, _kind: 'report' });
      scrollToOpenedSection();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function openDocument(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/sms/documents/${id}`, token);
      setDetail({ ...row, _kind: 'document' });
      scrollToOpenedSection();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function transition(path: string, body: Record<string, unknown>) {
    try {
      await api(path, token, { method: 'POST', body: JSON.stringify(body) });
      onNotice(copy.saved);
      if (detail?._kind === 'report' && detail.id) await openReport(String(detail.id));
      if (detail?._kind === 'document' && detail.id) await openDocument(String(detail.id));
      bump();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const title =
    kind === 'report'
      ? sms.newReport
      : kind === 'assessment'
        ? sms.newAssessment
        : kind === 'risk'
          ? sms.newRisk
          : kind === 'action'
            ? sms.newAction
            : kind === 'document'
              ? sms.newDocument
              : kind === 'indicator'
                ? sms.newIndicator
                : kind === 'change'
                  ? sms.newChange
                  : sms.newTraining;
  const next = ((detail?.next as string[]) ?? []).map((status) => [status, statusLabel(sms, status)] as const);
  const reserved = Boolean(overview?.reserved) || !canRead;

  return (
    <div className="module-page">
      <ModuleHero title={copy.modules.sms} subtitle={copy.moduleSubs.sms} image="/heroes/hero-sms.jpeg" />
      <ModuleTabs
        tabs={[
          { id: 'overview', label: copy.tabs.smsOverview },
          { id: 'reports', label: copy.tabs.smsReports },
          { id: 'risks', label: copy.tabs.smsRisks },
          { id: 'actions', label: copy.tabs.smsActions },
          { id: 'documents', label: copy.tabs.smsDocuments },
          { id: 'assurance', label: copy.tabs.smsAssurance },
          { id: 'training', label: copy.tabs.smsTraining },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          setDetail(null);
          setKind(null);
        }}
      />

      {tab === 'overview' ? (
        <>
          <div className="module-toolbar">
            <button type="button" onClick={() => open('report')}>
              {sms.newReport}
            </button>
          </div>
          <p className="status">{sms.noAuthority}</p>
          <p className="status">{sms.noCertify}</p>
          {reserved ? (
            <p className="status">{sms.reserved}</p>
          ) : (
            <div className="metric-grid metric-grid-4">
              <Kpi icon="report" label={sms.statusOpen} value={overview?.reportsOpen} />
              <Kpi icon="review" label={sms.statusReview} value={overview?.reportsReview} />
              <Kpi icon="risk" label={copy.tabs.smsRisks} value={overview?.risksOpen} />
              <Kpi icon="action" label={copy.tabs.smsActions} value={overview?.actionsOpen} />
            </div>
          )}
        </>
      ) : null}

      {tab === 'reports' ? (
        reserved ? (
          <p className="status">{sms.reserved}</p>
        ) : (
          <>
            <div className="module-toolbar">
              <button type="button" onClick={() => open('report')}>
                {sms.newReport}
              </button>
              <button type="button" className="ghost" onClick={() => open('assessment')}>
                {sms.newAssessment}
              </button>
            </div>
            <DataPanel title={copy.tabs.smsReports}>
              <PagedTable
                path="/sms/reports"
                token={token}
                reloadToken={reload}
                columns={['title', 'severity', 'status', 'anonymous', 'reporter_email']}
                locale={locale}
                onOpen={(id) => void openReport(id)}
                selectedId={detail?._kind === 'report' ? String(detail.id) : null}
              />
            </DataPanel>
            <DataPanel title={sms.newAssessment}>
              <PagedTable
                path="/sms/assessments"
                token={token}
                reloadToken={reload}
                columns={['report_title', 'title', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/assessments/${row.id}/transition`, {
                        status: nextOf('assessment', String(row.status)),
                        reason: sms.nextStatus,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
          </>
        )
      ) : null}

      {tab === 'risks' ? (
        reserved ? (
          <p className="status">{sms.reserved}</p>
        ) : (
          <>
            <div className="module-toolbar">
              <button type="button" onClick={() => open('risk')}>
                {sms.newRisk}
              </button>
            </div>
            <p className="status">{sms.noAcceptance}</p>
            <DataPanel title={copy.tabs.smsRisks}>
              <PagedTable
                path="/sms/risks"
                token={token}
                reloadToken={reload}
                columns={['title', 'hazard', 'likelihood', 'severity', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/risks/${row.id}/transition`, {
                        status: nextOf('risk', String(row.status)),
                        reason: sms.nextStatus,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
          </>
        )
      ) : null}

      {tab === 'actions' ? (
        reserved ? (
          <p className="status">{sms.reserved}</p>
        ) : (
          <>
            <div className="module-toolbar">
              <button type="button" onClick={() => open('action')}>
                {sms.newAction}
              </button>
            </div>
            <p className="status">{sms.verificationHint}</p>
            <DataPanel title={copy.tabs.smsActions}>
              <PagedTable
                path="/sms/actions"
                token={token}
                reloadToken={reload}
                columns={['title', 'assigned_to', 'due_on', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/actions/${row.id}/transition`, {
                        status: nextOf('action', String(row.status)),
                        reason: sms.nextStatus,
                        verification: row.status === 'pending_verification' ? sms.verificationHint : undefined,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
          </>
        )
      ) : null}

      {tab === 'documents' ? (
        <>
          {canRead ? (
            <div className="module-toolbar">
              <button type="button" onClick={() => open('document')}>
                {sms.newDocument}
              </button>
            </div>
          ) : null}
          <p className="status">{sms.published}</p>
          <p className="status">{sms.deidentifiedHint}</p>
          <DataPanel title={copy.tabs.smsDocuments}>
            <PagedTable
              path="/sms/documents"
              token={token}
              reloadToken={reload}
              columns={['title', 'version', 'status', 'deidentified']}
              locale={locale}
              onOpen={(id) => void openDocument(id)}
              selectedId={detail?._kind === 'document' ? String(detail.id) : null}
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'assurance' ? (
        reserved ? (
          <p className="status">{sms.reserved}</p>
        ) : (
          <>
            <div className="module-toolbar">
              <button type="button" onClick={() => open('indicator')}>
                {sms.newIndicator}
              </button>
              <button type="button" className="ghost" onClick={() => open('change')}>
                {sms.newChange}
              </button>
            </div>
            <DataPanel title={sms.newIndicator}>
              <PagedTable
                path="/sms/indicators"
                token={token}
                reloadToken={reload}
                columns={['title', 'period', 'value', 'unit', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/indicators/${row.id}/transition`, {
                        status: nextOf('indicator', String(row.status)),
                        reason: sms.nextStatus,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
            <DataPanel title={sms.newChange}>
              <PagedTable
                path="/sms/changes"
                token={token}
                reloadToken={reload}
                columns={['title', 'kind', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/changes/${row.id}/transition`, {
                        status: nextOf('change', String(row.status)),
                        reason: sms.nextStatus,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
          </>
        )
      ) : null}

      {tab === 'training' ? (
        reserved ? (
          <p className="status">{sms.reserved}</p>
        ) : (
          <>
      <div className="module-toolbar">
              <button type="button" onClick={() => open('training')}>
                {sms.newTraining}
        </button>
      </div>
            <DataPanel title={copy.tabs.smsTraining}>
              <PagedTable
                path="/sms/training-needs"
                token={token}
                reloadToken={reload}
                columns={['title', 'audience', 'crew_ref', 'status']}
                locale={locale}
                renderActions={(row) => (
                  <NextButton
                    label={sms.nextStatus}
                    onClick={() =>
                      void transition(`/sms/training-needs/${row.id}/transition`, {
                        status: nextOf('training', String(row.status)),
                        reason: sms.nextStatus,
                      })
                    }
                  />
                )}
              />
            </DataPanel>
          </>
        )
      ) : null}

      {detail ? (
        <section className="panel-light" data-opened-section>
          <div className="module-toolbar">
            <button type="button" className="ghost" onClick={() => setDetail(null)}>
              {sms.closeRecord}
            </button>
            {detail._kind === 'document' ? (
              <button type="button" onClick={() => void transition(`/sms/documents/${detail.id}/read`, {})}>
                {sms.markRead}
              </button>
            ) : null}
          </div>
          <h3>
            {cellText(detail.title)} · {statusLabel(sms, String(detail.status))}
          </h3>
          {detail._kind === 'report' ? <p>{cellText(detail.narrative)}</p> : null}
          {detail._kind === 'document' ? <p>{cellText(detail.body)}</p> : null}
          {detail._kind === 'report' ? (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void api(`/sms/reports/${detail.id}/extract`, token, {
                  method: 'PUT',
                  body: JSON.stringify({ extract: String(data.get('extract') ?? ''), reason: sms.saveExtract }),
                })
                  .then(() => {
                    onNotice(copy.saved);
                    return openReport(String(detail.id));
                  })
                  .catch((err) => onError(err instanceof Error ? err.message : 'Request failed'));
              }}
            >
              <p className="status">{sms.extractHint}</p>
              <label>
                {sms.extract}
                <textarea name="extract" rows={3} defaultValue={String(detail.authorized_extract ?? '')} />
              </label>
              <div className="actions">
                <button type="submit">{sms.saveExtract}</button>
              </div>
            </form>
          ) : null}
          {next.length ? (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const path =
                  detail._kind === 'report'
                    ? `/sms/reports/${detail.id}/transition`
                    : `/sms/documents/${detail.id}/transition`;
                void transition(path, {
                  status: String(data.get('status') ?? ''),
                  reason: String(data.get('reason') ?? ''),
                  deidentified: true,
                });
              }}
            >
              <label>
                {sms.nextStatus}
                <select name="status" defaultValue={next[0]?.[0]}>
                  {next.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {sms.reason}
                <input name="reason" required />
              </label>
              <div className="actions">
                <button type="submit">{sms.nextStatus}</button>
              </div>
            </form>
          ) : null}
        </section>
      ) : null}

      <Modal open={kind != null} title={title} closeLabel={copy.cancel} onClose={() => setKind(null)}>
        <form className="stack" onSubmit={submit}>
          <p className="status">{kind === 'report' ? sms.noAuthority : sms.reserved}</p>
          {kind === 'assessment' || kind === 'risk' || kind === 'action' ? (
            <>
              <label htmlFor="sms-report">{copy.tabs.smsReports}</label>
              <select id="sms-report" value={form.reportId} onChange={(event) => setForm({ ...form, reportId: event.target.value })}>
                <option value="">{copy.empty}</option>
                {reports.map((row) => (
                  <option key={row.value} value={row.value}>
                    {row.label}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          {kind === 'assessment' ? null : (
            <>
              <label htmlFor="sms-title">{sms.titleLabel}</label>
              <input id="sms-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
            </>
          )}
          {kind === 'report' ? (
            <>
              <label htmlFor="sms-body">{sms.narrative}</label>
              <textarea id="sms-body" rows={4} value={form.narrative} onChange={(event) => setForm({ ...form, narrative: event.target.value })} required />
              <ChipRow
                label={copy.columns.severity}
                value={form.severity}
                options={[
                  ['low', sms.severityLow],
                  ['medium', sms.severityMedium],
                  ['high', sms.severityHigh],
                ]}
                onChange={(value) => setForm({ ...form, severity: value })}
              />
              <label className="check">
                <input type="checkbox" checked={form.anonymous} onChange={(event) => setForm({ ...form, anonymous: event.target.checked })} /> {sms.anonymous}
              </label>
            </>
          ) : null}
          {kind === 'assessment' ? (
            <>
              <label htmlFor="sms-atitle">{sms.titleLabel}</label>
              <input id="sms-atitle" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
              <label htmlFor="sms-note">{sms.note}</label>
              <textarea id="sms-note" rows={3} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} required />
            </>
          ) : null}
          {kind === 'risk' ? (
            <>
              <p className="status">{sms.noAcceptance}</p>
              <label htmlFor="sms-hazard">{sms.hazard}</label>
              <textarea id="sms-hazard" rows={2} value={form.hazard} onChange={(event) => setForm({ ...form, hazard: event.target.value })} required />
              <label htmlFor="sms-cons">{sms.consequence}</label>
              <textarea id="sms-cons" rows={2} value={form.consequence} onChange={(event) => setForm({ ...form, consequence: event.target.value })} />
              <ChipRow
                label={sms.likelihood}
                value={form.likelihood}
                options={[
                  ['low', sms.severityLow],
                  ['medium', sms.severityMedium],
                  ['high', sms.severityHigh],
                ]}
                onChange={(value) => setForm({ ...form, likelihood: value })}
              />
              <ChipRow
                label={copy.columns.severity}
                value={form.severity}
                options={[
                  ['low', sms.severityLow],
                  ['medium', sms.severityMedium],
                  ['high', sms.severityHigh],
                ]}
                onChange={(value) => setForm({ ...form, severity: value })}
              />
            </>
          ) : null}
          {kind === 'action' ? (
            <>
              <p className="status">{sms.verificationHint}</p>
              <label htmlFor="sms-assignee">{sms.assignedTo}</label>
              <input id="sms-assignee" value={form.assignedTo} onChange={(event) => setForm({ ...form, assignedTo: event.target.value })} />
              <label htmlFor="sms-due">{sms.dueOn}</label>
              <input id="sms-due" type="date" value={form.dueOn} onChange={(event) => setForm({ ...form, dueOn: event.target.value })} />
            </>
          ) : null}
          {kind === 'document' ? (
            <>
              <p className="status">{sms.deidentifiedHint}</p>
              <label htmlFor="sms-doc-body">{sms.body}</label>
              <textarea id="sms-doc-body" rows={4} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} required />
          <label className="check">
                <input type="checkbox" checked={form.deidentified} onChange={(event) => setForm({ ...form, deidentified: event.target.checked })} /> {sms.deidentified}
          </label>
              <label htmlFor="sms-file">{sms.body}</label>
              <FileField id="sms-file" file={file} locale={locale} accept="application/pdf" onChange={setFile} />
            </>
          ) : null}
          {kind === 'indicator' ? (
            <>
              <label htmlFor="sms-period">{sms.period}</label>
              <input id="sms-period" value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })} />
              <label htmlFor="sms-value">{sms.value}</label>
              <input id="sms-value" value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} />
              <label htmlFor="sms-unit">{sms.unit}</label>
              <input id="sms-unit" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
            </>
          ) : null}
          {kind === 'change' ? (
            <>
              <ChipRow
                label={sms.change}
                value={form.changeKind}
                options={[
                  ['change', sms.change],
                  ['audit', sms.audit],
                ]}
                onChange={(value) => setForm({ ...form, changeKind: value })}
              />
              <label htmlFor="sms-cnote">{sms.note}</label>
              <textarea id="sms-cnote" rows={3} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </>
          ) : null}
          {kind === 'training' ? (
            <>
              <label htmlFor="sms-aud">{sms.audience}</label>
              <input id="sms-aud" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })} />
              <label htmlFor="sms-crew">{sms.crewRef}</label>
              <input id="sms-crew" value={form.crewRef} onChange={(event) => setForm({ ...form, crewRef: event.target.value })} />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setKind(null)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={kind === 'assessment' && !form.reportId}>
              {title}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function nextOf(kind: string, status: string) {
  const flow: Record<string, Record<string, string>> = {
    assessment: { under_review: 'assessment', assessment: 'action_in_progress', action_in_progress: 'effectiveness_review', effectiveness_review: 'assessment' },
    risk: { draft: 'under_review', under_review: 'reopened', reopened: 'under_review' },
    action: { proposed: 'assigned', assigned: 'in_progress', in_progress: 'pending_verification', pending_verification: 'closed', ineffective: 'in_progress' },
    indicator: { draft: 'under_review', under_review: 'draft' },
    change: { draft: 'under_review', under_review: 'action_in_progress', action_in_progress: 'under_review' },
    training: { planned: 'in_progress', in_progress: 'pending_verification', pending_verification: 'in_progress' },
  };
  return flow[kind]?.[status] ?? status;
}

function statusLabel(sms: Record<string, string>, status: string) {
  const map: Record<string, string> = {
    open: sms.statusOpen,
    in_review: sms.statusReview,
    closed: sms.statusClosed,
    draft: sms.statusDraft,
    under_review: sms.statusUnderReview,
    reopened: sms.statusReopened,
    proposed: sms.statusProposed,
    assigned: sms.statusAssigned,
    in_progress: sms.statusInProgress,
    pending_verification: sms.statusPendingVerification,
    ineffective: sms.statusIneffective,
    sms_review: sms.statusSmsReview,
    operations_review: sms.statusOpsReview,
    approved: sms.statusApproved,
    assessment: sms.statusAssessment,
    action_in_progress: sms.statusActionProgress,
    effectiveness_review: sms.statusEffectiveness,
    planned: sms.statusPlanned,
  };
  return map[status] ?? status;
}

function ChipRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <>
      <span>{label}</span>
      <div className="magic-filters" role="group" aria-label={label}>
        {options.map(([id, text]) => (
          <button key={id} type="button" className={`magic-chip${value === id ? ' is-on' : ''}`} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </>
  );
}

function Kpi({ icon, label, value }: { icon: string; label: string; value: unknown }) {
  return (
    <div className="metric-card static">
      <span className="metric-label">
        <MetricIcon name={icon} />
        <span>{label}</span>
      </span>
      <strong className="metric-value">{Number(value ?? 0)}</strong>
    </div>
  );
}

function NextButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ghost btn-compact" onClick={onClick}>
      {label}
    </button>
  );
}
