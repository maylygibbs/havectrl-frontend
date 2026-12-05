import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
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

type Tab = 'overview' | 'fees' | 'services' | 'payments' | 'documents';
type Kind = 'fee' | 'service' | 'expense' | 'payment' | 'party' | 'task' | null;

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  actorEmail: string;
  flights: Record<string, unknown>[];
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

const empty = () => ({
  provider: '',
  airport: '',
  amount: '',
  currency: 'USD',
  flightId: '',
  officialUrl: '',
  kind: 'fuel',
  status: 'draft',
  category: '',
  description: '',
  expenseStatus: 'draft',
  source: 'service' as 'service' | 'expense',
  sourceId: '',
  method: 'transfer',
  paymentStatus: 'recorded',
  reference: '',
  partyId: '',
  dueOn: '',
  quantity: '',
  unit: 'L',
  fuelType: 'Jet A-1',
  deliveredQuantity: '',
  channel: '',
  recipient: '',
  message: '',
  requestedAt: '',
  providerReference: '',
  receivedAt: '',
  receiver: '',
  shortClose: '',
  verification: '',
  reason: '',
  title: '',
  payer: 'company',
  contact: '',
  partyKind: 'provider',
  verified: false,
  responsible: '',
  notes: '',
});

export function OperationsPage({
  locale,
  token,
  reloadToken = 0,
  actorEmail,
  flights,
  onNotice,
  onError,
}: Props) {
  const copy = t(locale);
  const formCopy = copy.operationsForm;
  const [tab, setTab] = useState<Tab>('overview');
  const [kind, setKind] = useState<Kind>(null);
  const [form, setForm] = useState(empty());
  const [epoch, setEpoch] = useState(0);
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailKind, setDetailKind] = useState<'fee' | 'service' | 'expense' | 'payment' | null>(null);
  const [providers, setProviders] = useState<{ value: string; label: string }[]>([]);
  const [parties, setParties] = useState<{ value: string; label: string }[]>([]);
  const [obligations, setObligations] = useState<Record<string, unknown>[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);
  const [preview, setPreview] = useState<EvidenceFile | null>(null);
  const [partyNames, setPartyNames] = useState<string[]>([]);
  const [taskStep, setTaskStep] = useState<{ id: string; next: string } | null>(null);
  const [payStep, setPayStep] = useState<{ id: string } | null>(null);
  const [stepReason, setStepReason] = useState('');
  const [stepVerification, setStepVerification] = useState('');
  const reload = reloadToken + epoch;
  const flightOptions = flights.map((row) => ({
    value: String(row.id),
    label: `${String(row.code)} · ${String(row.origin)}-${String(row.destination)}`,
  }));
  const partyOptions = parties;
  const providerOptions = [
    ...new Map(
      [...providers, ...partyNames.map((name) => ({ value: name, label: name }))].map((item) => [item.value, item]),
    ).values(),
  ];
  const obligationOptions = obligations.map((row) => ({
    value: String(row.id),
    label:
      form.source === 'service'
        ? `${String(row.provider ?? row.label ?? '')} · ${String(row.amount)} ${String(row.currency)}`
        : `${String(row.category ?? row.label ?? '')} · ${String(row.amount)} ${String(row.currency)}`,
  }));

  useEffect(() => {
    void api<Record<string, unknown>>('/operations/overview', token)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [token, reload]);

  useEffect(() => {
    void apiItems('/operations/parties', token)
      .then((rows) => {
        setPartyNames(rows.map((row) => String(row.name ?? '')).filter(Boolean));
        setParties(
          rows.map((row) => ({
            value: String(row.id),
            label: `${String(row.name)} · ${row.verified ? formCopy.verified : formCopy.notVerified}`,
          })),
        );
      })
      .catch(() => {
        setPartyNames([]);
        setParties([]);
      });
  }, [token, reload, formCopy.notVerified, formCopy.verified]);

  useEffect(() => {
    if (kind !== 'fee' && kind !== 'service') return;
    void apiItems('/operations/services', token)
      .then((rows) =>
        setProviders(
          [...new Set(rows.map((row) => String(row.provider ?? '')).filter(Boolean))].map((value) => ({
            value,
            label: value,
          })),
        ),
      )
      .catch(() => setProviders([]));
  }, [kind, token, reload]);

  useEffect(() => {
    if (kind !== 'payment') return;
    const path = form.source === 'service' ? '/operations/services?kind=fee' : '/operations/expenses';
    void apiItems(path, token)
      .then((rows) =>
        setObligations(
          rows.filter((row) =>
            form.source === 'service' ? row.status === 'validated' : row.status === 'approved',
          ),
        ),
      )
      .catch(() => setObligations([]));
  }, [kind, form.source, token, reload]);

  useEffect(() => {
    const id = String(detail?.id ?? '');
    if (!id) {
      setEvidence([]);
      return;
    }
    let cancel = false;
    void api<{ items?: { id?: string; original_name?: string; mime_type?: string }[] }>(`/files?module=operations&entityId=${encodeURIComponent(id)}`, token)
      .then((page) => {
        if (cancel) return;
        setEvidence(
          (page.items ?? []).flatMap((item) => {
            const id = String(item.id ?? '');
            const name = String(item.original_name ?? '');
            if (!id || !name) return [];
            return [{ id, name, mime: String(item.mime_type ?? 'application/pdf') }];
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

  function closeOpened() {
    setDetail(null);
    setDetailKind(null);
    setKind(null);
    setPreview(null);
    setTaskStep(null);
    setPayStep(null);
  }

  function open(next: Kind) {
    setForm(empty());
    setFile(null);
    setKind(next);
    onNotice('');
  }

  function bump() {
    setEpoch((n) => n + 1);
  }

  async function attach(entityId: string) {
    if (!file) return;
    const data = new FormData();
    data.set('file', file);
    data.set('module', 'operations');
    data.set('entityId', entityId);
    await uploadFile('/files', token, data);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      if (kind === 'party') {
        await api('/operations/parties', token, {
          method: 'POST',
          body: JSON.stringify({
            name: form.provider,
            kind: form.partyKind,
            contact: form.contact,
            verified: form.verified,
            verification: form.verification,
            reason: form.reason || 'create',
          }),
        });
      } else if (kind === 'task') {
        await api('/operations/tasks', token, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            dueOn: form.dueOn || null,
            responsible: form.responsible,
            flightId: form.flightId || null,
            notes: form.notes,
            reason: form.reason || 'create',
          }),
        });
      } else if (kind === 'fee' || kind === 'service') {
        const saved = await api<{ id: string }>('/operations/services', token, {
          method: 'POST',
          body: JSON.stringify({
            kind: kind === 'fee' ? 'fee' : form.kind,
            provider: form.provider,
            airport: kind === 'fee' ? form.airport : null,
            amount: Number(form.amount),
            currency: form.currency,
            flightId: form.flightId || null,
            partyId: form.partyId || null,
            officialUrl: form.officialUrl || null,
            reference: form.reference,
            dueOn: form.dueOn || null,
            quantity: kind === 'fee' ? 0 : form.quantity ? Number(form.quantity) : 0,
            unit: kind === 'fee' ? 'service' : form.unit,
            fuelType: kind === 'service' && form.kind === 'fuel' ? form.fuelType : '',
            channel: form.channel,
            recipient: form.recipient,
            message: form.message,
            requestedAt: form.requestedAt || null,
            notes: form.notes,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      } else if (kind === 'expense') {
        const saved = await api<{ id: string }>('/operations/expenses', token, {
          method: 'POST',
          body: JSON.stringify({
            category: form.category,
            description: form.description,
            amount: Number(form.amount),
            currency: form.currency,
            flightId: form.flightId || null,
            partyId: form.partyId || null,
            payer: form.payer,
            reference: form.reference,
            dueOn: form.dueOn || null,
            status: form.expenseStatus,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      } else if (kind === 'payment') {
        const saved = await api<{ id: string }>('/operations/payments', token, {
          method: 'POST',
          body: JSON.stringify({
            serviceId: form.source === 'service' ? form.sourceId : null,
            expenseId: form.source === 'expense' ? form.sourceId : null,
            amount: Number(form.amount),
            currency: form.currency,
            method: form.method,
            status: form.paymentStatus,
            officialUrl: form.officialUrl || null,
            reference: form.reference,
            verification: form.verification,
            reason: form.reason || 'create',
          }),
        });
        await attach(saved.id);
      }
      onNotice(copy.created);
      setKind(null);
      bump();
    } catch (err) {
      onError(opsMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function openService(id: string, as: 'fee' | 'service') {
    try {
      const row = await api<Record<string, unknown>>(`/operations/services/${id}`, token);
      setDetailKind(as);
      setDetail(row);
      scrollToOpenedSection();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function openExpense(id: string) {
    try {
      const row = await api<Record<string, unknown>>(`/operations/expenses/${id}`, token);
      setDetailKind('expense');
      setDetail(row);
      scrollToOpenedSection();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function transition(path: string, body: Record<string, unknown>) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      const saved = await api<{ id?: string }>(path, token, { method: 'POST', body: JSON.stringify(body) });
      onNotice(copy.saved);
      if (path.endsWith('/revise') && saved.id) await openExpense(saved.id);
      else if (detail && detailKind === 'expense') await openExpense(String(detail.id));
      else if (detail && (detailKind === 'fee' || detailKind === 'service')) await openService(String(detail.id), detailKind);
      bump();
      return true;
    } catch (err) {
      onError(opsMessage(formCopy, err instanceof Error ? err.message : 'Request failed'));
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const title =
    kind === 'fee'
      ? formCopy.registerFee
      : kind === 'service'
        ? formCopy.registerService
        : kind === 'expense'
          ? formCopy.registerExpense
          : kind === 'party'
            ? formCopy.registerParty
            : kind === 'task'
              ? formCopy.registerTask
              : formCopy.registerPayment;
  const currencies = (overview?.byCurrency as Record<string, unknown>[]) ?? [];
  const next = ((detail?.next as string[]) ?? []).map((status) => [status, statusLabel(formCopy, status)] as const);

  function renderOpsCell(column: string, row: Record<string, unknown>) {
    if (column === 'status') return statusLabel(formCopy, String(row.status ?? ''));
    if (column === 'kind') return kindLabel(formCopy, String(row.kind ?? ''));
    if (column === 'method') return methodLabel(formCopy, String(row.method ?? ''));
    if (column === 'verified') return row.verified === true ? formCopy.verified : formCopy.notVerified;
    return cellText(row[column]);
  }

  return (
    <div className="module-page">
      <ModuleHero title={copy.modules.operations} subtitle={copy.moduleSubs.operations} image="/heroes/hero-operations.jpeg" />
      <ModuleTabs
        tabs={[
          { id: 'overview', label: copy.tabs.opsOverview },
          { id: 'fees', label: copy.tabs.opsFees },
          { id: 'services', label: copy.tabs.opsServices },
          { id: 'payments', label: copy.tabs.opsPayments },
          { id: 'documents', label: copy.tabs.opsDocuments },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          closeOpened();
          setDetailKind(null);
        }}
      />

      {tab === 'overview' ? (
        <>
          <div className="metric-grid metric-grid-4">
            <Kpi icon="fee" label={copy.tabs.opsFees} value={overview?.fees} onClick={() => { setTab('fees'); closeOpened(); }} />
            <Kpi icon="service" label={copy.tabs.opsServices} value={overview?.services} onClick={() => { setTab('services'); closeOpened(); }} />
            <Kpi icon="expense" label={copy.sections.expenses} value={overview?.expenses} onClick={() => { setTab('documents'); closeOpened(); }} />
            <Kpi icon="payment" label={copy.tabs.opsPayments} value={overview?.payments} onClick={() => { setTab('payments'); closeOpened(); }} />
          </div>
          <p className="status">{formCopy.noMix}</p>
          {currencies.length ? (
            <div className="metric-grid metric-grid-4">
              {currencies.map((row) => (
                <article className="metric-card static" key={String(row.currency)}>
                  <span className="metric-label">
                    <MetricIcon name="currency" />
                    <span>
                      {String(row.currency)} · {formCopy.remaining}
                    </span>
                  </span>
                  <strong className="metric-value">{Number(row.remaining).toFixed(2)}</strong>
                  <small>
                    {formCopy.obligated} {Number(row.obligated).toFixed(2)} · {formCopy.paid} {Number(row.paid).toFixed(2)}
                  </small>
                </article>
              ))}
            </div>
          ) : null}
          <div className="module-toolbar">
            <IconAction label={formCopy.registerTask} onClick={() => open('task')}>
              <PlusIcon />
            </IconAction>
          </div>
          <DataPanel title={formCopy.registerTask}>
            <PagedTable
              path="/operations/tasks"
              token={token}
              reloadToken={reload}
              columns={['title', 'responsible', 'due_on', 'flight_code', 'status']}
              locale={locale}
              renderCell={renderOpsCell}
              renderActions={(row) =>
                row.status === 'completed' || row.status === 'cancelled' ? null : (
                  <IconAction
                    ghost
                    label={formCopy.nextStatus}
                    onClick={() => {
                      setStepReason('');
                      setTaskStep({
                        id: String(row.id),
                        next: String(row.status) === 'pending' ? 'in_progress' : 'completed',
                      });
                    }}
                  >
                    <CheckIcon />
                  </IconAction>
                )
              }
            />
          </DataPanel>
          <DataPanel title={formCopy.openObligations}>
            {((overview?.open as Record<string, unknown>[]) ?? []).length ? (
              <ul className="stack">
                {((overview?.open as Record<string, unknown>[]) ?? []).map((row) => (
                  <li key={String(row.id)}>
                    {cellText(row.label)} · {cellText(row.amount)} {cellText(row.currency)} · {statusLabel(formCopy, String(row.status ?? ''))}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="status">{copy.empty}</p>
            )}
          </DataPanel>
        </>
      ) : null}

      {tab === 'fees' || tab === 'services' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={tab === 'fees' ? formCopy.registerFee : formCopy.registerService} onClick={() => open(tab === 'fees' ? 'fee' : 'service')}>
              <PlusIcon />
            </IconAction>
            <IconAction label={formCopy.registerParty} onClick={() => open('party')}>
              <PartyIcon />
            </IconAction>
          </div>
          <p className="status">{tab === 'fees' ? formCopy.registerFeeHint : formCopy.fuelHint}</p>
          {tab === 'services' ? <p className="status">{formCopy.quoteNotExpense}</p> : null}
          <DataPanel title={tab === 'fees' ? copy.tabs.opsFees : copy.tabs.opsServices}>
            <PagedTable
              path={tab === 'fees' ? '/operations/services?kind=fee' : '/operations/services?kind=operational'}
              token={token}
              reloadToken={reload}
              columns={
                tab === 'fees'
                  ? ['flight_code', 'airport', 'provider', 'party_name', 'amount', 'currency', 'status']
                  : ['flight_code', 'kind', 'provider', 'quantity', 'unit', 'amount', 'currency', 'status']
              }
              locale={locale}
              renderCell={renderOpsCell}
              compactOpen
              selectedId={detailKind === 'fee' || detailKind === 'service' ? String(detail?.id ?? '') : null}
              onOpen={(id) => void openService(id, tab === 'fees' ? 'fee' : 'service')}
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'payments' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerPayment} onClick={() => open('payment')}>
              <PlusIcon />
            </IconAction>
          </div>
          <DataPanel title={copy.tabs.opsPayments}>
            <p className="status">{formCopy.noGateway}</p>
            <p className="status">{formCopy.payValidated}</p>
            <PagedTable
              path="/operations/payments"
              token={token}
              reloadToken={reload}
              columns={['flight_code', 'service_provider', 'expense_category', 'amount', 'currency', 'method', 'status', 'reference']}
              locale={locale}
              renderCell={renderOpsCell}
              compactOpen
              selectedId={detailKind === 'payment' ? String(detail?.id ?? '') : null}
              onOpen={(_id, row) => {
                setDetail(row);
                setDetailKind('payment');
                onNotice('');
                scrollToOpenedSection();
              }}
              renderActions={(row) =>
                row.status === 'recorded' ? (
                  <IconAction
                    ghost
                    label={formCopy.confirmPayment}
                    onClick={() => {
                      setStepReason('');
                      setStepVerification('');
                      setPayStep({ id: String(row.id) });
                    }}
                  >
                    <CheckIcon />
                  </IconAction>
                ) : null
              }
            />
          </DataPanel>
        </>
      ) : null}

      {tab === 'documents' ? (
        <>
          <div className="module-toolbar">
            <IconAction label={formCopy.registerExpense} onClick={() => open('expense')}>
              <PlusIcon />
            </IconAction>
            <IconAction label={formCopy.registerParty} onClick={() => open('party')}>
              <PartyIcon />
            </IconAction>
          </div>
          <DataPanel title={formCopy.parties}>
            <PagedTable path="/operations/parties" token={token} reloadToken={reload} columns={['name', 'kind', 'contact', 'verified']} locale={locale} renderCell={renderOpsCell} />
          </DataPanel>
          <DataPanel title={copy.sections.expenses}>
            <p className="status">{formCopy.ownExpense}</p>
            <PagedTable
              path="/operations/expenses"
              token={token}
              reloadToken={reload}
              columns={['flight_code', 'category', 'description', 'amount', 'currency', 'status', 'author_email']}
              locale={locale}
              renderCell={renderOpsCell}
              compactOpen
              selectedId={detailKind === 'expense' ? String(detail?.id ?? '') : null}
              onOpen={(id) => void openExpense(id)}
            />
          </DataPanel>
        </>
      ) : null}

      {detail ? (
        <section className="panel-light ops-record" data-opened-section>
          <header className="panel-head">
            <div>
              <h3>
                {cellText(detail.provider ?? detail.category ?? detail.service_provider ?? detail.expense_category ?? detail.reference)} · {statusLabel(formCopy, String(detail.status))}
              </h3>
              <p>
                {cellText(detail.amount)} {cellText(detail.currency)}
                {detail.party_name ? ` · ${cellText(detail.party_name)}` : ''}
                {detail.flight_code ? ` · ${cellText(detail.flight_code)}` : ''}
              </p>
            </div>
            <div className="ops-record-tools">
              {detailKind === 'expense' && detail.status === 'returned' && String(detail.author_email).toLowerCase() === actorEmail.toLowerCase() ? (
                <IconAction ghost label={formCopy.newVersion} onClick={() => void transition(`/operations/expenses/${detail.id}/revise`, {})}>
                  <PlusIcon />
                </IconAction>
              ) : null}
              <IconAction ghost label={formCopy.closeRecord} onClick={() => setDetail(null)}>
                <CloseIcon />
              </IconAction>
            </div>
          </header>
          {evidence.length ? (
            <div className="ops-evidence">
              <p className="status">{formCopy.evidenceStored}</p>
              <ul>
                {evidence.map((file) => (
                  <li key={file.id}>
                    <span>{file.name}</span>
                    <div className="actions">
                      <IconAction ghost label={copy.files.preview} onClick={() => setPreview(file)}>
                        <PreviewIcon />
                      </IconAction>
                      <IconAction
                        ghost
                        label={copy.files.download}
                        onClick={() => {
                          void downloadAuthorized(`/files/${file.id}/download?intent=download`, token, file.name).catch((err) =>
                            onError(err instanceof Error ? err.message : 'Request failed'),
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
          {Array.isArray(detail.revisions) && detail.revisions.length ? (
            <details>
              <summary>{formCopy.history}</summary>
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
            <TransitionForm
              key={`${String(detail.id)}-${String(detail.status)}-${String(detail.revision ?? '')}`}
              detail={detail}
              detailKind={detailKind}
              next={next}
              busy={busy}
              formCopy={formCopy}
              cancelLabel={copy.cancel}
              onSubmit={(body) => {
                const path =
                  detailKind === 'expense'
                    ? `/operations/expenses/${detail.id}/transition`
                    : `/operations/services/${detail.id}/transition`;
                void transition(path, body);
              }}
            />
          ) : null}
        </section>
      ) : tab !== 'overview' && tab !== 'payments' ? (
        <p className="status">{formCopy.emptySelect}</p>
      ) : null}

      <Modal open={kind != null} title={title} closeLabel={copy.cancel} onClose={() => setKind(null)}>
        <form className="stack" onSubmit={submit}>
          {kind === 'payment' ? <p className="status">{formCopy.noGateway}</p> : null}
          {kind === 'expense' ? <p className="status">{formCopy.ownExpense}</p> : null}
          {kind === 'fee' ? <p className="status">{formCopy.registerFeeHint}</p> : null}
          {kind === 'party' ? (
            <>
              <label htmlFor="ops-party-name">{formCopy.provider}</label>
              <input id="ops-party-name" value={form.provider} onChange={(event) => setForm({ ...form, provider: event.target.value })} required />
              <ChipRow
                label={formCopy.partyKind}
                value={form.partyKind}
                options={[
                  ['provider', formCopy.partyProvider],
                  ['authority', formCopy.partyAuthority],
                ]}
                onChange={(value) => setForm({ ...form, partyKind: value })}
              />
              <label htmlFor="ops-contact">{formCopy.contact}</label>
              <input id="ops-contact" value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} />
              <label className="icao-delegation">
                <input type="checkbox" checked={form.verified} onChange={(event) => setForm({ ...form, verified: event.target.checked })} />
                {formCopy.verified}
              </label>
              <label htmlFor="ops-ver">{formCopy.verification}</label>
              <input id="ops-ver" value={form.verification} onChange={(event) => setForm({ ...form, verification: event.target.value })} />
            </>
          ) : null}
          {kind === 'task' ? (
            <>
              <label htmlFor="ops-task">{formCopy.taskTitle}</label>
              <input id="ops-task" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
              <label htmlFor="ops-resp">{formCopy.responsible}</label>
              <input id="ops-resp" value={form.responsible} onChange={(event) => setForm({ ...form, responsible: event.target.value })} />
              <label htmlFor="ops-due">{formCopy.dueOn}</label>
              <input id="ops-due" type="date" value={form.dueOn} onChange={(event) => setForm({ ...form, dueOn: event.target.value })} />
            </>
          ) : null}
          {kind === 'service' ? (
            <ChipRow
              label={formCopy.registerService}
              value={form.kind}
              options={[
                ['fuel', formCopy.kindFuel],
                ['handling', formCopy.kindHandling],
                ['catering', formCopy.kindCatering],
                ['transport', formCopy.kindTransport],
                ['hotac', formCopy.kindHotac],
                ['other', formCopy.kindOther],
              ]}
              onChange={(value) => setForm({ ...form, kind: value })}
            />
          ) : null}
          {kind === 'fee' || kind === 'service' ? (
            <>
              <label htmlFor="ops-provider">{formCopy.provider}</label>
              <Autocomplete
                id="ops-provider"
                allowCustom
                options={providerOptions}
                values={form.provider ? [form.provider] : []}
                placeholder={formCopy.provider}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, provider: values[0] ?? '' })}
              />
              <label htmlFor="ops-party">{formCopy.parties}</label>
              <Autocomplete
                id="ops-party"
                options={partyOptions}
                values={form.partyId ? [form.partyId] : []}
                placeholder={formCopy.parties}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, partyId: values[0] ?? '' })}
              />
            </>
          ) : null}
          {kind === 'fee' ? (
            <>
              <label htmlFor="ops-airport">{formCopy.airport}</label>
              <input id="ops-airport" value={form.airport} maxLength={4} onChange={(event) => setForm({ ...form, airport: event.target.value })} required />
            </>
          ) : null}
          {kind === 'service' ? (
            <>
              <label htmlFor="ops-qty">{formCopy.quantity}</label>
              <input id="ops-qty" type="number" step="any" min="0" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
              <label htmlFor="ops-unit">{formCopy.unit}</label>
              <input id="ops-unit" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
              {form.kind === 'fuel' ? (
                <>
                  <label htmlFor="ops-fuel">{formCopy.fuelType}</label>
                  <input id="ops-fuel" value={form.fuelType} onChange={(event) => setForm({ ...form, fuelType: event.target.value })} />
                </>
              ) : null}
              <label htmlFor="ops-channel">{formCopy.channel}</label>
              <input id="ops-channel" value={form.channel} onChange={(event) => setForm({ ...form, channel: event.target.value })} />
              <label htmlFor="ops-recip">{formCopy.recipient}</label>
              <input id="ops-recip" value={form.recipient} onChange={(event) => setForm({ ...form, recipient: event.target.value })} />
              <label htmlFor="ops-msg">{formCopy.message}</label>
              <textarea id="ops-msg" rows={2} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} />
              <label htmlFor="ops-reqat">{formCopy.requestedAt}</label>
              <input id="ops-reqat" value={form.requestedAt} placeholder="2026-11-21T12:00:00Z" onChange={(event) => setForm({ ...form, requestedAt: event.target.value })} />
            </>
          ) : null}
          {kind === 'expense' ? (
            <>
              <label htmlFor="ops-category">{formCopy.category}</label>
              <input id="ops-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required />
              <label htmlFor="ops-description">{formCopy.description}</label>
              <textarea id="ops-description" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
              <label htmlFor="ops-party-exp">{formCopy.parties}</label>
              <Autocomplete
                id="ops-party-exp"
                options={partyOptions}
                values={form.partyId ? [form.partyId] : []}
                placeholder={formCopy.parties}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, partyId: values[0] ?? '' })}
              />
              <ChipRow
                label={formCopy.payerCompany}
                value={form.payer}
                options={[
                  ['company', formCopy.payerCompany],
                  ['personal', formCopy.payerPersonal],
                ]}
                onChange={(value) => setForm({ ...form, payer: value })}
              />
            </>
          ) : null}
          {kind === 'payment' ? (
            <>
              <ChipRow
                label={formCopy.source}
                value={form.source}
                options={[
                  ['service', formCopy.registerFee],
                  ['expense', formCopy.registerExpense],
                ]}
                onChange={(value) => setForm({ ...form, source: value as 'service' | 'expense', sourceId: '', currency: 'USD', amount: '' })}
              />
              <label htmlFor="ops-source">{formCopy.source}</label>
              <Autocomplete
                id="ops-source"
                options={obligationOptions}
                values={form.sourceId ? [form.sourceId] : []}
                placeholder={formCopy.source}
                emptyLabel={copy.empty}
                onChange={(values) => {
                  const sourceId = values[0] ?? '';
                  const row = obligations.find((item) => String(item.id) === sourceId);
                  setForm({
                    ...form,
                    sourceId,
                    currency: row ? String(row.currency) : form.currency,
                    amount: row ? String(row.amount) : '',
                  });
                }}
              />
              <ChipRow
                label={formCopy.method}
                value={form.method}
                options={[
                  ['transfer', formCopy.methodTransfer],
                  ['cash', formCopy.methodCash],
                  ['card', formCopy.methodCard],
                  ['other', formCopy.methodOther],
                ]}
                onChange={(value) => setForm({ ...form, method: value })}
              />
              <label htmlFor="ops-reference">{formCopy.reference}</label>
              <input id="ops-reference" value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} />
              <label htmlFor="ops-pay-ver">{formCopy.verification}</label>
              <input id="ops-pay-ver" value={form.verification} onChange={(event) => setForm({ ...form, verification: event.target.value })} />
            </>
          ) : null}
          {kind === 'fee' || kind === 'service' || kind === 'expense' || kind === 'task' ? (
            <>
              <label htmlFor="ops-flight">{formCopy.flight}</label>
              <Autocomplete
                id="ops-flight"
                options={flightOptions}
                values={form.flightId ? [form.flightId] : []}
                placeholder={formCopy.flight}
                emptyLabel={copy.empty}
                onChange={(values) => setForm({ ...form, flightId: values[0] ?? '' })}
              />
            </>
          ) : null}
          {kind === 'fee' || kind === 'service' || kind === 'expense' || kind === 'payment' ? (
            <>
              <label htmlFor="ops-amount">{formCopy.amount}</label>
              <input id="ops-amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required />
              {kind === 'payment' && form.sourceId ? <p className="status">{form.currency}</p> : null}
            </>
          ) : null}
          {kind === 'fee' || kind === 'service' || kind === 'expense' ? (
            <ChipRow
              label={formCopy.currency}
              value={form.currency}
              options={[
                ['USD', 'USD'],
                ['EUR', 'EUR'],
                ['VES', 'VES'],
              ]}
              onChange={(value) => setForm({ ...form, currency: value })}
            />
          ) : null}
          {kind === 'fee' || kind === 'expense' ? (
            <>
              <label htmlFor="ops-ref">{formCopy.reference}</label>
              <input id="ops-ref" value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} />
              <label htmlFor="ops-due2">{formCopy.dueOn}</label>
              <input id="ops-due2" type="date" value={form.dueOn} onChange={(event) => setForm({ ...form, dueOn: event.target.value })} />
            </>
          ) : null}
          {kind === 'fee' || kind === 'payment' ? (
            <>
              <label htmlFor="ops-url">{formCopy.officialUrl}</label>
              <input id="ops-url" type="url" value={form.officialUrl} onChange={(event) => setForm({ ...form, officialUrl: event.target.value })} />
            </>
          ) : null}
          {kind === 'fee' || kind === 'service' || kind === 'expense' || kind === 'payment' ? (
            <>
              <label htmlFor="ops-pdf">{formCopy.evidencePdf}</label>
              <FileField id="ops-pdf" file={file} locale={locale} onChange={setFile} />
              <label htmlFor="ops-reason">{formCopy.reason}</label>
              <input id="ops-reason" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setKind(null)}>
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={
                busy ||
                ((kind === 'fee' || kind === 'service') && !form.provider) ||
                (kind === 'payment' && !form.sourceId) ||
                (kind === 'party' && !form.provider)
              }
            >
              {title}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={taskStep != null}
        title={statusLabel(formCopy, taskStep?.next ?? '')}
        closeLabel={copy.cancel}
        onClose={() => setTaskStep(null)}
      >
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!taskStep) return;
            void transition(`/operations/tasks/${taskStep.id}/transition`, {
              status: taskStep.next,
              reason: stepReason,
            }).then((ok) => {
              if (ok) setTaskStep(null);
            });
          }}
        >
          <label htmlFor="ops-task-reason">{formCopy.reason}</label>
          <input id="ops-task-reason" value={stepReason} onChange={(event) => setStepReason(event.target.value)} required />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setTaskStep(null)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={busy || !stepReason.trim()}>
              {formCopy.nextStatus}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={payStep != null}
        title={formCopy.confirmPayment}
        closeLabel={copy.cancel}
        onClose={() => setPayStep(null)}
      >
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (!payStep) return;
            void transition(`/operations/payments/${payStep.id}/transition`, {
              status: 'confirmed',
              reason: stepReason,
              verification: stepVerification,
            }).then((ok) => {
              if (ok) setPayStep(null);
            });
          }}
        >
          <p className="status">{formCopy.apiPaymentVerification}</p>
          <label htmlFor="ops-pay-check">{formCopy.verification}</label>
          <input id="ops-pay-check" value={stepVerification} onChange={(event) => setStepVerification(event.target.value)} required />
          <label htmlFor="ops-pay-reason">{formCopy.reason}</label>
          <input id="ops-pay-reason" value={stepReason} onChange={(event) => setStepReason(event.target.value)} required />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setPayStep(null)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={busy || !stepReason.trim() || !stepVerification.trim()}>
              {formCopy.confirmPayment}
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
            onError(err instanceof Error ? err.message : 'Request failed'),
          );
        }}
      />
    </div>
  );
}

function TransitionForm({
  detail,
  detailKind,
  next,
  busy,
  formCopy,
  cancelLabel,
  onSubmit,
}: {
  detail: Record<string, unknown>;
  detailKind: 'fee' | 'service' | 'expense' | 'payment' | null;
  next: readonly (readonly [string, string])[];
  busy: boolean;
  formCopy: ReturnType<typeof t>['operationsForm'];
  cancelLabel: string;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [status, setStatus] = useState(next[0]?.[0] ?? '');
  const service = detailKind === 'service';
  const asksDelivery = status === 'partial' || status === 'delivered';
  const asksRequest = status === 'requested' || status === 'quoted' || status === 'confirmed';
  return (
    <form
      className="ops-record-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const typedQuantity = data.get('quantity');
        onSubmit({
          status,
          reason: String(data.get('reason') ?? ''),
          reference: String(data.get('reference') ?? ''),
          dueOn: String(data.get('dueOn') ?? '') || null,
          verification: String(data.get('verification') ?? ''),
          quantity:
            typedQuantity != null && String(typedQuantity) !== ''
              ? Number(typedQuantity)
              : Number(detail.quantity ?? 0),
          deliveredQuantity:
            data.get('deliveredQuantity') != null && String(data.get('deliveredQuantity')) !== ''
              ? Number(data.get('deliveredQuantity'))
              : Number(detail.delivered_quantity ?? 0),
          receivedAt: String(data.get('receivedAt') ?? '') || null,
          receiver: String(data.get('receiver') ?? ''),
          shortCloseReason: String(data.get('shortClose') ?? ''),
          channel: String(data.get('channel') ?? ''),
          recipient: String(data.get('recipient') ?? ''),
          message: String(data.get('message') ?? ''),
          requestedAt: String(data.get('requestedAt') ?? '') || null,
          providerReference: String(data.get('providerReference') ?? ''),
        });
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
      <label>
        {formCopy.reason}
        <input name="reason" required />
      </label>
      <label>
        {formCopy.reference}
        <input name="reference" defaultValue={String(detail.reference ?? '')} />
      </label>
      <label>
        {formCopy.dueOn}
        <input name="dueOn" type="date" defaultValue={String(detail.due_on ?? '').slice(0, 10)} />
      </label>
      <label className="ops-span">
        {formCopy.verification}
        <input name="verification" defaultValue={String(detail.verification ?? '')} />
      </label>
      {service && asksRequest ? (
        <label>
          {formCopy.quantity}
          <input name="quantity" type="number" step="any" min="0" defaultValue={String(detail.quantity ?? '')} />
        </label>
      ) : null}
      {service && asksDelivery ? (
        <>
          <label>
            {formCopy.deliveredQuantity}
            <input name="deliveredQuantity" type="number" step="any" defaultValue={String(detail.delivered_quantity ?? '')} />
          </label>
          <label>
            {formCopy.receivedAt}
            <input name="receivedAt" defaultValue={String(detail.received_at ?? '')} />
          </label>
          <label>
            {formCopy.receiver}
            <input name="receiver" defaultValue={String(detail.receiver ?? '')} />
          </label>
          <label>
            {formCopy.shortClose}
            <input name="shortClose" />
          </label>
        </>
      ) : null}
      {service && (status === 'requested' || status === 'quoted') ? (
        <>
          <label>
            {formCopy.channel}
            <input name="channel" defaultValue={String(detail.channel ?? '')} />
          </label>
          <label>
            {formCopy.recipient}
            <input name="recipient" defaultValue={String(detail.recipient ?? '')} />
          </label>
          <label>
            {formCopy.requestedAt}
            <input name="requestedAt" defaultValue={String(detail.requested_at ?? '')} />
          </label>
          <label className="ops-span">
            {formCopy.message}
            <textarea name="message" rows={2} defaultValue={String(detail.message ?? '')} />
          </label>
        </>
      ) : null}
      {service && status === 'confirmed' ? (
        <label>
          {formCopy.providerReference}
          <input name="providerReference" defaultValue={String(detail.provider_reference ?? '')} />
        </label>
      ) : null}
      <div className="actions">
        <button type="reset" className="ghost">
          {cancelLabel}
        </button>
        <button type="submit" disabled={busy}>
          {formCopy.nextStatus}
        </button>
      </div>
    </form>
  );
}

function IconAction({
  label,
  onClick,
  ghost = false,
  children,
}: {
  label: string;
  onClick: () => void;
  ghost?: boolean;
  children: ReactNode;
}) {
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

function PartyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="8" r="3" />
      <path d="M4 19c1.2-2.6 3.2-4 6-4s4.8 1.4 6 4" />
      <path d="M18 8v6M15 11h6" />
    </svg>
  );
}

function Kpi({ icon, label, value, onClick }: { icon: string; label: string; value: unknown; onClick?: () => void }) {
  const body = (
    <>
      <span className="metric-label">
        <MetricIcon name={icon} />
        <span>{label}</span>
      </span>
      <strong className="metric-value">{Number(value ?? 0)}</strong>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="metric-card" onClick={onClick}>
        {body}
      </button>
    );
  }
  return <div className="metric-card static">{body}</div>;
}

function statusLabel(formCopy: ReturnType<typeof t>['operationsForm'], status: string) {
  const map: Record<string, string> = {
    draft: formCopy.statusDraft,
    pending_validation: formCopy.statusPendingValidation,
    validated: formCopy.statusValidated,
    requested: formCopy.statusRequested,
    quoted: formCopy.statusQuoted,
    confirmed: formCopy.statusConfirmed,
    partial: formCopy.statusPartial,
    delivered: formCopy.statusDelivered,
    cancelled: formCopy.statusCancelled,
    submitted: formCopy.expenseSubmitted,
    under_review: formCopy.statusUnderReview,
    approved: formCopy.expenseApproved,
    returned: formCopy.expenseReturned,
    recorded: formCopy.paymentRecorded,
    rejected: formCopy.paymentRejected,
    reversed: formCopy.paymentReversed,
    pending: formCopy.statusPending,
    in_progress: formCopy.statusInProgress,
    completed: formCopy.statusCompleted,
  };
  return map[status] ?? status;
}

function kindLabel(formCopy: ReturnType<typeof t>['operationsForm'], kind: string) {
  const map: Record<string, string> = {
    fee: formCopy.kindFee,
    fuel: formCopy.kindFuel,
    handling: formCopy.kindHandling,
    catering: formCopy.kindCatering,
    transport: formCopy.kindTransport,
    hotac: formCopy.kindHotac,
    other: formCopy.kindOther,
    provider: formCopy.partyProvider,
    authority: formCopy.partyAuthority,
  };
  return map[kind] ?? kind;
}

function methodLabel(formCopy: ReturnType<typeof t>['operationsForm'], method: string) {
  const map: Record<string, string> = {
    transfer: formCopy.methodTransfer,
    cash: formCopy.methodCash,
    card: formCopy.methodCard,
    other: formCopy.methodOther,
  };
  return map[method] ?? method;
}

function opsMessage(formCopy: ReturnType<typeof t>['operationsForm'], message: string) {
  const map: Record<string, string> = {
    'You cannot approve your own expense': formCopy.apiOwnApproval,
    'Only the author can submit this expense': formCopy.apiOnlyAuthor,
    'Verification source is required for a verified party': formCopy.apiVerificationSource,
    'Verified party, reference and due date are required': formCopy.apiVerifiedParty,
    'Record UTC time, channel, recipient and the manual request': formCopy.apiManualRequest,
    'Requested quantity must be greater than zero': formCopy.apiQuantity,
    'Confirmation needs a provider reference and a verified party': formCopy.apiProviderReference,
    'Receiver and UTC receipt time are required': formCopy.apiReceiver,
    'Check requested and accumulated delivered quantities': formCopy.apiQuantityCheck,
    'That quantity is a complete delivery': formCopy.apiCompleteDelivery,
    'Justify closing below the requested quantity': formCopy.apiShortClose,
    'Independent verification is required to confirm or reverse a payment': formCopy.apiPaymentVerification,
    'Payment currency must match the obligation': formCopy.apiCurrency,
    'Payment exceeds the remaining balance': formCopy.apiBalance,
    'A fee must be validated before it can be paid': formCopy.apiFeePayable,
    'An expense must be approved before it can be paid': formCopy.apiExpensePayable,
    'That status change is not allowed': formCopy.apiStatus,
    'reason is required for the revision history': formCopy.apiReason,
    'amount must be greater than zero': formCopy.apiZero,
    'Justify a zero amount': formCopy.apiZero,
  };
  return map[message] ?? message;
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
          <button key={id} type="button" className={`magic-chip${value === id ? ' is-on' : ''}`} aria-pressed={value === id} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
