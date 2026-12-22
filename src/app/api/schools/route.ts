import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { crmListSchools, crmEssayPromptsForSchools, latestCycleSupplementsBySchool, type CrmSchoolSupplements } from '@/lib/crmClient';
import { encodeSchoolId } from '@/lib/schoolId';
import { canonicalSchoolKey } from '@/lib/schoolAliases';

interface LocalSchoolRow {
  id: string;
  name: string;
  essay_prompts: { count: number }[];
}

interface MergedSchool {
  name: string;
  crmId?: string;
  localId?: string;
  // What the CRM holds for this school's latest cycle; undefined when the
  // CRM has no supplement rows for it at all.
  crm?: CrmSchoolSupplements;
  localCount: number;
}

// Full school list for the "pick a school" step. Merges the CRM's catalog
// with this app's own (legacy) schools table, de-duplicated by canonical
// name (see lib/schoolAliases — a plain string match misses e.g. the CRM's
// "USC" vs. this app's "University of Southern California"). A school that
// exists in both keeps both ids (see lib/schoolId) so the essay lookup can
// fall back to the local table when the CRM has nothing for it.
//
// The CRM's prompts win whenever it has any for a school. The local table was
// loaded once, in August 2025; "whichever source has more prompts" served
// last cycle's prompts as if current for schools the CRM had newer ones for.
//
// One case is deliberately not settled by the CRM alone: it marks a school
// "no supplement" while the 2025 table still has prompts for it. A check of
// those schools (2026-12) found the marker right for most (UNC, Georgia,
// Miami, Tulane dropped theirs) and wrong for some (Maryland, Syracuse and
// Scripps still ask). So the 2025 prompts stay available, and `no_supplement`
// tells the picker to present them as last year's.
export async function GET() {
  const [crmSchools, localResult] = await Promise.all([
    crmListSchools(),
    supabase
      .from('schools')
      .select('id, name, essay_prompts:essay_prompts(count)')
      .order('name'),
  ]);

  const crmBySchoolId = latestCycleSupplementsBySchool(
    await crmEssayPromptsForSchools(crmSchools.map((s) => s.id))
  );

  const localSchools = ((localResult.data as unknown as LocalSchoolRow[] | null) ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    promptCount: s.essay_prompts[0]?.count ?? 0,
  }));

  const byKey = new Map<string, MergedSchool>();

  for (const s of crmSchools) {
    byKey.set(canonicalSchoolKey(s.name), {
      name: s.name,
      crmId: s.id,
      crm: crmBySchoolId.get(s.id),
      localCount: 0,
    });
  }
  for (const s of localSchools) {
    const key = canonicalSchoolKey(s.name);
    const existing = byKey.get(key);
    if (existing) {
      existing.localId = s.id;
      existing.localCount = s.promptCount;
    } else {
      byKey.set(key, { name: s.name, localId: s.id, localCount: s.promptCount });
    }
  }

  const merged = Array.from(byKey.values())
    // A local-only entry with no prompts is not a school anyone can use (the
    // table has a placeholder row named "No School").
    .filter((s) => s.crmId || s.localCount > 0)
    .map((s) => ({
      id: encodeSchoolId(s.crmId, s.localId),
      name: s.name,
      prompt_count: s.crm && s.crm.prompts.length > 0 ? s.crm.prompts.length : s.localCount,
      no_supplement: s.crm?.confirmedNoSupplement ?? false,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return NextResponse.json(merged);
}
