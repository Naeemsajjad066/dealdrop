import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from './queryClient';
import { useServerTime } from '@/hooks/useServerTime';
import { TooltipProvider } from '@/components/ui/tooltip';

function ServerTimeSync() {
  useServerTime();
  return null;
}

interface ProvidersProps {
  children: ReactNode;
}

function Providers({ children }: ProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <ServerTimeSync />
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            classNames: {
              toast: [
                'bg-surface border border-divider text-navy-900 text-sm',
                'rounded-[var(--radius-lg)]',
                'shadow-[var(--shadow-float)]',
              ].join(' '),
              title: 'font-semibold text-navy-700',
              description: 'text-ink-muted',
              success: 'border-l-4 border-l-success',
              error: 'border-l-4 border-l-danger',
              warning: 'border-l-4 border-l-warning',
              info: 'border-l-4 border-l-navy-700',
            },
          }}
        />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export { Providers };
