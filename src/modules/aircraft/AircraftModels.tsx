import { FormEvent, useEffect, useState } from 'react';
import { api } from '../../api';
import { Locale, t } from '../../i18n/catalog';
import { Modal } from '../../ui/Modal';
import { TablePager } from '../../ui/TablePager';
import { TableSearchBar } from '../../ui/TableSearchBar';
import { usePagedResource } from '../../ui/usePagedResource';
import { cellText } from '../../ui/table';

type ModelRow = Record<string, unknown>;

type Props = {
  locale: Locale;
  token: string;
  reloadToken?: number;
  canWrite?: boolean;
  onChanged?: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
  confirmRemove: (message: string) => Promise<boolean>;
};

type Draft = {
  code: string;
  manufacturer: string;
  typeDesignator: string;
  notes: string;
};

const emptyDraft = (): Draft => ({ code: '', manufacturer: '', typeDesignator: '', notes: '' });

export function AircraftModels({ locale, token, reloadToken = 0, canWrite = false, onChanged, onNotice, onError, confirmRemove }: Props) {
  const copy = t(locale);
  const [localReload, setLocalReload] = useState(0);
  const [opened, setOpened] = useState<ModelRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [createDraft, setCreateDraft] = useState<Draft>(emptyDraft());
  const list = usePagedResource<ModelRow>('/aircraft/models', token, reloadToken + localReload);

  useEffect(() => {
    if (list.loading) return;
    if (list.items.length === 0 && list.page > 1) {
      list.setPage(list.page - 1);
      return;
    }
    if (!opened && list.items[0]) setOpened(list.items[0]);
  }, [list.loading, list.items, list.page, list.setPage, opened]);

  function openModel(row: ModelRow) {
    setOpened(row);
    setDraft(draftFrom(row));
  }

  function refresh() {
    setLocalReload((value) => value + 1);
    onChanged?.();
  }

  function startCreate() {
    setCreateDraft(emptyDraft());
    setCreating(true);
  }

  function startEdit(row: ModelRow) {
    setOpened(row);
    setDraft(draftFrom(row));
    setEditing(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!opened) return;
    const id = String(opened.id);
    try {
      const saved = await api<ModelRow>(`/aircraft/models/${id}`, token, {
        method: 'PUT',
        body: JSON.stringify(bodyFrom(draft)),
      });
      setOpened(saved);
      setDraft(draftFrom(saved));
      setEditing(false);
      refresh();
      onNotice(copy.saved);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function submitCreate(event: FormEvent) {
    event.preventDefault();
    try {
      const saved = await api<ModelRow>('/aircraft/models', token, {
        method: 'POST',
        body: JSON.stringify(bodyFrom(createDraft)),
      });
      setCreating(false);
      setCreateDraft(emptyDraft());
      setOpened(saved);
      setDraft(draftFrom(saved));
      list.setPage(1);
      refresh();
      onNotice(copy.created);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function remove() {
    if (!opened) return;
    if (!(await confirmRemove(copy.aircraftForm.confirmRemoveModel))) return;
    try {
      await api(`/aircraft/models/${String(opened.id)}`, token, { method: 'DELETE' });
      setEditing(false);
      setOpened(null);
      setDraft(emptyDraft());
      refresh();
      onNotice(copy.aircraftForm.modelRemoved);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const active = opened;

  return (
    <div className="split-layout">
      <aside className="crew-directory panel-light">
        <header className="panel-head crew-directory-head">
          <h2>{copy.aircraftForm.models}</h2>
          {canWrite ? (
            <button type="button" className="crew-add-worker" aria-label={copy.aircraftForm.newModel} onClick={startCreate}>
              <PlusIcon />
              <span className="users-tip">{copy.aircraftForm.newModel}</span>
            </button>
          ) : null}
        </header>
        {list.total > 0 || list.q ? <TableSearchBar locale={locale} value={list.q} onChange={list.setQ} id="aircraft-model-search" /> : null}
        {list.loading && list.items.length === 0 ? (
          <p className="status">{copy.loading}</p>
        ) : list.total === 0 ? (
          <p className="status">{list.q ? copy.empty : copy.aircraftForm.emptyModels}</p>
        ) : (
          <>
            <ul className="crew-directory-list">
              {list.items.map((row) => {
                const id = String(row.id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={id === String(active?.id ?? '') ? 'crew-directory-item on' : 'crew-directory-item'}
                      onClick={() => openModel(row)}
                    >
                      <span className="crew-directory-body">
                        <span className="crew-directory-name">{cellText(row.code)}</span>
                        <span className="crew-directory-meta">
                          {cellText(row.manufacturer) || cellText(row.type_designator) || '—'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <TablePager locale={locale} page={list.page} pageSize={list.pageSize} total={list.total} onPage={list.setPage} />
          </>
        )}
      </aside>
      <div className="split-main">
        {active ? (
          <section className="crew-ficha panel-light">
            <header className="crew-ficha-head">
              <div>
                <h3>{cellText(active.code)}</h3>
                <p>{copy.aircraftForm.modelCatalog}</p>
              </div>
              {canWrite ? (
                <button type="button" className="ghost settings-icon-button" aria-label={copy.aircraftForm.editModel} onClick={() => startEdit(active)}>
                  <PencilIcon />
                  <span className="users-tip">{copy.aircraftForm.editModel}</span>
                </button>
              ) : null}
            </header>
            <dl className="ac-facts">
              <div>
                <dt>{copy.aircraftForm.modelCode}</dt>
                <dd>{cellText(active.code)}</dd>
              </div>
              <div>
                <dt>{copy.aircraftForm.manufacturer}</dt>
                <dd>{cellText(active.manufacturer)}</dd>
              </div>
              <div>
                <dt>{copy.aircraftForm.typeDesignator}</dt>
                <dd>{cellText(active.type_designator)}</dd>
              </div>
              <div className="is-wide">
                <dt>{copy.aircraftForm.notes}</dt>
                <dd>{cellText(active.notes)}</dd>
              </div>
            </dl>
          </section>
        ) : (
          <p className="status">{copy.aircraftForm.emptyModels}</p>
        )}
      </div>
      <Modal open={creating} title={copy.aircraftForm.newModel} closeLabel={copy.cancel} onClose={() => setCreating(false)}>
        <form className="stack" onSubmit={submitCreate}>
          <p className="status">{copy.aircraftForm.modelCatalog}</p>
          <label htmlFor="new-model-code">{copy.aircraftForm.modelCode}</label>
          <input
            id="new-model-code"
            value={createDraft.code}
            onChange={(event) => setCreateDraft({ ...createDraft, code: event.target.value })}
            required
          />
          <label htmlFor="new-model-manufacturer">{copy.aircraftForm.manufacturer}</label>
          <input
            id="new-model-manufacturer"
            value={createDraft.manufacturer}
            onChange={(event) => setCreateDraft({ ...createDraft, manufacturer: event.target.value })}
          />
          <label htmlFor="new-model-designator">{copy.aircraftForm.typeDesignator}</label>
          <input
            id="new-model-designator"
            value={createDraft.typeDesignator}
            maxLength={4}
            onChange={(event) => setCreateDraft({ ...createDraft, typeDesignator: event.target.value })}
          />
          <label htmlFor="new-model-notes">{copy.aircraftForm.notes}</label>
          <textarea
            id="new-model-notes"
            value={createDraft.notes}
            onChange={(event) => setCreateDraft({ ...createDraft, notes: event.target.value })}
          />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setCreating(false)}>
              {copy.cancel}
            </button>
            <button type="submit">{copy.save}</button>
          </div>
        </form>
      </Modal>
      <Modal open={editing} title={copy.aircraftForm.editModel} closeLabel={copy.cancel} onClose={() => setEditing(false)}>
        <form className="stack" onSubmit={submit}>
          <label htmlFor="model-code">{copy.aircraftForm.modelCode}</label>
          <input
            id="model-code"
            value={draft.code}
            onChange={(event) => setDraft({ ...draft, code: event.target.value })}
            required
          />
          <label htmlFor="model-manufacturer">{copy.aircraftForm.manufacturer}</label>
          <input
            id="model-manufacturer"
            value={draft.manufacturer}
            onChange={(event) => setDraft({ ...draft, manufacturer: event.target.value })}
          />
          <label htmlFor="model-designator">{copy.aircraftForm.typeDesignator}</label>
          <input
            id="model-designator"
            value={draft.typeDesignator}
            maxLength={4}
            onChange={(event) => setDraft({ ...draft, typeDesignator: event.target.value })}
          />
          <label htmlFor="model-notes">{copy.aircraftForm.notes}</label>
          <textarea
            id="model-notes"
            value={draft.notes}
            onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => setEditing(false)}>
              {copy.cancel}
            </button>
            <button type="button" className="ghost danger" onClick={() => void remove()}>
              {copy.aircraftForm.removeModel}
            </button>
            <button type="submit">{copy.save}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function bodyFrom(draft: Draft) {
  return {
    code: draft.code,
    manufacturer: draft.manufacturer || null,
    typeDesignator: draft.typeDesignator || null,
    notes: draft.notes || null,
  };
}

function draftFrom(row: ModelRow): Draft {
  return {
    code: String(row.code ?? ''),
    manufacturer: String(row.manufacturer ?? ''),
    typeDesignator: String(row.type_designator ?? ''),
    notes: String(row.notes ?? ''),
  };
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" />
    </svg>
  );
}
