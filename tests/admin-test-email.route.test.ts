import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/admin-guard', () => ({ AdminGuard: { validate: vi.fn() } }));
vi.mock('@/services/emailService', () => ({
  EmailService: { sendEssayFeedbackEmail: vi.fn() },
}));

import { POST } from '@/app/api/admin/test-email/route';
import { AdminGuard } from '@/lib/admin-guard';
import { EmailService } from '@/services/emailService';

function makeReq(body?: unknown) {
  return new NextRequest('http://localhost/api/admin/test-email', {
    method: 'POST',
    headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  (AdminGuard.validate as Mock).mockReset();
  (EmailService.sendEssayFeedbackEmail as Mock).mockReset();
  (AdminGuard.validate as Mock).mockResolvedValue({
    success: true,
    user: { id: 'admin-1', email: 'admin@example.com' },
    adminId: 'a1',
    supaAdmin: {},
  });
  (EmailService.sendEssayFeedbackEmail as Mock).mockResolvedValue(undefined);
});

describe('POST /api/admin/test-email', () => {
  it('rejects non-admins without sending anything', async () => {
    (AdminGuard.validate as Mock).mockResolvedValue({
      success: false,
      response: NextResponse.json({ error: 'Admin access required' }, { status: 403 }),
    });

    const res = await POST(makeReq());

    expect(res.status).toBe(403);
    expect(EmailService.sendEssayFeedbackEmail).not.toHaveBeenCalled();
  });

  it("sends the sample only to the signed-in admin's own address", async () => {
    // An address in the body must be ignored.
    const res = await POST(makeReq({ to: 'customer@example.com', email: 'customer@example.com' }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, sentTo: 'admin@example.com' });
    expect(EmailService.sendEssayFeedbackEmail).toHaveBeenCalledTimes(1);
    const [to, , essayType, feedback] = (EmailService.sendEssayFeedbackEmail as Mock).mock.calls[0];
    expect(to).toBe('admin@example.com');
    expect(essayType).toBe('Personal Statement');
    expect(feedback).toContain('This is a test email.');
  });

  it('reports why the send failed', async () => {
    (EmailService.sendEssayFeedbackEmail as Mock).mockRejectedValue(
      new Error('Failed to send essay feedback email', {
        cause: new Error('Resend rejected the email (validation_error): The domain is not verified.'),
      })
    );

    const res = await POST(makeReq());

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: 'Test email failed',
      reason: 'Resend rejected the email (validation_error): The domain is not verified.',
    });
  });

  it('returns 400 when the admin account has no email', async () => {
    (AdminGuard.validate as Mock).mockResolvedValue({
      success: true,
      user: { id: 'admin-1' },
      adminId: 'a1',
      supaAdmin: {},
    });

    const res = await POST(makeReq());

    expect(res.status).toBe(400);
    expect(EmailService.sendEssayFeedbackEmail).not.toHaveBeenCalled();
  });
});
