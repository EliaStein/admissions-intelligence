// @vitest-environment jsdom
//
// The real EssayWizard, PromptSelection, essayService, storage services and
// useCredits. Only the edges are faked: who is signed in, the network, the
// router, analytics and the sign-in pop-up.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useSyncExternalStore } from 'react';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import { installMemoryStorage } from './helpers/browserStorage';

const push = vi.fn();
const balanceGet = vi.fn();
let user: { id: string; email: string } | null = { id: 'user-1', email: 'student@example.com' };
// Lets a test sign someone in while the wizard is on screen, the way the real
// auth context re-renders it.
const authListeners = new Set<() => void>();
function signInDuringTest(next: { id: string; email: string }) {
  user = next;
  authListeners.forEach((notify) => notify());
}

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/essay-wizard' }));
vi.mock('@/app/providers', () => ({
  useAuth: () => ({
    user: useSyncExternalStore(
      (notify) => {
        authListeners.add(notify);
        return () => authListeners.delete(notify);
      },
      () => user
    ),
    loading: false,
  }),
}));
vi.mock('@/app/utils/user-fetch', () => ({ UserFetch: { get: (...args: unknown[]) => balanceGet(...args) } }));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => new Proxy({}, { get: () => () => {} }) }));
vi.mock('@/services/fileProcessingService', () => ({ fileProcessingService: { processFile: vi.fn() } }));
vi.mock('@/components/AuthModal', () => ({
  default: ({ isOpen, onClose, onSuccess }: { isOpen: boolean; onClose: () => void; onSuccess?: () => void }) =>
    isOpen ? (
      <div>
        <p>sign-in pop-up</p>
        <button onClick={onClose}>dismiss pop-up</button>
        <button onClick={() => { onSuccess?.(); onClose(); }}>finish sign-in</button>
      </div>
    ) : null,
}));
vi.mock('@/lib/supabase', () => {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.single = () => Promise.resolve({ data: { first_name: 'Gavin', last_name: '', email: 'student@example.com' }, error: null });
  return { supabase: { from: () => q, auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'tok' } } }) } } };
});

import EssayWizard from '@/components/EssayWizard';
import { ActionPersistenceService, ACTION_MAX_AGE_MS } from '@/services/actionPersistenceService';
import { essayStorageService, DRAFT_MAX_AGE_MS } from '@/services/essayStorageService';

const PLACEHOLDER = 'Start writing your essay here...';
const NO_CREDITS = { error: 'Insufficient credits', message: 'You need at least 1 credit to get AI feedback. Please purchase more credits.', requiresCredits: true };
const fetchMock = () => fetch as unknown as ReturnType<typeof vi.fn>;
const essayPosts = () => fetchMock().mock.calls.filter(([url, init]) => url === '/api/essays' && init?.method === 'POST');
const reply = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const storedDraft = () => JSON.parse(localStorage.getItem('essayWizardProgress') ?? 'null');
const essayBox = () => screen.findByPlaceholderText(PLACEHOLDER) as Promise<HTMLTextAreaElement>;

const draft = {
  essayType: 'personal',
  selectedPrompt: { id: 'ps1', prompt: 'Share your story.', word_count: 650 },
  essay: 'The stored essay text.',
  currentStep: 'essay',
  selectedSchool: '',
};

async function writeEssay(text: string) {
  fireEvent.click(await screen.findByText('Personal Statement'));
  fireEvent.click((await screen.findAllByText(/650 words/))[0].closest('button')!);
  fireEvent.change(await essayBox(), { target: { value: text } });
}

