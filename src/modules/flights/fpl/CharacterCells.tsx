import { useRef } from 'react';

export function CharacterCells({
  value,
  count,
  label,
  onChange,
  disabled = false,
}: {
  value: string;
  count: number;
  label: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const replace = (index: number, text: string) => {
    const cells = Array.from({ length: count }, (_, i) => value[i] || ' ');
    Array.from(text.toUpperCase())
      .slice(0, count - index)
      .forEach((char, i) => {
        cells[index + i] = char;
      });
    if (!text) cells[index] = ' ';
    onChange(cells.join('').trimEnd());
  };
  return (
    <div className="flight-character-cells" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${count},minmax(0,1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            inputs.current[i] = el;
          }}
          aria-label={`${label} ${i + 1}/${count}`}
          value={value[i]?.trim() || ''}
          disabled={disabled}
          maxLength={1}
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            replace(i, event.target.value);
            if (event.target.value) inputs.current[Math.min(count - 1, i + 1)]?.focus();
          }}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData('text').replace(/\s/g, '');
            replace(i, text);
            inputs.current[Math.min(count - 1, i + text.length)]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              inputs.current[Math.max(0, Math.min(count - 1, i + (event.key === 'ArrowLeft' ? -1 : 1)))]?.focus();
            }
            if (event.key === 'Backspace' && !value[i]?.trim() && i > 0) {
              event.preventDefault();
              replace(i - 1, '');
              inputs.current[i - 1]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}
