/**
 * Dev-only component gallery — only rendered in development.
 * Shows every shared component in one place for visual QA.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { KeyValueList } from '@/components/ui/key-value-list';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { FilterChips } from '@/components/ui/filter-chips';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { Money } from '@/components/domain/Money';
import { StockBar } from '@/components/domain/StockBar';
import { Countdown } from '@/components/domain/Countdown';
import { QuantityStepper } from '@/components/domain/QuantityStepper';
import { CardNumberInput } from '@/components/domain/CardNumberInput';
import { LifecycleStepper } from '@/components/domain/LifecycleStepper';
import { StatusTimeline, type TimelineEvent } from '@/components/domain/StatusTimeline';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-base font-semibold text-text mb-4 pb-2 border-b border-border">{title}</h2>
      <div className="flex flex-wrap gap-3 items-start">{children}</div>
    </section>
  );
}

type SampleRow = { id: string; name: string; status: string };
const TABLE_COLS: Column<SampleRow>[] = [
  { key: 'id', header: 'ID', cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
  { key: 'name', header: 'Name', cell: (r) => r.name },
  { key: 'status', header: 'Status', cell: (r) => <Badge>{r.status}</Badge> },
];
const TABLE_DATA: SampleRow[] = [
  { id: 'abc-1', name: 'Samsung TV', status: 'Live' },
  { id: 'abc-2', name: 'Sony Headphones', status: 'Ended' },
];

const TIMELINE_EVENTS: TimelineEvent[] = [
  { id: '1', label: 'Confirmed', timestamp: new Date().toISOString(), actor: 'System' },
  { id: '2', label: 'Payment pending', timestamp: new Date(Date.now() - 30_000).toISOString(), actor: 'You' },
  { id: '3', label: 'Held', timestamp: new Date(Date.now() - 60_000).toISOString(), actor: 'You' },
];

// Countdown demo targets are computed once at module load — computing them in
// the component body would call the impure Date.now() during render.
const TARGET_60S = new Date(Date.now() + 60_000).toISOString();
const TARGET_DONE = new Date(Date.now() - 1000).toISOString();

export function KitPage() {
  const [qty, setQty] = useState(1);
  const [card, setCard] = useState('');
  const [chip, setChip] = useState('all');
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-text">Component Kit</h1>
        <ThemeToggle />
      </div>

      {/* Buttons */}
      <Section title="Button">
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="link">Link</Button>
        <Button loading>Loading</Button>
        <Button disabled>Disabled</Button>
        <Button size="sm">Small</Button>
        <Button size="lg">Large</Button>
      </Section>

      {/* Inputs */}
      <Section title="Input / Label / Textarea / Select">
        <div className="flex flex-col gap-1.5 w-64">
          <Label htmlFor="email" required>Email</Label>
          <Input id="email" type="email" placeholder="user@example.com" />
        </div>
        <div className="flex flex-col gap-1.5 w-64">
          <Label htmlFor="email-err">Email (error)</Label>
          <Input id="email-err" type="email" placeholder="user@example.com" error />
          <p className="text-xs text-danger">This field is required.</p>
        </div>
        <div className="flex flex-col gap-1.5 w-64">
          <Label htmlFor="note">Note</Label>
          <Textarea id="note" placeholder="Enter a description..." />
        </div>
        <div className="flex flex-col gap-1.5 w-48">
          <Label htmlFor="role">Role</Label>
          <Select>
            <SelectTrigger id="role"><SelectValue placeholder="Select role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="manager">Manager</SelectItem>
              <SelectItem value="customer">Customer</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Section>

      {/* Badges */}
      <Section title="Badge">
        <Badge variant="neutral">Neutral</Badge>
        <Badge variant="accent">Accent</Badge>
        <Badge variant="success">Success</Badge>
        <Badge variant="warning">Warning</Badge>
        <Badge variant="danger">Danger</Badge>
        <Badge variant="muted">Muted</Badge>
        <Badge variant="success" dot>With dot</Badge>
        <Badge variant="success" dot pulse>Pulse</Badge>
      </Section>

      {/* Deal/Reservation status badges */}
      <Section title="Status Badges">
        {(['DRAFT', 'SCHEDULED', 'LIVE', 'SOLD_OUT', 'ENDED'] as const).map((s) => (
          <DealStatusBadge key={s} status={s} />
        ))}
        {(['HELD', 'PAYMENT_PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED'] as const).map((s) => (
          <ReservationStatusBadge key={s} status={s} />
        ))}
      </Section>

      {/* Alerts */}
      <Section title="Alert">
        <div className="flex flex-col gap-2 w-full">
          <Alert variant="info"><AlertTitle>Info</AlertTitle><AlertDescription>Something informational.</AlertDescription></Alert>
          <Alert variant="success"><AlertTitle>Success</AlertTitle><AlertDescription>Your payment was confirmed.</AlertDescription></Alert>
          <Alert variant="warning"><AlertTitle>Warning</AlertTitle><AlertDescription>This deal ends soon.</AlertDescription></Alert>
          <Alert variant="danger"><AlertTitle>Error</AlertTitle><AlertDescription>Payment was declined.</AlertDescription></Alert>
        </div>
      </Section>

      {/* Money */}
      <Section title="Money">
        <Money amount={39900} />
        <Money amount={24900} originalAmount={39900} />
        <Money amount={149900} originalAmount={199900} size="lg" />
      </Section>

      {/* StockBar */}
      <Section title="StockBar">
        <div className="w-48"><StockBar available={45} initial={50} /></div>
        <div className="w-48"><StockBar available={12} initial={50} /></div>
        <div className="w-48"><StockBar available={3} initial={50} /></div>
        <div className="w-48"><StockBar available={0} initial={50} /></div>
      </Section>

      {/* Countdown */}
      <Section title="Countdown">
        <div className="flex flex-col gap-3">
          <Countdown target={TARGET_60S} size="hero" />
          <Countdown target={TARGET_60S} size="title" />
          <Countdown target={TARGET_60S} size="inline" />
          <Countdown target={TARGET_DONE} doneLabel="Starting..." />
        </div>
      </Section>

      {/* QuantityStepper */}
      <Section title="QuantityStepper">
        <QuantityStepper value={qty} min={1} max={5} onChange={setQty} />
        <QuantityStepper value={1} min={1} max={1} onChange={() => {}} />
      </Section>

      {/* CardNumberInput */}
      <Section title="CardNumberInput">
        <div className="w-56">
          <CardNumberInput value={card} onChange={setCard} />
          {card && <p className="text-xs text-text-muted mt-1">Digits: {card}</p>}
        </div>
      </Section>

      {/* Skeleton */}
      <Section title="Skeleton">
        <div className="flex flex-col gap-2 w-64">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-20 w-full" />
        </div>
      </Section>

      {/* FilterChips */}
      <Section title="FilterChips">
        <FilterChips
          chips={[
            { value: 'all', label: 'All' },
            { value: 'live', label: 'Live', count: 3 },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'ended', label: 'Ended' },
          ]}
          value={chip}
          onChange={setChip}
        />
      </Section>

      {/* Tabs */}
      <Section title="Tabs">
        <Tabs defaultValue="tab1" className="w-80">
          <TabsList>
            <TabsTrigger value="tab1">Active</TabsTrigger>
            <TabsTrigger value="tab2">Confirmed</TabsTrigger>
            <TabsTrigger value="tab3">Expired</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1"><p className="text-sm text-text-muted">Active reservations</p></TabsContent>
          <TabsContent value="tab2"><p className="text-sm text-text-muted">Confirmed orders</p></TabsContent>
          <TabsContent value="tab3"><p className="text-sm text-text-muted">Expired holds</p></TabsContent>
        </Tabs>
      </Section>

      {/* Switch / Checkbox */}
      <Section title="Switch / Checkbox">
        <div className="flex items-center gap-2">
          <Switch id="sw" /><Label htmlFor="sw">My deals only</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="cb" /><Label htmlFor="cb">Auto-refresh</Label>
        </div>
      </Section>

      {/* Card */}
      <Section title="Card">
        <Card className="w-64">
          <CardHeader>
            <CardTitle>Samsung QLED TV</CardTitle>
            <CardDescription>65-inch 4K Smart TV</CardDescription>
          </CardHeader>
          <CardContent>
            <Money amount={99900} originalAmount={150000} />
          </CardContent>
          <CardFooter>
            <Button size="sm" className="w-full">View deal</Button>
          </CardFooter>
        </Card>
      </Section>

      {/* DataTable */}
      <Section title="DataTable">
        <div className="w-full">
          <DataTable
            columns={TABLE_COLS}
            data={TABLE_DATA}
            getRowKey={(r) => r.id}
          />
        </div>
      </Section>

      {/* DataTable empty */}
      <Section title="DataTable (empty)">
        <div className="w-full">
          <DataTable
            columns={TABLE_COLS}
            data={[]}
            getRowKey={(r) => r.id}
            emptyTitle="No deals yet"
            emptyDescription="Create a deal to get started."
          />
        </div>
      </Section>

      {/* DataTable loading */}
      <Section title="DataTable (loading)">
        <div className="w-full">
          <DataTable
            columns={TABLE_COLS}
            data={[]}
            getRowKey={(r) => r.id}
            loading
            skeletonRows={3}
          />
        </div>
      </Section>

      {/* EmptyState / ErrorState */}
      <Section title="EmptyState / ErrorState">
        <EmptyState title="No deals right now" description="Check back later." action={<Button size="sm" variant="secondary">Browse all</Button>} />
        <ErrorState error={new Error('Something exploded')} onRetry={() => alert('retry')} />
      </Section>

      {/* PageHeader */}
      <Section title="PageHeader">
        <div className="w-full">
          <PageHeader title="Staff Deals" description="Manage your deals." action={<Button size="sm">New deal</Button>} />
        </div>
      </Section>

      {/* KeyValueList */}
      <Section title="KeyValueList">
        <div className="w-64">
          <KeyValueList items={[
            { label: 'Status', value: <DealStatusBadge status="LIVE" /> },
            { label: 'Stock', value: '45 / 50' },
            { label: 'Hold duration', value: '15 minutes' },
          ]} />
        </div>
      </Section>

      {/* LifecycleStepper */}
      <Section title="LifecycleStepper">
        <div className="flex flex-col gap-4 w-full">
          {(['DRAFT', 'SCHEDULED', 'LIVE', 'SOLD_OUT', 'ENDED'] as const).map((s) => (
            <div key={s} className="flex items-center gap-4">
              <span className="text-xs text-text-muted w-20 shrink-0">{s}</span>
              <LifecycleStepper current={s} />
            </div>
          ))}
        </div>
      </Section>

      {/* StatusTimeline */}
      <Section title="StatusTimeline">
        <StatusTimeline events={TIMELINE_EVENTS} />
      </Section>

      {/* Separator */}
      <Section title="Separator">
        <div className="w-full"><Separator /></div>
      </Section>

      {/* ConfirmDialog */}
      <Section title="ConfirmDialog">
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>Open Confirm Dialog</Button>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="End this deal?"
          description="All held reservations will be released back to stock."
          confirmLabel="End deal"
          onConfirm={() => setConfirmOpen(false)}
        />
      </Section>
    </div>
  );
}
