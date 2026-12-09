/**
 * Date range picker with presets and an explicit Apply button.
 */
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import {
  DATE_RANGE_PRESETS,
  type DateRangePreset,
  fromISO,
  toISO,
  toLocalInput,
  validateDateRange,
} from '../dateRangeUtils';

interface DateRangePickerProps {
  from?: string;
  to?: string;
  onApply: (from: string, to: string) => void;
  allowEmpty?: boolean;
}

interface DateTimeFieldProps {
  id: string;
  label: string;
  value: string;
  max: string;
  hasError: boolean;
  onChange: (value: string) => void;
}

function DateTimeField({ id, label, value, max, hasError, onChange }: DateTimeFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-text-muted">
        {label}
      </label>
      <input
        id={id}
        type="datetime-local"
        value={value}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-9 rounded-md border bg-surface px-3 text-sm text-text',
          'focus:outline-2 focus:outline-accent focus:outline-offset-2',
          hasError ? 'border-danger' : 'border-border-strong',
        )}
      />
    </div>
  );
}

export function DateRangePicker({
  from = '',
  to = '',
  onApply,
  allowEmpty = false,
}: DateRangePickerProps) {
  const fromId = useId();
  const toId = useId();
  const [draftFrom, setDraftFrom] = useState(fromISO(from));
  const [draftTo, setDraftTo] = useState(fromISO(to));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraftFrom(fromISO(from));
    setError(null);
  }, [from]);

  useEffect(() => {
    setDraftTo(fromISO(to));
    setError(null);
  }, [to]);

  function handleApply() {
    const err = validateDateRange(draftFrom, draftTo, allowEmpty);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    if (allowEmpty) {
      onApply(draftFrom ? toISO(draftFrom) : '', draftTo ? toISO(draftTo) : '');
    } else {
      onApply(toISO(draftFrom), toISO(draftTo));
    }
  }

  function handlePreset(preset: DateRangePreset) {
    if (allowEmpty && preset.label === 'All time') {
      setDraftFrom('');
      setDraftTo('');
      setError(null);
      onApply('', '');
      return;
    }
    const r = preset.getRange();
    setDraftFrom(fromISO(r.from.toISOString()));
    setDraftTo(fromISO(r.to.toISOString()));
    setError(null);
    onApply(r.from.toISOString(), r.to.toISOString());
  }

  const nowLocal = toLocalInput(new Date());

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4 flex-wrap">
        <DateTimeField
          id={fromId}
          label="From"
          value={draftFrom}
          max={nowLocal}
          hasError={Boolean(error)}
          onChange={(v) => {
            setDraftFrom(v);
            setError(null);
          }}
        />

        <DateTimeField
          id={toId}
          label="To"
          value={draftTo}
          max={nowLocal}
          hasError={Boolean(error)}
          onChange={(v) => {
            setDraftTo(v);
            setError(null);
          }}
        />

        <Button variant="primary" size="sm" className="h-9" onClick={handleApply}>
          Apply
        </Button>

        <div className="flex items-center gap-2 flex-wrap">
          {DATE_RANGE_PRESETS.map((p) => (
            <Button
              key={p.label}
              variant="secondary"
              size="sm"
              className="h-9 text-xs"
              onClick={() => handlePreset(p)}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
