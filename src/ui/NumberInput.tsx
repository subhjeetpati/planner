import { useState, type ComponentProps } from 'react';

/** Reads "7.5" or "7,5". Null when it isn't a number this box can hold. */
export function readNumber(text: string, { min, max, whole }: { min: number; max: number; whole: boolean }): number | null {
  const typed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(typed)) return null;
  const value = Number(typed);
  return value < min || value > max || (whole && !Number.isInteger(value)) ? null : value;
}

interface Props extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'min' | 'max'> {
  value: number;
  min: number;
  max: number;
  whole: boolean;
  onChange: (value: number) => void;
}

/** Saves as soon as what is typed makes sense, and goes back to the last good number when left otherwise. */
export function NumberInput({ value, min, max, whole, onChange, ...props }: Props) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      {...props}
      inputMode={whole ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={text ?? String(value)}
      onChange={(event) => {
        setText(event.target.value);
        const next = readNumber(event.target.value, { min, max, whole });
        if (next !== null) onChange(next);
      }}
      onBlur={() => setText(null)}
    />
  );
}