beforeEach(() => {
  installMemoryStorage();
  user = { id: 'user-1', email: 'student@example.com' };
  push.mockReset();
  balanceGet.mockReset().mockResolvedValue({ credits: 1 });
  vi.stubGlobal('fetch', vi.fn());
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('EssayWizard — resuming a submit after sign-in or purchase', () => {
  it('submits the stored essay once on return, with no click', async () => {
    ActionPersistenceService.saveAction('request_feedback');
    localStorage.setItem('essayWizardProgress', JSON.stringify(draft));
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));

    render(<EssayWizard />);

    await screen.findByText('Essay Submitted Successfully!');
    expect(essayPosts()).toHaveLength(1);
    expect(JSON.parse(essayPosts()[0][1].body).essay.essay_content).toBe('The stored essay text.');
    expect(ActionPersistenceService.getAction()).toBeNull();
    expect(storedDraft()).toBeNull();
  });

  // The failure used to leave the flag in place, so every later visit to the
  // wizard submitted the stored essay again without a click.
  it('does not submit again on later visits after that attempt fails', async () => {
    ActionPersistenceService.saveAction('request_feedback');
    localStorage.setItem('essayWizardProgress', JSON.stringify(draft));
    fetchMock().mockImplementation(() => reply(500, { error: 'Failed to generate feedback' }));

    const firstVisit = render(<EssayWizard />);
    await screen.findByText(/Failed to submit essay for feedback/);
    expect(essayPosts()).toHaveLength(1);
    expect(ActionPersistenceService.getAction()).toBeNull();
    // The essay is still on screen for the student to retry by hand.
    expect((await essayBox()).value).toBe('The stored essay text.');

    firstVisit.unmount();
    render(<EssayWizard />);
    expect((await essayBox()).value).toBe('The stored essay text.');
    await waitFor(() => expect(balanceGet).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(essayPosts()).toHaveLength(1);
  });

  it('ignores a "submit this" flag that is too old, or has no date', async () => {
    localStorage.setItem('essayWizardProgress', JSON.stringify(draft));
    localStorage.setItem('action', 'request_feedback'); // as saved before flags carried a date
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));

    const first = render(<EssayWizard />);
    expect((await essayBox()).value).toBe('The stored essay text.');
    await waitFor(() => expect(balanceGet).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(essayPosts()).toHaveLength(0);
    first.unmount();

    localStorage.setItem('action', 'request_feedback');
    localStorage.setItem('actionSavedAt', String(Date.now() - ACTION_MAX_AGE_MS - 1000));
    render(<EssayWizard />);
    await essayBox();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(essayPosts()).toHaveLength(0);
  });

  it('waits while credits are still owed, and keeps the essay', async () => {
    ActionPersistenceService.saveAction('request_feedback');
    ActionPersistenceService.savePendingRequirement('credit');
    localStorage.setItem('essayWizardProgress', JSON.stringify(draft));
    balanceGet.mockResolvedValue({ credits: 0 });

    render(<EssayWizard />);

    expect((await essayBox()).value).toBe('The stored essay text.');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(essayPosts()).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
  });
});

describe('EssayWizard — a draft survives a reload', () => {
  it('saves the essay as it is typed and shows it again on the next load', async () => {
    user = null; // most students start signed out
    const firstLoad = render(<EssayWizard />);
    await writeEssay('An essay typed before the page reloads.');

    expect(storedDraft()).toMatchObject({ essayType: 'personal', currentStep: 'essay', essay: 'An essay typed before the page reloads.' });
    expect(storedDraft().selectedPrompt.id).toBeTruthy();

    firstLoad.unmount(); // e.g. the cookie banner's "Necessary only" reloads the page
    render(<EssayWizard />);

    expect((await essayBox()).value).toBe('An essay typed before the page reloads.');
    expect(screen.getByText('Step 3 of 3')).toBeTruthy();
    expect(essayPosts()).toHaveLength(0);
  });

  it('does not wipe a stored draft with the empty first render', async () => {
    user = null;
    localStorage.setItem('essayWizardProgress', JSON.stringify(draft));
    render(<EssayWizard />);
    expect((await essayBox()).value).toBe('The stored essay text.');
    expect(storedDraft().essay).toBe('The stored essay text.');
  });

  it('drops a draft older than a week', async () => {
    user = null;
    localStorage.setItem('essayWizardProgress', JSON.stringify({ ...draft, savedAt: Date.now() - DRAFT_MAX_AGE_MS - 1000 }));
    render(<EssayWizard />);
    await screen.findByText('What essay would you like help with?');
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).toBeNull();
    expect(storedDraft()).toBeNull();
  });

  it('opens a stored draft on the first step it has the inputs for', async () => {
    user = null;
    localStorage.setItem('essayWizardProgress', JSON.stringify({ ...draft, selectedPrompt: null, essay: '', currentStep: 'essay' }));
    render(<EssayWizard />);
    await screen.findByText('Select Personal Statement Prompt');
  });

  it('starts clean after a review, and does not bring the old essay back', async () => {
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));
    const view = render(<EssayWizard />);
    await waitFor(() => expect(balanceGet).toHaveBeenCalled());
    await writeEssay('First essay text.');
    fireEvent.click(screen.getByText('Request Feedback'));
    await screen.findByText('Essay Submitted Successfully!');
    expect(storedDraft()).toBeNull();

    fireEvent.click(screen.getByText('Submit Another Essay'));
    await screen.findByText('What essay would you like help with?');
    expect(storedDraft()).toBeNull();

    view.unmount();
    render(<EssayWizard />);
    await screen.findByText('What essay would you like help with?');
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).toBeNull();
  });
});

