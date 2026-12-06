import { type ReactNode } from 'react';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-[380px] mb-16">
        <div className="mb-8 text-center">
          <span className="text-2xl font-semibold text-text tracking-tight">DealDrop</span>
        </div>
        {children}
      </div>
    </div>
  );
}
