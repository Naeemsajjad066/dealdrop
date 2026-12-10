import type { MouseEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

interface CopyButtonProps {
  /** Text written to the clipboard when clicked. */
  value: string;
  /** Visible label inside the button (defaults to `value`). */
  label?: string;
  /** Accessible aria-label. */
  ariaLabel?: string;
  /** Optional tooltip title. */
  title?: string;
  /** Show "Copied" text next to the check icon. */
  showCopiedText?: boolean;
  /** Stop click event propagation (useful inside clickable table rows). */
  stopPropagation?: boolean;
  className?: string;
}

/**
 * Compact monospace copy-to-clipboard button with transient check feedback.
 */
export function CopyButton({
  value,
  label,
  ariaLabel,
  title,
  showCopiedText = false,
  stopPropagation = false,
  className,
}: CopyButtonProps) {
  const { copied, copy } = useCopyToClipboard();

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    if (stopPropagation) e.stopPropagation();
    void copy(value);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 h-8 min-w-[32px] px-2 -mx-2 rounded-[var(--radius-sm)] font-mono text-[13px] text-ink-body',
        'hover:text-text-strong hover:bg-navy-100 transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none',
        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] cursor-pointer',
        className,
      )}
      aria-label={ariaLabel ?? `Copy ${label ?? value}`}
      title={title ?? `Copy ${label ?? value}`}
    >
      <span>{label ?? value}</span>
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
          {showCopiedText && (
            <span className="font-sans text-xs text-success font-medium">Copied</span>
          )}
        </>
      ) : (
        <Copy className="h-3.5 w-3.5 opacity-60 shrink-0" aria-hidden="true" />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </button>
  );
}
