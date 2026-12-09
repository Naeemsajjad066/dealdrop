/**
 * Staff: Deal Form — /staff/deals/new and /staff/deals/:id/edit
 */
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { ROUTES, routeTo } from '@/constants/routes.constants';
import { useSession } from '@/features/auth/session';
import { getDealActions } from '@/lib/status';
import { isUuid } from '@/lib/uuid';
import { DealForm } from '../components/staff/DealForm';
import { useCreateDealMutation, useDeal, useUpdateDealMutation } from '../hooks';
import type { DealFormValues } from '../schemas';

function toDealPayload(values: DealFormValues) {
  return {
    title: values.title,
    description: values.description,
    imageUrl: values.imageUrl,
    originalPrice: values.originalPrice,
    dealPrice: values.dealPrice,
    initialStock: values.initialStock,
    perCustomerLimit: values.perCustomerLimit,
    holdSeconds: values.holdMinutes * 60,
  };
}

export function DealFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  if (isEdit && !isUuid(id!)) {
    return (
      <ResourceStateView
        title="Deal not found"
        description="The requested deal could not be found."
        actionLabel="Back to deals"
        actionTo={ROUTES.STAFF_DEALS}
      />
    );
  }

  return isEdit ? <EditForm id={id!} /> : <CreateForm />;
}

function CreateForm() {
  const navigate = useNavigate();
  const { mutate: create, isPending } = useCreateDealMutation({
    onSuccess: (newId) => navigate(routeTo.staffDealDetail(newId)),
  });

  return (
    <div className="max-w-[1120px] mx-auto w-full flex flex-col gap-4">
      <PageHeader
        title="New deal"
        description="Fill in the details to create a draft deal."
      />
      <DealForm
        onSubmit={(values) => create(toDealPayload(values))}
        loading={isPending}
        submitLabel="Create deal"
        layout="two-column"
        cancelHref={ROUTES.STAFF_DEALS}
      />
    </div>
  );
}

function EditForm({ id }: { id: string }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const { data, isLoading, isError, error, refetch } = useDeal(id);
  const deal = data?.deal;

  const { mutate: update, isPending } = useUpdateDealMutation(id, {
    onSuccess: () => navigate(routeTo.staffDealDetail(id)),
  });

  if (isLoading) return <FormSkeleton />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  if (!deal) {
    return (
      <ResourceStateView
        title="Deal not found"
        description="The requested deal could not be found."
        actionLabel="Back to deals"
        actionTo={ROUTES.STAFF_DEALS}
      />
    );
  }

  const actions = user
    ? getDealActions({ status: deal.status, ownerId: deal.ownerId }, { id: user.id, role: user.role })
    : new Set<string>();

  if (!actions.has('edit')) {
    return (
      <div className="max-w-2xl flex flex-col gap-4">
        <PageHeader title={deal.title} />
        <Alert variant="info">
          <AlertDescription>
            This deal cannot be edited.{' '}
            {deal.status !== 'DRAFT'
              ? `Deals can only be edited while in Draft status (current: ${deal.status}).`
              : 'You do not own this deal.'}
          </AlertDescription>
        </Alert>
        <Link to={routeTo.staffDealDetail(id)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Back to deal
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl flex flex-col gap-6">
      <PageHeader
        title="Edit deal"
        description={deal.title}
        action={
          <Link to={routeTo.staffDealDetail(id)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Cancel
          </Link>
        }
      />
      <DealForm
        defaultValues={deal}
        onSubmit={(values) => update(toDealPayload(values))}
        loading={isPending}
        submitLabel="Save changes"
      />
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="max-w-2xl flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-48" />
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}
