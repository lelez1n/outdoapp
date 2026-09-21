import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";

type BrDateInputProps = {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  "aria-label"?: string;
};

function formatDateBR(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function parseDateBR(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length !== 8) return null;

  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  if (!day || !month || !year || month > 12 || day > 31) return null;

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) return null;

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatTyping(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function BrDateInput({
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: BrDateInputProps) {
  const [displayValue, setDisplayValue] = useState(() => formatDateBR(value));

  useEffect(() => {
    setDisplayValue(formatDateBR(value));
  }, [value]);

  return (
    <label className={`flex min-w-0 items-center gap-3 ${className ?? ""}`}>
      <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
      <input
        value={displayValue}
        onChange={(event) => {
          const nextDisplay = formatTyping(event.target.value);
          setDisplayValue(nextDisplay);
          const nextValue = parseDateBR(nextDisplay);
          if (nextValue) onChange(nextValue);
        }}
        onBlur={() => setDisplayValue(formatDateBR(value))}
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        autoComplete="off"
        aria-label={ariaLabel}
        className="min-w-0 flex-1 bg-transparent text-foreground outline-none"
      />
    </label>
  );
}