import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { api, apiItems, uploadFile } from '../api';
import { Locale, t } from '../i18n/catalog';
import { Autocomplete } from '../ui/Autocomplete';
import { FileDrop } from '../ui/FileDrop';
import { FilePagedTable } from '../ui/FilePagedTable';
import { ModuleHero, ModuleTabs } from '../ui/ModuleChrome';
import { Modal } from '../ui/Modal';
import { TableSearchBar } from '../ui/TableSearchBar';
import { cellText } from '../ui/table';
import { filterRowsBySearch } from '../ui/table-filter';
import { useConfirm } from '../ui/useConfirm';
import { AircraftDirectory } from './aircraft/AircraftDirectory';
import { AircraftModels } from './aircraft/AircraftModels';
import { AssetPhoto } from './aircraft/AssetPhoto';
import {
  AIRCRAFT_DOCUMENT_CATEGORIES,
  EQUIPMENT_CATEGORIES,
  aircraftDocumentState,
  calendarControls,
  emptyAircraftForm,
  equipmentControlState,
  uniqueAircraftValues,
} from './aircraft/aircraft-utils';

type Form = ReturnType<typeof emptyAircraftForm>;

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  rows: Record<string, unknown>[];
  canWrite?: boolean;
  detail: Record<string, unknown> | null;
  onSelect: (id: string) => void;
  onRefresh: (id?: string) => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
  onDownloadFile: (id: string, name: string) => void;
  onPreviewFile: (id: string, name: string, mime: string) => void;
  onDeleteFile: (id: string) => void;
};

