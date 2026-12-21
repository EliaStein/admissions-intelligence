import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { NextRequest } from 'next/server';

// The whole submit path for a student with no last name. AIService is NOT
// mocked here (only the model client is), because the failure this guards
// against sat between the route and the service: the route passed a blank
// last name and the service refused it, while each side's own tests passed.
vi.mock('@/lib/api-auth', () => ({ getAuthenticatedUser: vi.fn() }));
vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));
vi.mock('@/lib/ensure-user-profile', () => ({ ensureUserProfile: vi.fn() }));
vi.mock('@/services/creditService', () => ({
  CreditService: { consumeCredits: vi.fn(), addCredits: vi.fn() },
}));
vi.mock('@/services/emailService', () => ({
  EmailService: { sendEssayFeedbackEmail: vi.fn() },
}));
vi.mock('@/services/essayDuplicateDetectionService', () => ({
  EssayDuplicateDetectionService: { checkForDuplicate: vi.fn() },
}));

import { POST } from '@/app/api/essays/route';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { getAdminClient } from '@/lib/supabase-admin-client';
import { ensureUserProfile } from '@/lib/ensure-user-profile';
import { CreditService } from '@/services/creditService';
import { AIService } from '@/services/aiService';
import { EmailService } from '@/services/emailService';
import { EssayDuplicateDetectionService } from '@/services/essayDuplicateDetectionService';

const REVIEW = '**Overall Verdict** Strong start.';
const create = vi.fn();

let insertedEssay: Record<string, unknown> | undefined;
let savedFeedback: Record<string, unknown> | undefined;

function fakeAdmin() {
  const q: Record<string, unknown> = {};
  q.insert = (v: Record<string, unknown>) => { insertedEssay = v; return q; };
  q.select = () => q;
  q.update = (v: Record<string, unknown>) => { savedFeedback = v; return q; };
  q.eq = () => q;
  q.single = () =>
    Promise.resolve({ data: { ...insertedEssay, id: 'essay-1', created_at: '2026-01-01' }, error: null });
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve);
  return { from: () => q };
}

function submit(essay: Record<string, unknown>) {
  return POST(
    new NextRequest('http://localhost/api/essays', {
      method: 'POST',
      headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
      body: JSON.stringify({ essay, word_count: 650 }),
    })
  );
}

// What the essay wizard sends for a Google account named just "Gavin".
const oneNameEssay = {
  student_first_name: 'Gavin',
  student_last_name: '',
  student_email: 'gavin@example.com',
  student_college: null,
  selected_prompt: 'Share an essay on any topic of your choice.',
  personal_statement: true,
  essay_content: 'My essay text',
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  create.mockReset();
  insertedEssay = undefined;
  savedFeedback = undefined;
  (getAuthenticatedUser as Mock).mockResolvedValue({ id: 'user-1', email: 'gavin@example.com' });
  (getAdminClient as Mock).mockResolvedValue(fakeAdmin());
  (ensureUserProfile as Mock).mockResolvedValue({
    status: 'exists',
    profile: { first_name: 'Gavin', last_name: '', email: 'gavin@example.com', referral_code_used: null },
  });
  (CreditService.consumeCredits as Mock).mockResolvedValue(true);
  (CreditService.addCredits as Mock).mockResolvedValue(true);
  (EmailService.sendEssayFeedbackEmail as Mock).mockResolvedValue(undefined);
  (EssayDuplicateDetectionService.checkForDuplicate as Mock).mockResolvedValue({ isDuplicate: false });
  vi.spyOn(AIService as unknown as { getClient: () => Promise<unknown> }, 'getClient').mockResolvedValue({
    beta: { messages: { create } },
  });
  create.mockResolvedValue({ stop_reason: 'end_turn', stop_details: null, content: [{ type: 'text', text: REVIEW }] });
});

describe('POST /api/essays — student with no last name', () => {
  it('generates, saves and emails the review, and keeps the credit spent', async () => {
    const res = await submit(oneNameEssay);

    expect(res.status).toBe(200);
    expect(create).toHaveBeenCalledTimes(1);
    expect(savedFeedback).toEqual({ essay_feedback: REVIEW });
    expect(CreditService.consumeCredits).toHaveBeenCalledTimes(1);
    expect(CreditService.addCredits).not.toHaveBeenCalled();
    // Greeted by first name alone, with no trailing space.
    expect(EmailService.sendEssayFeedbackEmail).toHaveBeenCalledWith(
      'gavin@example.com',
      'Gavin',
      'Personal Statement',
      REVIEW
    );
  });

  it('still reviews when the last name is missing from the request altogether', async () => {
    const { student_last_name: _omitted, ...noLastName } = oneNameEssay;
    void _omitted;

    const res = await submit(noLastName);

    expect(res.status).toBe(200);
    expect(savedFeedback).toEqual({ essay_feedback: REVIEW });
    expect(CreditService.addCredits).not.toHaveBeenCalled();
  });
});
