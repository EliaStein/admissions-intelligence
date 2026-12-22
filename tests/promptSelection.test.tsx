// @vitest-environment jsdom
//
// The real school and prompt picker. Only the two fetches and the auth and
// analytics hooks are faked.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useState } from 'react';

const getSchools = vi.fn();
const getPromptsBySchool = vi.fn();

vi.mock('@/services/essayService', () => ({
  essayService: {
    getSchools: (...args: unknown[]) => getSchools(...args),
    getPromptsBySchool: (...args: unknown[]) => getPromptsBySchool(...args),
  },
}));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => new Proxy({}, { get: () => () => {} }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import { PromptSelection } from '@/components/PromptSelection';
import { OWN_PROMPT_TEXT, type BasePrompt, type SchoolPrompt } from '@/types/prompt';

const SCHOOLS = [
  { id: 'crm:northeastern', name: 'Northeastern University', prompt_count: 0, no_supplement: true },
  { id: 'crm:tulsa', name: 'University of Tulsa', prompt_count: 0, no_supplement: false },
  { id: 'crm:yale', name: 'Yale University', prompt_count: 2, no_supplement: false },
  // Marked "no supplement" in the CRM while the 2025 table still has prompts.
  { id: 'both:umd', name: 'University of Maryland', prompt_count: 1, no_supplement: true },
];
const yalePrompt = (id: string, prompt: string): SchoolPrompt => ({
  id, school_id: 'crm:yale', school_name: 'Yale University', prompt, word_count: 400, min_word_count: null,
  source: 'crm', groupKey: null, groupLabel: null, selectCount: 1, isRequired: true,
});

const onPromptSelected = vi.fn<(prompt: BasePrompt) => void>();

// The wizard owns the selected school; this stands in for it.
function Picker() {
  const [school, setSchool] = useState('');
  return (
    <PromptSelection
      essayType="supplemental"
      personalStatementPrompts={[]}
      selectedSchool={school}
      onSchoolSelect={setSchool}
      onPromptSelected={onPromptSelected}
      onBack={() => {}}
    />
  );
}

beforeEach(() => {
  onPromptSelected.mockReset();
  getSchools.mockReset().mockResolvedValue(SCHOOLS);
  getPromptsBySchool.mockReset().mockImplementation(async (schoolId: string) =>
    schoolId === 'crm:yale'
      ? [yalePrompt('y1', 'Why Yale?'), yalePrompt('y2', 'Reflect on a community.')]
      : schoolId === 'both:umd'
        ? [{ ...yalePrompt('m1', 'If I could travel anywhere, I would go to…'), school_id: 'both:umd', school_name: 'University of Maryland', source: 'local' as const }]
        : []
  );
});
afterEach(cleanup);

describe('PromptSelection — school list', () => {
  it('says why a school has nothing to pick, instead of "0 prompts available"', async () => {
    render(<Picker />);

    const northeastern = (await screen.findByText('Northeastern University')).closest('button')!;
    expect(northeastern.textContent).toContain('No supplemental essay this year');
    expect(screen.getByText('University of Tulsa').closest('button')!.textContent).toContain('No prompts on file');
    expect(screen.getByText('Yale University').closest('button')!.textContent).toContain('2 prompts available');
    expect(screen.getByText('University of Maryland').closest('button')!.textContent).toContain('1 prompt from last year');
    expect(screen.queryByText(/0 prompts available/)).toBeNull();
  });
});

describe('PromptSelection — a school with no prompts', () => {
  // This page used to be a heading over nothing, with no way forward.
  it('explains that there is no supplement and lets the student bring their own prompt', async () => {
    render(<Picker />);
    fireEvent.click(await screen.findByText('Northeastern University'));

    await screen.findByText('Our records show no required supplemental essay for Northeastern University this year.');
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prompt' }));

    expect(onPromptSelected).toHaveBeenCalledTimes(1);
    expect(onPromptSelected.mock.calls[0][0]).toMatchObject({
      school_id: 'crm:northeastern',
      school_name: 'Northeastern University', // so the essay is still saved under the school
      prompt: OWN_PROMPT_TEXT,
      word_count: null, // unknown limit: must not cap the submission
      source: 'own',
    });
  });

  it('does not claim "no supplement" for a school it simply has no data on', async () => {
    render(<Picker />);
    fireEvent.click(await screen.findByText('University of Tulsa'));

    await screen.findByText("We don't have prompts on file for University of Tulsa.");
    expect(screen.queryByText(/no required supplemental essay/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Use my own prompt' })).toBeTruthy();
  });

  it('says the prompts could not be loaded when the school is known to have some', async () => {
    getPromptsBySchool.mockResolvedValue([]); // the fetch failed; the service returns an empty list
    render(<Picker />);
    fireEvent.click(await screen.findByText('Yale University'));

    await screen.findByText("We couldn't load the prompts for Yale University.");
  });
});

describe('PromptSelection — a school the records say has no supplement, with last year\'s prompts', () => {
  // The records are right for some of these schools and wrong for others, so
  // the page says what the records show and still lists last year's prompts.
  it('says so, lists last year\'s prompts, and offers the student\'s own prompt', async () => {
    render(<Picker />);
    fireEvent.click(await screen.findByText('University of Maryland'));

    await screen.findByText('Our records show no required supplemental essay for University of Maryland this year.');
    expect(screen.getByText(/Last year's prompts are below in case University of Maryland still uses them/)).toBeTruthy();

    fireEvent.click(screen.getByText('If I could travel anywhere, I would go to…').closest('button')!);
    expect(onPromptSelected.mock.calls[0][0]).toMatchObject({ id: 'm1', source: 'local' });

    fireEvent.click(screen.getByRole('button', { name: 'Use my own prompt' }));
    expect(onPromptSelected.mock.calls[1][0]).toMatchObject({ school_name: 'University of Maryland', source: 'own' });
    expect(screen.queryByText(/Don.t see your prompt/)).toBeNull(); // one way to do it, not two
  });
});

describe('PromptSelection — a school with prompts', () => {
  it('lists them, and still offers "use your own" for a prompt that is not listed', async () => {
    render(<Picker />);
    fireEvent.click(await screen.findByText('Yale University'));

    fireEvent.click((await screen.findByText('Why Yale?')).closest('button')!);
    expect(onPromptSelected.mock.calls[0][0]).toMatchObject({ id: 'y1', source: 'crm' });
    expect(screen.queryByText(/no required supplemental essay|on file|couldn't load/)).toBeNull();

    fireEvent.click(screen.getByText(/Don.t see your prompt\? Use your own/));
    expect(onPromptSelected.mock.calls[1][0]).toMatchObject({ school_name: 'Yale University', source: 'own' });
  });
});
