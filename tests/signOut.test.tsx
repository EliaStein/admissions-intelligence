// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { installMemoryStorage } from './helpers/browserStorage';

const signOut = vi.fn().mockResolvedValue({ error: null });

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => ({}) }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signOut: () => signOut(),
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

import { Providers, useAuth } from '@/app/providers';
import { ActionPersistenceService } from '@/services/actionPersistenceService';
import { essayStorageService } from '@/services/essayStorageService';

function SignOutButton() {
  const { signOut: run } = useAuth();
  return <button onClick={() => run()}>Sign out</button>;
}

beforeEach(() => {
  installMemoryStorage();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('signing out', () => {
  // The essay draft and its "submit this" flag live in the browser. On a
  // shared computer they must not pass to whoever signs in next.
  it('clears the essay draft and the pending submit', async () => {
    essayStorageService.saveProgress({ essayType: 'personal', currentStep: 'essay', selectedSchool: '', selectedPrompt: null, essay: 'Private essay.' });
    ActionPersistenceService.saveAction('request_feedback');
    ActionPersistenceService.savePendingRequirement('login');

    render(<Providers><SignOutButton /></Providers>);
    fireEvent.click(screen.getByText('Sign out'));

    await vi.waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(essayStorageService.restoreProgress()).toBeNull();
    expect(ActionPersistenceService.getAction()).toBeNull();
    expect(ActionPersistenceService.getPendingRequirement()).toBeNull();
  });
});
