import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';

vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));

import { ensureUserProfile, namesFromAuthUser } from '@/lib/ensure-user-profile';
import { getAdminClient } from '@/lib/supabase-admin-client';
import { FREE_SIGNUP_CREDITS } from '@/config/products';

type Row = Record<string, unknown>;
type DbError = { code: string } | null;

let inserts: Row[];

// A `users` table whose lookups return `lookups` in order (the last one
// repeats), and whose insert returns `insertError`.
function fakeUsersTable(opts: { lookups: Array<{ data: Row | null; error?: DbError }>; insertError?: DbError }) {
  let call = 0;
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.maybeSingle = () => {
    const r = opts.lookups[Math.min(call, opts.lookups.length - 1)];
    call += 1;
    return Promise.resolve({ data: r.data, error: r.error ?? null });
  };
  q.insert = (row: Row) => {
    inserts.push(row);
    return Promise.resolve({ error: opts.insertError ?? null });
  };
  (getAdminClient as Mock).mockResolvedValue({ from: () => q });
}

const googleUser = {
  id: 'user-1',
  email: 'Student@Example.com',
  user_metadata: { full_name: 'Sam Van Lee' },
};

const existingRow = {
  first_name: 'Sam',
  last_name: 'Lee',
  email: 'student@example.com',
  referral_code_used: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  inserts = [];
});

describe('ensureUserProfile', () => {
  it('leaves an existing profile alone', async () => {
    fakeUsersTable({ lookups: [{ data: existingRow }] });

    const result = await ensureUserProfile(googleUser);

    expect(result).toEqual({ status: 'exists', profile: existingRow });
    expect(inserts).toHaveLength(0);
  });

  it('creates the missing profile with the free first review', async () => {
    fakeUsersTable({ lookups: [{ data: null }] });

    const result = await ensureUserProfile(googleUser);

    expect(result.status).toBe('created');
    expect(inserts).toHaveLength(1);
    expect(FREE_SIGNUP_CREDITS).toBeGreaterThan(0);
    expect(inserts[0]).toMatchObject({
      id: 'user-1',
      email: 'student@example.com',
      first_name: 'Sam',
      last_name: 'Van Lee',
      role: 'student',
      is_active: true,
      credits: FREE_SIGNUP_CREDITS,
      referral_code_used: null,
    });
  });

  it('keeps the parent role and the referral code from sign-up', async () => {
    fakeUsersTable({ lookups: [{ data: null }] });

    await ensureUserProfile(googleUser, { userType: 'parent', referralCode: 'abc123' });

    expect(inserts[0]).toMatchObject({ role: 'parent', referral_code_used: 'abc123' });
  });

  it('does not let the browser pick any other role', async () => {
    fakeUsersTable({ lookups: [{ data: null }] });

    await ensureUserProfile(googleUser, { userType: 'admin' });

    expect(inserts[0].role).toBe('student');
  });

  it('treats a parallel request that created the row first as success', async () => {
    fakeUsersTable({
      lookups: [{ data: null }, { data: existingRow }],
      insertError: { code: '23505' },
    });

    const result = await ensureUserProfile(googleUser);

    expect(result).toEqual({ status: 'exists', profile: existingRow });
  });

  it('fails when the email already sits on another profile', async () => {
    fakeUsersTable({ lookups: [{ data: null }], insertError: { code: '23505' } });

    const result = await ensureUserProfile(googleUser);

    expect(result).toEqual({ status: 'failed', reason: 'email already on another profile' });
  });

  it('fails, without inserting, when the lookup itself errors', async () => {
    fakeUsersTable({ lookups: [{ data: null, error: { code: '57014' } }] });

    const result = await ensureUserProfile(googleUser);

    expect(result).toEqual({ status: 'failed', reason: 'lookup failed 57014' });
    expect(inserts).toHaveLength(0);
  });

  it('fails, without inserting, when the account has no email', async () => {
    fakeUsersTable({ lookups: [{ data: null }] });

    const result = await ensureUserProfile({ ...googleUser, email: undefined });

    expect(result).toEqual({ status: 'failed', reason: 'account has no email' });
    expect(inserts).toHaveLength(0);
  });
});

describe('namesFromAuthUser', () => {
  it('prefers the separate given and family names', () => {
    expect(
      namesFromAuthUser({ id: 'u', email: 'a@b.c', user_metadata: { given_name: 'Ana', family_name: 'Ruiz', full_name: 'X Y' } })
    ).toEqual({ firstName: 'Ana', lastName: 'Ruiz' });
  });

  it('falls back to a placeholder when the account carries no name', () => {
    expect(namesFromAuthUser({ id: 'u', email: 'a@b.c', user_metadata: {} })).toEqual({ firstName: 'User', lastName: '' });
  });

  it('handles a one-word name', () => {
    expect(namesFromAuthUser({ id: 'u', email: 'a@b.c', user_metadata: { full_name: '  Cher ' } })).toEqual({
      firstName: 'Cher',
      lastName: '',
    });
  });
});
