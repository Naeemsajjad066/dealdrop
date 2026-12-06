/**
 * Click-to-fill demo account helper.
 * Only rendered when VITE_SHOW_TEST_CARDS === 'true'.
 */
interface DemoAccountsProps {
  onFill: (email: string, password: string) => void;
}

const ACCOUNTS = [
  { label: 'Admin', email: 'admin@dealdrop.com' },
  { label: 'Manager', email: 'manager@dealdrop.com' },
  { label: 'Customer', email: 'customer@dealdrop.com' },
];

const PASSWORD = 'password123';

export function DemoAccounts({ onFill }: DemoAccountsProps) {
  if (import.meta.env.VITE_SHOW_TEST_CARDS !== 'true') return null;

  return (
    <div className="mt-6 rounded-lg border border-dashed border-border p-4">
      <p className="text-xs font-medium text-text-muted mb-3">Demo accounts</p>
      <div className="flex flex-col gap-1.5">
        {ACCOUNTS.map(({ label, email }) => (
          <button
            key={email}
            type="button"
            onClick={() => onFill(email, PASSWORD)}
            className="flex items-center justify-between px-3 py-2 rounded-md text-sm bg-surface-subtle hover:bg-surface-inset transition-colors text-left"
          >
            <span className="font-medium text-text">{label}</span>
            <span className="text-text-muted font-mono text-xs">{email}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-text-subtle mt-2">Password: {PASSWORD}</p>
    </div>
  );
}
