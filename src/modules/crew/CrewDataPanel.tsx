import { DragEvent, useRef, useState } from 'react';
import { Locale, t } from '../../i18n/catalog';
import { FileDrop, acceptsFile } from '../../ui/FileDrop';
import { FilePagedTable } from '../../ui/FilePagedTable';
import { BanIcon, CheckIcon, DismissIcon, PencilIcon, PlusIcon, RenewIcon } from '../../ui/icons';
import { cellText } from '../../ui/table';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { sortCrewDocuments } from './crew-utils';

type DocRow = Record<string, unknown>;

type Props = {
  locale: Locale;
  detail: Record<string, unknown>;
  fileAccess?: boolean;
  canReview?: boolean;
  onEdit: () => void;
  onEditUniform?: () => void;
  onEditUser?: () => void;
  onDeactivate?: () => void;
  onAddDocument: (category: string) => void;
  onEditDocument: (row: DocRow) => void;
  onRenewDocument: (row: DocRow) => void;
  onDeleteDocument: (id: string) => void;
  onReviewDocument: (id: string, decision: 'accept' | 'reject') => void;
  token: string;
  reloadToken?: number;
  onUploadFile: (file: File) => void;
  onAttachDocumentFile: (documentId: string, file: File) => void;
  onUploadPhoto: (file: File) => void;
  onDownloadFile: (id: string, name: string) => void;
  onPreviewFile: (id: string, name: string, mime: string) => void;
  onDeleteFile: (id: string) => void;
};

