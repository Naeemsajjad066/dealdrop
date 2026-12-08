/**
 * Deal form — used for both create (/staff/deals/new) and edit (/staff/deals/:id/edit).
 * Supports `layout="two-column"` (compact 2/3 + 1/3 with sticky bottom actions)
 * and `layout="stacked"` (legacy single-column layout).
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm, Controller, type FieldErrors, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ImageUpload } from '@/components/ui/image-upload';
import { cn } from '@/lib/cn';
import { dealFormSchema, type DealFormValues } from '../../schemas';
import { discountPercent, formatMoney } from '@/lib/money';
import type { Deal } from '../../api';

interface DealFormProps {
  /** Provide when editing an existing deal. */
  defaultValues?: Deal;
  loading?: boolean;
  onSubmit: (values: DealFormValues) => void;
  submitLabel?: string;
  layout?: 'stacked' | 'two-column';
  cancelHref?: string;
}

export function DealForm({
  defaultValues,
  loading,
  onSubmit,
  submitLabel = 'Save',
  layout = 'stacked',
  cancelHref = '/staff/deals',
}: DealFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    control,
    formState: { errors },
  } = useForm<DealFormValues>({
    resolver: zodResolver(dealFormSchema) as Resolver<DealFormValues>,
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
  const initialStock  = Number(watch('initialStock') ?? 0);
  const perLimit      = Number(watch('perCustomerLimit') ?? 0);
  const pct           = discountPercent(originalPrice, dealPrice);
  const savings       = originalPrice > dealPrice && dealPrice > 0 ? originalPrice - dealPrice : 0;
  const priceInvalidLive = dealPrice > 0 && originalPrice > 0 && dealPrice >= originalPrice;

  function onValid(values: DealFormValues) {
    onSubmit(values);
  }

  function onInvalid(fieldErrors: FieldErrors<DealFormValues>) {
    const order: (keyof DealFormValues)[] = [
      'title',
      'description',
      'imageUrl',
      'originalPrice',
      'dealPrice',
      'initialStock',
      'perCustomerLimit',
      'holdMinutes',
    ];
    const firstKey = order.find((k) => fieldErrors[k]);
    if (firstKey) {
      const el = document.getElementById(firstKey);
      el?.focus();
    }
  }

  if (layout === 'two-column') {
    return (
      <form
        onSubmit={handleSubmit(onValid, onInvalid)}
        noValidate
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-2">
          {/* 1. Basics (Main 2/3, order 1 on mobile) */}
          <section className="lg:col-start-1 lg:col-span-8 lg:row-start-1 order-1 rounded-xl border border-border bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.05)] p-4 sm:p-5 flex flex-col gap-4">
            <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Basics
            </h2>

            <Field id="title" label="Title" required error={errors.title?.message}>
              <Input
                id="title"
                className="h-10"
                error={!!errors.title}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? 'title-error' : undefined}
                {...register('title')}
              />
            </Field>

            <Field id="description" label="Description" required error={errors.description?.message}>
              <Textarea
                id="description"
                rows={4}
                error={!!errors.description}
                aria-invalid={!!errors.description}
                aria-describedby={errors.description ? 'description-error' : undefined}
                {...register('description')}
              />
            </Field>
          </section>

          {/* Side: Image (1/3, order 2 on mobile) */}
          <section className="lg:col-start-9 lg:col-span-4 lg:row-start-1 lg:row-span-3 order-2 rounded-xl border border-border bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.05)] p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Image
            </h2>

            <Field id="imageUrl" label="Deal image" required error={errors.imageUrl?.message}>
              <Controller
                name="imageUrl"
                control={control}
                render={({ field }) => (
                  <ImageUpload
                    id="imageUrl"
                    value={field.value}
                    onChange={field.onChange}
                    error={!!errors.imageUrl}
                    disabled={loading}
                    aria-describedby={errors.imageUrl ? 'imageUrl-error' : undefined}
                  />
                )}
              />
            </Field>
          </section>

          {/* 2. Pricing (Main 2/3, order 3 on mobile) */}
          <section className="lg:col-start-1 lg:col-span-8 lg:row-start-2 order-3 rounded-xl border border-border bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.05)] p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Pricing
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <Field
                id="originalPrice"
                label="Original price (PKR)"
                required
                error={errors.originalPrice?.message}
              >
                <Input
                  id="originalPrice"
                  type="number"
                  min={1}
                  className="h-10 tabular"
                  error={!!errors.originalPrice}
                  aria-invalid={!!errors.originalPrice}
                  aria-describedby={errors.originalPrice ? 'originalPrice-error' : undefined}
                  {...register('originalPrice')}
                />
              </Field>

              <Field
                id="dealPrice"
                label="Deal price (PKR)"
                required
                error={
                  errors.dealPrice?.message ??
                  (priceInvalidLive ? 'Deal price must be less than original price.' : undefined)
                }
              >
                <Input
                  id="dealPrice"
                  type="number"
                  min={1}
                  className="h-10 tabular"
                  error={!!errors.dealPrice || priceInvalidLive}
                  aria-invalid={!!errors.dealPrice || priceInvalidLive}
                  aria-describedby={
                    errors.dealPrice || priceInvalidLive ? 'dealPrice-error' : undefined
                  }
                  {...register('dealPrice')}
                />
              </Field>
            </div>

            {pct > 0 && savings > 0 && (
              <p className="text-xs font-medium text-success tabular">
                {pct}% off, save {formatMoney(savings)}
              </p>
            )}
          </section>

          {/* 3. Inventory (Main 2/3, order 4 on mobile) */}
          <section className="lg:col-start-1 lg:col-span-8 lg:row-start-3 order-4 rounded-xl border border-border bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.05)] p-4 sm:p-5 flex flex-col gap-3">
            <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Inventory
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <Field
                id="initialStock"
                label="Initial stock"
                required
                error={errors.initialStock?.message}
              >
                <Input
                  id="initialStock"
                  type="number"
                  min={1}
                  className="h-10 tabular"
                  error={!!errors.initialStock}
                  aria-invalid={!!errors.initialStock}
                  aria-describedby={errors.initialStock ? 'initialStock-error' : undefined}
                  {...register('initialStock')}
                />
              </Field>

              <Field
                id="perCustomerLimit"
                label="Per-customer limit"
                required
                error={errors.perCustomerLimit?.message}
              >
                <Input
                  id="perCustomerLimit"
                  type="number"
                  min={1}
                  className="h-10 tabular"
                  error={!!errors.perCustomerLimit}
                  aria-invalid={!!errors.perCustomerLimit}
                  aria-describedby={
                    errors.perCustomerLimit ? 'perCustomerLimit-error' : undefined
                  }
                  {...register('perCustomerLimit')}
                />
              </Field>

              <Field
                id="holdMinutes"
                label="Hold duration (minutes)"
                required
                error={errors.holdMinutes?.message}
              >
                <Input
                  id="holdMinutes"
                  type="number"
                  min={1}
                  className="h-10 tabular"
                  error={!!errors.holdMinutes}
                  aria-invalid={!!errors.holdMinutes}
                  aria-describedby={
                    [
                      'holdMinutes-helper',
                      errors.holdMinutes ? 'holdMinutes-error' : undefined,
                    ]
                      .filter(Boolean)
                      .join(' ')
                  }
                  {...register('holdMinutes')}
                />
              </Field>
            </div>

            <p id="holdMinutes-helper" className="text-xs text-text-muted">
              How long a customer has to complete payment after reserving.
            </p>

            {perLimit > 0 && initialStock > 0 && perLimit > initialStock && (
              <p className="text-xs text-warning">
                Per-customer limit ({perLimit}) exceeds initial stock ({initialStock}).
              </p>
            )}
          </section>
        </div>

        {/* Sticky bottom action bar */}
        <div className="sticky bottom-0 z-20 bg-bg/95 border-t border-border py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="max-w-[1120px] mx-auto flex items-center justify-end gap-3">
            <Link
              to={cancelHref}
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'md' }),
                loading && 'pointer-events-none opacity-50',
              )}
              aria-disabled={loading}
            >
              Cancel
            </Link>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={loading}
              disabled={loading}
            >
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  // Legacy stacked layout (preserved for EditForm)
  return (
    <form onSubmit={handleSubmit(onValid, onInvalid)} noValidate className="flex flex-col gap-8">
      {/* ── Basics ─────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Basics</h2>

        <Field id="title" label="Title" required error={errors.title?.message}>
          <Input id="title" error={!!errors.title} {...register('title')} />
        </Field>

        <Field id="description" label="Description" required error={errors.description?.message}>
          <Textarea id="description" rows={4} error={!!errors.description} {...register('description')} />
        </Field>

        <Field id="imageUrl" label="Image" required error={errors.imageUrl?.message}>
          <Controller
            name="imageUrl"
            control={control}
            render={({ field }) => (
              <ImageUpload
                id="imageUrl"
                value={field.value}
                onChange={field.onChange}
                error={!!errors.imageUrl}
                disabled={loading}
              />
            )}
          />
        </Field>
      </section>

      {/* ── Pricing ────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Pricing</h2>

        <div className="grid grid-cols-2 gap-4">
          <Field id="originalPrice" label="Original price (PKR)" required error={errors.originalPrice?.message}>
            <Input id="originalPrice" type="number" min={1} error={!!errors.originalPrice} {...register('originalPrice')} />
          </Field>

          <Field id="dealPrice" label="Deal price (PKR)" required error={errors.dealPrice?.message}>
            <Input id="dealPrice" type="number" min={1} error={!!errors.dealPrice} {...register('dealPrice')} />
          </Field>
        </div>

        {/* Live discount preview */}
        {pct > 0 && savings > 0 && (
          <p className="text-xs text-success font-medium tabular">
            {pct}% off, save {formatMoney(savings)}
          </p>
        )}
        {priceInvalidLive && (
          <p className="text-xs text-danger">Deal price must be less than original price.</p>
        )}
      </section>

      {/* ── Inventory ──────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text uppercase tracking-wide">Inventory</h2>

        <div className="grid grid-cols-2 gap-4">
          <Field id="initialStock" label="Initial stock" required error={errors.initialStock?.message}>
            <Input id="initialStock" type="number" min={1} error={!!errors.initialStock} {...register('initialStock')} />
          </Field>

          <Field id="perCustomerLimit" label="Per-customer limit" required error={errors.perCustomerLimit?.message}>
            <Input id="perCustomerLimit" type="number" min={1} error={!!errors.perCustomerLimit} {...register('perCustomerLimit')} />
          </Field>
        </div>

        {perLimit > 0 && initialStock > 0 && perLimit > initialStock && (
          <p className="text-xs text-warning">
            Per-customer limit ({perLimit}) exceeds initial stock ({initialStock}).
          </p>
        )}

        <Field id="holdMinutes" label="Hold duration (minutes)" required error={errors.holdMinutes?.message}>
          <Input id="holdMinutes" type="number" min={1} error={!!errors.holdMinutes} {...register('holdMinutes')} />
          <p className="text-xs text-text-muted mt-1">
            How long a customer has to complete payment after reserving.
          </p>
        </Field>
      </section>

      <Button type="submit" size="lg" loading={loading} disabled={loading} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({
  id,
  label,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
        {required && (
          <span className="text-danger ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
