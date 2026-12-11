/**
 * Adjust stock dialog — admin only.
 * Signed integer delta + reason; shows resulting stock preview; blocks below zero.
 * modules.md 9.3 step 9 · requirements.md 7.8, 10
 */
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { adjustStockSchema, type AdjustStockFormValues } from '../../schemas';
import { useAdjustStockMutation } from '../../hooks';
import type { Deal } from '../../api';

interface AdjustStockDialogProps {
  deal: Deal;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdjustStockDialog({ deal, open, onOpenChange }: AdjustStockDialogProps) {
  const { mutate: adjust, isPending, error } = useAdjustStockMutation(deal.id, {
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
  } = useForm<AdjustStockFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(adjustStockSchema) as any,
    defaultValues: { delta: 0, reason: '' },
  });

  const delta = watch('delta') ?? 0;
  const resulting = deal.availableStock + Number(delta);
  const wouldGoNegative = resulting < 0;

  function onSubmit(values: AdjustStockFormValues) {
    adjust({ delta: values.delta, reason: values.reason });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 py-2">
          {/* Delta */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="delta" className="text-sm font-medium text-text">
              Delta (positive adds, negative removes)
            </label>
            <Input
              id="delta"
              type="number"
              error={!!errors.delta || wouldGoNegative}
              {...register('delta')}
            />
            {errors.delta && (
              <p className="text-xs text-danger">{errors.delta.message}</p>
            )}
          </div>

          {/* Resulting stock preview */}
          <div className="rounded-md bg-surface-subtle px-3 py-2 text-sm flex justify-between">
            <span className="text-text-muted">Resulting stock</span>
            <span className={wouldGoNegative ? 'text-danger font-semibold tabular' : 'text-text font-semibold tabular'}>
              {isNaN(resulting) ? '—' : resulting}
              {wouldGoNegative && ' (below zero)'}
            </span>
          </div>

          {wouldGoNegative && (
            <Alert variant="danger">
              <AlertDescription>Stock cannot go below zero.</AlertDescription>
            </Alert>
          )}

          {/* Reason */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reason" className="text-sm font-medium text-text">
              Reason
            </label>
            <Textarea
              id="reason"
              rows={3}
              placeholder="Explain why you are adjusting stock..."
              error={!!errors.reason}
              {...register('reason')}
            />
            {errors.reason && (
              <p className="text-xs text-danger">{errors.reason.message}</p>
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
            <Button type="submit" loading={isPending} disabled={wouldGoNegative}>
              Apply
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
