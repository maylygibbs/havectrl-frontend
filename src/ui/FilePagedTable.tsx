import { Locale, t } from '../i18n/catalog';
import { isPreviewableMime } from './file-preview';
import { BanIcon, DownloadIcon, PreviewIcon } from './icons';
import { PagedTable } from './PagedTable';
import { cellText } from './table';

export function FilePagedTable({
  module,
  entityId,
  purpose,
  unlinked = false,
  token,
  reloadToken = 0,
  locale,
  onDownload,
  onPreview,
  onDelete,
}: {
  module: 'aircraft' | 'crew' | 'library';
  entityId: string;
  purpose?: 'photo' | 'document' | 'attachment';
  unlinked?: boolean;
  token: string;
  reloadToken?: number;
  locale: Locale;
  onDownload: (id: string, name: string) => void;
  onPreview: (id: string, name: string, mime: string) => void;
  onDelete: (id: string) => void;
}) {
  const copy = t(locale);
  const purposeQuery = purpose ? `&purpose=${purpose}` : '';
  const unlinkedQuery = unlinked ? '&unlinked=1' : '';
  return (
    <PagedTable
      path={`/files?module=${module}&entityId=${encodeURIComponent(entityId)}${purposeQuery}${unlinkedQuery}`}
      token={token}
      reloadToken={reloadToken}
      columns={['original_name', 'mime_type']}
      locale={locale}
      renderActions={(row) => (
        <div className="actions">
          {isPreviewableMime(String(row.mime_type ?? '')) ? (
            <button
              type="button"
              className="ghost btn-compact"
              onClick={() => onPreview(String(row.id), String(row.original_name ?? 'file'), String(row.mime_type ?? ''))}
            >
              <PreviewIcon />
              {copy.files.preview}
            </button>
          ) : null}
          <button
            type="button"
            className="ghost btn-compact"
            onClick={() => onDownload(String(row.id), String(row.original_name ?? 'file'))}
          >
            <DownloadIcon />
            {copy.files.download}
          </button>
          <button type="button" className="ghost danger btn-compact" onClick={() => onDelete(String(row.id))}>
            <BanIcon />
            {copy.softDelete}
          </button>
        </div>
      )}
      renderCell={(column, row) => cellText(row[column])}
    />
  );
}
