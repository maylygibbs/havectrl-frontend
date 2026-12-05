import { DragEvent, useRef, useState } from 'react';
import { Locale, t } from '../i18n/catalog';
import { UploadIcon } from './icons';

export function acceptsFile(file: File, accept: string) {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token || (token === 'application/pdf' && name.endsWith('.pdf'));
  });
}

export function FileDrop({
  id,
  name,
  accept = '',
  value,
  onChange,
  locale,
  hint,
  compact = false,
  transient = false,
}: {
  id: string;
  name?: string;
  accept?: string;
  value?: File | null;
  onChange?: (file: File | null) => void;
  locale: Locale;
  hint?: string;
  compact?: boolean;
  transient?: boolean;
}) {
  const copy = t(locale).files;
  const inputRef = useRef<HTMLInputElement>(null);
  const [held, setHeld] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState(false);
  const shown = transient ? null : value !== undefined ? value : held;

  function assign(file: File | null) {
    const input = inputRef.current;
    if (input) {
      const transfer = new DataTransfer();
      if (file) transfer.items.add(file);
      input.files = transfer.files;
    }
    if (value === undefined) setHeld(file);
    onChange?.(file);
  }

  function take(file: File | null) {
    if (!file) {
      setRejected(false);
      assign(null);
      return;
    }
    if (!acceptsFile(file, accept)) {
      setRejected(true);
      return;
    }
    setRejected(false);
    if (transient) {
      onChange?.(file);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    assign(file);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files?.[0] ?? null);
  }

  return (
    <div
      className={over ? `file-drop is-over${compact ? ' file-drop-compact' : ''}` : `file-drop${compact ? ' file-drop-compact' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOver(false);
      }}
      onDrop={onDrop}
    >
      <label className="file-drop-target">
        <UploadIcon />
        <strong>{copy.dropHere}</strong>
        <small>{hint || copy.dropBrowse}</small>
        {hint ? <small>{copy.dropBrowse}</small> : null}
        <input
          ref={inputRef}
          id={id}
          name={name}
          className="sr-only"
          type="file"
          accept={accept || undefined}
          onChange={(event) => take(event.target.files?.[0] ?? null)}
        />
      </label>
      {shown ? (
        <p className="file-drop-chosen">
          <span title={shown.name}>{shown.name}</span>
          <button
            type="button"
            className="ghost btn-compact"
            onClick={() => {
              if (inputRef.current) inputRef.current.value = '';
              take(null);
            }}
          >
            {copy.dropRemove}
          </button>
        </p>
      ) : null}
      {rejected ? <p className="file-drop-error">{copy.dropInvalid}</p> : null}
    </div>
  );
}