export function AircraftPage({
  locale,
  token,
  reloadToken = 0,
  rows,
  canWrite = false,
  detail,
  onSelect,
  onRefresh,
  onNotice,
  onError,
  onDownloadFile,
  onPreviewFile,
  onDeleteFile,
}: Props) {
  const copy = t(locale);
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [kind, setKind] = useState<'aircraft' | 'simulator' | 'models'>('aircraft');
  const [assetList, setAssetList] = useState<{ kind: string; ids: string[]; ready: boolean }>({ kind: 'aircraft', ids: [], ready: false });
  const pinnedId = useRef<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'documents' | 'discrepancies' | 'history'>('overview');
  const [horizon, setHorizon] = useState(30);
  const [form, setForm] = useState<Form>(emptyAircraftForm());
  const [showAsset, setShowAsset] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [docForm, setDocForm] = useState(emptyDoc());
  const [showDoc, setShowDoc] = useState(false);
  const [editingDoc, setEditingDoc] = useState<string | null>(null);
  const [docSearch, setDocSearch] = useState('');
  const [eqForm, setEqForm] = useState(emptyEquipment());
  const [showEq, setShowEq] = useState(false);
  const [editingEq, setEditingEq] = useState<string | null>(null);
  const [usageForm, setUsageForm] = useState(emptyUsage());
  const [showUsage, setShowUsage] = useState(false);
  const [usageReview, setUsageReview] = useState<{ id: string; review: 'accepted' | 'voided'; note: string } | null>(null);
  const [filesDocId, setFilesDocId] = useState<string | null>(null);
  const [finding, setFinding] = useState(emptyFinding());
  const [showFinding, setShowFinding] = useState(false);
  const [models, setModels] = useState<Record<string, unknown>[]>([]);
  const [revisions, setRevisions] = useState<Record<string, unknown>[] | null>(null);
  const selectedId = detail ? String(detail.id) : null;
  const documents = (detail?.documents as Record<string, unknown>[]) ?? [];
  const equipment = (detail?.equipment as Record<string, unknown>[]) ?? [];
  const usage = (detail?.usage as Record<string, unknown>[]) ?? [];
  const discrepancies = (detail?.discrepancies as Record<string, unknown>[]) ?? [];
  const flights = (detail?.flights as Record<string, unknown>[]) ?? [];
  const aliases = (detail?.aliases as Record<string, unknown>[]) ?? [];
  const totals = (detail?.usageTotals as { minutes?: number | null; cycles?: number | null }) ?? {};
  const reviewedHours = totals.minutes == null ? null : totals.minutes / 60;
  const declaredHours = detail?.airframe_hours == null || detail?.airframe_hours === '' ? null : Number(detail.airframe_hours);
  const reviewedCycles = totals.cycles == null ? null : totals.cycles;
  const declaredCycles = detail?.airframe_cycles == null || detail?.airframe_cycles === '' ? null : Number(detail.airframe_cycles);
  const documentsVisible = useMemo(() => filterRowsBySearch(documents, docSearch), [documents, docSearch]);
  const technical = String(detail?.technical_status ?? 'unknown');
  const assetKind = String(detail?.kind ?? kind);
  const emergencies = equipment.filter((row) => row.kind === 'equipment');
  const components = equipment.filter((row) => row.kind === 'component');
  const controls = calendarControls(equipment).slice(0, 5);

  useEffect(() => {
    apiItems<Record<string, unknown>>('/aircraft/models', token)
      .then(setModels)
      .catch(() => setModels([]));
  }, [token, reloadToken]);

  useEffect(() => {
    if (kind === 'models' || !assetList.ready || assetList.kind !== kind) return;
    const pin = pinnedId.current;
    if (pin && assetList.ids.includes(pin)) {
      pinnedId.current = null;
      if (selectedId !== pin) onSelect(pin);
      return;
    }
    if (pin && selectedId === pin && String(detail?.kind ?? '') === kind) {
      pinnedId.current = null;
      return;
    }
    if (assetList.ids.length === 0) return;
    if (selectedId && assetList.ids.includes(selectedId) && String(detail?.kind ?? '') === kind) return;
    onSelect(assetList.ids[0]);
  }, [kind, assetList, selectedId, detail, onSelect]);

  function startCreate() {
    if (kind === 'models') return;
    setEditingId(null);
    setForm({ ...emptyAircraftForm(), kind });
    setShowAsset(true);
  }

  function startEdit() {
    if (!detail) return;
    setEditingId(String(detail.id));
    setForm({
      ...emptyAircraftForm(),
      kind: String(detail.kind ?? 'aircraft'),
      registration: String(detail.registration ?? ''),
      model: String(detail.model ?? ''),
      serialNumber: String(detail.serial_number ?? ''),
      serialPending: String(detail.serial_pending ?? ''),
      base: String(detail.base ?? ''),
      technicalStatus: String(detail.technical_status ?? 'unknown'),
      recordStatus: String(detail.record_status ?? 'active'),
      manufacturer: String(detail.manufacturer ?? ''),
      typeDesignator: String(detail.type_designator ?? ''),
      displayName: String(detail.display_name ?? ''),
      country: String(detail.country ?? ''),
      owner: String(detail.owner ?? ''),
      operator: String(detail.operator ?? ''),
      relationship: String(detail.relationship ?? 'own'),
      year: detail.year == null ? '' : String(detail.year),
      seats: detail.seats == null ? '' : String(detail.seats),
      operations: Boolean(detail.operations),
      training: Boolean(detail.training),
      technicalSource: String(detail.technical_source ?? ''),
      restrictions: String(detail.restrictions ?? ''),
      location: String(detail.location ?? ''),
      movement: String(detail.movement ?? 'unknown'),
      configuration: String(detail.configuration ?? ''),
      deviceClass: String(detail.device_class ?? ''),
      qualification: String(detail.qualification ?? ''),
      software: String(detail.software ?? ''),
      approvalExpiry: String(detail.approval_expiry ?? '').slice(0, 10),
      effectiveOn: String(detail.effective_on ?? '').slice(0, 10),
      notes: String(detail.notes ?? ''),
      airframeHours: detail.airframe_hours == null ? '' : String(detail.airframe_hours),
      airframeCycles: detail.airframe_cycles == null ? '' : String(detail.airframe_cycles),
    });
    setShowAsset(true);
  }

  async function submitAsset(event: FormEvent) {
    event.preventDefault();
    const hours = form.airframeHours.trim();
    const cycles = form.airframeCycles.trim();
    const body = {
      kind: form.kind,
      registration: form.registration,
      model: form.model,
      serialNumber: form.serialNumber || null,
      serialPending: form.serialPending || null,
      base: form.base,
      technicalStatus: form.technicalStatus,
      recordStatus: form.recordStatus,
      manufacturer: form.manufacturer || null,
      typeDesignator: form.typeDesignator || null,
      displayName: form.displayName || null,
      country: form.country || null,
      owner: form.owner || null,
      operator: form.operator || null,
      relationship: form.relationship,
      year: form.year === '' ? null : Number(form.year),
      seats: form.seats === '' ? null : Number(form.seats),
      operations: form.kind === 'simulator' ? false : form.operations,
      training: form.training,
      technicalSource: form.technicalSource || null,
      restrictions: form.restrictions || null,
      location: form.location || null,
      movement: form.movement,
      configuration: form.configuration || null,
      deviceClass: form.deviceClass || null,
      qualification: form.qualification || null,
      software: form.software || null,
      approvalExpiry: form.approvalExpiry || null,
      effectiveOn: form.effectiveOn || null,
      notes: form.notes || null,
      airframeHours: hours === '' ? null : Number(hours),
      airframeCycles: cycles === '' ? null : Number(cycles),
      reason: form.reason || null,
      revision: detail && editingId ? Number(detail.revision ?? 1) : undefined,
    };
    try {
      const saved = editingId
        ? await api<{ id: string }>(`/aircraft/${editingId}`, token, { method: 'PUT', body: JSON.stringify(body) })
        : await api<{ id: string }>('/aircraft', token, { method: 'POST', body: JSON.stringify(body) });
      setShowAsset(false);
      onNotice(editingId ? copy.saved : copy.created);
      if (saved?.id) {
        pinnedId.current = saved.id;
        setKind(form.kind === 'simulator' ? 'simulator' : 'aircraft');
        onRefresh(saved.id);
        onSelect(saved.id);
      } else onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitDocument(event: FormEvent) {
    event.preventDefault();
    if (!detail?.id) return;
    const body = {
      title: docForm.title,
      category: docForm.category === 'other' ? docForm.otherCategory : docForm.category,
      documentNumber: docForm.documentNumber || null,
      issuer: docForm.issuer || null,
      version: docForm.version || null,
      issuedOn: docForm.issuedOn || null,
      effectiveOn: docForm.effectiveOn || null,
      expiresOn: docForm.expiresOn || null,
      noExpiryReason: docForm.noExpiryReason || null,
      review: docForm.review,
      reviewNote: docForm.reviewNote || null,
      replacesId: docForm.replacesId || null,
      equipmentId: docForm.equipmentId || null,
    };
    try {
      if (editingDoc) await api(`/aircraft/documents/${editingDoc}`, token, { method: 'PUT', body: JSON.stringify(body) });
      else await api(`/aircraft/${detail.id}/documents`, token, { method: 'POST', body: JSON.stringify(body) });
      setShowDoc(false);
      onNotice(copy.saved);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitEquipment(event: FormEvent) {
    event.preventDefault();
    if (!detail?.id) return;
    const body = {
      kind: eqForm.kind,
      title: eqForm.title,
      category: eqForm.category || null,
      serial: eqForm.serial || null,
      partNumber: eqForm.partNumber || null,
      quantity: Number(eqForm.quantity) || 1,
      location: eqForm.location || null,
      condition: eqForm.condition,
      expiresOn: eqForm.expiresOn || null,
      inspectionOn: eqForm.inspectionOn || null,
      controlReference: eqForm.controlReference || null,
      source: eqForm.source || null,
    };
    try {
      if (editingEq) await api(`/aircraft/equipment/${editingEq}`, token, { method: 'PUT', body: JSON.stringify(body) });
      else await api(`/aircraft/${detail.id}/equipment`, token, { method: 'POST', body: JSON.stringify(body) });
      setShowEq(false);
      onNotice(editingEq ? copy.saved : copy.created);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitUsage(event: FormEvent) {
    event.preventDefault();
    if (!detail?.id) return;
    try {
      await api(`/aircraft/${detail.id}/usage`, token, {
        method: 'POST',
        body: JSON.stringify({
          title: usageForm.title,
          usageDate: usageForm.usageDate,
          kind: usageForm.kind,
          reference: usageForm.reference,
          source: usageForm.source,
          minutes: usageForm.minutes === '' ? null : Number(usageForm.minutes),
          cycles: usageForm.cycles === '' ? null : Number(usageForm.cycles),
          route: usageForm.route || null,
        }),
      });
      setShowUsage(false);
      onNotice(copy.created);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitFinding(event: FormEvent) {
    event.preventDefault();
    if (!detail?.id) return;
    try {
      await api(`/aircraft/${detail.id}/discrepancies`, token, {
        method: 'POST',
        body: JSON.stringify({
          title: finding.title,
          description: finding.description,
          severity: finding.severity,
          location: finding.location || null,
          flightReference: finding.flightReference || null,
        }),
      });
      setShowFinding(false);
      onNotice(copy.created);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function uploadPhoto(file: File) {
    if (!detail?.id) return;
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(file.type)) {
      onError(copy.crew.photoType);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onError(copy.crew.photoTooLarge);
      return;
    }
    const data = new FormData();
    data.append('module', 'aircraft');
    data.append('entityId', String(detail.id));
    data.append('purpose', 'photo');
    data.append('file', file);
    try {
      await uploadFile('/files', token, data);
      onNotice(copy.crew.photoUpdated);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function uploadDocFile(file: File) {
    if (!detail?.id) return;
    const data = new FormData();
    data.append('module', 'aircraft');
    data.append('entityId', String(detail.id));
    data.append('purpose', 'attachment');
    data.append('file', file);
    try {
      await uploadFile('/files', token, data);
      onNotice(copy.created);
      onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function uploadDocumentPdf(documentId: string, file: File) {
    const pdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!pdf) {
      onError(copy.aircraftForm.pdfOnly);
      return;
    }
    const data = new FormData();
    data.append('module', 'aircraft');
    data.append('entityId', documentId);
    data.append('purpose', 'document');
    data.append('file', file);
    try {
      await uploadFile('/files', token, data);
      onNotice(copy.created);
      onRefresh(detail?.id ? String(detail.id) : undefined);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitUsageReview(event: FormEvent) {
    event.preventDefault();
    if (!usageReview) return;
    try {
      await api(`/aircraft/usage/${usageReview.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ review: usageReview.review, reviewNote: usageReview.note }),
      });
      setUsageReview(null);
      onNotice(copy.saved);
      if (detail?.id) onRefresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const modelOptions = models.map((row) => ({ value: String(row.code), label: String(row.code) }));

  return (
    <div className="module-page aircraft-module">
      {confirmDialog}
      <ModuleHero
        title={copy.modules.aircraft}
        subtitle={copy.moduleSubs.aircraft}
        image="/heroes/hero-aircraft.jpeg"
        meta={
          kind !== 'models' && detail && String(detail.kind ?? '') === kind
            ? `${detail.model ?? ''} | ${detail.registration ?? ''}`
            : undefined
        }
      />

      <header className="module-head module-head-split">
        <ModuleTabs
          tabs={[
            { id: 'aircraft', label: copy.aircraftForm.aircrafts },
            { id: 'simulator', label: copy.aircraftForm.simulators },
            { id: 'models', label: copy.aircraftForm.models },
          ]}
          active={kind}
          onChange={(id) => {
            pinnedId.current = null;
            setAssetList({ kind: id, ids: [], ready: false });
            setKind(id === 'simulator' ? 'simulator' : id === 'models' ? 'models' : 'aircraft');
            setTab('overview');
          }}
        />
      </header>

      <Modal
        open={showAsset}
        title={editingId ? copy.aircraftForm.editFile : copy.aircraftForm.newAsset}
        closeLabel={copy.cancel}
        onClose={() => setShowAsset(false)}
        dialogClassName="modal-dialog-wide"
      >
        <form className="stack ac-form" onSubmit={submitAsset}>
          <p className="status">{copy.aircraftForm.notAirworthy}</p>
          {editingId ? (
            <p className="status">
              {form.kind === 'simulator' ? copy.aircraftForm.kindSimulator : copy.aircraftForm.kindAircraft}. {copy.aircraftForm.kindLocked}
            </p>
          ) : (
            <div className="ac-kind-tabs">
              <ModuleTabs
                tabs={[
                  { id: 'aircraft', label: copy.aircraftForm.kindAircraft },
                  { id: 'simulator', label: copy.aircraftForm.kindSimulator },
                ]}
                active={form.kind}
                onChange={(id) =>
                  setForm({
                    ...form,
                    kind: id === 'simulator' ? 'simulator' : 'aircraft',
                    operations: id === 'simulator' ? false : form.operations,
                  })
                }
              />
            </div>
          )}
          <fieldset className="ac-fieldset">
            <legend>{copy.aircraftForm.identityGroup}</legend>
            <label htmlFor="ac-reg">{copy.aircraftForm.registration}</label>
            <input id="ac-reg" value={form.registration} onChange={(e) => setForm({ ...form, registration: e.target.value })} required />
            <label htmlFor="ac-model">{copy.aircraftForm.model}</label>
            <Autocomplete
              id="ac-model"
              allowCustom
              options={modelOptions}
              values={form.model ? [form.model] : []}
              placeholder={copy.aircraftForm.model}
              emptyLabel={copy.empty}
              onChange={(values) => setForm({ ...form, model: values[0] ?? '' })}
            />
            <label htmlFor="ac-serial">{copy.aircraftForm.serial}</label>
            <input id="ac-serial" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
            <label htmlFor="ac-serial-pending">{copy.aircraftForm.serialPending}</label>
            <input id="ac-serial-pending" value={form.serialPending} onChange={(e) => setForm({ ...form, serialPending: e.target.value })} />
            <label htmlFor="ac-base">{copy.aircraftForm.base}</label>
            <Autocomplete
              id="ac-base"
              allowCustom
              options={uniqueAircraftValues(rows, 'base').map((value) => ({ value, label: value }))}
              values={form.base ? [form.base] : []}
              placeholder={copy.aircraftForm.base}
              emptyLabel={copy.empty}
              onChange={(values) => setForm({ ...form, base: values[0] ?? '' })}
            />
            <label htmlFor="ac-icao">{copy.aircraftForm.typeDesignator}</label>
            <input id="ac-icao" value={form.typeDesignator} maxLength={4} onChange={(e) => setForm({ ...form, typeDesignator: e.target.value })} />
          </fieldset>
          <fieldset className="ac-fieldset">
            <legend>{copy.aircraftForm.useGroup}</legend>
            <label htmlFor="ac-record">{copy.aircraftForm.recordStatus}</label>
            <select id="ac-record" value={form.recordStatus} onChange={(e) => setForm({ ...form, recordStatus: e.target.value })}>
              <option value="draft">{copy.aircraftForm.recordDraft}</option>
              <option value="active">{copy.aircraftForm.recordActive}</option>
              <option value="archived">{copy.aircraftForm.recordArchived}</option>
            </select>
            {form.kind === 'aircraft' ? (
              <label className="ac-check">
                <input type="checkbox" checked={form.operations} onChange={(e) => setForm({ ...form, operations: e.target.checked })} />
                {copy.aircraftForm.useOperations}
              </label>
            ) : null}
            <label className="ac-check">
              <input type="checkbox" checked={form.training} onChange={(e) => setForm({ ...form, training: e.target.checked })} />
              {copy.aircraftForm.useTraining}
            </label>
            <label htmlFor="ac-operator">{copy.aircraftForm.operator}</label>
            <input id="ac-operator" value={form.operator} onChange={(e) => setForm({ ...form, operator: e.target.value })} />
            <label htmlFor="ac-country">{copy.aircraftForm.country}</label>
            <input id="ac-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            <label htmlFor="ac-effective">{copy.aircraftForm.effectiveOn}</label>
            <input id="ac-effective" type="date" value={form.effectiveOn} onChange={(e) => setForm({ ...form, effectiveOn: e.target.value })} />
          </fieldset>
          <fieldset className="ac-fieldset">
            <legend>{copy.aircraftForm.conditionGroup}</legend>
            <div className="magic-filters" role="group">
              {(
                [
                  ['unknown', copy.aircraftForm.statusUnknown],
                  ['in_service', copy.aircraftForm.statusInService],
                  ['in_maintenance', copy.aircraftForm.statusInMaintenance],
                  ['restricted', copy.aircraftForm.statusRestricted],
                  ['unavailable', copy.aircraftForm.statusUnavailable],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`magic-chip${form.technicalStatus === value ? ' is-on' : ''}`}
                  onClick={() => setForm({ ...form, technicalStatus: value })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label htmlFor="ac-source">{copy.aircraftForm.technicalSource}</label>
            <input id="ac-source" value={form.technicalSource} onChange={(e) => setForm({ ...form, technicalSource: e.target.value })} />
            <p className="status">{copy.aircraftForm.hoursHint}</p>
            <label htmlFor="ac-hours">{copy.aircraftForm.hours}</label>
            <input id="ac-hours" type="number" min="0" step="0.1" value={form.airframeHours} onChange={(e) => setForm({ ...form, airframeHours: e.target.value })} />
            {form.kind === 'aircraft' ? (
              <>
                <label htmlFor="ac-cycles">{copy.aircraftForm.cycles}</label>
                <input id="ac-cycles" type="number" min="0" step="1" value={form.airframeCycles} onChange={(e) => setForm({ ...form, airframeCycles: e.target.value })} />
              </>
            ) : null}
          </fieldset>
          <details className="ac-more">
            <summary>{copy.aircraftForm.moreGroup}</summary>
            <label htmlFor="ac-mfr">{copy.aircraftForm.manufacturer}</label>
            <input id="ac-mfr" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
            <label htmlFor="ac-name">{copy.aircraftForm.displayName}</label>
            <input id="ac-name" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            <label htmlFor="ac-owner">{copy.aircraftForm.owner}</label>
            <input id="ac-owner" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
            <label htmlFor="ac-rel">{copy.aircraftForm.relationship}</label>
            <select id="ac-rel" value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
              <option value="own">{copy.aircraftForm.relOwn}</option>
              <option value="leased">{copy.aircraftForm.relLeased}</option>
              <option value="contracted">{copy.aircraftForm.relContracted}</option>
            </select>
            <label htmlFor="ac-config">{copy.aircraftForm.configuration}</label>
            <textarea id="ac-config" value={form.configuration} onChange={(e) => setForm({ ...form, configuration: e.target.value })} />
            {form.kind === 'simulator' ? (
              <>
                <label htmlFor="ac-class">{copy.aircraftForm.deviceClass}</label>
                <input id="ac-class" value={form.deviceClass} onChange={(e) => setForm({ ...form, deviceClass: e.target.value })} />
                <label htmlFor="ac-qual">{copy.aircraftForm.qualification}</label>
                <input id="ac-qual" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
              </>
            ) : null}
            <label htmlFor="ac-restr">{copy.aircraftForm.restrictions}</label>
            <textarea id="ac-restr" value={form.restrictions} onChange={(e) => setForm({ ...form, restrictions: e.target.value })} />
          </details>
          {editingId ? (
            <>
              <label htmlFor="ac-reason">{copy.aircraftForm.reason}</label>
              <input id="ac-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowAsset(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{editingId ? copy.save : copy.aircraftForm.newAsset}</button>
          </div>
        </form>
      </Modal>

      <Modal open={showDoc} title={editingDoc ? copy.aircraftForm.editDocument : copy.aircraftForm.newDocument} closeLabel={copy.cancel} onClose={() => setShowDoc(false)}>
        <form className="stack" onSubmit={submitDocument}>
          <p className="status">{copy.aircraftForm.documentHint}</p>
          <label htmlFor="doc-title">{copy.aircraftForm.documentTitle}</label>
          <input id="doc-title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} required />
          <label htmlFor="doc-cat">{copy.aircraftForm.category}</label>
          <select id="doc-cat" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
            {AIRCRAFT_DOCUMENT_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {documentCategoryLabel(copy, value)}
              </option>
            ))}
          </select>
          {docForm.category === 'other' ? (
            <input value={docForm.otherCategory} onChange={(e) => setDocForm({ ...docForm, otherCategory: e.target.value })} placeholder={copy.aircraftForm.otherCategory} />
          ) : null}
          <label htmlFor="doc-num">{copy.aircraftForm.documentNumber}</label>
          <input id="doc-num" value={docForm.documentNumber} onChange={(e) => setDocForm({ ...docForm, documentNumber: e.target.value })} />
          <label htmlFor="doc-iss">{copy.aircraftForm.issuer}</label>
          <input id="doc-iss" value={docForm.issuer} onChange={(e) => setDocForm({ ...docForm, issuer: e.target.value })} />
          <label htmlFor="doc-exp">{copy.aircraftForm.documentExpires}</label>
          <input id="doc-exp" type="date" value={docForm.expiresOn} onChange={(e) => setDocForm({ ...docForm, expiresOn: e.target.value })} />
          <label htmlFor="doc-eff">{copy.aircraftForm.effectiveOn}</label>
          <input id="doc-eff" type="date" value={docForm.effectiveOn} onChange={(e) => setDocForm({ ...docForm, effectiveOn: e.target.value })} />
          <label htmlFor="doc-none">{copy.aircraftForm.noExpiryReason}</label>
          <input id="doc-none" value={docForm.noExpiryReason} onChange={(e) => setDocForm({ ...docForm, noExpiryReason: e.target.value })} />
          <label htmlFor="doc-rev">{copy.aircraftForm.docReview}</label>
          <select id="doc-rev" value={docForm.review} onChange={(e) => setDocForm({ ...docForm, review: e.target.value })}>
            <option value="draft">{copy.aircraftForm.reviewDraft}</option>
            <option value="pending">{copy.aircraftForm.reviewPending}</option>
            <option value="accepted">{copy.aircraftForm.reviewAccepted}</option>
            <option value="rejected">{copy.aircraftForm.reviewRejected}</option>
          </select>
          <label htmlFor="doc-note">{copy.aircraftForm.reason}</label>
          <input id="doc-note" value={docForm.reviewNote} onChange={(e) => setDocForm({ ...docForm, reviewNote: e.target.value })} />
          <label htmlFor="doc-eq">{copy.aircraftForm.linkedEquipment}</label>
          <select id="doc-eq" value={docForm.equipmentId} onChange={(e) => setDocForm({ ...docForm, equipmentId: e.target.value })}>
            <option value="">{copy.aircraftForm.noLinkedEquipment}</option>
            {equipment.map((row) => (
              <option key={String(row.id)} value={String(row.id)}>
                {cellText(row.title)}
              </option>
            ))}
          </select>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowDoc(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{editingDoc ? copy.save : copy.aircraftForm.createDocument}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showEq}
        title={
          editingEq
            ? copy.aircraftForm.editEquipment
            : eqForm.kind === 'component'
              ? copy.aircraftForm.newComponent
              : copy.aircraftForm.newEquipment
        }
        closeLabel={copy.cancel}
        onClose={() => setShowEq(false)}
      >
        <form className="stack" onSubmit={submitEquipment}>
          <label htmlFor="eq-title">{copy.aircraftForm.documentTitle}</label>
          <input id="eq-title" value={eqForm.title} onChange={(e) => setEqForm({ ...eqForm, title: e.target.value })} required />
          <label htmlFor="eq-cat">{copy.aircraftForm.category}</label>
          <select id="eq-cat" value={eqForm.category} onChange={(e) => setEqForm({ ...eqForm, category: e.target.value })}>
            <option value="">{copy.empty}</option>
            {EQUIPMENT_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {equipmentCategoryLabel(copy, value) || value}
              </option>
            ))}
          </select>
          <label htmlFor="eq-qty">{copy.aircraftForm.quantity}</label>
          <input id="eq-qty" type="number" min="1" value={eqForm.quantity} onChange={(e) => setEqForm({ ...eqForm, quantity: e.target.value })} />
          <label htmlFor="eq-loc">{copy.aircraftForm.location}</label>
          <input id="eq-loc" value={eqForm.location} onChange={(e) => setEqForm({ ...eqForm, location: e.target.value })} />
          <label htmlFor="eq-pn">{copy.aircraftForm.partNumber}</label>
          <input id="eq-pn" value={eqForm.partNumber} onChange={(e) => setEqForm({ ...eqForm, partNumber: e.target.value })} />
          <label htmlFor="eq-serial">{copy.aircraftForm.serial}</label>
          <input id="eq-serial" value={eqForm.serial} onChange={(e) => setEqForm({ ...eqForm, serial: e.target.value })} />
          <label htmlFor="eq-cond">{copy.aircraftForm.condition}</label>
          <select id="eq-cond" value={eqForm.condition} onChange={(e) => setEqForm({ ...eqForm, condition: e.target.value })}>
            <option value="unknown">{copy.aircraftForm.condUnknown}</option>
            <option value="serviceable">{copy.aircraftForm.condServiceable}</option>
            <option value="unserviceable">{copy.aircraftForm.condUnserviceable}</option>
            <option value="missing">{copy.aircraftForm.condMissing}</option>
            <option value="removed">{copy.aircraftForm.condRemoved}</option>
          </select>
          <label htmlFor="eq-exp">{copy.aircraftForm.documentExpires}</label>
          <input id="eq-exp" type="date" value={eqForm.expiresOn} onChange={(e) => setEqForm({ ...eqForm, expiresOn: e.target.value })} />
          <label htmlFor="eq-ref">{copy.aircraftForm.controlReference}</label>
          <input id="eq-ref" value={eqForm.controlReference} onChange={(e) => setEqForm({ ...eqForm, controlReference: e.target.value })} />
          <label htmlFor="eq-src">{copy.aircraftForm.usageSource}</label>
          <input id="eq-src" value={eqForm.source} onChange={(e) => setEqForm({ ...eqForm, source: e.target.value })} />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowEq(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.save}</button>
          </div>
        </form>
      </Modal>

      <Modal open={showUsage} title={copy.aircraftForm.registerUsage} closeLabel={copy.cancel} onClose={() => setShowUsage(false)}>
        <form className="stack" onSubmit={submitUsage}>
          <label htmlFor="us-title">{copy.aircraftForm.documentTitle}</label>
          <input id="us-title" value={usageForm.title} onChange={(e) => setUsageForm({ ...usageForm, title: e.target.value })} required />
          <label htmlFor="us-date">{copy.aircraftForm.effectiveOn}</label>
          <input id="us-date" type="date" value={usageForm.usageDate} onChange={(e) => setUsageForm({ ...usageForm, usageDate: e.target.value })} required />
          <label htmlFor="us-kind">{copy.aircraftForm.usageKind}</label>
          <select id="us-kind" value={usageForm.kind} onChange={(e) => setUsageForm({ ...usageForm, kind: e.target.value })}>
            <option value="opening">{copy.aircraftForm.usageOpening}</option>
            {assetKind === 'aircraft' ? <option value="flight">{copy.aircraftForm.usageFlight}</option> : null}
            <option value="training">{copy.aircraftForm.usageTraining}</option>
            {assetKind === 'simulator' ? <option value="technical">{copy.aircraftForm.usageTechnical}</option> : null}
            {assetKind === 'simulator' ? <option value="test">{copy.aircraftForm.usageTest}</option> : null}
          </select>
          <label htmlFor="us-ref">{copy.aircraftForm.usageReference}</label>
          <input id="us-ref" value={usageForm.reference} onChange={(e) => setUsageForm({ ...usageForm, reference: e.target.value })} required />
          <label htmlFor="us-src">{copy.aircraftForm.usageSource}</label>
          <input id="us-src" value={usageForm.source} onChange={(e) => setUsageForm({ ...usageForm, source: e.target.value })} required />
          <label htmlFor="us-min">{copy.aircraftForm.minutes}</label>
          <input id="us-min" type="number" min="0" value={usageForm.minutes} onChange={(e) => setUsageForm({ ...usageForm, minutes: e.target.value })} />
          {assetKind === 'aircraft' ? (
            <>
              <label htmlFor="us-cyc">{copy.aircraftForm.cycles}</label>
              <input id="us-cyc" type="number" min="0" value={usageForm.cycles} onChange={(e) => setUsageForm({ ...usageForm, cycles: e.target.value })} />
            </>
          ) : null}
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowUsage(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.save}</button>
          </div>
        </form>
      </Modal>

      <Modal open={showFinding} title={copy.aircraftForm.reportFinding} closeLabel={copy.cancel} onClose={() => setShowFinding(false)}>
        <form className="stack" onSubmit={submitFinding}>
          <p className="status">{copy.aircraftForm.originalProtected}</p>
          <label htmlFor="fn-title">{copy.columns.title}</label>
          <input id="fn-title" value={finding.title} onChange={(e) => setFinding({ ...finding, title: e.target.value })} required />
          <label htmlFor="fn-desc">{copy.columns.description}</label>
          <textarea id="fn-desc" value={finding.description} onChange={(e) => setFinding({ ...finding, description: e.target.value })} required />
          <label htmlFor="fn-sev">{copy.aircraftForm.severity}</label>
          <select id="fn-sev" value={finding.severity} onChange={(e) => setFinding({ ...finding, severity: e.target.value })}>
            <option value="observation">{copy.aircraftForm.sevObservation}</option>
            <option value="restriction">{copy.aircraftForm.sevRestriction}</option>
            <option value="unavailable">{copy.aircraftForm.sevUnavailable}</option>
          </select>
          <label htmlFor="fn-loc">{copy.aircraftForm.location}</label>
          <input id="fn-loc" value={finding.location} onChange={(e) => setFinding({ ...finding, location: e.target.value })} />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowFinding(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.aircraftForm.reportFinding}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={usageReview !== null}
        title={usageReview?.review === 'voided' ? copy.aircraftForm.voidUsage : copy.aircraftForm.acceptUsage}
        closeLabel={copy.cancel}
        onClose={() => setUsageReview(null)}
      >
        {usageReview ? (
          <form className="stack" onSubmit={submitUsageReview}>
            <label htmlFor="us-rev-note">{copy.aircraftForm.usageReviewNote}</label>
            <input
              id="us-rev-note"
              value={usageReview.note}
              onChange={(e) => setUsageReview({ ...usageReview, note: e.target.value })}
              required
            />
            <div className="actions">
              <button type="button" className="ghost" onClick={() => setUsageReview(null)}>
                {copy.cancel}
              </button>
              <button type="submit">{usageReview.review === 'voided' ? copy.aircraftForm.voidUsage : copy.aircraftForm.acceptUsage}</button>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={filesDocId !== null}
        title={copy.aircraftForm.documentFiles}
        closeLabel={copy.cancel}
        onClose={() => setFilesDocId(null)}
        dialogClassName="modal-dialog-wide"
      >
        {filesDocId ? (
          <FilePagedTable
            module="aircraft"
            entityId={filesDocId}
            token={token}
            reloadToken={reloadToken}
            locale={locale}
            onDownload={onDownloadFile}
            onPreview={onPreviewFile}
            onDelete={onDeleteFile}
          />
        ) : null}
      </Modal>

      <Modal open={revisions !== null} title={copy.aircraftForm.traceability} closeLabel={copy.cancel} onClose={() => setRevisions(null)} dialogClassName="modal-dialog-wide">
        {revisions && revisions.length === 0 ? <p className="status">{copy.aircraftForm.emptyRevisions}</p> : null}
        {revisions?.map((row) => (
          <details key={String(row.id)} className="ac-revision">
            <summary>
              {cellText(row.created_at)} · v{cellText(row.revision)} · {cellText(row.actor_email)}
            </summary>
            <p>{cellText(row.reason) || '—'}</p>
          </details>
        ))}
      </Modal>

      {kind === 'models' ? (
        <AircraftModels
          locale={locale}
          token={token}
          reloadToken={reloadToken}
          canWrite={canWrite}
          onChanged={() => {
            apiItems<Record<string, unknown>>('/aircraft/models', token)
              .then(setModels)
              .catch(() => setModels([]));
          }}
          onNotice={onNotice}
          onError={onError}
          confirmRemove={(message) =>
            confirm({
              title: copy.confirmTitle,
              message,
              confirmLabel: copy.aircraftForm.removeModel,
              cancelLabel: copy.cancel,
            })
          }
        />
      ) : (
      <div className="split-layout">
        <AircraftDirectory
          locale={locale}
          token={token}
          reloadToken={reloadToken}
          kind={kind}
          selectedId={selectedId}
          bases={uniqueAircraftValues(rows, 'base')}
          onSelect={onSelect}
          onVisibleIds={(nextKind, ids) => setAssetList({ kind: nextKind, ids, ready: true })}
          onAdd={canWrite ? startCreate : undefined}
        />
        <div className="split-main">
          {!detail || String(detail.kind ?? 'aircraft') !== kind ? (
            <p className="status">
              {assetList.ready && assetList.kind === kind && assetList.ids.length === 0
                ? kind === 'simulator'
                  ? copy.aircraftForm.emptySimulators
                  : copy.aircraftForm.emptyFleet
                : copy.loading}
            </p>
          ) : (
            <>
              <ModuleTabs
                tabs={[
                  { id: 'overview', label: copy.tabs.aircraftOverview },
                  { id: 'documents', label: copy.tabs.aircraftDocuments },
                  { id: 'discrepancies', label: copy.tabs.aircraftDiscrepancies },
                  {
                    id: 'history',
                    label: assetKind === 'simulator' ? copy.tabs.aircraftUsage : copy.tabs.aircraftHistory,
                  },
                ]}
                active={tab}
                onChange={(id) => {
                  setTab(id as typeof tab);
                  setShowAsset(false);
                  setShowDoc(false);
                  setShowEq(false);
                  setShowUsage(false);
                  setShowFinding(false);
                  setFilesDocId(null);
                  setUsageReview(null);
                  setRevisions(null);
                }}
              />
              {tab === 'overview' ? (
            <div className="crew-ficha">
              <header className="crew-profile-header">
                <AssetPhoto
                  photoId={String(detail.photo_id ?? '') || null}
                  token={token}
                  large
                  onChangePhoto={canWrite ? uploadPhoto : undefined}
                  changeLabel={copy.aircraftForm.changePhoto}
                />
                <div className="crew-profile-title">
                  <h2>{cellText(detail.registration)}</h2>
                  <p>
                    {cellText(detail.model)}
                    {detail.type_designator ? ` · ${cellText(detail.type_designator)}` : ''} · {cellText(detail.serial_number) || copy.aircraftForm.serialPending}
                  </p>
                  <small>
                    {copy.aircraftForm.base}: {cellText(detail.base)} · {copy.aircraftForm.operator}: {cellText(detail.operator) || '—'}
                  </small>
                  <span className={`pill pill-${technicalTone(technical)}`}>{technicalLabel(copy, technical)}</span>
                  <span className="pill pill-muted">{recordLabel(copy, String(detail.record_status))}</span>
                </div>
                <div className="actions crew-profile-actions">
                  {canWrite ? (
                    <button type="button" className="ghost settings-icon-button" aria-label={copy.aircraftForm.editFile} onClick={startEdit}>
                      <PencilIcon />
                      <span className="users-tip">{copy.aircraftForm.editFile}</span>
                    </button>
                  ) : null}
                  <button type="button" className="ghost settings-icon-button" aria-label={copy.aircraftForm.printFile} onClick={() => window.print()}>
                    <PrintIcon />
                    <span className="users-tip">{copy.aircraftForm.printFile}</span>
                  </button>
                  <button
                    type="button"
                    className="ghost settings-icon-button"
                    aria-label={copy.aircraftForm.traceability}
                    onClick={async () => {
                      try {
                        const rows = await api<Record<string, unknown>[]>(`/aircraft/${detail.id}/revisions`, token);
                        setRevisions(rows);
                      } catch (err) {
                        onError(err instanceof Error ? err.message : 'Request failed');
                      }
                    }}
                  >
                    <TraceIcon />
                    <span className="users-tip">{copy.aircraftForm.traceability}</span>
                  </button>
                </div>
              </header>
              <section className="crew-ficha-panel">
                <p className="status">{copy.aircraftForm.notRelease}</p>
                <div className="metric-grid metric-grid-4">
                  <article className="metric-card static">
                    <span className="metric-label"><span className="metric-mark" data-icon="hours"><ClockIcon /></span><span>{copy.aircraftForm.hours}</span></span>
                    <strong className="metric-value">
                      {reviewedHours != null ? reviewedHours.toFixed(1) : declaredHours != null && !Number.isNaN(declaredHours) ? declaredHours.toFixed(1) : '—'}
                    </strong>
                    <span className="metric-hint">{reviewedHours != null ? copy.aircraftForm.hoursReviewed : copy.aircraftForm.hoursDeclared}</span>
                  </article>
                  <article className="metric-card static">
                    <span className="metric-label">
                      <span className="metric-mark" data-icon={assetKind === 'aircraft' ? 'cycles' : 'aircraft'}>{assetKind === 'aircraft' ? <CyclesIcon /> : <DeviceIcon />}</span>
                      <span>{assetKind === 'aircraft' ? copy.aircraftForm.cycles : copy.aircraftForm.deviceClass}</span>
                    </span>
                    <strong className="metric-value">
                      {assetKind === 'aircraft'
                        ? reviewedCycles != null
                          ? reviewedCycles
                          : declaredCycles != null && !Number.isNaN(declaredCycles)
                            ? declaredCycles
                            : '—'
                        : cellText(detail.device_class) || '—'}
                    </strong>
                  </article>
                  <article className="metric-card static">
                    <span className="metric-label"><span className="metric-mark" data-icon="docs"><DocsIcon /></span><span>{copy.tabs.aircraftDocuments}</span></span>
                    <strong className="metric-value">{documents.length}</strong>
                    <span className="metric-hint">
                      {documents.filter((row) => aircraftDocumentState(row, horizon) === 'expired').length} {copy.aircraftForm.docExpired.toLowerCase()}
                    </span>
                  </article>
                  <article className="metric-card static">
                    <span className="metric-label"><span className="metric-mark" data-icon="alert"><AlertIcon /></span><span>{copy.tabs.aircraftDiscrepancies}</span></span>
                    <strong className="metric-value">{discrepancies.length}</strong>
                  </article>
                </div>
              </section>
              <section className="crew-ficha-panel">
                <h3>{copy.aircraftForm.identification}</h3>
                <dl className="ac-facts">
                  <div>
                    <dt>{copy.aircraftForm.manufacturer}</dt>
                    <dd>{cellText(detail.manufacturer) || '—'}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.typeDesignator}</dt>
                    <dd>{cellText(detail.type_designator) || '—'}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.country}</dt>
                    <dd>{cellText(detail.country) || '—'}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.owner}</dt>
                    <dd>{cellText(detail.owner) || '—'}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.relationship}</dt>
                    <dd>{relationshipLabel(copy, String(detail.relationship ?? 'own'))}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.seats}</dt>
                    <dd>{detail.seats == null ? '—' : cellText(detail.seats)}</dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.aliases}</dt>
                    <dd>
                      {aliases.length === 0
                        ? '—'
                        : aliases.map((row) => cellText(row.registration)).filter(Boolean).join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt>{copy.aircraftForm.configuration}</dt>
                    <dd>{cellText(detail.configuration) || '—'}</dd>
                  </div>
                </dl>
              </section>
              <section className="crew-ficha-panel">
                <div className="crew-ficha-head">
                  <div>
                    <h3>{copy.aircraftForm.nextControls}</h3>
                    <p>{copy.aircraftForm.nextControlsHint}</p>
                  </div>
                  <label className="ac-horizon">
                    {copy.aircraftForm.horizon}
                    <select value={horizon} onChange={(event) => setHorizon(Number(event.target.value))}>
                      {[90, 60, 30, 7].map((days) => (
                        <option key={days} value={days}>
                          {days} {copy.aircraftForm.horizonDays}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {controls.length === 0 ? (
                  <p className="status">{copy.aircraftForm.emptyControls}</p>
                ) : (
                  <ul className="ac-control-list">
                    {controls.map((item) => (
                      <li key={`${item.row.id}-${item.key}`}>
                        <strong>{cellText(item.row.title)}</strong>
                        <small>{item.date}</small>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <EquipmentBlock
                copy={copy}
                title={copy.aircraftForm.equipment}
                rows={emergencies}
                horizon={horizon}
                onAdd={
                  canWrite
                    ? () => {
                        setEditingEq(null);
                        setEqForm({ ...emptyEquipment(), kind: 'equipment' });
                        setShowEq(true);
                      }
                    : undefined
                }
                onEdit={(row) => {
                  if (!canWrite) return;
                  setEditingEq(String(row.id));
                  setEqForm(equipmentToForm(row));
                  setShowEq(true);
                }}
                addLabel={copy.aircraftForm.newEquipment}
                emptyLabel={copy.aircraftForm.emptyEquipment}
              />
              <EquipmentBlock
                copy={copy}
                title={copy.aircraftForm.components}
                rows={components}
                horizon={horizon}
                onAdd={
                  canWrite
                    ? () => {
                        setEditingEq(null);
                        setEqForm({ ...emptyEquipment(), kind: 'component' });
                        setShowEq(true);
                      }
                    : undefined
                }
                onEdit={(row) => {
                  if (!canWrite) return;
                  setEditingEq(String(row.id));
                  setEqForm(equipmentToForm(row));
                  setShowEq(true);
                }}
                addLabel={copy.aircraftForm.newComponent}
                emptyLabel={copy.aircraftForm.emptyComponents}
              />
            </div>
          ) : tab === 'documents' ? (
            <section className="crew-ficha-panel">
              <div className="crew-ficha-head">
                <div>
                  <h3>
                    {copy.tabs.aircraftDocuments} · {cellText(detail.registration)}
                  </h3>
                  <p>{copy.aircraftForm.documentsIntro}</p>
                </div>
                <div className="crew-ficha-actions">
                  <label className="ac-horizon">
                    {copy.aircraftForm.horizon}
                    <select value={horizon} onChange={(event) => setHorizon(Number(event.target.value))}>
                      {[90, 60, 30, 7].map((days) => (
                        <option key={days} value={days}>
                          {days} {copy.aircraftForm.horizonDays}
                        </option>
                      ))}
                    </select>
                  </label>
                  {canWrite ? (
                    <button
                      type="button"
                      className="btn-compact"
                      onClick={() => {
                        setEditingDoc(null);
                        setDocForm(emptyDoc());
                        setShowDoc(true);
                      }}
                    >
                      {copy.aircraftForm.newDocument}
                    </button>
                  ) : null}
                </div>
              </div>
              {documents.length > 0 ? <TableSearchBar locale={locale} value={docSearch} onChange={setDocSearch} /> : null}
              <div className="table-wrap">
                <table className="data-table crew-doc-table">
                  <thead>
                    <tr>
                      <th>{copy.aircraftForm.documentTitle}</th>
                      <th>{copy.aircraftForm.documentExpires}</th>
                      <th>{copy.aircraftForm.documentStatus}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {documentsVisible.length === 0 ? (
                      <tr>
                        <td colSpan={4}>
                          <p className="status">{copy.aircraftForm.emptyDocuments}</p>
                        </td>
                      </tr>
                    ) : (
                      documentsVisible.map((row) => {
                        const state = aircraftDocumentState(row, horizon);
                        return (
                          <tr key={String(row.id)}>
                            <td>
                              <strong>{cellText(row.title)}</strong>
                              <small>{documentCategoryLabel(copy, String(row.category ?? ''))}</small>
                              {canWrite ? (
                                <FileDrop
                                  id={`ac-doc-pdf-${String(row.id)}`}
                                  accept="application/pdf,.pdf"
                                  locale={locale}
                                  compact
                                  transient
                                  onChange={(file) => {
                                    if (file) void uploadDocumentPdf(String(row.id), file);
                                  }}
                                />
                              ) : null}
                            </td>
                            <td>{row.expiry_date ? cellText(row.expiry_date) : copy.aircraftForm.noExpiry}</td>
                            <td>
                              <span className={`crew-validity crew-validity-${validityClass(state)}`}>{docStateLabel(copy, state)}</span>
                            </td>
                            <td>
                              <div className="actions">
                                {canWrite ? (
                                <button
                                  type="button"
                                  className="ghost settings-icon-button"
                                  aria-label={copy.aircraftForm.editDocument}
                                  onClick={() => {
                                    setEditingDoc(String(row.id));
                                    setDocForm(documentToForm(row));
                                    setShowDoc(true);
                                  }}
                                >
                                  <PencilIcon />
                                  <span className="users-tip">{copy.aircraftForm.editDocument}</span>
                                </button>
                                ) : null}
                                {canWrite ? (
                                <button
                                  type="button"
                                  className="ghost settings-icon-button"
                                  aria-label={copy.aircraftForm.renew}
                                  onClick={() => {
                                    setEditingDoc(null);
                                    setDocForm({
                                      ...emptyDoc(),
                                      title: String(row.title ?? ''),
                                      category: AIRCRAFT_DOCUMENT_CATEGORIES.includes(String(row.category ?? ''))
                                        ? String(row.category)
                                        : 'other',
                                      otherCategory: AIRCRAFT_DOCUMENT_CATEGORIES.includes(String(row.category ?? ''))
                                        ? ''
                                        : String(row.category ?? ''),
                                      replacesId: String(row.id),
                                    });
                                    setShowDoc(true);
                                  }}
                                >
                                  <RenewIcon />
                                  <span className="users-tip">{copy.aircraftForm.renew}</span>
                                </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="ghost settings-icon-button"
                                  aria-label={copy.aircraftForm.documentFiles}
                                  onClick={() => setFilesDocId(String(row.id))}
                                >
                                  <FolderIcon />
                                  <span className="users-tip">{copy.aircraftForm.documentFiles}</span>
                                </button>
                                {canWrite ? (
                                <button
                                  type="button"
                                  className="ghost danger settings-icon-button"
                                  aria-label={copy.softDelete}
                                  onClick={async () => {
                                    if (
                                      !(await confirm({
                                        title: copy.confirmTitle,
                                        message: copy.confirmSoftDeleteDocument,
                                        confirmLabel: copy.softDelete,
                                        cancelLabel: copy.cancel,
                                      }))
                                    )
                                      return;
                                    await api(`/aircraft/documents/${row.id}`, token, { method: 'DELETE' });
                                    onNotice(copy.aircraftForm.documentDeactivated);
                                    onRefresh(String(detail.id));
                                  }}
                                >
                                  <BanIcon />
                                  <span className="users-tip">{copy.softDelete}</span>
                                </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <details className="crew-general-documents">
                <summary>{copy.files.attachments}</summary>
                <p className="status">{copy.aircraftForm.fileHint}</p>
                {canWrite ? (
                  <FileDrop
                    id={`ac-attachment-${selectedId ?? 'none'}`}
                    locale={locale}
                    transient
                    onChange={(file) => {
                      if (file) void uploadDocFile(file);
                    }}
                  />
                ) : null}
                {selectedId ? (
                  <FilePagedTable
                    module="aircraft"
                    entityId={selectedId}
                    purpose="attachment"
                    token={token}
                    reloadToken={reloadToken}
                    locale={locale}
                    onDownload={onDownloadFile}
                    onPreview={onPreviewFile}
                    onDelete={onDeleteFile}
                  />
                ) : null}
              </details>
            </section>
          ) : tab === 'discrepancies' ? (
            <section className="crew-ficha-panel">
              <div className="crew-ficha-head">
                <div>
                  <h3>{copy.tabs.aircraftDiscrepancies}</h3>
                  <p>{copy.aircraftForm.originalProtected}</p>
                </div>
                <button
                  type="button"
                  className="btn-compact"
                  onClick={() => {
                    setFinding(emptyFinding());
                    setShowFinding(true);
                  }}
                >
                  {copy.aircraftForm.reportFinding}
                </button>
              </div>
              {discrepancies.length === 0 ? (
                <p className="status">{copy.aircraftForm.emptyDiscrepancies}</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table crew-doc-table">
                    <thead>
                      <tr>
                        <th>{copy.columns.title}</th>
                        <th>{copy.aircraftForm.severity}</th>
                        <th>{copy.columns.status}</th>
                        <th>{copy.columns.reported_by}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {discrepancies.map((row) => (
                        <tr key={String(row.id)}>
                          <td>
                            <strong>{cellText(row.title)}</strong>
                            {row.description ? <small>{cellText(row.description)}</small> : null}
                          </td>
                          <td>{severityLabel(copy, String(row.severity))}</td>
                          <td>{discrepancyStatusLabel(copy, String(row.status ?? ''))}</td>
                          <td>{cellText(row.reported_by)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            <section className="crew-ficha-panel">
              <div className="crew-ficha-head">
                <div>
                  <h3>{assetKind === 'simulator' ? copy.tabs.aircraftUsage : copy.tabs.aircraftHistory}</h3>
                  <p>{copy.aircraftForm.historyIntro}</p>
                </div>
                {canWrite ? (
                <button
                  type="button"
                  className="btn-compact"
                  onClick={() => {
                    setUsageForm(emptyUsage());
                    setShowUsage(true);
                  }}
                >
                  {copy.aircraftForm.registerUsage}
                </button>
                ) : null}
              </div>
              {usage.length === 0 && flights.length === 0 ? (
                <p className="status">{copy.aircraftForm.emptyHistory}</p>
              ) : (
                <>
                  {usage.length > 0 ? (
                    <div className="table-wrap">
                      <table className="data-table crew-doc-table">
                        <thead>
                          <tr>
                            <th>{copy.aircraftForm.effectiveOn}</th>
                            <th>{copy.aircraftForm.usageReference}</th>
                            <th>{copy.aircraftForm.minutes}</th>
                            <th>{copy.aircraftForm.usageReview}</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {usage.map((row) => (
                            <tr key={String(row.id)}>
                              <td>{cellText(row.usage_date)}</td>
                              <td>
                                <strong>{cellText(row.reference)}</strong>
                                <small>
                                  {usageKindLabel(copy, String(row.kind))} · {cellText(row.source)}
                                </small>
                              </td>
                              <td>{row.minutes == null ? '—' : cellText(row.minutes)}</td>
                              <td>{usageReviewLabel(copy, String(row.review))}</td>
                              <td>
                                {String(row.review) === 'pending' ? (
                                  <div className="actions">
                                    <button
                                      type="button"
                                      className="ghost btn-compact"
                                      onClick={() => setUsageReview({ id: String(row.id), review: 'accepted', note: '' })}
                                    >
                                      {copy.aircraftForm.acceptUsage}
                                    </button>
                                    <button
                                      type="button"
                                      className="ghost btn-compact"
                                      onClick={() => setUsageReview({ id: String(row.id), review: 'voided', note: '' })}
                                    >
                                      {copy.aircraftForm.voidUsage}
                                    </button>
                                  </div>
                                ) : null}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  {flights.length > 0 ? (
                    <div className="table-wrap">
                      <table className="data-table crew-doc-table">
                        <thead>
                          <tr>
                            <th>{copy.columns.code}</th>
                            <th>{copy.flightsForm.flightDate}</th>
                            <th>{copy.flightsForm.origin}</th>
                            <th>{copy.flightsForm.destination}</th>
                            <th>{copy.columns.status}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {flights.map((row) => (
                            <tr key={String(row.id)}>
                              <td>{cellText(row.code)}</td>
                              <td>{cellText(row.flight_date)}</td>
                              <td>{cellText(row.origin)}</td>
                              <td>{cellText(row.destination)}</td>
                              <td>{cellText(row.status)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </>
              )}
            </section>
              )}
            </>
          )}
        </div>
      </div>
      )}
    </div>
  );
}

function EquipmentBlock({
  copy,
  title,
  rows,
  horizon,
  onAdd,
  onEdit,
  addLabel,
  emptyLabel,
}: {
  copy: ReturnType<typeof t>;
  title: string;
  rows: Record<string, unknown>[];
  horizon: number;
  onAdd?: () => void;
  onEdit: (row: Record<string, unknown>) => void;
  addLabel: string;
  emptyLabel: string;
}) {
  return (
    <section className="crew-ficha-panel">
      <div className="crew-ficha-head">
        <h3>{title}</h3>
        {onAdd ? (
          <button type="button" className="ghost settings-icon-button" aria-label={addLabel} onClick={onAdd}>
            <PlusIcon />
            <span className="users-tip">{addLabel}</span>
          </button>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="status">{emptyLabel}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table crew-doc-table">
            <thead>
              <tr>
                <th>{copy.aircraftForm.documentTitle}</th>
                <th>{copy.aircraftForm.quantity}</th>
                <th>{copy.aircraftForm.documentExpires}</th>
                <th>{copy.aircraftForm.condition}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(row.id)}>
                  <td>
                    <strong>{cellText(row.title)}</strong>
                    <small>{equipmentCategoryLabel(copy, String(row.category ?? '')) || cellText(row.location)}</small>
                  </td>
                  <td>{cellText(row.quantity)}</td>
                  <td>{cellText(row.expires_on) || '—'}</td>
                  <td>{equipmentStateLabel(copy, equipmentControlState(row, horizon))}</td>
                  <td>
                    <button type="button" className="ghost btn-compact" onClick={() => onEdit(row)}>
                      {copy.aircraftForm.editEquipment}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function PencilIcon() {
  return (
    <Icon>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" />
    </Icon>
  );
}

function PrintIcon() {
  return (
    <Icon>
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v7H6z" />
    </Icon>
  );
}

function TraceIcon() {
  return (
    <Icon>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
      <path d="M12 7v5l3 2" />
    </Icon>
  );
}

function RenewIcon() {
  return (
    <Icon>
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20 4v5h-5" />
    </Icon>
  );
}

function FolderIcon() {
  return (
    <Icon>
      <path d="M3 7h6l2 2h10v10H3V7Z" />
    </Icon>
  );
}

function BanIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <path d="m6.5 6.5 11 11" />
    </Icon>
  );
}

function PlusIcon() {
  return (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

function ClockIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </Icon>
  );
}

function CyclesIcon() {
  return (
    <Icon>
      <path d="M4 12a8 8 0 0 1 13.5-5.8" />
      <path d="M20 12a8 8 0 0 1-13.5 5.8" />
      <path d="M16 4h3.5V7.5" />
      <path d="M8 20H4.5V16.5" />
    </Icon>
  );
}

function DeviceIcon() {
  return (
    <Icon>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Icon>
  );
}

function DocsIcon() {
  return (
    <Icon>
      <path d="M7 3h7l5 5v13H7V3Z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </Icon>
  );
}

function AlertIcon() {
  return (
    <Icon>
      <path d="M12 3 2.8 19h18.4L12 3Z" />
      <path d="M12 9v4" />
      <path d="M12 16.5h.01" />
    </Icon>
  );
}

function emptyDoc() {
  return {
    title: '',
    category: 'registration',
    otherCategory: '',
    documentNumber: '',
    issuer: '',
    version: '',
    issuedOn: '',
    effectiveOn: '',
    expiresOn: '',
    noExpiryReason: '',
    review: 'draft',
    reviewNote: '',
    replacesId: '',
    equipmentId: '',
  };
}

function documentToForm(row: Record<string, unknown>) {
  const category = String(row.category ?? 'other');
  const known = AIRCRAFT_DOCUMENT_CATEGORIES.includes(category);
  return {
    title: String(row.title ?? ''),
    category: known ? category : 'other',
    otherCategory: known ? '' : category,
    documentNumber: String(row.document_number ?? ''),
    issuer: String(row.issuer ?? ''),
    version: String(row.version ?? ''),
    issuedOn: String(row.issued_on ?? '').slice(0, 10),
    effectiveOn: String(row.effective_on ?? '').slice(0, 10),
    expiresOn: String(row.expiry_date ?? '').slice(0, 10),
    noExpiryReason: String(row.no_expiry_reason ?? ''),
    review: String(row.review ?? 'draft'),
    reviewNote: String(row.review_note ?? ''),
    replacesId: '',
    equipmentId: String(row.equipment_id ?? ''),
  };
}

function equipmentToForm(row: Record<string, unknown>) {
  return {
    kind: String(row.kind ?? 'equipment'),
    title: String(row.title ?? ''),
    category: String(row.category ?? ''),
    serial: String(row.serial ?? ''),
    partNumber: String(row.part_number ?? ''),
    quantity: String(row.quantity ?? '1'),
    location: String(row.location ?? ''),
    condition: String(row.condition ?? 'unknown'),
    expiresOn: String(row.expires_on ?? '').slice(0, 10),
    inspectionOn: String(row.inspection_on ?? '').slice(0, 10),
    controlReference: String(row.control_reference ?? ''),
    source: String(row.source ?? ''),
  };
}

function emptyEquipment() {
  return {
    kind: 'equipment',
    title: '',
    category: '',
    serial: '',
    partNumber: '',
    quantity: '1',
    location: '',
    condition: 'unknown',
    expiresOn: '',
    inspectionOn: '',
    controlReference: '',
    source: '',
  };
}

function emptyUsage() {
  return {
    title: '',
    usageDate: new Date().toISOString().slice(0, 10),
    kind: 'opening',
    reference: '',
    source: '',
    minutes: '',
    cycles: '',
    route: '',
  };
}

function emptyFinding() {
  return { title: '', description: '', severity: 'observation', location: '', flightReference: '' };
}

function technicalLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'in_service') return copy.aircraftForm.statusInService;
  if (status === 'in_maintenance') return copy.aircraftForm.statusInMaintenance;
  if (status === 'restricted') return copy.aircraftForm.statusRestricted;
  if (status === 'unavailable') return copy.aircraftForm.statusUnavailable;
  return copy.aircraftForm.statusUnknown;
}

function recordLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'draft') return copy.aircraftForm.recordDraft;
  if (status === 'archived') return copy.aircraftForm.recordArchived;
  return copy.aircraftForm.recordActive;
}

function technicalTone(status: string) {
  if (status === 'in_service') return 'ok';
  if (status === 'in_maintenance' || status === 'restricted') return 'warn';
  return 'muted';
}

function validityClass(state: string) {
  if (state === 'valid') return 'valid';
  if (state === 'expiring' || state === 'future') return 'expiring_soon';
  if (state === 'expired') return 'expired';
  return 'no_expiry';
}

function docStateLabel(copy: ReturnType<typeof t>, state: string) {
  if (state === 'valid') return copy.aircraftForm.docValid;
  if (state === 'expiring') return copy.aircraftForm.docExpiring;
  if (state === 'expired') return copy.aircraftForm.docExpired;
  if (state === 'future') return copy.aircraftForm.docFuture;
  if (state === 'draft') return copy.aircraftForm.reviewDraft;
  if (state === 'pending' || state === 'review') return copy.aircraftForm.reviewPending;
  if (state === 'rejected') return copy.aircraftForm.reviewRejected;
  return copy.aircraftForm.docUnknown;
}

function documentCategoryLabel(copy: ReturnType<typeof t>, category: string) {
  const map: Record<string, string> = {
    registration: copy.aircraftForm.catRegistration,
    airworthiness: copy.aircraftForm.catAirworthiness,
    radio: copy.aircraftForm.catRadio,
    noise: copy.aircraftForm.catNoise,
    insurance: copy.aircraftForm.catInsurance,
    afm: copy.aircraftForm.catAfm,
    qrh: copy.aircraftForm.catQrh,
    mel: copy.aircraftForm.catMel,
    weight_balance: copy.aircraftForm.catWeightBalance,
    rvsm: copy.aircraftForm.catRvsm,
    pbn: copy.aircraftForm.catPbn,
    mx_program: copy.aircraftForm.catMxProgram,
    elt: copy.aircraftForm.catElt,
    emergency: copy.aircraftForm.catEmergency,
    sim_qualification: copy.aircraftForm.catSimQualification,
    qtg: copy.aircraftForm.catQtg,
    software: copy.aircraftForm.catSoftware,
    other: copy.aircraftForm.otherCategory,
  };
  return map[category] || category;
}

function equipmentCategoryLabel(copy: ReturnType<typeof t>, category: string) {
  const map: Record<string, string> = {
    life_jackets: copy.aircraftForm.eqLifeJackets,
    life_rafts: copy.aircraftForm.eqLifeRafts,
    oxygen: copy.aircraftForm.eqOxygen,
    extinguishers: copy.aircraftForm.eqExtinguishers,
    kits: copy.aircraftForm.eqKits,
    elt: copy.aircraftForm.eqElt,
    engine: copy.aircraftForm.eqEngine,
    propeller: copy.aircraftForm.eqPropeller,
    apu: copy.aircraftForm.eqApu,
    other: copy.aircraftForm.otherCategory,
  };
  return map[category] || category;
}

function equipmentStateLabel(copy: ReturnType<typeof t>, state: string) {
  if (state === 'current') return copy.aircraftForm.eqCurrent;
  if (state === 'due_soon') return copy.aircraftForm.eqDueSoon;
  if (state === 'overdue') return copy.aircraftForm.eqOverdue;
  if (state === 'no_calendar') return copy.aircraftForm.eqNoCalendar;
  if (state === 'serviceable') return copy.aircraftForm.condServiceable;
  if (state === 'unserviceable') return copy.aircraftForm.condUnserviceable;
  if (state === 'missing') return copy.aircraftForm.condMissing;
  if (state === 'removed') return copy.aircraftForm.condRemoved;
  if (state === 'unknown') return copy.aircraftForm.condUnknown;
  return state;
}

function relationshipLabel(copy: ReturnType<typeof t>, value: string) {
  if (value === 'leased') return copy.aircraftForm.relLeased;
  if (value === 'contracted') return copy.aircraftForm.relContracted;
  return copy.aircraftForm.relOwn;
}

function usageKindLabel(copy: ReturnType<typeof t>, kind: string) {
  if (kind === 'opening') return copy.aircraftForm.usageOpening;
  if (kind === 'flight') return copy.aircraftForm.usageFlight;
  if (kind === 'training') return copy.aircraftForm.usageTraining;
  if (kind === 'technical') return copy.aircraftForm.usageTechnical;
  if (kind === 'test') return copy.aircraftForm.usageTest;
  return kind;
}

function usageReviewLabel(copy: ReturnType<typeof t>, review: string) {
  if (review === 'accepted') return copy.aircraftForm.reviewAccepted;
  if (review === 'voided') return copy.aircraftForm.reviewVoided;
  return copy.aircraftForm.reviewPending;
}

function severityLabel(copy: ReturnType<typeof t>, severity: string) {
  if (severity === 'restriction') return copy.aircraftForm.sevRestriction;
  if (severity === 'unavailable') return copy.aircraftForm.sevUnavailable;
  return copy.aircraftForm.sevObservation;
}

function discrepancyStatusLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'open') return copy.aircraftForm.discOpen;
  if (status === 'deferred') return copy.aircraftForm.discDeferred;
  if (status === 'closed') return copy.aircraftForm.discClosed;
  return status;
}
