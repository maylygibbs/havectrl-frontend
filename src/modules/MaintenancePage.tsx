import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { api, apiItems, downloadAuthorized, uploadFile } from '../api';
import { Locale, t } from '../i18n/catalog';
import { CloseIcon, PlusIcon } from './flights/flight-icons';
import { Autocomplete } from '../ui/Autocomplete';
import { DataPanel, ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { FileField } from '../ui/FileField';
import { FilePreviewModal } from '../ui/FilePreviewModal';
import { MetricIcon } from '../ui/MetricIcon';
import { scrollToOpenedSection } from '../ui/scroll-section';
import { cellText } from '../ui/table';

type EvidenceFile = { id: string; name: string; mime: string };

type Tab = 'overview' | 'log' | 'inspections' | 'discrepancies' | 'orders' | 'components' | 'history';
type Kind = 'inspection' | 'discrepancy' | 'order' | 'event' | 'step' | 'closeStep' | 'material' | 'release' | 'move' | null;
type DetailKind = 'inspection' | 'discrepancy' | 'order' | null;
type Fleet = '' | 'aircraft' | 'simulator';

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  aircraft: Record<string, unknown>[];
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

const empty = () => ({
  aircraftId: '',
  title: '',
  dueDate: '',
  dueHours: '',
  intervalHours: '',
  intervalDays: '',
  alertHours: '',
  notes: '',
  inspectionStatus: 'scheduled',
  description: '',
  correctiveAction: '',
  discrepancyStatus: 'open',
  severity: 'observation',
  location: '',
  flightReference: '',
  deferReference: '',
  deferCategory: '',
  discrepancyId: '',
  assignedTo: '',
  orderStatus: 'open',
  evidence: '',
  blocked: false,
  blockReason: '',
  eventKind: 'evaluation',
  eventNote: '',
  stepTitle: '',
  signedBy: '',
  quantity: '1',
  unit: '',
  equipmentId: '',
  workOrderId: '',
  statement: '',
  moveAction: 'install',
  moveDate: '',
  moveSource: '',
  reason: '',
  componentId: '',
  stepId: '',
});

export function MaintenancePage({ locale, token, reloadToken = 0, aircraft, onNotice, onError }: Props) {
  const copy = t(locale);
  const formCopy = copy.maintenanceForm;
  const [tab, setTab] = useState<Tab>('overview');
  const [kind, setKind] = useState<Kind>(null);
  const [form, setForm] = useState(empty());
  const [epoch, setEpoch] = useState(0);
  const [fleet, setFleet] = useState<Fleet>('');
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailKind, setDetailKind] = useState<DetailKind>(null);
  const [findings, setFindings] = useState<Record<string, unknown>[]>([]);
  const [assigneeNames, setAssigneeNames] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);
  const [preview, setPreview] = useState<EvidenceFile | null>(null);
  const [step, setStep] = useState<{ path: string; options: string[] } | null>(null);
  const [stepStatus, setStepStatus] = useState('');
  const [stepReason, setStepReason] = useState('');
  const reload = reloadToken + epoch;
  const extraQuery = fleet ? { kind: fleet } : undefined;
  const aircraftOptions = aircraft
    .filter((row) => !fleet || String(row.kind) === fleet)
    .map((row) => ({
      value: String(row.id),
      label: `${String(row.registration)} · ${String(row.model ?? '')}`,
    }));
  const findingOptions = findings
    .filter((row) => !form.aircraftId || String(row.aircraft_id) === form.aircraftId)
    .map((row) => ({ value: String(row.id), label: `${String(row.registration)} · ${String(row.title)}` }));
  const assignees = assigneeNames.map((value) => ({ value, label: value }));

  useEffect(() => {
    void api<Record<string, unknown>>('/maintenance/overview', token)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [token, reload]);

  useEffect(() => {
    if (kind !== 'order' && kind !== 'material') return;
    void apiItems('/maintenance/discrepancies', token)
      .then(setFindings)
      .catch(() => setFindings([]));
    void apiItems('/maintenance/work-orders', token)
      .then((rows) => setAssigneeNames([...new Set(rows.map((row) => String(row.assigned_to ?? '')).filter(Boolean))]))
      .catch(() => setAssigneeNames([]));
  }, [kind, token, reload]);

  function closeOpened() {
    setDetail(null);
    setDetailKind(null);
    setKind(null);
    setStep(null);
    setPreview(null);
  }

  function open(next: Kind) {
    setForm(empty());
    setFile(null);
    setKind(next);
    onNotice('');
  }

  function askStep(path: string, options: string[]) {
    setStepReason('');
    setStepStatus(options[0] ?? '');
    setStep({ path, options });
  }

  useEffect(() => {
    const id = String(detail?.id ?? '');
    if (!id) {
      setEvidence([]);
      return;
    }
    let cancel = false;
    void api<{ items?: { id?: string; original_name?: string; mime_type?: string }[] }>(`/files?module=maintenance&entityId=${encodeURIComponent(id)}`, token)
      .then((page) => {
        if (cancel) return;
        setEvidence(
          (page.items ?? []).flatMap((item) => {
            const fileId = String(item.id ?? '');
            const name = String(item.original_name ?? '');
            if (!fileId || !name) return [];
            return [{ id: fileId, name, mime: String(item.mime_type ?? 'application/pdf') }];
          }),
        );
      })
      .catch(() => {
        if (!cancel) setEvidence([]);
      });
    return () => {
      cancel = true;
    };
  }, [detail?.id, token, reload]);

  function bump() {
    setEpoch((n) => n + 1);
  }

  async function attach(entityId: string) {
    if (!file) return;
    const data = new FormData();
    data.set('file', file);
    data.set('module', 'maintenance');
    data.set('entityId', entityId);
    await uploadFile('/files', token, data);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (kind === 'inspection') {
        const saved = await api<{ id: string }>('/maintenance/inspections', token, {
          method: 'POST',
          body: JSON.stringify({
            aircraftId: form.aircraftId,
            title: form.title,
            dueDate: form.dueDate || null,
            dueHours: form.dueHours.trim() === '' ? null : Number(form.dueHours),
            intervalHours: form.intervalHours.trim() === '' ? null : Number(form.intervalHours),
            intervalDays: form.intervalDays.trim() === '' ? null : Number(form.intervalDays),
            alertHours: form.alertHours.trim() === '' ? null : Number(form.alertHours),
            notes: form.notes,
            status: form.inspectionStatus,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      } else if (kind === 'discrepancy') {
        const saved = await api<{ id: string }>('/maintenance/discrepancies', token, {
          method: 'POST',
          body: JSON.stringify({
            aircraftId: form.aircraftId,
            title: form.title,
            description: form.description,
            correctiveAction: form.correctiveAction,
            status: form.discrepancyStatus,
            severity: form.severity,
            location: form.location || null,
            flightReference: form.flightReference || null,
            deferReference: form.discrepancyStatus === 'deferred' ? form.deferReference : '',
            deferCategory: form.discrepancyStatus === 'deferred' ? form.deferCategory : '',
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      } else if (kind === 'order') {
        const saved = await api<{ id: string }>('/maintenance/work-orders', token, {
          method: 'POST',
          body: JSON.stringify({
            aircraftId: form.aircraftId,
            discrepancyId: form.discrepancyId || null,
            title: form.title,
            assignedTo: form.assignedTo,
            status: form.orderStatus,
            evidence: form.evidence,
            notes: form.notes,
            blocked: form.blocked,
            blockReason: form.blockReason,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      } else if (kind === 'event' && detail?.id) {
        await api(`/maintenance/discrepancies/${detail.id}/events`, token, {
          method: 'POST',
          body: JSON.stringify({ kind: form.eventKind, note: form.eventNote, evidence: form.evidence }),
        });
        await attach(String(detail.id));
        await openDiscrepancy(String(detail.id));
      } else if (kind === 'step' && detail?.id) {
        await api(`/maintenance/work-orders/${detail.id}/steps`, token, {
          method: 'POST',
          body: JSON.stringify({ title: form.stepTitle, evidence: form.evidence, signedBy: form.signedBy }),
        });
        await openOrder(String(detail.id));
      } else if (kind === 'closeStep' && detail?.id && form.stepId) {
        await api(`/maintenance/work-orders/${detail.id}/steps/${form.stepId}/transition`, token, {
          method: 'POST',
          body: JSON.stringify({ status: 'done', evidence: form.evidence, signedBy: form.signedBy }),
        });
        await attach(String(detail.id));
        await openOrder(String(detail.id));
      } else if (kind === 'material') {
        await api('/maintenance/material-requests', token, {
          method: 'POST',
          body: JSON.stringify({
            aircraftId: form.aircraftId,
            equipmentId: form.equipmentId || null,
            workOrderId: form.workOrderId || null,
            title: form.title,
            quantity: Number(form.quantity),
            unit: form.unit,
            notes: form.notes,
            reason: form.reason || 'create',
          }),
        });
      } else if (kind === 'release') {
        const saved = await api<{ id: string }>('/maintenance/releases', token, {
          method: 'POST',
          body: JSON.stringify({
            aircraftId: form.aircraftId,
            discrepancyId: form.discrepancyId || null,
            workOrderId: form.workOrderId || null,
            statement: form.statement,
            evidence: form.evidence,
          }),
        });
        await attach(saved.id);
      } else if (kind === 'move' && form.componentId) {
        await api(`/maintenance/components/${form.componentId}/move`, token, {
          method: 'POST',
          body: JSON.stringify({
            action: form.moveAction,
            date: form.moveDate || null,
            source: form.moveSource,
            notes: form.notes,
          }),
        });
      }
      onNotice(copy.created);
      setKind(null);
      bump();
    } catch (err) {
      onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
    } finally {
      setBusy(false);
    }
  }

  async function openInspection(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/maintenance/inspections/${id}`, token);
      setDetailKind('inspection');
      setDetail(row);
      scrollToOpenedSection();
    } catch (err) {
      onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
    }
  }

  async function openDiscrepancy(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/maintenance/discrepancies/${id}`, token);
      setDetailKind('discrepancy');
      setDetail(row);
      scrollToOpenedSection();
    } catch (err) {
      onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
    }
  }

  async function openOrder(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/maintenance/work-orders/${id}`, token);
      setDetailKind('order');
      setDetail(row);
      scrollToOpenedSection();
    } catch (err) {
      onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
    }
  }

  async function transition(path: string, body: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    try {
      await api(path, token, { method: 'POST', body: JSON.stringify(body) });
      onNotice(copy.saved);
      if (detailKind === 'inspection' && detail?.id) await openInspection(String(detail.id));
      else if (detailKind === 'discrepancy' && detail?.id) await openDiscrepancy(String(detail.id));
      else if (detailKind === 'order' && detail?.id) await openOrder(String(detail.id));
      bump();
      return true;
    } catch (err) {
      onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const title =
    kind === 'inspection'
      ? formCopy.registerInspection
      : kind === 'discrepancy'
        ? formCopy.registerDiscrepancy
        : kind === 'order'
          ? formCopy.registerOrder
          : kind === 'event'
            ? formCopy.registerEvent
            : kind === 'step'
              ? formCopy.registerStep
              : kind === 'closeStep'
                ? formCopy.closeStep
                : kind === 'material'
                  ? formCopy.registerMaterial
                  : kind === 'release'
                    ? formCopy.registerRelease
                    : form.moveAction === 'remove'
                      ? formCopy.remove
                      : formCopy.install;
  const next = ((detail?.next as string[]) ?? []).map((status) => [status, statusLabel(formCopy, status)] as const);

  return (
    <div className="module-page">
      <ModuleHero title={copy.modules.maintenance} subtitle={copy.moduleSubs.maintenance} image="/heroes/hero-maintenance.jpeg" />
      <ModuleTabs
        tabs={[
          { id: 'overview', label: copy.tabs.mxOverview },
          { id: 'log', label: copy.tabs.mxLogReview },
          { id: 'inspections', label: copy.tabs.mxInspections },
          { id: 'discrepancies', label: copy.tabs.mxDiscrepancies },
          { id: 'orders', label: copy.tabs.mxOrders },
          { id: 'components', label: copy.tabs.mxComponents },
          { id: 'history', label: copy.tabs.mxHistory },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          closeOpened();
        }}
      />

      {tab !== 'overview' && tab !== 'history' ? (
        <ChipRow
          label={formCopy.aircraft}
          value={fleet}
          options={[
            ['', formCopy.allAssets],
            ['aircraft', copy.aircraftForm.kindAircraft],
            ['simulator', copy.aircraftForm.kindSimulator],
          ]}
          onChange={(value) => setFleet(value as Fleet)}
        />
      ) : null}

      {tab === 'overview' ? (
        <>
          <div className="metric-grid metric-grid-4">
            <Kpi icon="due" label={formCopy.statusDue} value={overview?.inspectionsDue} onClick={() => { setTab('inspections'); closeOpened(); }} />
            <Kpi icon="open" label={formCopy.statusOpen} value={overview?.discrepanciesOpen} onClick={() => { setTab('discrepancies'); closeOpened(); }} />
            <Kpi icon="order" label={copy.sections.orders} value={overview?.ordersOpen} onClick={() => { setTab('orders'); closeOpened(); }} />
            <Kpi icon="log" label={formCopy.logPending} value={overview?.logPending} onClick={() => { setTab('log'); closeOpened(); }} />
          </div>
          <div className="metric-grid metric-grid-4">
            <Kpi icon="material" label={formCopy.materialRequests} value={overview?.materialOpen} onClick={() => { setTab('components'); closeOpened(); }} />
            <Kpi icon="release" label={formCopy.releasesTitle} value={overview?.releases} onClick={() => { setTab('discrepancies'); closeOpened(); }} />
            <Kpi icon="inspection" label={copy.tabs.mxInspections} value={overview?.inspections} onClick={() => { setTab('inspections'); closeOpened(); }} />
            <Kpi icon="discrepancy" label={copy.sections.discrepancies} value={overview?.discrepancies} onClick={() => { setTab('discrepancies'); closeOpened(); }} />
          </div>
          <p className="status">{formCopy.notRelease}</p>
        </>
      ) : null}

      {tab === 'log' ? (
        <DataPanel title={copy.tabs.mxLogReview}>
          <p className="status">{formCopy.logNote}</p>
          <PagedTable
            path="/maintenance/log-review"
            token={token}
            reloadToken={reload}
            extraQuery={extraQuery}
            columns={['code', 'registration', 'pilot_name', 'flight_minutes', 'cycles', 'review_status', 'mx_review_status']}
            locale={locale}
            renderCell={(column, row) => renderMxCell(formCopy, column, row)}
            renderActions={(row) => {
              const status = String(row.mx_review_status ?? 'pending');
              const options = status === 'pending' ? ['review_draft'] : status === 'review_draft' ? ['reviewed', 'correction_requested'] : status === 'correction_requested' ? ['review_draft'] : [];
              if (!options.length) return null;
              return (
                <IconAction
                  ghost
                  label={formCopy.nextStatus}
                  onClick={() => askStep(`/maintenance/log-review/${row.id}/transition`, options)}
                >
                  <CheckIcon />
                </IconAction>
              );
            }}
          />
        </DataPanel>
      ) : null}

      {tab === 'inspections' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerInspection} onClick={() => open('inspection')}>
              <PlusIcon />
            </IconAction>
          </div>
          <p className="status">{formCopy.dueHint}</p>
          <DataPanel title={copy.tabs.mxInspections}>
            <PagedTable
              path="/maintenance/inspections"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'title', 'due_date', 'due_hours', 'remaining_hours', 'estimate', 'status']}
              locale={locale}
              compactOpen
              selectedId={detailKind === 'inspection' ? String(detail?.id ?? '') : null}
              onOpen={(id) => void openInspection(id)}
              renderCell={(column, row) => renderMxCell(formCopy, column, row)}
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'discrepancies' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerDiscrepancy} onClick={() => open('discrepancy')}>
              <PlusIcon />
            </IconAction>
            <IconAction ghost label={formCopy.registerRelease} onClick={() => open('release')}>
              <CheckIcon />
            </IconAction>
          </div>
          <p className="status">{formCopy.eventsHint}</p>
          <DataPanel title={copy.tabs.mxDiscrepancies}>
            <PagedTable
              path="/maintenance/discrepancies"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'title', 'severity', 'status', 'defer_reference', 'reported_by']}
              locale={locale}
              compactOpen
              selectedId={detailKind === 'discrepancy' ? String(detail?.id ?? '') : null}
              renderCell={(column, row) => renderMxCell(formCopy, column, row)}
              onOpen={(id) => void openDiscrepancy(id)}
            />
          </DataPanel>
          <DataPanel title={formCopy.releasesTitle}>
            <p className="status">{formCopy.releaseHint}</p>
            <PagedTable
              path="/maintenance/releases"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'statement', 'released_by', 'created_at']}
              locale={locale}
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'orders' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerOrder} onClick={() => open('order')}>
              <PlusIcon />
            </IconAction>
          </div>
          <p className="status">{formCopy.evidenceHint}</p>
          <DataPanel title={copy.tabs.mxOrders}>
            <PagedTable
              path="/maintenance/work-orders"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'title', 'assigned_to', 'status', 'evidence']}
              locale={locale}
              compactOpen
              selectedId={detailKind === 'order' ? String(detail?.id ?? '') : null}
              renderCell={(column, row) => renderMxCell(formCopy, column, row)}
              onOpen={(id) => void openOrder(id)}
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'components' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerMaterial} onClick={() => open('material')}>
              <PlusIcon />
            </IconAction>
          </div>
          <p className="status">{formCopy.materialHint}</p>
          <p className="status">{formCopy.warehouseOut}</p>
          <DataPanel title={copy.tabs.mxComponents}>
            <PagedTable
              path="/maintenance/components"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'title', 'part_number', 'serial', 'condition', 'installed_on', 'next_control']}
              locale={locale}
              renderCell={(column, row) => renderMxCell(formCopy, column, row)}
              renderActions={(row) => (
                <IconAction
                  ghost
                  label={row.condition === 'removed' ? formCopy.install : formCopy.remove}
                  onClick={() => {
                    setForm({ ...empty(), componentId: String(row.id), aircraftId: String(row.aircraft_id), moveAction: row.condition === 'removed' ? 'install' : 'remove' });
                    setKind('move');
                  }}
                >
                  <PlusIcon />
                </IconAction>
              )}
            />
          </DataPanel>
          <DataPanel title={formCopy.materialRequests}>
            <PagedTable
              path="/maintenance/material-requests"
              token={token}
              reloadToken={reload}
              extraQuery={extraQuery}
              columns={['registration', 'title', 'quantity', 'unit', 'status', 'requested_by']}
              locale={locale}
              renderCell={(column, row) => renderMxCell(formCopy, column, row)}
              renderActions={(row) =>
                row.status === 'requested' ? (
                  <IconAction
                    ghost
                    label={formCopy.nextStatus}
                    onClick={() => askStep(`/maintenance/material-requests/${row.id}/transition`, ['received', 'cancelled'])}
                  >
                    <CheckIcon />
                  </IconAction>
                ) : null
              }
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'history' ? (
        <DataPanel title={copy.tabs.mxHistory}>
          <p className="status">{formCopy.historyNote}</p>
          <PagedTable
            path="/maintenance/history"
            token={token}
            reloadToken={reload}
            columns={['created_at', 'record_kind', 'actor_email', 'reason']}
            locale={locale}
            renderCell={(column, row) => {
              if (column === 'record_kind') return kindLabel(formCopy, String(row.record_kind ?? ''));
              if (column === 'reason') return reasonLabel(formCopy, String(row.reason ?? ''));
              return cellText(row[column]);
            }}
          />
        </DataPanel>
      ) : null}

      {detail ? (
        <section className="panel-light ops-record" data-opened-section>
          <header className="panel-head">
            <div>
              <h3>
                {cellText(detail.registration)} · {cellText(detail.title)} · {statusLabel(formCopy, String(detail.status))}
              </h3>
            </div>
            <div className="ops-record-tools">
              {detailKind === 'discrepancy' ? (
                <IconAction label={formCopy.registerEvent} onClick={() => open('event')}>
                  <PlusIcon />
                </IconAction>
              ) : null}
              {detailKind === 'order' ? (
                <IconAction label={formCopy.registerStep} onClick={() => open('step')}>
                  <PlusIcon />
                </IconAction>
              ) : null}
              <IconAction ghost label={formCopy.closeRecord} onClick={() => setDetail(null)}>
                <CloseIcon />
              </IconAction>
            </div>
          </header>
          {detailKind === 'discrepancy' ? <p className="status">{formCopy.eventsHint}</p> : null}
          {detailKind === 'discrepancy' ? <p>{cellText(detail.description)}</p> : null}
          {detailKind === 'order' ? <p className="status">{formCopy.stepHint}</p> : null}
          {evidence.length ? (
            <div className="ops-evidence doc-grid">
              <p className="status">{formCopy.evidenceStored}</p>
              <ul>
                {evidence.map((item) => (
                  <li key={item.id}>
                    <span className="doc-grid-mark metric-mark" data-icon="docs">
                      <DocsGlyph />
                    </span>
                    <span className="doc-grid-name" title={item.name}>{item.name}</span>
                    <div className="actions">
                      <IconAction ghost label={copy.files.preview} onClick={() => setPreview(item)}>
                        <PreviewIcon />
                      </IconAction>
                      <IconAction
                        ghost
                        label={copy.files.download}
                        onClick={() => {
                          void downloadAuthorized(`/files/${item.id}/download?intent=download`, token, item.name).catch((err) =>
                            onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed')),
                          );
                        }}
                      >
                        <DownloadIcon />
                      </IconAction>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {Array.isArray(detail.events) && detail.events.length ? (
            <ul>
              {(detail.events as Record<string, unknown>[]).map((row) => (
                <li key={String(row.id)}>
                  {statusLabel(formCopy, String(row.kind))} · {cellText(row.note)} · {cellText(row.actor)}
                </li>
              ))}
            </ul>
          ) : null}
          {Array.isArray(detail.steps) && detail.steps.length ? (
            <ul>
              {(detail.steps as Record<string, unknown>[]).map((row) => (
                <li key={String(row.id)}>
                  {cellText(row.title)} · {statusLabel(formCopy, String(row.status))}
                  {row.status !== 'done' ? (
                    <IconAction
                      ghost
                      label={formCopy.statusDone}
                      onClick={() => {
                        setForm({ ...empty(), stepId: String(row.id), stepTitle: String(row.title) });
                        setKind('closeStep');
                      }}
                    >
                      <CheckIcon />
                    </IconAction>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {Array.isArray(detail.revisions) && detail.revisions.length ? (
            <details>
              <summary>{copy.tabs.mxHistory}</summary>
              <ul>
                {(detail.revisions as Record<string, unknown>[]).map((row, index) => (
                  <li key={index}>
                    {cellText(row.created_at)} · {cellText(row.actor_email)} · {cellText(row.reason)}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {next.length ? (
            <MxTransition
              key={`${String(detail.id)}-${String(detail.status)}`}
              detail={detail}
              detailKind={detailKind}
              next={next}
              busy={busy}
              formCopy={formCopy}
              cancelLabel={copy.cancel}
              onSubmit={(body) => {
                const path =
                  detailKind === 'inspection'
                    ? `/maintenance/inspections/${detail.id}/transition`
                    : detailKind === 'discrepancy'
                      ? `/maintenance/discrepancies/${detail.id}/transition`
                      : `/maintenance/work-orders/${detail.id}/transition`;
                void transition(path, body);
              }}
            />
          ) : null}
        </section>
      ) : tab === 'inspections' || tab === 'discrepancies' || tab === 'orders' ? (
        <p className="status">{formCopy.emptySelect}</p>
      ) : null}

      <Modal open={kind != null} title={title} closeLabel={copy.cancel} onClose={() => setKind(null)}>
        <form className="stack" onSubmit={submit}>
          <p className="status">{kind === 'release' ? formCopy.releaseHint : formCopy.notRelease}</p>
          {kind === 'event' || kind === 'step' || kind === 'closeStep' || kind === 'move' ? null : (
            <>
              <label htmlFor="mx-aircraft">{formCopy.aircraft}</label>
              <Autocomplete
                id="mx-aircraft"
                options={aircraftOptions}
                values={form.aircraftId ? [form.aircraftId] : []}
                placeholder={formCopy.aircraft}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, aircraftId: values[0] ?? '', discrepancyId: '' })}
              />
            </>
          )}
          {kind === 'inspection' || kind === 'discrepancy' || kind === 'order' || kind === 'material' ? (
            <>
              <label htmlFor="mx-title">{formCopy.title}</label>
              <input id="mx-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
            </>
          ) : null}
          {kind === 'inspection' ? (
            <>
              <p className="status">{formCopy.dueHint}</p>
              <label htmlFor="mx-due">{formCopy.dueDate}</label>
              <input id="mx-due" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
              <label htmlFor="mx-hours">{formCopy.dueHours}</label>
              <input id="mx-hours" type="number" min="0" step="0.1" value={form.dueHours} onChange={(event) => setForm({ ...form, dueHours: event.target.value })} />
              <label htmlFor="mx-interval-h">{formCopy.intervalHours}</label>
              <input id="mx-interval-h" type="number" min="0" step="0.1" value={form.intervalHours} onChange={(event) => setForm({ ...form, intervalHours: event.target.value })} />
              <label htmlFor="mx-interval-d">{formCopy.intervalDays}</label>
              <input id="mx-interval-d" type="number" min="0" step="1" value={form.intervalDays} onChange={(event) => setForm({ ...form, intervalDays: event.target.value })} />
              <label htmlFor="mx-alert">{formCopy.alertHours}</label>
              <input id="mx-alert" type="number" min="0" step="0.1" value={form.alertHours} onChange={(event) => setForm({ ...form, alertHours: event.target.value })} />
              <p className="status">{formCopy.alertHint}</p>
              <ChipRow
                label={copy.flightsForm.status}
                value={form.inspectionStatus}
                options={[
                  ['scheduled', formCopy.statusScheduled],
                  ['due', formCopy.statusDue],
                  ['completed', formCopy.statusCompleted],
                ]}
                onChange={(value) => setForm({ ...form, inspectionStatus: value })}
              />
            </>
          ) : null}
          {kind === 'discrepancy' ? (
            <>
              <label htmlFor="mx-narrative">{formCopy.narrative}</label>
              <textarea id="mx-narrative" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
              <label htmlFor="mx-action">{formCopy.action}</label>
              <textarea id="mx-action" rows={2} value={form.correctiveAction} onChange={(event) => setForm({ ...form, correctiveAction: event.target.value })} />
              <ChipRow
                label={formCopy.severity}
                value={form.severity}
                options={[
                  ['observation', formCopy.observation],
                  ['restriction', formCopy.restriction],
                  ['unavailable', formCopy.unavailable],
                ]}
                onChange={(value) => setForm({ ...form, severity: value })}
              />
              <label htmlFor="mx-location">{formCopy.location}</label>
              <input id="mx-location" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
              <label htmlFor="mx-flight-ref">{formCopy.flightReference}</label>
              <input id="mx-flight-ref" value={form.flightReference} onChange={(event) => setForm({ ...form, flightReference: event.target.value })} />
              {form.discrepancyStatus === 'deferred' ? (
                <>
                  <p className="status">{formCopy.deferHint}</p>
                  <ChipRow
                    label={formCopy.deferCategory}
                    value={form.deferCategory}
                    options={[
                      ['mel', formCopy.mel],
                      ['cdl', formCopy.cdl],
                      ['other', formCopy.other],
                    ]}
                    onChange={(value) => setForm({ ...form, deferCategory: value })}
                  />
                  <label htmlFor="mx-defer">{formCopy.deferReference}</label>
                  <input id="mx-defer" value={form.deferReference} onChange={(event) => setForm({ ...form, deferReference: event.target.value })} required />
                </>
              ) : null}
              <ChipRow
                label={copy.flightsForm.status}
                value={form.discrepancyStatus}
                options={[
                  ['open', formCopy.statusOpen],
                  ['deferred', formCopy.statusDeferred],
                  ['closed', formCopy.statusClosed],
                ]}
                onChange={(value) => setForm({ ...form, discrepancyStatus: value })}
              />
            </>
          ) : null}
          {kind === 'order' ? (
            <>
              <label htmlFor="mx-finding">{formCopy.linkedDiscrepancy}</label>
              <Autocomplete
                id="mx-finding"
                options={findingOptions}
                values={form.discrepancyId ? [form.discrepancyId] : []}
                placeholder={formCopy.linkedDiscrepancy}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, discrepancyId: values[0] ?? '' })}
              />
              <label htmlFor="mx-assignee">{formCopy.assignee}</label>
              <Autocomplete
                id="mx-assignee"
                allowCustom
                options={assignees}
                values={form.assignedTo ? [form.assignedTo] : []}
                placeholder={formCopy.assignee}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, assignedTo: values[0] ?? '' })}
              />
              <p className="status">{formCopy.evidenceHint}</p>
              <label htmlFor="mx-evidence">{formCopy.evidence}</label>
              <textarea id="mx-evidence" rows={3} value={form.evidence} onChange={(event) => setForm({ ...form, evidence: event.target.value })} />
              <ChipRow
                label={copy.flightsForm.status}
                value={form.orderStatus}
                options={[
                  ['open', formCopy.statusOpen],
                  ['in_progress', formCopy.statusInProgress],
                  ['done', formCopy.statusDone],
                ]}
                onChange={(value) => setForm({ ...form, orderStatus: value })}
              />
            </>
          ) : null}
          {kind === 'event' ? (
            <>
              <ChipRow
                label={formCopy.registerEvent}
                value={form.eventKind}
                options={[
                  ['evaluation', formCopy.eventEvaluation],
                  ['action', formCopy.eventAction],
                  ['test', formCopy.eventTest],
                  ['release', formCopy.eventRelease],
                ]}
                onChange={(value) => setForm({ ...form, eventKind: value })}
              />
              <label htmlFor="mx-event-note">{formCopy.eventNote}</label>
              <textarea id="mx-event-note" rows={3} value={form.eventNote} onChange={(event) => setForm({ ...form, eventNote: event.target.value })} required />
              <label htmlFor="mx-event-ev">{formCopy.evidence}</label>
              <textarea id="mx-event-ev" rows={2} value={form.evidence} onChange={(event) => setForm({ ...form, evidence: event.target.value })} />
              <label htmlFor="mx-event-file">{formCopy.evidence}</label>
              <FileField id="mx-event-file" file={file} locale={locale} accept="application/pdf" onChange={setFile} />
            </>
          ) : null}
          {kind === 'step' ? (
            <>
              <p className="status">{formCopy.stepHint}</p>
              <label htmlFor="mx-step">{formCopy.stepTitle}</label>
              <input id="mx-step" value={form.stepTitle} onChange={(event) => setForm({ ...form, stepTitle: event.target.value })} required />
            </>
          ) : null}
          {kind === 'closeStep' ? (
            <>
              <p className="status">{formCopy.stepHint}</p>
              <p>{form.stepTitle}</p>
              <label htmlFor="mx-step-ev">{formCopy.evidence}</label>
              <textarea id="mx-step-ev" rows={2} value={form.evidence} onChange={(event) => setForm({ ...form, evidence: event.target.value })} required />
              <label htmlFor="mx-signed">{formCopy.signedBy}</label>
              <input id="mx-signed" value={form.signedBy} onChange={(event) => setForm({ ...form, signedBy: event.target.value })} required />
              <label htmlFor="mx-step-file">{formCopy.evidence}</label>
              <FileField id="mx-step-file" file={file} locale={locale} accept="application/pdf" onChange={setFile} />
            </>
          ) : null}
          {kind === 'material' ? (
            <>
              <p className="status">{formCopy.materialHint}</p>
              <label htmlFor="mx-qty">{copy.columns.quantity}</label>
              <input id="mx-qty" type="number" min="1" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required />
              <label htmlFor="mx-unit">{copy.columns.unit}</label>
              <input id="mx-unit" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} required />
              <label htmlFor="mx-mat-notes">{formCopy.notes}</label>
              <textarea id="mx-mat-notes" rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </>
          ) : null}
          {kind === 'release' ? (
            <>
              <label htmlFor="mx-statement">{formCopy.statement}</label>
              <textarea id="mx-statement" rows={3} value={form.statement} onChange={(event) => setForm({ ...form, statement: event.target.value })} required />
              <label htmlFor="mx-rel-ev">{formCopy.evidence}</label>
              <textarea id="mx-rel-ev" rows={2} value={form.evidence} onChange={(event) => setForm({ ...form, evidence: event.target.value })} required />
              <label htmlFor="mx-rel-file">{formCopy.evidence}</label>
              <FileField id="mx-rel-file" file={file} locale={locale} accept="application/pdf" onChange={setFile} />
            </>
          ) : null}
          {kind === 'move' ? (
            <>
              <ChipRow
                label={formCopy.install}
                value={form.moveAction}
                options={[
                  ['install', formCopy.install],
                  ['remove', formCopy.remove],
                ]}
                onChange={(value) => setForm({ ...form, moveAction: value })}
              />
              <label htmlFor="mx-move-date">{formCopy.moveDate}</label>
              <input id="mx-move-date" type="date" value={form.moveDate} onChange={(event) => setForm({ ...form, moveDate: event.target.value })} />
              <label htmlFor="mx-move-src">{formCopy.moveSource}</label>
              <input id="mx-move-src" value={form.moveSource} onChange={(event) => setForm({ ...form, moveSource: event.target.value })} />
            </>
          ) : null}
          {kind === 'inspection' || kind === 'discrepancy' || kind === 'order' ? (
            <>
              <label htmlFor="mx-file">{formCopy.evidence}</label>
              <FileField id="mx-file" file={file} locale={locale} accept="application/pdf" onChange={setFile} />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setKind(null)}>
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={
                (kind !== 'event' && kind !== 'step' && kind !== 'closeStep' && kind !== 'move' && !form.aircraftId) ||
                (kind === 'order' && !form.assignedTo) ||
                (kind === 'order' && form.orderStatus === 'done' && !form.evidence.trim()) ||
                (kind === 'discrepancy' && form.discrepancyStatus === 'deferred' && (!form.deferReference.trim() || !form.deferCategory)) ||
                (kind === 'release' && !form.statement.trim())
              }
            >
              {title}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={step != null} title={formCopy.nextStatus} closeLabel={copy.cancel} onClose={() => setStep(null)}>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!step) return;
            void transition(step.path, { status: stepStatus, reason: stepReason }).then((ok) => {
              if (ok) setStep(null);
            });
          }}
        >
          <label htmlFor="mx-step-status">{formCopy.nextStatus}</label>
          <select id="mx-step-status" value={stepStatus} onChange={(event) => setStepStatus(event.target.value)}>
            {step?.options.map((id) => (
              <option key={id} value={id}>
                {statusLabel(formCopy, id)}
              </option>
            ))}
          </select>
          <label htmlFor="mx-step-reason">{formCopy.reason}</label>
          <input id="mx-step-reason" value={stepReason} onChange={(event) => setStepReason(event.target.value)} required />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setStep(null)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={busy || !stepReason.trim() || !stepStatus}>
              {formCopy.nextStatus}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        locale={locale}
        open={preview != null}
        token={token}
        fileId={preview?.id ?? null}
        fileName={preview?.name ?? ''}
        mimeType={preview?.mime ?? ''}
        onClose={() => setPreview(null)}
        onDownload={() => {
          if (!preview) return;
          void downloadAuthorized(`/files/${preview.id}/download?intent=download`, token, preview.name).catch((err) =>
            onError(mxMessage(formCopy, err instanceof Error ? err.message : 'Request failed')),
          );
        }}
      />
    </div>
  );
}

function renderMxCell(formCopy: Record<string, string>, column: string, row: Record<string, unknown>) {
  if (column === 'estimate' && row.estimate === 'no_estimate') return formCopy.noEstimate;
  if (['status', 'review_status', 'mx_review_status', 'severity', 'condition'].includes(column)) {
    return statusLabel(formCopy, String(row[column] ?? ''));
  }
  return cellText(row[column]);
}

function MxTransition({
  detail,
  detailKind,
  next,
  busy,
  formCopy,
  cancelLabel,
  onSubmit,
}: {
  detail: Record<string, unknown>;
  detailKind: DetailKind;
  next: readonly (readonly [string, string])[];
  busy: boolean;
  formCopy: Record<string, string>;
  cancelLabel: string;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [status, setStatus] = useState(next[0]?.[0] ?? '');
  const [evidence, setEvidence] = useState(String(detail.evidence ?? ''));
  const storedCategory = String(detail.defer_category ?? '');
  const [deferCategory, setDeferCategory] = useState(['mel', 'cdl', 'other'].includes(storedCategory) ? storedCategory : '');
  return (
    <form
      className="ops-record-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const body: Record<string, unknown> = {
          status,
          reason: String(data.get('reason') ?? ''),
          evidence,
        };
        if (detailKind === 'discrepancy' && status === 'deferred') {
          body.deferReference = String(data.get('deferReference') ?? '');
          body.deferCategory = deferCategory;
        }
        onSubmit(body);
      }}
    >
      <label>
        {formCopy.nextStatus}
        <select name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
          {next.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="ops-span">
        {formCopy.reason}
        <input name="reason" required />
      </label>
      {detailKind === 'discrepancy' && status === 'deferred' ? (
        <>
          <p className="status ops-span">{formCopy.deferHint}</p>
          <label>
            {formCopy.deferCategory}
            <select name="deferCategory" required value={deferCategory} onChange={(event) => setDeferCategory(event.target.value)}>
              <option value="">{formCopy.deferChoose}</option>
              <option value="mel">{formCopy.mel}</option>
              <option value="cdl">{formCopy.cdl}</option>
              <option value="other">{formCopy.other}</option>
            </select>
          </label>
          <label>
            {formCopy.deferReference}
            <input name="deferReference" required defaultValue={String(detail.defer_reference ?? '')} />
          </label>
        </>
      ) : null}
      {detailKind === 'order' && status === 'done' ? (
        <label className="ops-span">
          {formCopy.evidence}
          <textarea name="evidence" rows={2} required value={evidence} onChange={(event) => setEvidence(event.target.value)} />
        </label>
      ) : null}
      <div className="actions">
        <button type="reset" className="ghost">
          {cancelLabel}
        </button>
        <button
          type="submit"
          disabled={
            busy ||
            (detailKind === 'order' && status === 'done' && !evidence.trim()) ||
            (detailKind === 'discrepancy' && status === 'deferred' && !deferCategory)
          }
        >
          {formCopy.nextStatus}
        </button>
      </div>
    </form>
  );
}

function statusLabel(formCopy: Record<string, string>, status: string) {
  const map: Record<string, string> = {
    scheduled: formCopy.statusScheduled,
    due: formCopy.statusDue,
    completed: formCopy.statusCompleted,
    open: formCopy.statusOpen,
    deferred: formCopy.statusDeferred,
    closed: formCopy.statusClosed,
    in_progress: formCopy.statusInProgress,
    done: formCopy.statusDone,
    pending: formCopy.logPending,
    review_draft: formCopy.logDraft,
    correction_requested: formCopy.logCorrection,
    reviewed: formCopy.logReviewed,
    evaluation: formCopy.eventEvaluation,
    action: formCopy.eventAction,
    test: formCopy.eventTest,
    release: formCopy.eventRelease,
    requested: formCopy.statusRequested,
    received: formCopy.statusReceived,
    cancelled: formCopy.statusCancelled,
    confirmed: formCopy.confirmed,
    serviceable: formCopy.serviceable,
    observation: formCopy.observation,
    restriction: formCopy.restriction,
    unavailable: formCopy.unavailable,
    installed: formCopy.install,
    removed: formCopy.remove,
  };
  return map[status] ?? status;
}

function kindLabel(formCopy: Record<string, string>, kind: string) {
  const map: Record<string, string> = {
    inspection: formCopy.kindInspection,
    discrepancy: formCopy.kindDiscrepancy,
    order: formCopy.kindOrder,
    material: formCopy.kindMaterial,
    log: formCopy.kindLog,
    component: formCopy.kindComponent,
    release: formCopy.kindRelease,
  };
  return map[kind] ?? kind;
}

function reasonLabel(formCopy: Record<string, string>, reason: string) {
  const map: Record<string, string> = {
    create: formCopy.reasonCreate,
    report: formCopy.reasonReport,
    step: formCopy.reasonStep,
    'step-done': formCopy.reasonStepDone,
    release: formCopy.kindRelease,
    install: formCopy.install,
    remove: formCopy.remove,
  };
  return map[reason] ?? statusLabel(formCopy, reason);
}

function mxMessage(formCopy: Record<string, string>, message: string) {
  if (message.includes('Open steps must be closed')) return formCopy.apiOpenSteps;
  if (message.includes('not allowed')) return formCopy.apiStatus;
  if (message.includes('reason is required')) return formCopy.apiReason;
  return message;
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
          <button key={id || 'all'} type="button" className={`magic-chip${value === id ? ' is-on' : ''}`} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </>
  );
}

function DocsGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  );
}

function IconAction({ label, onClick, ghost = false, children }: { label: string; onClick: () => void; ghost?: boolean; children: ReactNode }) {
  return (
    <button type="button" className={ghost ? 'ghost settings-icon-button' : 'settings-icon-button'} aria-label={label} onClick={onClick}>
      {children}
      <span className="users-tip">{label}</span>
    </button>
  );
}

function PreviewIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4.5v10" />
      <path d="m8 11 4 4 4-4" />
      <path d="M5 19.5h14" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.2 4.2L19 7.5" />
    </svg>
  );
}

function Kpi({ icon, label, value, onClick }: { icon: string; label: string; value: unknown; onClick?: () => void }) {
  return (
    <button type="button" className="metric-card" onClick={onClick}>
      <span className="metric-label">
        <MetricIcon name={icon} />
        <span>{label}</span>
      </span>
      <strong className="metric-value">{Number(value ?? 0)}</strong>
    </button>
  );
}
