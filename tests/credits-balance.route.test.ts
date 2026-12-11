import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));
vi.mock('@/lib/ensure-user-profile', () => ({ ensureUserProfile: vi.fn() }));

import { GET } from '@/app/api/credits/balance/route';
import { getAdminClient } from '@/lib/supabase-admin-client';
import { ensureUserProfile } from '@/lib/ensure-user-profile';

type Lookup = { data: { credits: number } | null; error: { code: string } | null };

// An admin client that verifies the token as `user-1` and answers the balance
// read with `lookups`, in order (the last one repeats).
function fakeAdmin(lookups: Lookup[]) {
  let call = 0;
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.maybeSingle = () => {
    const r = lookups[Math.min(call, lookups.length - 1)];
    call += 1;
    return Promise.resolve(r);
  };
  (getAdminClient as Mock).mockResolvedValue({
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: 'user-1', email: 'a@example.com' } }, error: null }),
    },
    from: () => q,
  });
}

function makeReq(headers: Record<string, string> = { authorization: 'Bearer tok' }) {
  return new NextRequest('http://localhost/api/credits/balance', { headers });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/credits/balance', () => {
  it('returns the balance without touching the profile when the row exists', async () => {
    fakeAdmin([{ data: { credits: 4 }, error: null }]);

    const res = await GET(makeReq());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ credits: 4, userId: 'user-1' });
    expect(ensureUserProfile).not.toHaveBeenCalled();
  });

  it('creates a missing profile and returns its balance, not an error', async () => {
    fakeAdmin([
      { data: null, error: null },
      { data: { credits: 1 }, error: null },
    ]);
    (ensureUserProfile as Mock).mockResolvedValue({ status: 'created', profile: {} });

    const res = await GET(makeReq());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ credits: 1, userId: 'user-1' });
    expect((ensureUserProfile as Mock).mock.calls[0][0]).toMatchObject({ id: 'user-1' });
  });

  it('returns 500 when the missing profile cannot be created', async () => {
    fakeAdmin([{ data: null, error: null }]);
    (ensureUserProfile as Mock).mockResolvedValue({ status: 'failed', reason: 'insert failed 23502' });

    const res = await GET(makeReq());

    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('23502');
  });

  it('returns 500, and creates nothing, when the read itself fails', async () => {
    fakeAdmin([{ data: null, error: { code: '57014' } }]);

    const res = await GET(makeReq());

    expect(res.status).toBe(500);
    expect(ensureUserProfile).not.toHaveBeenCalled();
  });

  it('returns 401 without a token', async () => {
    fakeAdmin([{ data: { credits: 4 }, error: null }]);

    const res = await GET(makeReq({}));

    expect(res.status).toBe(401);
  });
});
