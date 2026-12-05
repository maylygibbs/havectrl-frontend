import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api, apiItems, downloadAuthorized, uploadFile } from '../api';
import { Locale, t } from '../i18n/catalog';
import { Autocomplete } from '../ui/Autocomplete';
import { ModuleHero, ModuleTabs, StatusPill } from '../ui/ModuleChrome';
import { FileField } from '../ui/FileField';
import { BanIcon, DownloadIcon } from '../ui/icons';
import { Modal } from '../ui/Modal';
import { PagedTable } from '../ui/PagedTable';
import { scrollToOpenedSection } from '../ui/scroll-section';
import { cellText } from '../ui/table';
import { useConfirm } from '../ui/useConfirm';
import { PdfFrame } from './library/PdfFrame';
import { LIBRARY_CATEGORIES, documentToForm, emptyLibraryForm, nextTransitions } from './library/library-utils';

type Tab = 'documents' | 'reader' | 'revisions' | 'bookmarks' | 'admin' | 'ai';
type Form = ReturnType<typeof emptyLibraryForm>;

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  isAdmin: boolean;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
};

export function LibraryPage({ locale, token, reloadToken = 0, isAdmin, onNotice, onError }: Props) {
  const copy = t(locale);
  const formCopy = copy.libraryForm;
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [tab, setTab] = useState<Tab>('documents');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [mine, setMine] = useState(false);
  const [categories, setCategories] = useState<{ category: string; count: number }[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(emptyLibraryForm());
  const [file, setFile] = useState<File | null>(null);
  const [page, setPage] = useState(1);
  const [note, setNote] = useState('');
  const [otherId, setOtherId] = useState('');
  const [reason, setReason] = useState('');
  const catalogQuery = useMemo(
    () => ({
      category,
      status: statusFilter,
      language: languageFilter,
      mine: mine ? '1' : '',
    }),
    [category, statusFilter, languageFilter, mine],
  );

  useEffect(() => {
    api<{ category: string; count: number }[]>('/library/categories', token)
      .then(setCategories)
      .catch(() => setCategories([]));
  }, [token, reloadToken, epoch]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    api<Record<string, unknown>>(`/library/documents/${selectedId}`, token)
      .then(setDetail)
      .catch((err) => {
        setDetail(null);
        onError(err instanceof Error ? err.message : 'Request failed');
      });
  }, [selectedId, token, epoch, onError]);

  const family = (detail?.family as Record<string, unknown>[]) ?? [];
  const currentEdition = (detail?.currentEdition as Record<string, unknown> | null) ?? null;
  const fileId = String(detail?.file_id ?? '') || null;
  const other = family.find((row) => String(row.id) === otherId) ?? null;

  function refresh(id?: string) {
    setEpoch((n) => n + 1);
    if (id) setSelectedId(id);
  }

  function openDocument(id: string) {
    setSelectedId(id);
    setPage(1);
    setTab('reader');
    scrollToOpenedSection();
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyLibraryForm());
    setFile(null);
    setShowForm(true);
  }

  function startEdit() {
    if (!detail) return;
    setEditingId(String(detail.id));
    setForm(documentToForm(detail));
    setFile(null);
    setShowForm(true);
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    const body = {
      code: form.code,
      title: form.title,
      category: form.category,
      edition: form.edition,
      amendment: form.amendment,
      language: form.language,
      reference: form.reference || form.code,
      publisher: form.publisher || null,
      source: form.source || null,
      license: form.license || null,
      officialUrl: form.officialUrl || null,
      country: form.country || null,
      fleet: form.fleet || null,
      collection: form.collection || null,
      audience: form.audience,
      allowDownload: form.allowDownload,
      allowPrint: form.allowPrint,
      editionVerified: form.editionVerified,
      effectiveOn: form.effectiveOn || null,
      expiresOn: form.expiresOn || null,
      reviewOn: form.reviewOn || null,
      responsible: form.responsible || null,
      notes: form.notes || null,
      reason: form.reason || null,
    };
    try {
      const saved = editingId
        ? await api<{ id: string }>(`/library/documents/${editingId}`, token, { method: 'PUT', body: JSON.stringify(body) })
        : await api<{ id: string }>('/library/documents', token, { method: 'POST', body: JSON.stringify(body) });
      const id = saved?.id ?? editingId;
      if (file && id) {
        const data = new FormData();
        data.append('module', 'library');
        data.append('entityId', id);
        data.append('file', file);
        await uploadFile('/files', token, data);
      }
      setShowForm(false);
      onNotice(editingId ? copy.saved : copy.created);
      refresh(id ?? undefined);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function transition(status: string) {
    if (!detail?.id) return;
    try {
      await api(`/library/documents/${detail.id}/transition`, token, {
        method: 'POST',
        body: JSON.stringify({ status, reason: reason || undefined }),
      });
      setReason('');
      onNotice(copy.saved);
      refresh(String(detail.id));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function saveBookmark(event: FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    try {
      await api('/library/bookmarks', token, {
        method: 'POST',
        body: JSON.stringify({ documentId: selectedId, page, note }),
      });
      setNote('');
      onNotice(copy.saved);
      setEpoch((n) => n + 1);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function acknowledge() {
    if (!selectedId) return;
    try {
      await api('/library/acknowledgments', token, {
        method: 'POST',
        body: JSON.stringify({ documentId: selectedId }),
      });
      onNotice(formCopy.acknowledged);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const tabs = [
    { id: 'documents', label: copy.tabs.libDocuments },
    { id: 'reader', label: copy.tabs.libReader },
    { id: 'revisions', label: copy.tabs.libRevisions },
    { id: 'bookmarks', label: copy.tabs.libBookmarks },
    ...(isAdmin ? [{ id: 'admin', label: copy.tabs.libAdmin }] : []),
    { id: 'ai', label: copy.tabs.libAi },
  ];
  const extraQuery = isAdmin && tab === 'admin' ? { ...catalogQuery, mine: '' } : catalogQuery;

  return (
    <div className="module-page library-module">
      {confirmDialog}
      <ModuleHero
        title={copy.modules.library}
        subtitle={copy.moduleSubs.library}
        image="/heroes/hero-library.jpeg"
        meta={detail ? `${detail.code ?? ''} · ${detail.edition ?? ''}` : undefined}
      />
      <ModuleTabs
        tabs={tabs}
        active={tab}
        onChange={(id) => {
          setTab(id as Tab);
          setShowForm(false);
        }}
      />

      {tab === 'documents' || tab === 'admin' ? (
        <div className="lib-layout">
          <aside className="lib-categories panel-light">
            <h2>{formCopy.category}</h2>
            <button type="button" className={!category ? 'on' : ''} onClick={() => setCategory('')}>
              {formCopy.allCategories}
              <b>{categories.reduce((sum, row) => sum + Number(row.count), 0)}</b>
            </button>
            {categories.map((row) => (
              <button
                key={row.category}
                type="button"
                className={category === row.category ? 'on' : ''}
                onClick={() => setCategory(row.category)}
              >
                {categoryLabel(copy, row.category)}
                <b>{row.count}</b>
              </button>
            ))}
          </aside>
          <section className="panel-light">
            <div className="crew-ficha-head">
              <div>
                <h3>{tab === 'admin' ? copy.tabs.libAdmin : copy.tabs.libDocuments}</h3>
                <p>{tab === 'admin' ? formCopy.adminIntro : formCopy.fileHint}</p>
              </div>
              <button type="button" className="btn-compact" onClick={startCreate}>
                {formCopy.register}
              </button>
            </div>
            <div className="crew-filters" role="group" aria-label={formCopy.filters}>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label={copy.columns.status}>
                <option value="">{formCopy.allStatuses}</option>
                <option value="current">{formCopy.statusCurrent}</option>
                <option value="superseded">{formCopy.statusSuperseded}</option>
                {isAdmin || mine ? (
                  <>
                    <option value="draft">{formCopy.statusDraft}</option>
                    <option value="under_review">{formCopy.statusUnderReview}</option>
                    <option value="approved">{formCopy.statusApproved}</option>
                    <option value="withdrawn">{formCopy.statusWithdrawn}</option>
                  </>
                ) : null}
              </select>
              <input
                value={languageFilter}
                onChange={(event) => setLanguageFilter(event.target.value)}
                placeholder={formCopy.allLanguages}
                aria-label={formCopy.language}
              />
              <label className="ac-check">
                <input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />
                {formCopy.myDrafts}
              </label>
            </div>
            <PagedTable
              path="/library/documents"
              token={token}
              reloadToken={reloadToken + epoch}
              columns={['code', 'title', 'publisher', 'edition', 'language', 'status']}
              locale={locale}
              extraQuery={extraQuery}
              onOpen={openDocument}
              selectedId={selectedId}
              renderCell={(column, row) =>
                column === 'status' ? <StatusPill status={statusLabel(copy, String(row.status))} /> : cellText(row[column])
              }
            />
          </section>
        </div>
      ) : null}

      {tab === 'reader' ? (
        selectedId && detail ? (
          <div className="lib-reader" data-opened-section>
            <div className="lib-paper">
              {fileId ? (
                <PdfFrame fileId={fileId} token={token} page={page} locale={locale} />
              ) : (
                <p className="status">{detail.official_url ? formCopy.officialOnly : formCopy.noFile}</p>
              )}
            </div>
            <aside className="panel-light lib-details">
              <h2>{cellText(detail.title)}</h2>
              <StatusPill status={statusLabel(copy, String(detail.status))} />
              {String(detail.status) === 'superseded' ? <p className="status">{formCopy.supersededNote}</p> : null}
              <dl className="ac-facts">
                <div>
                  <dt>{formCopy.code}</dt>
                  <dd>{cellText(detail.code)}</dd>
                </div>
                <div>
                  <dt>{formCopy.edition}</dt>
                  <dd>{cellText(detail.edition)}</dd>
                </div>
                <div>
                  <dt>{formCopy.publisher}</dt>
                  <dd>{cellText(detail.publisher) || '—'}</dd>
                </div>
                <div>
                  <dt>{formCopy.source}</dt>
                  <dd>{cellText(detail.source) || '—'}</dd>
                </div>
                <div>
                  <dt>{formCopy.effectiveOn}</dt>
                  <dd>{cellText(detail.effective_on) || '—'}</dd>
                </div>
                <div>
                  <dt>{formCopy.language}</dt>
                  <dd>{cellText(detail.language)}</dd>
                </div>
              </dl>
              {currentEdition && String(currentEdition.id) !== String(detail.id) ? (
                <button type="button" className="ghost btn-compact" onClick={() => openDocument(String(currentEdition.id))}>
                  {formCopy.currentLink}
                </button>
              ) : null}
              <div className="wk-actions">
                {fileId && detail.allow_download ? (
                  <button
                    type="button"
                    className="ghost btn-compact"
                    onClick={() => void downloadAuthorized(`/files/${fileId}/download?intent=download`, token, String(detail.title ?? 'document.pdf'))}
                  >
                    <DownloadIcon />
                    {copy.files.download}
                  </button>
                ) : fileId ? (
                  <p className="status">{formCopy.noDownload}</p>
                ) : null}
                {detail.official_url ? (
                  <a className="ghost btn-compact" href={String(detail.official_url)} target="_blank" rel="noopener noreferrer">
                    {formCopy.officialUrl}
                  </a>
                ) : null}
                {isAdmin || ['draft', 'under_review'].includes(String(detail.status)) ? (
                  <button type="button" className="ghost btn-compact" onClick={startEdit}>
                    {copy.save}
                  </button>
                ) : null}
              </div>
              {['current', 'superseded'].includes(String(detail.status)) ? (
                <form className="stack" onSubmit={saveBookmark}>
                  <label htmlFor="lib-page">{formCopy.page}</label>
                  <input
                    id="lib-page"
                    type="number"
                    min={1}
                    value={page}
                    onChange={(event) => setPage(Number(event.target.value) || 1)}
                    required
                  />
                  <label htmlFor="lib-note">{formCopy.note}</label>
                  <input id="lib-note" value={note} onChange={(event) => setNote(event.target.value)} />
                  <div className="actions">
                    <button type="submit">{formCopy.saveBookmark}</button>
                    <button type="button" className="ghost" onClick={() => void acknowledge()}>
                      {formCopy.acknowledge}
                    </button>
                  </div>
                  <p className="status">{formCopy.acknowledgeHint}</p>
                </form>
              ) : null}
              {nextTransitions(String(detail.status)).length > 0 && (isAdmin || String(detail.status) === 'draft') ? (
                <div className="stack">
                  <label htmlFor="lib-reason">{formCopy.reason}</label>
                  <input id="lib-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
                  <div className="actions">
                    {nextTransitions(String(detail.status))
                      .filter((status) => isAdmin || status === 'under_review')
                      .map((status) => (
                        <button key={status} type="button" className="ghost btn-compact" onClick={() => void transition(status)}>
                          {transitionLabel(copy, status)}
                        </button>
                      ))}
                  </div>
                </div>
              ) : null}
            </aside>
          </div>
        ) : (
          <section className="panel-light ac-welcome">
            <h2>{formCopy.welcomeTitle}</h2>
            <p>{formCopy.emptyReader}</p>
            <button type="button" onClick={startCreate}>
              {formCopy.register}
            </button>
          </section>
        )
      ) : null}

      {tab === 'revisions' ? (
        <section className="panel-light">
          <p className="status">{formCopy.compareHint}</p>
          {detail ? (
            <>
              <label htmlFor="lib-family">{formCopy.family}</label>
              <select id="lib-family" value={selectedId ?? ''} onChange={(event) => setSelectedId(event.target.value || null)}>
                {family.map((row) => (
                  <option key={String(row.id)} value={String(row.id)}>
                    {cellText(row.edition)} · {statusLabel(copy, String(row.status))}
                  </option>
                ))}
              </select>
              <PagedTable
                path={`/library/documents?reference=${encodeURIComponent(String(detail.reference ?? detail.code ?? ''))}`}
                token={token}
                reloadToken={reloadToken + epoch}
                columns={['code', 'edition', 'amendment', 'status']}
                locale={locale}
                onOpen={openDocument}
                selectedId={selectedId}
              />
              <label htmlFor="lib-other">{formCopy.compareWith}</label>
              <select id="lib-other" value={otherId} onChange={(event) => setOtherId(event.target.value)}>
                <option value="">{copy.empty}</option>
                {family
                  .filter((row) => String(row.id) !== selectedId)
                  .map((row) => (
                    <option key={String(row.id)} value={String(row.id)}>
                      {cellText(row.edition)}
                    </option>
                  ))}
              </select>
              {other && fileId ? (
                <div className="lib-compare">
                  <ComparePane locale={locale} token={token} id={String(detail.id)} title={`${detail.title} · ${detail.edition}`} />
                  <ComparePane locale={locale} token={token} id={String(other.id)} title={`${other.edition}`} />
                </div>
              ) : null}
            </>
          ) : (
            <p className="status">{formCopy.emptyReader}</p>
          )}
        </section>
      ) : null}

      {tab === 'bookmarks' ? (
        <section className="panel-light">
          <p className="status">{formCopy.bookmarksIntro}</p>
          <PagedTable
            path="/library/bookmarks"
            token={token}
            reloadToken={reloadToken + epoch}
            columns={['code', 'title', 'edition', 'page', 'note']}
            locale={locale}
            onOpen={(id, row) => {
              setPage(Number(row.page) || 1);
              openDocument(String(row.document_id ?? id));
            }}
            renderActions={(row) => (
              <button
                type="button"
                className="ghost btn-compact"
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
                  await api(`/library/bookmarks/${row.id}`, token, { method: 'DELETE' });
                  onNotice(copy.deleted);
                  setEpoch((n) => n + 1);
                }}
              >
                <BanIcon />
                {copy.softDelete}
              </button>
            )}
          />
        </section>
      ) : null}

      {tab === 'ai' ? (
        <div className="lib-reader">
          <section className="panel-light">
            <h2>{formCopy.aiTitle}</h2>
            <p className="status">{formCopy.aiBody}</p>
            <label htmlFor="lib-ai">{formCopy.aiAsk}</label>
            <textarea id="lib-ai" disabled placeholder={formCopy.aiAsk} />
            <button type="button" disabled>
              {formCopy.aiDisabled}
            </button>
          </section>
          <aside className="panel-light">
            <h3>{formCopy.aiEvidence}</h3>
            {detail ? (
              <>
                <strong>{cellText(detail.title)}</strong>
                <p>
                  {formCopy.edition}: {cellText(detail.edition)}
                </p>
                <button type="button" onClick={() => setTab('reader')}>
                  {formCopy.openReader}
                </button>
              </>
            ) : (
              <p className="status">{formCopy.emptyReader}</p>
            )}
          </aside>
        </div>
      ) : null}

      <Modal
        open={showForm}
        title={editingId ? copy.save : formCopy.register}
        closeLabel={copy.cancel}
        onClose={() => setShowForm(false)}
        dialogClassName="modal-dialog-wide"
      >
        <form className="stack ac-form" onSubmit={submitForm}>
          <p className="status">{formCopy.publishHint}</p>
          <fieldset className="ac-fieldset">
            <legend>{formCopy.identityGroup}</legend>
            <label htmlFor="lib-code">{formCopy.code}</label>
            <input id="lib-code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required disabled={Boolean(editingId)} />
            <label htmlFor="lib-title">{copy.columns.title}</label>
            <input id="lib-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
            <label htmlFor="lib-category">{formCopy.category}</label>
            <Autocomplete
              id="lib-category"
              allowCustom
              options={LIBRARY_CATEGORIES.map((value) => ({ value, label: categoryLabel(copy, value) }))}
              values={form.category ? [form.category] : []}
              placeholder={formCopy.category}
              emptyLabel={copy.empty}
              onChange={(values) => setForm({ ...form, category: values[0] ?? '' })}
            />
            <label htmlFor="lib-edition">{formCopy.edition}</label>
            <input id="lib-edition" value={form.edition} onChange={(event) => setForm({ ...form, edition: event.target.value })} required disabled={Boolean(editingId)} />
            <label htmlFor="lib-amendment">{formCopy.amendment}</label>
            <input id="lib-amendment" value={form.amendment} onChange={(event) => setForm({ ...form, amendment: event.target.value })} />
            <label htmlFor="lib-language">{formCopy.language}</label>
            <input id="lib-language" value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })} required />
            <label htmlFor="lib-reference">{formCopy.reference}</label>
            <input id="lib-reference" value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} />
            <p className="status">{formCopy.referenceHint}</p>
          </fieldset>
          <fieldset className="ac-fieldset">
            <legend>{formCopy.accessGroup}</legend>
            <label htmlFor="lib-pub">{formCopy.publisher}</label>
            <input id="lib-pub" value={form.publisher} onChange={(event) => setForm({ ...form, publisher: event.target.value })} />
            <label htmlFor="lib-src">{formCopy.source}</label>
            <input id="lib-src" value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} />
            <label htmlFor="lib-lic">{formCopy.license}</label>
            <textarea id="lib-lic" value={form.license} onChange={(event) => setForm({ ...form, license: event.target.value })} />
            <label htmlFor="lib-url">{formCopy.officialUrl}</label>
            <input id="lib-url" value={form.officialUrl} onChange={(event) => setForm({ ...form, officialUrl: event.target.value })} />
            <label htmlFor="lib-eff">{formCopy.effectiveOn}</label>
            <input id="lib-eff" type="date" value={form.effectiveOn} onChange={(event) => setForm({ ...form, effectiveOn: event.target.value })} />
            <label htmlFor="lib-exp">{formCopy.expiresOn}</label>
            <input id="lib-exp" type="date" value={form.expiresOn} onChange={(event) => setForm({ ...form, expiresOn: event.target.value })} />
            <label htmlFor="lib-aud">{formCopy.audience}</label>
            <select id="lib-aud" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })}>
              <option value="organization">{formCopy.audienceOrg}</option>
              <option value="administrators">{formCopy.audienceAdmin}</option>
            </select>
            <label className="ac-check">
              <input type="checkbox" checked={form.allowDownload} onChange={(event) => setForm({ ...form, allowDownload: event.target.checked })} />
              {formCopy.allowDownload}
            </label>
            <label className="ac-check">
              <input type="checkbox" checked={form.allowPrint} onChange={(event) => setForm({ ...form, allowPrint: event.target.checked })} />
              {formCopy.allowPrint}
            </label>
            <label className="ac-check">
              <input type="checkbox" checked={form.editionVerified} onChange={(event) => setForm({ ...form, editionVerified: event.target.checked })} />
              {formCopy.editionVerified}
            </label>
          </fieldset>
          <details className="ac-more">
            <summary>{formCopy.moreGroup}</summary>
            <label htmlFor="lib-country">{formCopy.country}</label>
            <input id="lib-country" value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} />
            <label htmlFor="lib-fleet">{formCopy.fleet}</label>
            <input id="lib-fleet" value={form.fleet} onChange={(event) => setForm({ ...form, fleet: event.target.value })} />
            <label htmlFor="lib-col">{formCopy.collection}</label>
            <input id="lib-col" value={form.collection} onChange={(event) => setForm({ ...form, collection: event.target.value })} />
            <label htmlFor="lib-resp">{formCopy.responsible}</label>
            <input id="lib-resp" value={form.responsible} onChange={(event) => setForm({ ...form, responsible: event.target.value })} />
            <label htmlFor="lib-notes">{formCopy.notes}</label>
            <textarea id="lib-notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </details>
          <label htmlFor="lib-file">{formCopy.file}</label>
          <FileField id="lib-file" file={file} locale={locale} onChange={setFile} />
          <label htmlFor="lib-chg">{formCopy.reason}</label>
          <input id="lib-chg" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setShowForm(false)}>
              {copy.cancel}
            </button>
            <button type="submit" disabled={!form.category}>
              {editingId ? copy.save : formCopy.register}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ComparePane({ locale, token, id, title }: { locale: Locale; token: string; id: string; title: string }) {
  const [fileId, setFileId] = useState<string | null>(null);
  useEffect(() => {
    api<Record<string, unknown>>(`/library/documents/${id}`, token)
      .then((row) => setFileId(String(row.file_id ?? '') || null))
      .catch(() => setFileId(null));
  }, [id, token]);
  return (
    <section className="lib-paper">
      <h3>{title}</h3>
      {fileId ? <PdfFrame fileId={fileId} token={token} locale={locale} /> : <p className="status">{t(locale).libraryForm.noFile}</p>}
    </section>
  );
}

function categoryLabel(copy: ReturnType<typeof t>, category: string) {
  const map: Record<string, string> = {
    icao: copy.libraryForm.catIcao,
    national: copy.libraryForm.catNational,
    aip: copy.libraryForm.catAip,
    operator: copy.libraryForm.catOperator,
    aircraft: copy.libraryForm.catAircraft,
    forms: copy.libraryForm.catForms,
    other: copy.libraryForm.catOther,
  };
  return map[category] || category;
}

function statusLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'current') return copy.libraryForm.statusCurrent;
  if (status === 'superseded') return copy.libraryForm.statusSuperseded;
  if (status === 'withdrawn') return copy.libraryForm.statusWithdrawn;
  if (status === 'under_review') return copy.libraryForm.statusUnderReview;
  if (status === 'approved') return copy.libraryForm.statusApproved;
  return copy.libraryForm.statusDraft;
}

function transitionLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'under_review') return copy.libraryForm.submitReview;
  if (status === 'approved') return copy.libraryForm.approve;
  if (status === 'current') return copy.libraryForm.publish;
  if (status === 'withdrawn') return copy.libraryForm.withdraw;
  return copy.libraryForm.backToDraft;
}
