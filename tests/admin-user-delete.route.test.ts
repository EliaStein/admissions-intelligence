import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/admin-guard', () => ({ AdminGuard: { validate: vi.fn() } }));

import { DELETE } from '@/app/api/admin/users/[id]/route';
import { AdminGuard } from '@/lib/admin-guard';

type DbError = { code?: string; status?: number; message?: string } | null;

let steps: string[];

// An admin client that records the order of the destructive calls.
function fakeGuard(opts: {
  targetIsAdmin?: boolean;
  adminLookupError?: DbError;
  loginDeleteError?: DbError;
  profileDeleteError?: DbError;
} = {}) {
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.maybeSingle = () =>
      Promise.resolve({
        data: table === 'admins' && opts.targetIsAdmin ? { id: 'admin-row' } : null,
        error: table === 'admins' ? opts.adminLookupError ?? null : null,
      });
    q.delete = () => {
      steps.push(`delete ${table} row`);
      return { eq: () => Promise.resolve({ error: opts.profileDeleteError ?? null }) };
    };
    return q;
  };
  (AdminGuard.validate as Mock).mockResolvedValue({
    success: true,
    user: { id: 'admin-1' },
    adminId: 'admin-row-1',
    supaAdmin: {
      from,
      auth: {
        admin: {
          deleteUser: (id: string) => {
            steps.push(`delete login ${id}`);
            return Promise.resolve({ data: {}, error: opts.loginDeleteError ?? null });
          },
        },
      },
    },
  });
}

const call = (id: string) =>
  DELETE(new NextRequest(`http://localhost/api/admin/users/${id}`, { method: 'DELETE' }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  steps = [];
});

describe('DELETE /api/admin/users/[id]', () => {
  it('removes the login and then the profile', async () => {
    fakeGuard();

    const res = await call('user-9');

    expect(res.status).toBe(200);
    expect(steps).toEqual(['delete login user-9', 'delete users row']);
  });

  it('still removes the profile when the login is already gone', async () => {
    fakeGuard({ loginDeleteError: { status: 404, message: 'User not found' } });

    const res = await call('user-9');

    expect(res.status).toBe(200);
    expect(steps).toEqual(['delete login user-9', 'delete users row']);
  });

  it('changes nothing when the login cannot be removed', async () => {
    fakeGuard({ loginDeleteError: { status: 500, message: 'boom' } });

    const res = await call('user-9');

    expect(res.status).toBe(500);
    expect(steps).toEqual(['delete login user-9']);
    expect(JSON.stringify(await res.json())).not.toContain('boom');
  });

  it('says so when the login is gone but the profile delete failed', async () => {
    fakeGuard({ profileDeleteError: { code: '57014' } });

    const res = await call('user-9');

    expect(res.status).toBe(500);
    expect((await res.json()).error).toContain('login was removed');
  });

  it('refuses to delete an admin account, before deleting anything', async () => {
    fakeGuard({ targetIsAdmin: true });

    const res = await call('user-9');

    expect(res.status).toBe(400);
    expect(steps).toEqual([]);
  });

  it('deletes nothing when it cannot tell whether the account is an admin', async () => {
    fakeGuard({ adminLookupError: { code: '57014' } });

    const res = await call('user-9');

    expect(res.status).toBe(500);
    expect(steps).toEqual([]);
  });

  it('refuses to let an admin delete their own account', async () => {
    fakeGuard();

    const res = await call('admin-1');

    expect(res.status).toBe(400);
    expect(steps).toEqual([]);
  });

  it('does nothing for a caller who is not an admin', async () => {
    (AdminGuard.validate as Mock).mockResolvedValue({
      success: false,
      response: new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403 }),
    });

    const res = await call('user-9');

    expect(res.status).toBe(403);
    expect(steps).toEqual([]);
  });
});
