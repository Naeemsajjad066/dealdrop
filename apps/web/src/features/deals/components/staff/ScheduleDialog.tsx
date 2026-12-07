/**
 * Schedule deal dialog — sets goLiveAt and endAt (DRAFT → SCHEDULED).
 * Shows inputs in local time; converts to ISO UTC before submitting.
 * modules.md 9.3 step 7 · requirements.md 7.8, 10
 */
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { scheduleSchema, type ScheduleFormValues } from '../../schemas';
import { useScheduleDealMutation } from '../../hooks';

interface ScheduleDialogProps {
  dealId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Returns a "YYYY-MM-DDTHH:mm" string in the browser's LOCAL timezone,
 * which is the format datetime-local inputs expect.
 * toISOString() gives UTC — using it directly causes the input to show a
 * time that is offset by the user's timezone.
 */
function localDatetimeValue(offsetMinutes = 3): string {
  const d = new Date(Date.now() + offsetMinutes * 60_000);
  // Pad a number to two digits
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

export function ScheduleDialog({ dealId, open, onOpenChange }: ScheduleDialogProps) {
  const { mutate: schedule, isPending, error } = useScheduleDealMutation(dealId, {
    onSuccess: () => {
      onOpenChange(false);
      reset();
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      goLiveAt: localDatetimeValue(3),
      endAt:    localDatetimeValue(63),
    },
  });

  const goLiveAt = watch('goLiveAt');

  function onSubmit(values: ScheduleFormValues) {
    // Browser datetime-local gives local time without timezone; convert to ISO UTC
    schedule({
      goLiveAt: new Date(values.goLiveAt).toISOString(),
      endAt:    new Date(values.endAt).toISOString(),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Schedule deal</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 py-2">
          {/* Go-live */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="goLiveAt" className="text-sm font-medium text-text">
              Go-live time (local)
            </label>
            <Input
              id="goLiveAt"
              type="datetime-local"
              error={!!errors.goLiveAt}
              {...register('goLiveAt')}
            />
            {errors.goLiveAt && (
              <p className="text-xs text-danger">{errors.goLiveAt.message}</p>
            )}
            {goLiveAt && (
              <p className="text-xs text-text-subtle">
                UTC: {new Date(goLiveAt).toUTCString()}
              </p>
            )}
          </div>

          {/* End time */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="endAt" className="text-sm font-medium text-text">
              End time (local)
            </label>
            <Input
              id="endAt"
              type="datetime-local"
              error={!!errors.endAt}
              {...register('endAt')}
            />
            {errors.endAt && (
              <p className="text-xs text-danger">{errors.endAt.message}</p>
            )}
          </div>

          {/* Server error */}
          {error && (
            <Alert variant="danger">
              <AlertDescription>{(error as Error).message}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              Schedule
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
