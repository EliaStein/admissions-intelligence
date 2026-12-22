import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';

// The real "which source wins" logic in both routes and in
// latestCycleSupplementsBySchool. Only the two network edges are faked: the
// CRM's HTTP endpoints and this app's own (August 2025) tables.
vi.mock('@/lib/crmClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/crmClient')>()),
  crmListSchools: vi.fn(),
  crmEssayPromptsForSchools: vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn() } }));

import { GET as listSchools } from '@/app/api/schools/route';
import { GET as listPrompts } from '@/app/api/schools/essays/route';
import { crmListSchools, crmEssayPromptsForSchools, latestCycleSupplementsBySchool, type CrmEssayPrompt } from '@/lib/crmClient';
import { supabase } from '@/lib/supabase';
import { encodeSchoolId } from '@/lib/schoolId';

const crmRow = (school_id: string, overrides: Partial<CrmEssayPrompt> = {}): CrmEssayPrompt => ({
  id: `${school_id}-${Math.random().toString(36).slice(2, 8)}`,
  school_id,
  prompt_type: 'school_supplement',
  prompt: 'This year\'s prompt',
  word_limit: 250,
  min_word_count: null,
  application_cycle: '2026-2027',
  group_key: 'g0',
  group_label: null,
  select_count: 1,
  is_required: true,
  ...overrides,
});
const noSupplementMarker = (school_id: string, cycle = '2026-2027') =>
  crmRow(school_id, { group_key: '__none__', prompt: 'No supplemental essay required.', application_cycle: cycle });

interface LocalSchool { id: string; name: string; prompts: string[] }

// This app's own tables: `schools` (with a prompt count) for the list route,
// `essay_prompts` filtered by school for the prompts route.
function useLocalTables(schools: LocalSchool[]) {
  (supabase.from as Mock).mockImplementation((table: string) => {
    if (table === 'schools') {
      return {
        select: () => ({
          order: () =>
            Promise.resolve({ data: schools.map((s) => ({ id: s.id, name: s.name, essay_prompts: [{ count: s.prompts.length }] })), error: null }),
        }),
      };
    }
    return {
      select: () => ({
        eq: (_column: string, schoolId: string) => {
          const school = schools.find((s) => s.id === schoolId);
          return Promise.resolve({
            data: (school?.prompts ?? []).map((prompt, i) => ({ id: `${schoolId}-p${i}`, school_id: schoolId, prompt, word_count: '250', schools: { name: school!.name } })),
            error: null,
          });
        },
      }),
    };
  });
}

function useCrm(schools: { id: string; name: string }[], rows: CrmEssayPrompt[]) {
  (crmListSchools as Mock).mockResolvedValue(schools);
  (crmEssayPromptsForSchools as Mock).mockImplementation(async (ids: string[]) => rows.filter((r) => ids.includes(r.school_id!)));
}

