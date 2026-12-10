import type { ReactNode } from 'react';
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from '@/lib/money';
import type { DealFormValues } from '../../schemas';

export type DealFormLayout = 'stacked' | 'two-column';

export function DealFormField({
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
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-navy-700">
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

interface SectionProps {
  layout: DealFormLayout;
  register: UseFormRegister<DealFormValues>;
  errors: FieldErrors<DealFormValues>;
}

const CARD_BASE =
  'rounded-[var(--radius-lg)] border border-divider bg-surface shadow-[var(--shadow-xs)] p-4 sm:p-5 flex flex-col';

function SectionHeading({ layout, children }: { layout: DealFormLayout; children: string }) {
  return (
    <h2
      className={
        layout === 'two-column'
          ? 'text-xs font-semibold text-ink-muted uppercase tracking-widest'
          : 'text-sm font-semibold text-navy-700 uppercase tracking-wide'
      }
    >
      {children}
    </h2>
  );
}

export function BasicsSection({ layout, register, errors }: SectionProps) {
  const isTwoCol = layout === 'two-column';
  return (
    <section
      className={
        isTwoCol
          ? `lg:col-start-1 lg:col-span-8 lg:row-start-1 order-1 ${CARD_BASE} gap-4`
          : 'flex flex-col gap-4'
      }
    >
      <SectionHeading layout={layout}>Basics</SectionHeading>

      <DealFormField id="title" label="Title" required error={errors.title?.message}>
        <Input
          id="title"
          className={isTwoCol ? 'h-10' : undefined}
          error={!!errors.title}
          aria-invalid={isTwoCol ? !!errors.title : undefined}
          aria-describedby={isTwoCol && errors.title ? 'title-error' : undefined}
          {...register('title')}
        />
      </DealFormField>

      <DealFormField id="description" label="Description" required error={errors.description?.message}>
        <Textarea
          id="description"
          rows={4}
          error={!!errors.description}
          aria-invalid={isTwoCol ? !!errors.description : undefined}
          aria-describedby={isTwoCol && errors.description ? 'description-error' : undefined}
          {...register('description')}
        />
      </DealFormField>
    </section>
  );
}

export function ImageSection({
  layout,
  control,
  errors,
  loading,
}: {
  layout: DealFormLayout;
  control: Control<DealFormValues>;
  errors: FieldErrors<DealFormValues>;
  loading?: boolean;
}) {
  const isTwoCol = layout === 'two-column';
  const field = (
    <DealFormField
      id="imageUrl"
      label={isTwoCol ? 'Deal image' : 'Image'}
      required
      error={errors.imageUrl?.message}
    >
      <Controller
        name="imageUrl"
        control={control}
        render={({ field: controllerField }) => (
          <ImageUpload
            id="imageUrl"
            value={controllerField.value}
            onChange={controllerField.onChange}
            error={!!errors.imageUrl}
            disabled={loading}
            aria-describedby={isTwoCol && errors.imageUrl ? 'imageUrl-error' : undefined}
          />
        )}
      />
    </DealFormField>
  );

  if (!isTwoCol) return field;

  return (
    <section
      className={`lg:col-start-9 lg:col-span-4 lg:row-start-1 lg:row-span-3 order-2 ${CARD_BASE} gap-3`}
    >
      <SectionHeading layout={layout}>Image</SectionHeading>
      {field}
    </section>
  );
}

export function PricingSection({
  layout,
  register,
  errors,
  pct,
  savings,
  priceInvalidLive,
}: SectionProps & {
  pct: number;
  savings: number;
  priceInvalidLive: boolean;
}) {
  const isTwoCol = layout === 'two-column';
  return (
    <section
      className={
        isTwoCol
          ? `lg:col-start-1 lg:col-span-8 lg:row-start-2 order-3 ${CARD_BASE} gap-3`
          : 'flex flex-col gap-4'
      }
    >
      <SectionHeading layout={layout}>Pricing</SectionHeading>

      <div className={isTwoCol ? 'grid grid-cols-1 sm:grid-cols-2 gap-4 items-start' : 'grid grid-cols-2 gap-4'}>
        <DealFormField
          id="originalPrice"
          label="Original price (PKR)"
          required
          error={errors.originalPrice?.message}
        >
          <Input
            id="originalPrice"
            type="number"
            min={1}
            className={isTwoCol ? 'h-10 tabular' : undefined}
            error={!!errors.originalPrice}
            aria-invalid={isTwoCol ? !!errors.originalPrice : undefined}
            aria-describedby={isTwoCol && errors.originalPrice ? 'originalPrice-error' : undefined}
            {...register('originalPrice')}
          />
        </DealFormField>

        <DealFormField
          id="dealPrice"
          label="Deal price (PKR)"
          required
          error={
            isTwoCol
              ? errors.dealPrice?.message ??
                (priceInvalidLive ? 'Deal price must be less than original price.' : undefined)
              : errors.dealPrice?.message
          }
        >
          <Input
            id="dealPrice"
            type="number"
            min={1}
            className={isTwoCol ? 'h-10 tabular' : undefined}
            error={isTwoCol ? !!errors.dealPrice || priceInvalidLive : !!errors.dealPrice}
            aria-invalid={isTwoCol ? !!errors.dealPrice || priceInvalidLive : undefined}
            aria-describedby={
              isTwoCol && (errors.dealPrice || priceInvalidLive) ? 'dealPrice-error' : undefined
            }
            {...register('dealPrice')}
          />
        </DealFormField>
      </div>

      {pct > 0 && savings > 0 && (
        <p className="text-xs font-medium text-success tabular">
          {pct}% off, save {formatMoney(savings)}
        </p>
      )}
      {!isTwoCol && priceInvalidLive && (
        <p className="text-xs text-danger">Deal price must be less than original price.</p>
      )}
    </section>
  );
}

export function InventorySection({
  layout,
  register,
  errors,
  initialStock,
  perLimit,
}: SectionProps & {
  initialStock: number;
  perLimit: number;
}) {
  const isTwoCol = layout === 'two-column';
  return (
    <section
      className={
        isTwoCol
          ? `lg:col-start-1 lg:col-span-8 lg:row-start-3 order-4 ${CARD_BASE} gap-3`
          : 'flex flex-col gap-4'
      }
    >
      <SectionHeading layout={layout}>Inventory</SectionHeading>

      <div className={isTwoCol ? 'grid grid-cols-1 sm:grid-cols-3 gap-4 items-start' : 'grid grid-cols-2 gap-4'}>
        <DealFormField id="initialStock" label="Initial stock" required error={errors.initialStock?.message}>
          <Input
            id="initialStock"
            type="number"
            min={1}
            className={isTwoCol ? 'h-10 tabular' : undefined}
            error={!!errors.initialStock}
            aria-invalid={isTwoCol ? !!errors.initialStock : undefined}
            aria-describedby={isTwoCol && errors.initialStock ? 'initialStock-error' : undefined}
            {...register('initialStock')}
          />
        </DealFormField>

        <DealFormField
          id="perCustomerLimit"
          label="Per-customer limit"
          required
          error={errors.perCustomerLimit?.message}
        >
          <Input
            id="perCustomerLimit"
            type="number"
            min={1}
            className={isTwoCol ? 'h-10 tabular' : undefined}
            error={!!errors.perCustomerLimit}
            aria-invalid={isTwoCol ? !!errors.perCustomerLimit : undefined}
            aria-describedby={isTwoCol && errors.perCustomerLimit ? 'perCustomerLimit-error' : undefined}
            {...register('perCustomerLimit')}
          />
        </DealFormField>

        {isTwoCol && (
          <DealFormField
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
                ['holdMinutes-helper', errors.holdMinutes ? 'holdMinutes-error' : undefined]
                  .filter(Boolean)
                  .join(' ')
              }
              {...register('holdMinutes')}
            />
          </DealFormField>
        )}
      </div>

      {isTwoCol && (
        <p id="holdMinutes-helper" className="text-xs text-ink-muted">
          How long a customer has to complete payment after reserving.
        </p>
      )}

      {perLimit > 0 && initialStock > 0 && perLimit > initialStock && (
        <p className="text-xs text-warning">
          Per-customer limit ({perLimit}) exceeds initial stock ({initialStock}).
        </p>
      )}

      {!isTwoCol && (
        <DealFormField
          id="holdMinutes"
          label="Hold duration (minutes)"
          required
          error={errors.holdMinutes?.message}
        >
          <Input id="holdMinutes" type="number" min={1} error={!!errors.holdMinutes} {...register('holdMinutes')} />
          <p className="text-xs text-ink-muted mt-1">
            How long a customer has to complete payment after reserving.
          </p>
        </DealFormField>
      )}
    </section>
  );
}
