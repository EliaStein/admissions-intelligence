import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';

vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));

import { getAdminClient } from '@/lib/supabase-admin-client';
import { EssayDuplicateDetectionService } from '@/services/essayDuplicateDetectionService';

type Row = {
  student_email: string;
  personal_statement: boolean;
  created_at: string;
  essay_content: string;
  essay_feedback: string | null;
};

// An in-memory stand-in for the query builder that applies the filters the
// service asks for, so the tests check which rows count, not which methods
// were called.
function fakeAdmin(rows: Row[]) {
  let result = [...rows];
  const q = {
    select: () => q,
    eq: (column: keyof Row, value: unknown) => {
      result = result.filter((row) => row[column] === value);
      return q;
    },
    gte: (column: keyof Row, value: string) => {
      result = result.filter((row) => String(row[column]) >= value);
      return q;
    },
    not: (column: keyof Row, operator: string, value: unknown) => {
      if (operator !== 'is' || value !== null) throw new Error(`fake does not support not(${operator}, ${String(value)})`);
      result = result.filter((row) => row[column] !== null);
      return q;
    },
    order: () => Promise.resolve({ data: result, error: null }),
  };
  return { from: () => q };
}

const EMAIL = 'student@example.com';

function submissions(count: number, feedback: string | null): Row[] {
  return Array.from({ length: count }, () => ({
    student_email: EMAIL,
    personal_statement: true,
    created_at: new Date().toISOString(),
    essay_content: 'My essay text',
    essay_feedback: feedback,
  }));
}

const check = (rows: Row[]) => {
  (getAdminClient as Mock).mockResolvedValue(fakeAdmin(rows));
  return EssayDuplicateDetectionService.checkForDuplicate(EMAIL, true);
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('EssayDuplicateDetectionService.checkForDuplicate', () => {
  it('blocks a sixth personal statement after five reviews in a month', async () => {
    const result = await check(submissions(5, 'A review'));

    expect(result.isDuplicate).toBe(true);
    expect(result.submissionCount).toBe(5);
    expect(result.message).toContain('Book a time');
  });

  // Five failed attempts (credit refunded, no review) used to count, so the
  // student was told they had submitted too often and could not try again.
  it('does not count submissions that never got a review', async () => {
    const result = await check(submissions(5, null));

    expect(result.isDuplicate).toBe(false);
    expect(result.submissionCount).toBe(0);
  });

  it('counts only the reviewed ones when both kinds exist', async () => {
    const result = await check([...submissions(4, 'A review'), ...submissions(3, null)]);

    expect(result.isDuplicate).toBe(false);
    expect(result.submissionCount).toBe(4);
  });
});
