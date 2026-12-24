export function CustomerNameInput({ value, onChange, disabled }: {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
}) {
  return <input name="name" autoComplete="name" required maxLength={90} value={value} disabled={disabled}
    onChange={(event) => {
      const input = event.currentTarget;
      const raw = input.value;
      const clean = raw.replace(/\p{N}/gu, '');
      if (raw !== clean) {
        const cursor = raw.slice(0, input.selectionStart ?? raw.length).replace(/\p{N}/gu, '').length;
        input.value = clean;
        input.setSelectionRange(cursor, cursor);
      }
      onChange?.(clean);
    }} />;
}