export function CrewDataPanel({
  locale,
  detail,
  fileAccess = true,
  canReview = false,
  onEdit,
  onEditUniform,
  onEditUser,
  onDeactivate,
  onAddDocument,
  onEditDocument,
  onRenewDocument,
  onDeleteDocument,
  onReviewDocument,
  token,
  reloadToken = 0,
  onUploadFile,
  onAttachDocumentFile,
  onUploadPhoto,
  onDownloadFile,
  onPreviewFile,
  onDeleteFile,
}: Props) {
  const copy = t(locale);
  const name = String(detail.full_name ?? '—');
  const documents = sortCrewDocuments((detail.documents as DocRow[] | undefined) ?? []);
  const hasProfile = Boolean(filledCrewValue(detail.position) && filledCrewValue(detail.base) && filledCrewValue(detail.team));
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoOver, setPhotoOver] = useState(false);
  const photoId = String(detail.photo_id ?? '').trim() || null;
  const employmentStatus = String(detail.status ?? 'active') === 'inactive' ? copy.crew.statusInactive : copy.crew.statusActive;
  const team = teamLabel(copy, String(detail.team ?? ''));

  return (
    <div className="crew-ficha">
      <header className="crew-profile-header">
        <div
          className={photoOver ? 'crew-avatar-wrap is-over' : 'crew-avatar-wrap'}
          onDragEnter={(event) => {
            event.preventDefault();
            setPhotoOver(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setPhotoOver(true);
          }}
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
            setPhotoOver(false);
          }}
          onDrop={(event: DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            setPhotoOver(false);
            const file = event.dataTransfer.files?.[0];
            if (fileAccess && file && acceptsFile(file, 'image/jpeg,image/png,image/webp')) onUploadPhoto(file);
          }}
        >
          <PersonAvatar name={name} large photoId={photoId} token={token} />
          {fileAccess ? (
            <>
              <button
                type="button"
                className="crew-avatar-edit"
                aria-label={copy.crew.changePhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                <CameraIcon />
                <span className="users-tip">{copy.crew.changePhoto}</span>
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onUploadPhoto(file);
                  event.target.value = '';
                }}
              />
            </>
          ) : null}
        </div>
        <div>
          <h2>{name}</h2>
          <p>
            {cellText(detail.position)} · {cellText(detail.base)}
          </p>
          <small>
            {cellText(detail.employee_code)}
            {detail.email ? ` · ${cellText(detail.email)}` : ''}
          </small>
          <span className={`pill pill-${String(detail.status) === 'inactive' ? 'muted' : 'ok'}`}>{employmentStatus}</span>
        </div>
        <div className="actions crew-profile-actions">
          {onEditUser && String(detail.email ?? '').trim() ? (
            <button
              type="button"
              className="users-edit"
              aria-label={copy.settingsForm.editUser}
              onClick={onEditUser}
            >
              <PencilIcon />
              <span className="users-tip">{copy.settingsForm.editUser}</span>
            </button>
          ) : null}
          {onDeactivate ? (
            <button type="button" className="ghost danger btn-compact" onClick={onDeactivate}>
              <BanIcon />
              {copy.softDelete}
            </button>
          ) : null}
        </div>
      </header>

      <section className="crew-ficha-panel">
        <div className="crew-ficha-head">
          <div>
            <h3>{copy.crew.documentsAndRatings}</h3>
            <p>{fileAccess ? copy.crew.documentsHint : copy.crew.fileClosed}</p>
          </div>
          {fileAccess ? (
          <div className="crew-ficha-actions">
            <button type="button" className="btn-compact" onClick={() => onAddDocument('identity')}>
              <PlusIcon />
              {copy.crew.addDocument}
            </button>
          </div>
          ) : null}
        </div>
        {fileAccess && documents.length === 0 ? (
          <p className="status crew-section-empty">{copy.crew.emptyDocuments}</p>
        ) : null}
        {fileAccess && documents.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table crew-doc-table">
              <thead>
                <tr>
                  <th>{copy.crew.documentColumn}</th>
                  <th>{copy.crew.detailColumn}</th>
                  <th>{copy.crew.effectiveOn}</th>
                  <th>{copy.crew.documentExpires}</th>
                  <th>{copy.crew.validity}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {documents.map((row) => (
                  <DocumentRow
                    key={String(row.id)}
                    locale={locale}
                    row={row}
                    files={documentFiles(detail.files, String(row.id))}
                    canReview={canReview}
                    onEdit={onEditDocument}
                    onRenew={onRenewDocument}
                    onDelete={onDeleteDocument}
                    onReview={onReviewDocument}
                    onAttach={onAttachDocumentFile}
                    onPreview={onPreviewFile}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {fileAccess ? (
        <div className="crew-general-documents">
          <h4>{copy.crew.looseFiles}</h4>
          <p className="status">{copy.crew.looseFilesHint}</p>
          <FileDrop
            id={`crew-loose-${String(detail.id)}`}
            locale={locale}
            transient
            onChange={(file) => {
              if (file) onUploadFile(file);
            }}
          />
          <FilePagedTable
            module="crew"
            entityId={String(detail.id)}
            unlinked
            token={token}
            reloadToken={reloadToken}
            locale={locale}
            onDownload={onDownloadFile}
            onPreview={onPreviewFile}
            onDelete={onDeleteFile}
          />
        </div>
        ) : null}
      </section>

      <section className="crew-ficha-panel">
        <div className="crew-ficha-head">
          <div>
            <h3>{copy.crew.personalAndEmployment}</h3>
          </div>
          {fileAccess ? (
          <div className="crew-ficha-actions">
            <button type="button" className="ghost btn-compact" onClick={onEdit}>
              <PencilIcon />
              {hasProfile ? copy.crew.editFile : copy.crew.completeFile}
            </button>
          </div>
          ) : null}
        </div>
        <div className="crew-ficha-groups">
          <div className="crew-ficha-group">
            <h4>{copy.crew.personalGroup}</h4>
            <FieldGrid
              fields={[
                [copy.crew.fullName, detail.full_name],
                [copy.email, detail.email],
                [copy.crew.employeeCode, detail.employee_code],
                [copy.crew.status, employmentStatus],
              ]}
            />
          </div>
          <div className="crew-ficha-group">
            <h4>{copy.crew.employmentGroup}</h4>
            <FieldGrid
              fields={[
                [copy.crew.position, detail.position],
                [copy.crew.base, detail.base],
                [copy.crew.team, team],
                [copy.crew.accessRole, cellText(detail.access_role) === '—' ? copy.crew.notApplicableYet : detail.access_role],
              ]}
            />
            <p className="crew-ficha-note">{copy.crew.personalAndEmploymentHint} {copy.crew.rolesManagedInSettings}</p>
          </div>
          <div className="crew-ficha-group crew-ficha-group-uniform">
            <div className="crew-ficha-group-head">
              <h4>{copy.crew.editUniform}</h4>
              {fileAccess && onEditUniform ? (
                <button type="button" className="ghost btn-compact" onClick={onEditUniform}>
                  <PencilIcon />
                  {copy.crew.editUniform}
                </button>
              ) : null}
            </div>
            <FieldGrid
              columns={3}
              fields={[
                [copy.crew.shirt, detail.uniform_shirt],
                [copy.crew.pants, detail.uniform_pants],
                [copy.crew.shoes, detail.uniform_shoes],
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function documentFiles(files: unknown, documentId: string) {
  if (!Array.isArray(files)) return [];
  return files.filter((item) => {
    const row = item && typeof item === 'object' ? (item as DocRow) : {};
    return String(row.record_id ?? '') === documentId;
  }) as DocRow[];
}

function DocumentRow({
  locale,
  row,
  files,
  canReview = false,
  onEdit,
  onRenew,
  onDelete,
  onReview,
  onAttach,
  onPreview,
}: {
  locale: Locale;
  row: DocRow;
  files: DocRow[];
  canReview?: boolean;
  onEdit: (row: DocRow) => void;
  onRenew: (row: DocRow) => void;
  onDelete: (id: string) => void;
  onReview: (id: string, decision: 'accept' | 'reject') => void;
  onAttach: (documentId: string, file: File) => void;
  onPreview: (id: string, name: string, mime: string) => void;
}) {
  const copy = t(locale);
  const category = String(row.category ?? 'other');
  const current = files[0];
  const earlier = files.length > 1 ? files.length - 1 : 0;
  const endorsements = Array.isArray(row.endorsements)
    ? row.endorsements
        .map((item) => {
          const entry = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
          const model = String(entry.model ?? '').trim();
          const duty = String(entry.dutyRole ?? entry.duty_role ?? '').trim();
          return [model, duty].filter(Boolean).join(' · ');
        })
        .filter(Boolean)
    : [];
  const detailParts = [
    cellText(row.classification) !== '—' ? cellText(row.classification) : '',
    cellText(row.authority) !== '—' ? cellText(row.authority) : cellText(row.issuer) !== '—' ? cellText(row.issuer) : '',
  ].filter(Boolean);
  const expires = row.expires_on ? cellText(row.expires_on) : copy.crew.noExpiryRecorded;

  return (
    <tr>
      <td>
        <strong>{cellText(row.title) !== '—' ? cellText(row.title) : documentCategoryLabel(copy, category)}</strong>
        {row.document_number ? <small>{cellText(row.document_number)}</small> : null}
        <small>{documentCategoryLabel(copy, category)}</small>
        {current ? (
          <small>
            {copy.crew.currentPdf}:{' '}
            <button
              type="button"
              className="linkish"
              onClick={() => onPreview(String(current.id), String(current.original_name ?? 'file'), String(current.mime_type ?? ''))}
            >
              {cellText(current.original_name)}
            </button>
            {earlier ? ` · ${copy.crew.earlierPdfs.replace('{count}', String(earlier))}` : ''}
          </small>
        ) : (
          <FileDrop
            id={`crew-doc-file-${String(row.id)}`}
            accept="application/pdf,.pdf"
            locale={locale}
            compact
            transient
            onChange={(file) => {
              if (file) onAttach(String(row.id), file);
            }}
          />
        )}
      </td>
      <td>
        {detailParts.join(' · ') || (endorsements.length ? endorsements.join(', ') : '—')}
        {row.country ? <small>{cellText(row.country)}</small> : null}
        {endorsements.length && detailParts.length ? <small>{endorsements.join(', ')}</small> : null}
      </td>
      <td>{cellText(row.effective_on)}</td>
      <td>{expires}</td>
      <td>
        <ValidityBadge locale={locale} validity={String(row.validity ?? '')} />
        <small>{reviewLabel(copy, String(row.review_status ?? ''))}</small>
      </td>
      <td>
        <div className="actions crew-doc-actions">
          {canReview && String(row.review_status) === 'pending_review' ? (
            <>
              <button type="button" className="ghost btn-compact" onClick={() => onReview(String(row.id), 'accept')}>
                <CheckIcon />
                {copy.crew.accept}
              </button>
              <button type="button" className="ghost btn-compact" onClick={() => onReview(String(row.id), 'reject')}>
                <DismissIcon />
                {copy.crew.reject}
              </button>
            </>
          ) : null}
          <button type="button" className="ghost btn-compact" onClick={() => onEdit(row)}>
            <PencilIcon />
            {copy.aircraftForm.editDocument}
          </button>
          <button type="button" className="ghost btn-compact" onClick={() => onRenew(row)}>
            <RenewIcon />
            {copy.crew.renew}
          </button>
          <button type="button" className="ghost danger btn-compact" onClick={() => onDelete(String(row.id))}>
            <BanIcon />
            {copy.softDelete}
          </button>
        </div>
      </td>
    </tr>
  );
}

function ValidityBadge({ locale, validity }: { locale: Locale; validity: string }) {
  const copy = t(locale);
  const label =
    validity === 'valid'
      ? copy.crew.validityValid
      : validity === 'expiring_soon'
        ? copy.crew.validityExpiring
        : validity === 'expired'
          ? copy.crew.validityExpired
          : validity === 'not_yet_effective'
            ? copy.crew.validityFuture
            : validity === 'no_expiry'
              ? copy.crew.validityNoExpiry
              : copy.crew.validityRejected;
  return <span className={`crew-validity crew-validity-${validity || 'not_applicable'}`}>{label}</span>;
}

function FieldGrid({ fields, columns = 2 }: { fields: [string, unknown][]; columns?: 2 | 3 }) {
  return (
    <dl className={columns === 3 ? 'crew-field-grid cols-3' : 'crew-field-grid'}>
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{cellText(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function documentCategoryLabel(copy: ReturnType<typeof t>, category: string) {
  switch (category) {
    case 'identity':
      return copy.crew.sections.identity;
    case 'travel':
      return copy.crew.sections.travel;
    case 'license':
      return copy.crew.sections.licenses;
    case 'instructor':
      return copy.crew.sections.instructor;
    case 'language':
      return copy.crew.sections.language;
    case 'medical':
      return copy.crew.sections.medical;
    case 'training':
      return copy.crew.sections.training;
    case 'uniform':
      return copy.crew.sections.uniform;
    case 'other':
      return copy.crew.sections.otherDocs;
    default:
      return category;
  }
}

function reviewLabel(copy: ReturnType<typeof t>, status: string) {
  if (status === 'accepted') return copy.crew.reviewAccepted;
  if (status === 'pending_review') return copy.crew.reviewPending;
  if (status === 'rejected') return copy.crew.reviewRejected;
  if (status === 'superseded') return copy.crew.reviewSuperseded;
  return status.replaceAll('_', ' ') || '—';
}

function filledCrewValue(value: unknown) {
  const text = String(value ?? '').trim();
  return text !== '' && text !== '—' && text !== '-';
}

function teamLabel(copy: ReturnType<typeof t>, team: string) {
  if (team === 'operations') return copy.crew.teamOperations;
  if (team === 'maintenance') return copy.crew.teamMaintenance;
  if (team === 'cabin') return copy.crew.teamCabin;
  return team || '—';
}

function CameraIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
