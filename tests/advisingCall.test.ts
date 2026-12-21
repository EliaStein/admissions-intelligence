import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

vi.mock('@/lib/supabase-admin-client', () => ({ getAdminClient: vi.fn() }));

import { ADVISING_PARTNER_NAME, advisingCallUrl } from '@/config/advising';
import { EssayDuplicateDetectionService } from '@/services/essayDuplicateDetectionService';
import { DuplicateSubmissionModal } from '@/components/DuplicateSubmissionModal';
import { getAdminClient } from '@/lib/supabase-admin-client';

const GE_BOOKING_LINK = 'https://calendly.com/eli-greatexpectationsadvising/consultation';

// An essays table that returns `count` recent, reviewed personal statements.
function fakeRecentEssays(count: number) {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'gte', 'not']) q[m] = () => q;
  q.order = () =>
    Promise.resolve({
      data: Array.from({ length: count }, () => ({ essay_content: 'x', created_at: '2026-12-01' })),
      error: null,
    });
  (getAdminClient as Mock).mockResolvedValue({ from: () => q });
}

async function duplicateMessage(): Promise<string> {
  fakeRecentEssays(5);
  const result = await EssayDuplicateDetectionService.checkForDuplicate('s@example.com', true);
  expect(result.isDuplicate).toBe(true);
  return result.message ?? '';
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('book-a-call link', () => {
  it('goes to the Great Expectations consultation page, over https', () => {
    const url = new URL(advisingCallUrl('profile'));

    expect(`${url.origin}${url.pathname}`).toBe(GE_BOOKING_LINK);
    expect(ADVISING_PARTNER_NAME).toBe('Great Expectations Advising');
  });

  it('says which part of the app sent the visitor, and nothing about the visitor', () => {
    const profile = new URL(advisingCallUrl('profile')).searchParams;
    const duplicate = new URL(advisingCallUrl('duplicate-submission')).searchParams;

    expect(profile.get('utm_source')).toBe('admissions-intelligence');
    expect(profile.get('utm_content')).toBe('profile');
    expect(duplicate.get('utm_content')).toBe('duplicate-submission');
    expect([...profile.keys()].sort()).toEqual(['utm_content', 'utm_medium', 'utm_source']);
  });

  it('is the link in the too-many-submissions message', async () => {
    const message = await duplicateMessage();

    expect(message).toContain(`(${advisingCallUrl('duplicate-submission')})`);
    expect(message).toContain(ADVISING_PARTNER_NAME);
    expect(message.toLowerCase()).not.toContain('endeavor');
  });

  it('is not offered below the submission limit', async () => {
    fakeRecentEssays(4);

    const result = await EssayDuplicateDetectionService.checkForDuplicate('s@example.com', true);

    expect(result.isDuplicate).toBe(false);
    expect(result.message).toBeUndefined();
  });
});

describe('DuplicateSubmissionModal', () => {
  const render = (message: string) =>
    renderToStaticMarkup(
      React.createElement(DuplicateSubmissionModal, { message, submissionCount: 5, isOpen: true, onClose: () => {} })
    );

  it('shows every part of the message the server sends', async () => {
    const html = render(await duplicateMessage());

    expect(html).toContain('multiple submissions');
    // This line was silently dropped before: the modal searched for "If you
    // are looking", and the server sends "If you're looking".
    expect(html).toContain('deeper guidance');
    expect(html).toContain(`Book a free consultation with ${ADVISING_PARTNER_NAME}`);
    expect(html).not.toContain('**');
    // "&" is escaped in the rendered attribute.
    expect(html).toContain(`href="${advisingCallUrl('duplicate-submission').replace(/&/g, '&amp;')}"`);
  });

  it('falls back to the same booking link when the message has none', () => {
    const html = render('Too many submissions.\n\n**Talk to us**');

    expect(html).toContain(GE_BOOKING_LINK);
  });
});

describe('old partner link', () => {
  it('is gone from the app', () => {
    const srcDir = fileURLToPath(new URL('../src', import.meta.url));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx|css|json|md)$/.test(name) && /endeavor|zach-/i.test(readFileSync(path, 'utf8'))) {
          offenders.push(path.replace(srcDir, 'src'));
        }
      }
    };
    walk(srcDir);

    expect(offenders).toEqual([]);
  });
});
