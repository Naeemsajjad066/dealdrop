import { type ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px] flex flex-col gap-6">
        {/* Wordmark */}
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        {/* Form card */}
        <div className="rounded-xl border border-border bg-surface shadow-[var(--shadow-float)] px-8 py-8">
          {children}
        </div>
      </div>
    </div>
  );
}
