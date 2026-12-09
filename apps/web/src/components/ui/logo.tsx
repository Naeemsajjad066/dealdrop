/**
 * DealDrop logo — icon mark + wordmark.
 *
 * The mark is a stylised "D" built from a rounded square with a circular
 * cutout at the bottom-right, evoking both the letterform and a price drop.
 * Uses CSS variables so it adapts to light and dark themes automatically.
 *
 * Usage:
 *   <Logo />                  — icon + wordmark (nav default)
 *   <Logo size="sm" />        — compact (20px mark)
 *   <Logo size="lg" />        — auth page (28px mark)
 *   <Logo markOnly />         — icon only (favicon, mobile)
 */
import { cn } from '@/lib/cn';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  markOnly?: boolean;
  /** Render wordmark in gypsum for dark/navy surfaces. */
  onDark?: boolean;
  className?: string;
}

export function Logo({ size = 'md', markOnly = false, onDark = false, className }: LogoProps) {
  const markSize = { sm: 20, md: 24, lg: 32 }[size];
  const textClass = {
    sm: 'text-sm font-semibold tracking-tight',
    md: 'text-[15px] font-semibold tracking-tight',
    lg: 'text-lg font-semibold tracking-tight',
  }[size];

  return (
    <span className={cn('inline-flex items-center gap-2 select-none', className)}>
      {/* Icon mark */}
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/*
          Mark construction:
          - Rounded square (rx=7) in Traffic Orange fills the base
          - Gypsum circular cutout bottom-right creates the "D" negative space
            and suggests a downward drop
          - Small filled circle (the "drop") sits inside the cutout
        */}
        {/* Base square — accent color */}
        <rect
          x="0" y="0"
          width="32" height="32"
          rx="7"
          fill="var(--accent)"
        />
        {/* Circular cutout — punched from bottom-right, creates D-shape */}
        <circle
          cx="26" cy="26"
          r="11"
          fill={onDark ? 'var(--on-navy)' : 'var(--bg)'}
        />
        {/* Drop dot — accent, inside the cutout, signals "drop" */}
        <circle
          cx="26" cy="26"
          r="4"
          fill="var(--accent)"
        />
        {/* Top-left inner highlight — gives the mark a subtle D-stem */}
        <rect
          x="7" y="7"
          width="4" height="18"
          rx="2"
          fill={onDark ? 'var(--on-navy)' : 'var(--bg)'}
          opacity="0.9"
        />
      </svg>

      {/* Wordmark */}
      {!markOnly && (
        <span className={cn('leading-none', onDark ? 'text-on-navy' : 'text-text-strong', textClass)}>
          DealDrop
        </span>
      )}
    </span>
  );
}
