import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));
vi.mock('@/services/viralLoopsService', () => ({
  ViralLoopsService: { registerParticipant: vi.fn() },
}));

import { POST } from '@/app/api/auth/google-callback/route';
import { createClient } from '@supabase/supabase-js';
import { getAdminClient } from '@/lib/supabase-admin-client';
import { FREE_SIGNUP_CREDITS } from '@/config/products';
import { ViralLoopsService } from '@/services/viralLoopsService';

let insertedUser: Record<string, unknown> | undefined;

let updatedUser: Record<string, unknown> | undefined;

// A users table holding `existing` for this account (null = first Google sign-in).
function fakeAdmin(existing: Record<string, unknown> | null) {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.maybeSingle = () => Promise.resolve({ data: existing, error: null });
  q.insert = (row: Record<string, unknown>) => {
    insertedUser = row;
    return Promise.resolve({ error: null });
  };
  q.update = (row: Record<string, unknown>) => {
    updatedUser = row;
    return q;
  };
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
  return { from: () => q };
}

function makeReq(body: Record<string, unknown> = {}) {
  return new NextRequest('http://localhost/api/auth/google-callback', {
    method: 'POST',
    headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  insertedUser = undefined;
  updatedUser = undefined;
  (createClient as Mock).mockReturnValue({
    auth: {
      getUser: () =>
        Promise.resolve({
          data: {
            user: {
              id: 'user-1',
              email: 'Student@Example.com',
              user_metadata: { given_name: 'Sam', family_name: 'Lee' },
            },
          },
          error: null,
        }),
    },
  });
  (getAdminClient as Mock).mockResolvedValue(fakeAdmin(null));
});

describe('POST /api/auth/google-callback — new account', () => {
  it('grants the free first review, like an email sign-up', async () => {
    const res = await POST(makeReq());
    expect(res.status).toBe(200);
    expect(FREE_SIGNUP_CREDITS).toBeGreaterThan(0);
    expect(insertedUser?.credits).toBe(FREE_SIGNUP_CREDITS);
    expect(insertedUser?.email).toBe('student@example.com');
  });

  it('reports a new user and registers them for referrals', async () => {
    const res = await POST(makeReq({ referralCode: 'abc123' }));
    const body = await res.json();

    expect(body).toMatchObject({ success: true, newUser: true, shouldClearReferralCode: true });
    expect(insertedUser?.referral_code_used).toBe('abc123');
    expect(ViralLoopsService.registerParticipant).toHaveBeenCalledWith({
      email: 'Student@Example.com',
      firstname: 'Sam',
      lastname: 'Lee',
      referralCode: 'abc123',
    });
  });

  it('still succeeds when the referral service is down', async () => {
    (ViralLoopsService.registerParticipant as Mock).mockRejectedValue(new Error('down'));

    const res = await POST(makeReq({ referralCode: 'abc123' }));

    expect(res.status).toBe(200);
    expect((await res.json()).shouldClearReferralCode).toBe(true);
  });
});

describe('POST /api/auth/google-callback — returning account', () => {
  const existing = { first_name: 'Sam', last_name: 'Lee', email: 'student@example.com', referral_code_used: null };

  it('creates nothing and grants nothing', async () => {
    (getAdminClient as Mock).mockResolvedValue(fakeAdmin(existing));

    const res = await POST(makeReq());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, newUser: false, shouldClearReferralCode: false });
    expect(insertedUser).toBeUndefined();
    expect(updatedUser).toBeUndefined();
    expect(ViralLoopsService.registerParticipant).not.toHaveBeenCalled();
  });

  it('records a referral code the account did not have yet', async () => {
    (getAdminClient as Mock).mockResolvedValue(fakeAdmin(existing));

    const res = await POST(makeReq({ referralCode: 'abc123' }));

    expect((await res.json()).shouldClearReferralCode).toBe(true);
    expect(updatedUser).toEqual({ referral_code_used: 'abc123' });
    expect(insertedUser).toBeUndefined();
  });

  it('does not overwrite a referral code already on the account', async () => {
    (getAdminClient as Mock).mockResolvedValue(fakeAdmin({ ...existing, referral_code_used: 'first' }));

    const res = await POST(makeReq({ referralCode: 'second' }));

    expect((await res.json()).shouldClearReferralCode).toBe(true);
    expect(updatedUser).toBeUndefined();
  });
});
