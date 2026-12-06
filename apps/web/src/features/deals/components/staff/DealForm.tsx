/**
 * Deal form — used for both create (/staff/deals/new) and edit (/staff/deals/:id/edit).
 * Sections: Basics, Pricing, Inventory.
 * Edit mode is only available for DRAFT deals owned by the user (or admin).
 * modules.md 9.3 step 5 · requirements.md 7.8, 10
 */
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { dealFormSchema, type DealFormValues } from '../../schemas';
import { discountPercent } from '@/lib/money';
import type { Deal } from '../../api';

interface DealFormProps {
  /** Provide when editing an existing deal. */
  defaultValues?: Deal;
  loading?: boolean;
  onSubmit: (values: DealFormValues) => void;
  submitLabel?: string;
}

export function DealForm({ defaultValues, loading, onSubmit, submitLabel = 'Save' }: DealFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<DealFormValues>({
    resolver: zodResolver(dealFormSchema),
    defaultValues: defaultValues
      ? {
          title:            defaultValues.title,
          description:      defaultValues.description,
          imageUrl:         defaultValues.imageUrl,
          originalPrice:    defaultValues.originalPrice,
          dealPrice:        defaultValues.dealPrice,
          initialStock:     defaultValues.initialStock,
          perCustomerLimit: defaultValues.perCustomerLimit,
          holdMinutes:      Math.round(defaultValues.holdSeconds / 60),
        }
      : undefined,
  });

  // Sync when editing a deal that arrives from the server after initial render
  useEffect(() => {
    if (defaultValues) {
      reset({
        title:            defaultValues.title,
        description:      defaultValues.description,
        imageUrl:         defaultValues.imageUrl,
        originalPrice:    defaultValues.originalPrice,
        dealPrice:        defaultValues.dealPrice,
        initialStock:     defaultValues.initialStock,
        perCustomerLimit: defaultValues.perCustomerLimit,
        holdMinutes:      Math.round(defaultValues.holdSeconds / 60),
      });
    }
  }, [defaultValues?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const originalPrice = Number(watch('originalPrice') ?? 0);
  const dealPrice     = Number(watch('dealPrice') ?? 0);
  const imageUrl      = watch('imageUrl') ?? '';
  const initialStock  = Number(watch('initialStock') ?? 0);
  const perLimit      = Number(watch('perCustomerLimit') ?? 0);
  const pct           = discountPercent(originalPrice, dealPrice);

  function onValid(values: DealFormValues) {
    onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit(onValid)} noValidate className="flex flex-col gap-8">
      {/* ── Basics ─────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Basics</h2>

        <Field label="Title" error={errors.title?.message}>
          <Input id="title" error={!!errors.title} {...register('title')} />
        </Field>

        <Field label="Description" error={errors.description?.message}>
          <Textarea id="description" rows={4} error={!!errors.description} {...register('description')} />
        </Field>

        <Field label="Image URL" error={errors.imageUrl?.message}>
          <Input id="imageUrl" type="url" error={!!errors.imageUrl} {...register('imageUrl')} />
          {/* Image preview */}
          {imageUrl && !errors.imageUrl && (
            <img
              src={imageUrl}
              alt="Preview"
              className="mt-2 w-full max-w-xs aspect-[4/3] rounded-lg border border-border object-cover bg-surface-subtle"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              onLoad={(e)  => { (e.currentTarget as HTMLImageElement).style.display = 'block'; }}
            />
          )}
        </Field>
      </section>

      {/* ── Pricing ────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Pricing</h2>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Original price (PKR)" error={errors.originalPrice?.message}>
            <Input id="originalPrice" type="number" min={1} error={!!errors.originalPrice} {...register('originalPrice')} />
          </Field>

          <Field label="Deal price (PKR)" error={errors.dealPrice?.message}>
            <Input id="dealPrice" type="number" min={1} error={!!errors.dealPrice} {...register('dealPrice')} />
          </Field>
        </div>

        {/* Live discount preview */}
        {pct > 0 && (
          <p className="text-xs text-accent font-medium">-{pct}% discount</p>
        )}
        {dealPrice > 0 && originalPrice > 0 && dealPrice >= originalPrice && (
          <p className="text-xs text-danger">Deal price must be less than original price.</p>
        )}
      </section>

      {/* ── Inventory ──────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Inventory</h2>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Initial stock" error={errors.initialStock?.message}>
            <Input id="initialStock" type="number" min={1} error={!!errors.initialStock} {...register('initialStock')} />
          </Field>

          <Field label="Per-customer limit" error={errors.perCustomerLimit?.message}>
            <Input id="perCustomerLimit" type="number" min={1} error={!!errors.perCustomerLimit} {...register('perCustomerLimit')} />
          </Field>
        </div>

        {/* Warning when limit exceeds stock */}
        {perLimit > 0 && initialStock > 0 && perLimit > initialStock && (
          <p className="text-xs text-warning">
            Per-customer limit ({perLimit}) exceeds initial stock ({initialStock}).
          </p>
        )}

        <Field label="Hold duration (minutes)" error={errors.holdMinutes?.message}>
          <Input id="holdMinutes" type="number" min={1} error={!!errors.holdMinutes} {...register('holdMinutes')} />
          <p className="text-xs text-text-subtle mt-1">
            How long a customer has to complete payment after reserving.
          </p>
        </Field>
      </section>

      <Button type="submit" size="lg" loading={loading} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-text">{label}</label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