describe('EssayWizard — out of credits', () => {
  // The page read the balance once per visit, so after the free review it
  // still showed 1 credit, sent a second essay to the server, and lost it when
  // the server said no.
  it('re-reads the balance after a review, then keeps a second essay on the way to the purchase page', async () => {
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));
    balanceGet.mockResolvedValueOnce({ credits: 1 }).mockResolvedValue({ credits: 0 });

    render(<EssayWizard />);
    await waitFor(() => expect(balanceGet).toHaveBeenCalledTimes(1));
    await writeEssay('First essay text.');
    fireEvent.click(screen.getByText('Request Feedback'));
    await screen.findByText('Essay Submitted Successfully!');
    await waitFor(() => expect(balanceGet).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByText('Submit Another Essay'));
    await writeEssay('Second essay, written in the same visit.');
    await waitFor(() => expect((screen.getByText('Request Feedback').closest('button') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Request Feedback'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/purchase-credits'));
    expect(essayPosts()).toHaveLength(1); // the second essay never went to the server
    expect(storedDraft()).toMatchObject({ essay: 'Second essay, written in the same visit.', currentStep: 'essay' });
    expect(ActionPersistenceService.getAction()).toBe('request_feedback');
    expect(ActionPersistenceService.getPendingRequirement()).toBe('credit');
  });

  // A failed balance read used to count as zero credits. Re-reading after each
  // review must not turn a paying student's balance into 0.
  it('keeps the balance it had when the re-read fails, and lets the server decide', async () => {
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));
    balanceGet.mockResolvedValueOnce({ credits: 4 }).mockRejectedValue(new Error('network down'));

    render(<EssayWizard />);
    await waitFor(() => expect(balanceGet).toHaveBeenCalledTimes(1));
    await writeEssay('First essay text.');
    fireEvent.click(screen.getByText('Request Feedback'));
    await screen.findByText('Essay Submitted Successfully!');
    await waitFor(() => expect(balanceGet).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByText('Submit Another Essay'));
    await writeEssay('Second essay from a student with credits left.');
    await waitFor(() => expect((screen.getByText('Request Feedback').closest('button') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByText('Request Feedback'));

    await waitFor(() => expect(essayPosts()).toHaveLength(2));
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps the essay when it is the server that says there are no credits', async () => {
    fetchMock().mockImplementation(() => reply(402, NO_CREDITS));
    render(<EssayWizard />);
    await waitFor(() => expect(balanceGet).toHaveBeenCalled());
    await writeEssay('An essay the page thought it had a credit for.');
    fireEvent.click(screen.getByText('Request Feedback'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/purchase-credits'));
    expect(storedDraft()).toMatchObject({ essay: 'An essay the page thought it had a credit for.', currentStep: 'essay' });
    expect(ActionPersistenceService.getAction()).toBe('request_feedback');
    expect(ActionPersistenceService.getPendingRequirement()).toBe('credit');
  });

  it('submits that essay when the student comes back with credits', async () => {
    ActionPersistenceService.saveAction('request_feedback');
    ActionPersistenceService.savePendingRequirement('credit');
    essayStorageService.saveProgress(draft as never);
    balanceGet.mockResolvedValue({ credits: 5 });
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 2 } }));

    render(<EssayWizard />);

    await screen.findByText('Essay Submitted Successfully!');
    expect(essayPosts()).toHaveLength(1);
    expect(JSON.parse(essayPosts()[0][1].body).essay.essay_content).toBe('The stored essay text.');
  });
});

