/**
 * Deal form — used for both create (/staff/deals/new) and edit (/staff/deals/:id/edit).
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm, type FieldErrors, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, buttonVariants } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes.constants';
import { cn } from '@/lib/cn';
import { discountPercent } from '@/lib/money';
import type { Deal } from '../../api';
import { dealFormSchema, type DealFormValues } from '../../schemas';
import {
  BasicsSection,
  type DealFormLayout,
  ImageSection,
  InventorySection,
  PricingSection,
} from './DealFormSections';

const FIELD_FOCUS_ORDER: (keyof DealFormValues)[] = [
  'title',
  'description',
  'imageUrl',
  'originalPrice',
  'dealPrice',
  'initialStock',
  'perCustomerLimit',
  'holdMinutes',
];

function toDealFormDefaults(deal: Deal): DealFormValues {
  return {
    title: deal.title,
    description: deal.description,
    imageUrl: deal.imageUrl,
    originalPrice: deal.originalPrice,
    dealPrice: deal.dealPrice,
    initialStock: deal.initialStock,
    perCustomerLimit: deal.perCustomerLimit,
    holdMinutes: Math.round(deal.holdSeconds / 60),
  };
}

interface DealFormProps {
  defaultValues?: Deal;
  loading?: boolean;
  onSubmit: (values: DealFormValues) => void;
  submitLabel?: string;
  layout?: DealFormLayout;
  cancelHref?: string;
}

export function DealForm({
  defaultValues,
  loading,
  onSubmit,
  submitLabel = 'Save',
  layout = 'stacked',
  cancelHref = ROUTES.STAFF_DEALS,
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
    defaultValues: defaultValues ? toDealFormDefaults(defaultValues) : undefined,
  });

  // Sync when editing a deal that arrives from the server after initial render
  useEffect(() => {
    if (defaultValues) {
      reset(toDealFormDefaults(defaultValues));
    }
  }, [defaultValues, reset]);

  const originalPrice = Number(watch('originalPrice') ?? 0);
  const dealPrice = Number(watch('dealPrice') ?? 0);
  const initialStock = Number(watch('initialStock') ?? 0);
  const perLimit = Number(watch('perCustomerLimit') ?? 0);
  const pct = discountPercent(originalPrice, dealPrice);
  const savings = originalPrice > dealPrice && dealPrice > 0 ? originalPrice - dealPrice : 0;
  const priceInvalidLive = dealPrice > 0 && originalPrice > 0 && dealPrice >= originalPrice;

  function onInvalid(fieldErrors: FieldErrors<DealFormValues>) {
    const firstKey = FIELD_FOCUS_ORDER.find((k) => fieldErrors[k]);
    if (firstKey) {
      document.getElementById(firstKey)?.focus();
    }
  }

  if (layout === 'two-column') {
    return (
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-2">
          <BasicsSection layout={layout} register={register} errors={errors} />
          <ImageSection layout={layout} control={control} errors={errors} loading={loading} />
          <PricingSection
            layout={layout}
            register={register}
            errors={errors}
            pct={pct}
            savings={savings}
            priceInvalidLive={priceInvalidLive}
          />
          <InventorySection
            layout={layout}
            register={register}
            errors={errors}
            initialStock={initialStock}
            perLimit={perLimit}
          />
        </div>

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
            <Button type="submit" variant="primary" size="md" loading={loading} disabled={loading}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <BasicsSection layout={layout} register={register} errors={errors} />
        <ImageSection layout={layout} control={control} errors={errors} loading={loading} />
      </section>
      <PricingSection
        layout={layout}
        register={register}
        errors={errors}
        pct={pct}
        savings={savings}
        priceInvalidLive={priceInvalidLive}
      />
      <InventorySection
        layout={layout}
        register={register}
        errors={errors}
        initialStock={initialStock}
        perLimit={perLimit}
      />
      <Button type="submit" size="lg" loading={loading} disabled={loading} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
