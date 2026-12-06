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
              toast:
                'bg-surface border border-border text-text text-sm rounded-lg shadow-[var(--shadow-float)]',
              title: 'font-medium',
              description: 'text-text-muted',
              success: 'border-l-4 border-l-success',
              error: 'border-l-4 border-l-danger',
              warning: 'border-l-4 border-l-warning',
              info: 'border-l-4 border-l-accent',
            },
          }}
        />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export { Providers };
