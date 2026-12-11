import 'server-only';
import type { User } from '@supabase/supabase-js';
import { getAdminClient } from './supabase-admin-client';
import { FREE_SIGNUP_CREDITS } from '../config/products';

export interface ProfileSummary {
  first_name: string;
  last_name: string;
  email: string;
  referral_code_used: string | null;
}

export type EnsureProfileResult =
  | { status: 'exists'; profile: ProfileSummary }
  | { status: 'created'; profile: ProfileSummary }
  | { status: 'failed'; reason: string };

export interface EnsureProfileOptions {
  referralCode?: string | null;
  userType?: string | null;
}

type AuthUser = Pick<User, 'id' | 'email' | 'user_metadata'>;

const SIGNUP_ROLES = ['student', 'parent'];
const UNIQUE_VIOLATION = '23505';

export function namesFromAuthUser(user: AuthUser): { firstName: string; lastName: string } {
  const meta = user.user_metadata || {};
  const fullName: string = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
  const firstName = meta.given_name || meta.first_name || fullName.split(/\s+/)[0] || 'User';
  const lastName = meta.family_name || meta.last_name || fullName.split(/\s+/).slice(1).join(' ') || '';
  return { firstName, lastName };
}

/**
 * Makes sure a signed-in account has its row in `users`, creating it (with the
 * free first review) when it is missing.
 *
 * A Google account's row used to be created only by one browser call made
 * right after sign-in. When that call never ran or failed, the account stayed
 * signed in with no row: the balance read failed, the wizard showed the
 * paywall, and nothing ever repaired it. Server routes that need the row call
 * this instead of assuming it is there.
 *
 * Safe to call on every request and from parallel requests: an existing row is
 * returned untouched, and a second insert loses to the primary key.
 */
export async function ensureUserProfile(
  user: AuthUser,
  options: EnsureProfileOptions = {}
): Promise<EnsureProfileResult> {
  const supabaseAdmin = await getAdminClient();

  const findProfile = () =>
    supabaseAdmin
      .from('users')
      .select('first_name, last_name, email, referral_code_used')
      .eq('id', user.id)
      .maybeSingle();

  const { data: existing, error: findError } = await findProfile();
  if (findError) {
    console.error('ensureUserProfile: lookup failed', findError.code);
    return { status: 'failed', reason: `lookup failed ${findError.code ?? 'unknown'}` };
  }
  if (existing) {
    return { status: 'exists', profile: existing as ProfileSummary };
  }

  if (!user.email) {
    return { status: 'failed', reason: 'account has no email' };
  }

  const { firstName, lastName } = namesFromAuthUser(user);
  const profile: ProfileSummary = {
    email: user.email.toLowerCase(),
    first_name: firstName,
    last_name: lastName,
    referral_code_used: options.referralCode || null,
  };

  const { error: insertError } = await supabaseAdmin.from('users').insert({
    id: user.id,
    ...profile,
    // The role comes from the browser, so only the two sign-up roles pass.
    role: SIGNUP_ROLES.includes(options.userType ?? '') ? options.userType : 'student',
    is_active: true,
    credits: FREE_SIGNUP_CREDITS,
  });

  if (insertError) {
    if (insertError.code === UNIQUE_VIOLATION) {
      // Either a parallel request created this row a moment ago, or the email
      // already sits on a different account's row.
      const { data: raced } = await findProfile();
      if (raced) {
        return { status: 'exists', profile: raced as ProfileSummary };
      }
      console.error('ensureUserProfile: email already on another profile', user.id);
      return { status: 'failed', reason: 'email already on another profile' };
    }
    console.error('ensureUserProfile: insert failed', insertError.code);
    return { status: 'failed', reason: `insert failed ${insertError.code ?? 'unknown'}` };
  }

  return { status: 'created', profile };
}
