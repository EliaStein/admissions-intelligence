import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The profile page as a signed-in student with a loaded profile sees it.
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 's@example.com' }, loading: false }),
}));
vi.mock('@/hooks/useCredits', () => ({ useCredits: () => ({ credits: 1, loading: false }) }));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => new Proxy({}, { get: () => () => {} }) }));
vi.mock('@/hooks/useUserProfile', () => ({
  useUserProfile: () => ({
    profile: { first_name: 'Sam', last_name: 'Lee', email: 's@example.com', role: 'student', created_at: '2026-01-01' },
    essays: [],
    loading: false,
    error: null,
    updateProfile: () => {},
    refetchProfile: async () => {},
  }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href }, children),
}));
vi.mock('@/components/ReferralModal', () => ({ ReferralModal: () => null }));
vi.mock('@/app/utils/user-fetch', () => ({ UserFetch: {} }));

import { Profile } from '@/components/Profile';
import { ADVISING_PARTNER_NAME, advisingCallUrl } from '@/config/advising';

describe('profile page book-a-call section', () => {
  const html = renderToStaticMarkup(React.createElement(Profile));

  it('renders the profile, not a loading or error state', () => {
    expect(html).toContain('Want to get more personalized support with your application?');
  });

  it('links to the Great Expectations consultation, tagged as coming from the profile', () => {
    const href = advisingCallUrl('profile').replace(/&/g, '&amp;');

    expect(html).toContain(`href="${href}"`);
    expect(href).toContain('utm_content=profile');
  });

  it('names Great Expectations and no other partner', () => {
    expect(html).toContain(`Book a free consultation with our team at ${ADVISING_PARTNER_NAME}`);
    expect(html.toLowerCase()).not.toContain('endeavor');
    expect(html.toLowerCase()).not.toContain('calendly.com/zach');
  });

  it('has exactly one external booking link', () => {
    expect(html.match(/calendly\.com/g)).toHaveLength(1);
  });
});
