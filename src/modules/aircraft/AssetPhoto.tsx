import { DragEvent, useEffect, useRef, useState } from 'react';
import { fetchStoredFileBlob } from '../../api';
import { acceptsFile } from '../../ui/FileDrop';

type Props = {
  photoId?: string | null;
  token: string;
  large?: boolean;
  onChangePhoto?: (file: File) => void;
  changeLabel?: string;
};

export function AssetPhoto({ photoId, token, large, onChangePhoto, changeLabel }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageAccept = 'image/jpeg,image/png,image/webp';

  useEffect(() => {
    if (!photoId || !token) {
      setUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let stop = false;
    fetchStoredFileBlob(photoId, token)
      .then((stored) => {
        if (stop) {
          URL.revokeObjectURL(stored.url);
          return;
        }
        objectUrl = stored.url;
        setUrl(stored.url);
      })
      .catch(() => {
        if (!stop) setUrl(null);
      });
    return () => {
      stop = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId, token]);

  return (
    <div
      className={large ? (over ? 'crew-avatar-wrap is-over' : 'crew-avatar-wrap') : over ? 'is-over' : undefined}
      onDragEnter={(event) => {
        if (!onChangePhoto) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        if (!onChangePhoto) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOver(false);
      }}
      onDrop={(event: DragEvent<HTMLDivElement>) => {
        if (!onChangePhoto) return;
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file && acceptsFile(file, imageAccept)) onChangePhoto(file);
      }}
    >
      {url ? (
        <img className={large ? 'crew-avatar crew-avatar-lg' : 'crew-avatar'} src={url} alt="" />
      ) : (
        <span className={large ? 'ac-photo-placeholder ac-photo-placeholder-lg' : 'ac-asset-icon'} aria-hidden="true">
          <PlaneMark />
        </span>
      )}
      {onChangePhoto ? (
        <>
          <button
            type="button"
            className="crew-avatar-edit"
            aria-label={changeLabel}
            onClick={() => inputRef.current?.click()}
          >
            <CameraIcon />
            {changeLabel ? <span className="users-tip">{changeLabel}</span> : null}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onChangePhoto(file);
              event.target.value = '';
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function PlaneMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 16l9-4 4-9 2 6 7 2-7 2-2 7-4-9-9 4Z" />
    </svg>
  );
}