describe('EssayWizard — a school with no supplemental essay', () => {
  // The whole path: school list, the empty prompt page, "use my own prompt",
  // and the submit. The essay must still be saved under the school, and an
  // unknown word limit must not block or be recorded as a limit.
  it('submits an essay written to the student\'s own prompt, under that school', async () => {
    fetchMock().mockImplementation((url: string, init?: { method?: string }) => {
      if (url === '/api/schools') return reply(200, [{ id: 'crm:neu', name: 'Northeastern University', prompt_count: 0, no_supplement: true }]);
      if (url.startsWith('/api/schools/essays')) return reply(200, []);
      if (url === '/api/essays' && init?.method === 'POST') return reply(200, { success: true, essay: { id: 9 } });
      throw new Error(`unexpected request: ${url}`);
    });

    render(<EssayWizard />);
    await waitFor(() => expect(balanceGet).toHaveBeenCalled());
    fireEvent.click(await screen.findByText('Supplemental Essays'));
    fireEvent.click(await screen.findByText('Northeastern University'));
    fireEvent.click(await screen.findByRole('button', { name: 'Use my own prompt' }));
    fireEvent.change(await essayBox(), { target: { value: 'Prompt: Why this program? ' + 'word '.repeat(700) } });
    fireEvent.click(screen.getByText('Request Feedback'));

    await screen.findByText('Essay Submitted Successfully!');
    const body = JSON.parse(essayPosts()[0][1].body);
    expect(body.essay).toMatchObject({ student_college: 'Northeastern University', personal_statement: false });
    expect(body.essay.selected_prompt).toMatch(/^Paste the essay prompt/);
    expect(body).not.toHaveProperty('word_count');
  });
});

describe('EssayWizard — sign-in pop-up', () => {
  it('arms the automatic submit when a signed-out student asks for feedback', async () => {
    user = null;
    render(<EssayWizard />);
    await writeEssay('Written before signing in.');
    fireEvent.click(screen.getByText('Request Feedback'));

    await screen.findByText('sign-in pop-up');
    expect(ActionPersistenceService.getAction()).toBe('request_feedback');
    expect(ActionPersistenceService.getPendingRequirement()).toBe('login');
    expect(storedDraft()).toMatchObject({ essay: 'Written before signing in.' });
    expect(essayPosts()).toHaveLength(0);
  });

  it('disarms it when the pop-up is closed without signing in, and keeps the essay', async () => {
    user = null;
    render(<EssayWizard />);
    await writeEssay('Written before signing in.');
    fireEvent.click(screen.getByText('Request Feedback'));
    fireEvent.click(await screen.findByText('dismiss pop-up'));

    expect(ActionPersistenceService.getAction()).toBeNull();
    expect(ActionPersistenceService.getPendingRequirement()).toBeNull();
    expect((await essayBox()).value).toBe('Written before signing in.');
    expect(storedDraft()).toMatchObject({ essay: 'Written before signing in.' });
  });

  it('leaves it armed when the pop-up closes because sign-in succeeded', async () => {
    user = null;
    render(<EssayWizard />);
    await writeEssay('Written before signing in.');
    fireEvent.click(screen.getByText('Request Feedback'));
    fireEvent.click(await screen.findByText('finish sign-in'));

    expect(ActionPersistenceService.getAction()).toBe('request_feedback');
  });

  // Email sign-in happens inside the pop-up with no page load. The pop-up
  // reports success around the time the page learns who signed in, in either
  // order, and before it knows their balance. The essay must be submitted
  // once either way.
  it.each([
    ['as the pop-up closes', false],
    ['after the pop-up has finished closing', true],
  ])('submits the essay once after an email sign-in when the session arrives %s', async (_label, popUpFinishesFirst) => {
    user = null;
    fetchMock().mockImplementation(() => reply(200, { success: true, essay: { id: 1 } }));
    render(<EssayWizard />);
    await writeEssay('Written before signing in.');
    fireEvent.click(screen.getByText('Request Feedback'));
    fireEvent.click(await screen.findByText('finish sign-in'));
    if (popUpFinishesFirst) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });

    act(() => signInDuringTest({ id: 'user-1', email: 'student@example.com' }));

    await screen.findByText('Essay Submitted Successfully!');
    expect(essayPosts()).toHaveLength(1);
    expect(JSON.parse(essayPosts()[0][1].body).essay.essay_content).toBe('Written before signing in.');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(essayPosts()).toHaveLength(1);
  });
});
