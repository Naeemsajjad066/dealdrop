/**
 * Staff: Deal Form — /staff/deals/new and /staff/deals/:id/edit
 * requirements.md 7.8 · modules.md 9.3 step 5
 *
 * Create mode:  POST /deals → redirect to the new deal's detail page.
 * Edit mode:    PATCH /deals/:id (DRAFT only) → back to detail page.
 * Read-only:    if the deal is not DRAFT or the user lacks ownership, shows an
 *               explanation instead of the form.
 */
import { useNavigate, useParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DealForm } from '../components/staff/DealForm';
import { useDeal, useCreateDealMutation, useUpdateDealMutation } from '../hooks';
import { useSession } from '@/features/auth/session';
import { isUuid } from '@/lib/uuid';
import { getDealActions } from '@/lib/status';
import type { DealFormValues } from '../schemas';

export function DealFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  if (isEdit && !isUuid(id!)) {
    return <NotFoundInline />;
  }

  return isEdit ? <EditForm id={id!} /> : <CreateForm />;
}

// ─── Create ───────────────────────────────────────────────────────────────────

function CreateForm() {
  const navigate = useNavigate();
  const { mutate: create, isPending } = useCreateDealMutation({
    onSuccess: (newId) => navigate(`/staff/deals/${newId}`),
  });

  function handleSubmit(values: DealFormValues) {
    create({
      title:            values.title,
      description:      values.description,
      imageUrl:         values.imageUrl,
      originalPrice:    values.originalPrice,
      dealPrice:        values.dealPrice,
      initialStock:     values.initialStock,
      perCustomerLimit: values.perCustomerLimit,
      holdSeconds:      values.holdMinutes * 60,
    });
  }

  return (
    <div className="max-w-2xl flex flex-col gap-6">
      <PageHeader
        title="New deal"
        description="Fill in the details to create a draft deal."
        action={
          <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Cancel
          </Link>
        }
      />
      <DealForm onSubmit={handleSubmit} loading={isPending} submitLabel="Create deal" />
    </div>
  );
}

// ─── Edit ─────────────────────────────────────────────────────────────────────

function EditForm({ id }: { id: string }) {
  const navigate   = useNavigate();
  const { user }   = useSession();
  const { data, isLoading, isError, error, refetch } = useDeal(id);
  const deal       = data?.deal;

  const { mutate: update, isPending } = useUpdateDealMutation(id, {
    onSuccess: () => navigate(`/staff/deals/${id}`),
  });

  if (isLoading) return <FormSkeleton />;
  if (isError)   return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  if (!deal)     return <NotFoundInline />;

  // Check if user may edit this deal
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
        <Link to={`/staff/deals/${id}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Back to deal
        </Link>
      </div>
    );
  }

  function handleSubmit(values: DealFormValues) {
    update({
      title:            values.title,
      description:      values.description,
      imageUrl:         values.imageUrl,
      originalPrice:    values.originalPrice,
      dealPrice:        values.dealPrice,
      initialStock:     values.initialStock,
      perCustomerLimit: values.perCustomerLimit,
      holdSeconds:      values.holdMinutes * 60,
    });
  }

  return (
    <div className="max-w-2xl flex flex-col gap-6">
      <PageHeader
        title="Edit deal"
        description={deal.title}
        action={
          <Link to={`/staff/deals/${id}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Cancel
          </Link>
        }
      />
      <DealForm
        defaultValues={deal}
        onSubmit={handleSubmit}
        loading={isPending}
        submitLabel="Save changes"
      />
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

function NotFoundInline() {
  return (
    <div className="py-16 flex flex-col gap-3">
      <p className="text-sm font-medium text-text">Deal not found</p>
      <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        Back to deals
      </Link>
    </div>
  );
}