type Listed = { id: string; name: string; prompt_count: number; no_supplement: boolean };
const list = async () => (await (await listSchools()).json()) as Listed[];
const promptsFor = async (schoolId: string, schoolName = 'Some School') => {
  const res = await listPrompts(new Request(`http://localhost/api/schools/essays?${new URLSearchParams({ schoolId, schoolName })}`));
  return (await res.json()) as { prompt: string; source: string; school_name: string }[];
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('which source a school\'s prompts come from', () => {
  // "Whichever source has more prompts" served last cycle's list here: the
  // 2025 table had more rows than the CRM's current one.
  it('uses the CRM\'s current prompts even when the 2025 table has more', async () => {
    useCrm([{ id: 'crm-yale', name: 'Yale University' }], [crmRow('crm-yale'), crmRow('crm-yale')]);
    useLocalTables([{ id: 'loc-yale', name: 'Yale University', prompts: ['2025 a', '2025 b', '2025 c'] }]);

    const [yale] = await list();
    expect(yale).toMatchObject({ id: 'both:crm-yale:loc-yale', prompt_count: 2, no_supplement: false });

    const prompts = await promptsFor(yale.id, 'Yale University');
    expect(prompts).toHaveLength(2);
    expect(prompts.every((p) => p.source === 'crm' && p.school_name === 'Yale University')).toBe(true);
  });

  // The CRM marks a school "no supplement" while the 2025 table still has
  // prompts for it. The marker is right for some (UNC dropped its short
  // answers) and wrong for others (Maryland still asks), so the prompts stay
  // and the flag lets the picker present them as last year's.
  it('keeps the 2025 prompts, flagged, when the CRM says there is no supplement', async () => {
    useCrm([{ id: 'crm-umd', name: 'University of Maryland' }], [crmRow('crm-umd', { application_cycle: '2025-2026' }), noSupplementMarker('crm-umd')]);
    useLocalTables([{ id: 'loc-umd', name: 'University of Maryland', prompts: ['If I could travel anywhere…', 'My favorite thing about last Tuesday…'] }]);

    const [umd] = await list();
    expect(umd).toMatchObject({ prompt_count: 2, no_supplement: true });

    const prompts = await promptsFor(umd.id, 'University of Maryland');
    expect(prompts.map((p) => p.source)).toEqual(['local', 'local']);
  });

  it('shows no prompts when the CRM says there is no supplement and nothing older exists', async () => {
    useCrm([{ id: 'crm-neu', name: 'Northeastern University' }], [noSupplementMarker('crm-neu')]);
    useLocalTables([]);

    const [neu] = await list();
    expect(neu).toMatchObject({ prompt_count: 0, no_supplement: true });
    expect(await promptsFor(neu.id)).toEqual([]);
  });

  it('falls back to the 2025 table only when the CRM has nothing for the school', async () => {
    useCrm([{ id: 'crm-tulsa', name: 'University of Tulsa' }, { id: 'crm-agnes', name: 'Agnes Scott College' }], []);
    useLocalTables([{ id: 'loc-tulsa', name: 'University of Tulsa', prompts: ['2025 prompt'] }]);

    const schools = await list();
    expect(schools.find((s) => s.name === 'University of Tulsa')).toMatchObject({ prompt_count: 1, no_supplement: false });
    // In the CRM's catalog with no rows and nothing local: unknown, not "no supplement".
    expect(schools.find((s) => s.name === 'Agnes Scott College')).toMatchObject({ prompt_count: 0, no_supplement: false });

    const prompts = await promptsFor('both:crm-tulsa:loc-tulsa');
    expect(prompts.map((p) => p.source)).toEqual(['local']);
  });

  it('still lists and serves the 2025 table when the CRM cannot be reached', async () => {
    (crmListSchools as Mock).mockResolvedValue([]);
    (crmEssayPromptsForSchools as Mock).mockResolvedValue([]);
    useLocalTables([{ id: 'loc-washu', name: 'Washington University in St Louis', prompts: ['2025 prompt'] }]);

    expect(await list()).toEqual([{ id: 'local:loc-washu', name: 'Washington University in St Louis', prompt_count: 1, no_supplement: false }]);
    expect(await promptsFor('both:crm-washu:loc-washu')).toHaveLength(1);
  });

  it('leaves out a local-only entry that has no prompts', async () => {
    useCrm([], []);
    useLocalTables([{ id: 'loc-none', name: 'No School', prompts: [] }, { id: 'loc-other', name: 'School Not Listed', prompts: ['Upload the prompt'] }]);

    expect((await list()).map((s) => s.name)).toEqual(['School Not Listed']);
  });

  it('rejects a prompts request with no school', async () => {
    const res = await listPrompts(new Request('http://localhost/api/schools/essays'));
    expect(res.status).toBe(400);
  });
});

describe('latestCycleSupplementsBySchool', () => {
  it('judges each school by its own latest cycle', () => {
    const bySchool = latestCycleSupplementsBySchool([
      crmRow('a', { application_cycle: '2025-2026' }),
      crmRow('a', { application_cycle: '2026-2027' }),
      crmRow('a', { application_cycle: '2026-2027' }),
      crmRow('b', { application_cycle: '2025-2026' }), // b has not moved to the new cycle yet
      noSupplementMarker('c'),
      crmRow('d'),
      noSupplementMarker('d'), // real prompts beat a stray marker in the same cycle
      crmRow(null as unknown as string),
    ]);

    expect(bySchool.get('a')).toMatchObject({ cycle: '2026-2027', confirmedNoSupplement: false });
    expect(bySchool.get('a')!.prompts).toHaveLength(2);
    expect(bySchool.get('b')).toMatchObject({ cycle: '2025-2026', confirmedNoSupplement: false });
    expect(bySchool.get('b')!.prompts).toHaveLength(1);
    expect(bySchool.get('c')).toMatchObject({ confirmedNoSupplement: true, prompts: [] });
    expect(bySchool.get('d')).toMatchObject({ confirmedNoSupplement: false });
    expect(bySchool.get('d')!.prompts).toHaveLength(1);
    expect(bySchool.has('e')).toBe(false);
    expect(bySchool.size).toBe(4);
  });
});

describe('school ids', () => {
  it('round-trips through the prompts route for a CRM-only school', async () => {
    useCrm([{ id: 'crm-only', name: 'Bryn Mawr College' }], [crmRow('crm-only')]);
    useLocalTables([]);
    expect(await promptsFor(encodeSchoolId('crm-only', null), 'Bryn Mawr College')).toHaveLength(1);
  });
});
