import { type ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    // Full-height gypsum canvas, centered column
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-[400px] flex flex-col gap-8">

        {/* Wordmark — centered above the card */}
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        {/* Form card — surface lifts off canvas; shadow only here (floating layer) */}
        <div
          className="rounded-[var(--radius-lg)] border border-divider bg-surface px-8 py-8"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          {children}
        </div>

        {/* Subtle footer tagline */}
        <p className="text-center text-xs text-ink-muted">
          Limited-stock deals. No spam.
        </p>
      </div>
    </div>
  );
}
