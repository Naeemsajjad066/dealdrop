import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type HTMLAttributes,
} from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

interface DialogScrollContextValue {
  scrollable: boolean;
  scrolled: boolean;
  setScrolled: (scrolled: boolean) => void;
}

const DialogScrollContext = createContext<DialogScrollContextValue>({
  scrollable: false,
  scrolled: false,
  setScrolled: () => {},
});

function DialogOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn(
        'fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px]',
        'animate-[scrim-enter_150ms_var(--ease-out)]',
        className,
      )}
      {...props}
    />
  );
}

interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  /** Enable sticky header/footer and an independently scrolling DialogBody. */
  scrollable?: boolean;
}

function DialogContent({
  className,
  children,
  scrollable = false,
  ...props
}: DialogContentProps) {
  const [scrolled, setScrolled] = useState(false);

  return (
    <DialogPortal>
      <DialogOverlay />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <DialogScrollContext.Provider value={{ scrollable, scrolled, setScrolled }}>
          <DialogPrimitive.Content
            className={cn(
              'pointer-events-auto relative w-full max-w-[580px] max-h-[calc(100vh-48px)]',
              'flex flex-col overflow-hidden',
              'bg-surface border border-divider rounded-[12px]',
              'shadow-[var(--shadow-dialog)]',
              'animate-[dialog-enter_200ms_var(--ease-out)]',
              !scrollable && 'p-6',
              className,
            )}
            {...props}
          >
            {children}
            <DialogPrimitive.Close
              aria-label="Close"
              className={cn(
                'absolute right-4 top-4 z-20 inline-flex items-center justify-center w-9 h-9',
                'rounded-[var(--radius-md)] text-ink-muted cursor-pointer',
                'hover:bg-navy-100 hover:text-navy-900',
                'transition-colors duration-[var(--duration-fast)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              )}
            >
              <X className="h-5 w-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogScrollContext.Provider>
      </div>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { scrollable, scrolled } = useContext(DialogScrollContext);

  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 pr-12',
        scrollable
          ? cn(
              'sticky top-0 z-10 shrink-0 bg-surface px-7 pt-6 pb-4 transition-colors duration-[var(--duration-fast)]',
              scrolled ? 'border-b border-divider' : 'border-b border-transparent',
            )
          : 'mb-4',
        className,
      )}
      {...props}
    />
  );
}

function DialogBody({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { setScrolled } = useContext(DialogScrollContext);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScrolled(el.scrollTop > 2);
    setHasMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  }, [setScrolled]);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateScrollState());
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [updateScrollState]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className={cn('dialog-scroll flex-1 overflow-y-auto px-7 py-6 pb-6', className)}
        {...props}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-6',
          'bg-gradient-to-b from-transparent to-surface',
          'transition-opacity duration-[var(--duration-fast)]',
          hasMoreBelow ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}

function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { scrollable } = useContext(DialogScrollContext);

  return (
    <div
      className={cn(
        'flex justify-end gap-2',
        scrollable ? 'shrink-0 bg-surface border-t border-divider px-7 py-4' : 'mt-6',
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn('text-[20px] font-semibold text-[var(--dialog-title)] leading-snug', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn('text-sm text-ink-muted', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
