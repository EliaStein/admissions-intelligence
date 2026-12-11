import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: vi.fn() } } }));

import { SendTestEmailCard } from '@/components/admin/SendTestEmailCard';

describe('SendTestEmailCard', () => {
  it('renders an enabled send button and no status message before any click', () => {
    const html = renderToStaticMarkup(React.createElement(SendTestEmailCard));

    expect(html).toContain('Send test email');
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain('Not sent');
    expect(html).not.toContain('Check your inbox');
  });
});
