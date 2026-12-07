/**
 * Date range picker with presets and an explicit Apply button.
 *
 * Rules:
 *   - "To" cannot be in the future (capped at now on apply).
 *   - "From" must be before "To".
 *   - The parent query only refetches when the user clicks Apply or a preset.
 *
 * frontend-requirements.md 7.15
 */
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface DateRangePickerProps {
  /** Current applied ISO UTC "from" value. */
  from: string;
  /** Current applied ISO UTC "to" value. */
  to: string;
  /** Called only when Apply is clicked or a preset is selected. */
  onApply: (from: string, to: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Date → "YYYY-MM-DDTHH:mm" in browser local time (what datetime-local expects). */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

/** datetime-local string → ISO UTC string. */
function toISO(localValue: string): string {
  return new Date(localValue).toISOString();
}

/** ISO UTC string → datetime-local string. */
function fromISO(iso: string): string {
  return toLocalInput(new Date(iso));
}

// ─── Presets ──────────────────────────────────────────────────────────────────

const PRESETS = [
  {
    label: 'Last hour',
    getRange: () => ({ from: new Date(Date.now() - 3_600_000), to: new Date() }),
  },
  {
    label: 'Today',
    getRange: () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return { from: d, to: new Date() };
    },
  },
  {
    label: 'All time',
    getRange: () => ({ from: new Date(0), to: new Date() }),
  },
] as const;

// ─── Component ────────────────────────────────────────────────────────────────

export function DateRangePicker({ from, to, onApply }: DateRangePickerProps) {
  // Draft state — only committed on Apply
  const [draftFrom, setDraftFrom] = useState(fromISO(from));
  const [draftTo,   setDraftTo]   = useState(fromISO(to));
  const [error, setError]         = useState<string | null>(null);

  // Keep draft in sync when parent resets the range (e.g. deal loads)
  useEffect(() => { setDraftFrom(fromISO(from)); }, [from]);
  useEffect(() => { setDraftTo(fromISO(to)); },     [to]);

  function validate(f: string, t: string): string | null {
    const fromDate = new Date(f);
    const toDate   = new Date(t);
    const now      = new Date();

    if (isNaN(fromDate.getTime())) return 'From date is invalid.';
    if (isNaN(toDate.getTime()))   return 'To date is invalid.';
    if (toDate > now)              return 'To date cannot be in the future.';
    if (fromDate >= toDate)        return 'From date must be before To date.';
    return null;
  }

  function handleApply() {
    const err = validate(draftFrom, draftTo);
    if (err) { setError(err); return; }
    setError(null);
    onApply(toISO(draftFrom), toISO(draftTo));
  }

  function handlePreset(preset: typeof PRESETS[number]) {
    const r = preset.getRange();
    const f = fromISO(r.from.toISOString());
    const t = fromISO(r.to.toISOString());
    setDraftFrom(f);
    setDraftTo(t);
    setError(null);
    // Presets apply immediately — no need to click Apply
    onApply(r.from.toISOString(), r.to.toISOString());
  }

  // Cap "To" max at current local time so the browser picker blocks future values
  const nowLocal = toLocalInput(new Date());

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4 flex-wrap">
        {/* From */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-muted">From</label>
          <input
            type="datetime-local"
            value={draftFrom}
            max={nowLocal}
            onChange={(e) => { setDraftFrom(e.target.value); setError(null); }}
            className={cn(
              'h-9 rounded-md border bg-surface px-3 text-sm text-text',
              'focus:outline-2 focus:outline-accent focus:outline-offset-2',
              error ? 'border-danger' : 'border-border-strong',
            )}
          />
        </div>

        {/* To */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-muted">To</label>
          <input
            type="datetime-local"
            value={draftTo}
            max={nowLocal}
            onChange={(e) => { setDraftTo(e.target.value); setError(null); }}
            className={cn(
              'h-9 rounded-md border bg-surface px-3 text-sm text-text',
              'focus:outline-2 focus:outline-accent focus:outline-offset-2',
              error ? 'border-danger' : 'border-border-strong',
            )}
          />
        </div>

        {/* Apply */}
        <Button
          variant="primary"
          size="sm"
          className="h-9"
          onClick={handleApply}
        >
          Apply
        </Button>

        {/* Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          {PRESETS.map((p) => (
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

      {/* Validation error */}
      {error && (
        <p className="text-xs text-danger" role="alert">{error}</p>
      )}
    </div>
  );
}
