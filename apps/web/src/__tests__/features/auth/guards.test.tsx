import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireAuth, RequireRole, PublicOnly } from '@/features/auth/guards';

// ─── Mock useSession ──────────────────────────────────────────────────────────
const mockSession = { user: null as unknown, status: 'unauthenticated' as string };

vi.mock('@/features/auth/session', () => ({
  useSession: () => mockSession,
}));

function setSession(
  user: unknown | null,
  status = user ? 'authenticated' : 'unauthenticated',
) {
  mockSession.user = user;
  mockSession.status = status;
}

const CUSTOMER = { id: '1', role: 'CUSTOMER', name: 'Alice', email: 'a@a.com', isActive: true, createdAt: '' };
const ADMIN    = { id: '2', role: 'ADMIN',    name: 'Bob',   email: 'b@b.com', isActive: true, createdAt: '' };
const MANAGER  = { id: '3', role: 'DEAL_MANAGER', name: 'Carol', email: 'c@c.com', isActive: true, createdAt: '' };

function renderInRouter(element: React.ReactNode, initialPath = '/protected') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/protected"   element={element} />
        <Route path="/login"       element={<div>Login page</div>} />
        <Route path="/forbidden"   element={<div>Forbidden page</div>} />
        <Route path="/"            element={<div>Home page</div>} />
        <Route path="/staff/deals" element={<div>Staff deals page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => setSession(null));

// ─── RequireAuth ──────────────────────────────────────────────────────────────
describe('RequireAuth', () => {
  it('redirects unauthenticated users to /login', () => {
    renderInRouter(
      <RequireAuth><div>Protected</div></RequireAuth>,
    );
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('renders children for authenticated users', () => {
    setSession(CUSTOMER);
    renderInRouter(
      <RequireAuth><div>Protected content</div></RequireAuth>,
    );
    expect(screen.getByText('Protected content')).toBeInTheDocument();
  });
});

// ─── RequireRole ──────────────────────────────────────────────────────────────
describe('RequireRole', () => {
  it('renders children when role matches', () => {
    setSession(ADMIN);
    renderInRouter(
      <RequireAuth><RequireRole roles={['ADMIN']}><div>Admin area</div></RequireRole></RequireAuth>,
    );
    expect(screen.getByText('Admin area')).toBeInTheDocument();
  });

  it('redirects to /forbidden when role does not match', () => {
    setSession(CUSTOMER);
    renderInRouter(
      <RequireAuth>
        <RequireRole roles={['ADMIN', 'DEAL_MANAGER']}>
          <div>Staff area</div>
        </RequireRole>
      </RequireAuth>,
    );
    expect(screen.getByText('Forbidden page')).toBeInTheDocument();
  });

  it('allows DEAL_MANAGER into staff routes', () => {
    setSession(MANAGER);
    renderInRouter(
      <RequireAuth>
        <RequireRole roles={['ADMIN', 'DEAL_MANAGER']}>
          <div>Staff content</div>
        </RequireRole>
      </RequireAuth>,
    );
    expect(screen.getByText('Staff content')).toBeInTheDocument();
  });
});

// ─── PublicOnly ───────────────────────────────────────────────────────────────
describe('PublicOnly', () => {
  it('renders children for unauthenticated users', () => {
    renderInRouter(<PublicOnly><div>Login form</div></PublicOnly>);
    expect(screen.getByText('Login form')).toBeInTheDocument();
  });

  it('redirects authenticated CUSTOMER to /', () => {
    setSession(CUSTOMER);
    renderInRouter(<PublicOnly><div>Login form</div></PublicOnly>);
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('redirects authenticated ADMIN to /staff/deals', () => {
    setSession(ADMIN);
    renderInRouter(<PublicOnly><div>Login form</div></PublicOnly>);
    expect(screen.getByText('Staff deals page')).toBeInTheDocument();
  });
});
