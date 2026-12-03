import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CustomerPayments } from '@/components/buqshi/CustomerPayments';
import { setState } from '@/lib/store';
import { applyPayment, type State } from '@/lib/ledger';
const mocks = vi.hoisted(() => ({ review: vi.fn(), invalidate: vi.fn(), create: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/payments.functions', () => ({ reviewPaymentReceipt: mocks.review, createPaymentLink: mocks.create }));
vi.mock('@/lib/cloud', () => ({ queuePush: vi.fn(), flushShop: vi.fn().mockResolvedValue(undefined), acceptCloudVersion: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: () => ({ createSignedUrl: () => Promise.resolve({ data: { signedUrl: 'data:image/png;base64,AAAA' } }) }) } } }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: [{ id: '12345678-1234-4234-8234-123456789012', customer_id: 'a', amount: 5000, status: 'pending', image_path: 'test' }], refetch: vi.fn() }), useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
const customer = { id: 'a', name: 'زبون', balance: 12000, txns: [] };
const merchant = { name: 'تاجر', phone: '700000000', shop: 'بقالة', region: 'north' as const, sarRate: 140 };
const state: State = { merchant, customers: [customer], products: [], log: [], cashToday: 0, salesToday: 0, salesYesterday: 0 };
beforeEach(() => { vi.clearAllMocks(); setState(state); mocks.review.mockResolvedValue({ state: applyPayment(state,'a',5000,'2026-12-03T07:00:00Z',{ provider:'صرافة',reference:'123',currency:'YER',date:'',sender:'',recipient:'' }),version:'test' }); });
afterEach(cleanup);
describe('merchant receipt review', () => {
 it('deducts 5000 from 12000 only after verification and approval', async () => {
 render(<CustomerPayments customer={customer} merchant={merchant} />);
 fireEvent.change(screen.getByLabelText('الشبكة أو الصرافة'),{ target: { value: 'صرافة' } });
 fireEvent.change(screen.getByLabelText('رقم العملية'),{ target: { value:'123' } });
 fireEvent.click(screen.getByRole('button',{ name:'اعتماد السداد' })); expect(mocks.review).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox')); expect(JSON.parse(localStorage.getItem('buqshi-state-v1') ?? '{}').customers[0].balance).toBe(12000);
 fireEvent.click(screen.getByRole('button',{ name:'اعتماد السداد' })); await waitFor(() => expect(mocks.review).toHaveBeenCalledTimes(1));
 await waitFor(() => expect(JSON.parse(localStorage.getItem('buqshi-state-v1') ?? '{}').customers[0].balance).toBe(7000));
 });
 it('rejects without requiring verification or changing debt', async () => {
 mocks.review.mockResolvedValue({ state,version:'test' }); render(<CustomerPayments customer={customer} merchant={merchant} />);
 fireEvent.click(screen.getByRole('button',{ name:'رفض' }));await waitFor(() => expect(mocks.review).toHaveBeenCalledWith({data: expect.objectContaining({approve:false})}));
 expect(JSON.parse(localStorage.getItem('buqshi-state-v1') ?? '{}').customers[0].balance).toBe(12000);
 });
});
