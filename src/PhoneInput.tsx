import type { ChangeEvent } from 'react';

export function phoneDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  const hasCountryCode = /^\s*\+55/.test(value) || (/^\s*55/.test(value) && digits.length > 11);
  return (hasCountryCode ? digits.slice(2) : digits).slice(0, 11);
}

export function formatPhone(digits: string) {
  if (!digits) return '';
  if (digits.length === 1) return '(' + digits;
  const area = '(' + digits.slice(0, 2) + ')';
  const number = digits.slice(2);
  if (!number) return area;
  const mobile = number.length === 9 || number.startsWith('9');
  const prefix = mobile ? number.slice(0, 1) + (number.length > 1 ? ' ' : '') : '';
  const local = mobile ? number.slice(1) : number;
  return area + ' ' + prefix + local.slice(0, 4) + (local.length > 4 ? '-' + local.slice(4) : '');
}

export function isCompletePhone(value: string) {
  const digits = phoneDigits(value);
  return /^[1-9]\d{9,10}$/.test(digits) && (digits[2] !== '9' || digits.length === 11);
}

export function PhoneInput({ value, onChange, required, disabled }: {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const raw = input.value;
    const cursor = input.selectionStart ?? raw.length;
    let digits = phoneDigits(raw);
    let before = phoneDigits(raw.slice(0, cursor)).length;
    const inputType = (event.nativeEvent as InputEvent).inputType;
    if (digits === phoneDigits(value) && raw.length < value.length && inputType === 'deleteContentBackward' && before > 0) {
      digits = digits.slice(0, before - 1) + digits.slice(before);
      before--;
    }
    const formatted = formatPhone(digits);
    let caret = formatted.length;
    if (cursor < raw.length) {
      caret = 0;
      for (let remaining = before; remaining > 0 && caret < formatted.length; caret++) {
        if (/\d/.test(formatted[caret])) remaining--;
      }
    }
    input.value = formatted;
    input.setSelectionRange(caret, caret);
    onChange(formatted);
  }

  return <input type="tel" name="phone" inputMode="numeric" autoComplete="tel-national"
    className="phone-input" placeholder="(81) 9 9999-9999" required={required} disabled={disabled}
    pattern={'\\([1-9][0-9]\\) (?:[0-8][0-9]{3}|[0-9] [0-9]{4})-[0-9]{4}'}
    title="Informe o telefone com DDD, usando 10 ou 11 dígitos."
    value={value} onChange={change} />;
}
