import { Locale } from '../i18n/catalog';
import { FileDrop } from './FileDrop';

export function FileField({
  id,
  accept = 'application/pdf,.pdf',
  file,
  onChange,
  locale,
}: {
  id: string;
  accept?: string;
  file: File | null;
  onChange: (file: File | null) => void;
  locale: Locale;
}) {
  return <FileDrop id={id} accept={accept} value={file} onChange={onChange} locale={locale} />;
}
