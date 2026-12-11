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

let insertedUser: Record<string, unknown> | undefined;

// A users table with no row for this account yet, i.e. a first Google sign-in.
function fakeAdminWithNoExistingUser() {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.single = () => Promise.resolve({ data: null, error: { code: 'PGRST116' } });
  q.insert = (row: Record<string, unknown>) => {
    insertedUser = row;
    return Promise.resolve({ error: null });
  };
  return { from: () => q };
}

function makeReq() {
  return new NextRequest('http://localhost/api/auth/google-callback', {
    method: 'POST',
    headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  insertedUser = undefined;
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
  (getAdminClient as Mock).mockResolvedValue(fakeAdminWithNoExistingUser());
});

describe('POST /api/auth/google-callback — new account', () => {
  it('grants the free first review, like an email sign-up', async () => {
    const res = await POST(makeReq());
    expect(res.status).toBe(200);
    expect(FREE_SIGNUP_CREDITS).toBeGreaterThan(0);
    expect(insertedUser?.credits).toBe(FREE_SIGNUP_CREDITS);
    expect(insertedUser?.email).toBe('student@example.com');
  });
});
