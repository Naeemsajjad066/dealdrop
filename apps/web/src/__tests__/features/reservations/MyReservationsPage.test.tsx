import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MyReservationsPage } from '@/features/reservations/pages/MyReservationsPage';
import * as hooks from '@/features/reservations/hooks';

describe('MyReservationsPage', () => {
  it('switches to Active tab without crashing when active is empty', () => {
    vi.spyOn(hooks, 'useMyReservations').mockReturnValue({
      data: {
        reservations: [
          {
            id: '468fed04-1234-4567-89ab-cdef01234567',
            dealId: 'deal-1',
            userId: 'user-1',
            quantity: 1,
            unitPrice: 2000,
            status: 'CONFIRMED',
            expiresAt: '2026-12-07T11:00:00.000Z',
            createdAt: '2026-12-07T10:42:00.000Z',
            updatedAt: '2026-12-07T10:45:00.000Z',
            deal: {
              id: 'deal-1',
              ownerId: 'owner-1',
              title: 'Test Deal',
              description: 'Desc',
              imageUrl: '',
              originalPrice: 3000,
              dealPrice: 2000,
              initialStock: 10,
              availableStock: 5,
              perCustomerLimit: 2,
              holdSeconds: 300,
              status: 'LIVE',
              goLiveAt: null,
              endAt: null,
              createdAt: '2026-12-07T10:00:00.000Z',
              updatedAt: '2026-12-07T10:00:00.000Z',
            },
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof hooks.useMyReservations>);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <MyReservationsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const activeBtn = screen.getByRole('button', { name: /Active/i });
    fireEvent.click(activeBtn);
    expect(screen.getByText('No active reservations')).toBeInTheDocument();
  });
});
