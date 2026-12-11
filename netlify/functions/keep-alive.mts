// Keeps the Supabase project from being auto-paused.
//
// The database is on Supabase's Free plan, which pauses a project after about
// a week of low activity. A paused project takes the whole app down — sign-in,
// sign-up and essay submission all fail — until someone clicks Resume in the
// dashboard. That happened six times in 2026, including two days before the
// Common App opened. Supabase's guidance is that a few database requests a day
// are enough to stay active, so this makes one cheap read every six hours.
//
// It reads `schools` through the public REST API with the anon key: that table
// is world-readable by policy, so no secret is involved.

import { supabaseAnonKey, supabaseUrl } from '../../src/config/supabase';

export default async function keepAlive(): Promise<Response> {
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/schools?select=id&limit=1`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
    });

    if (!res.ok) {
      // A paused project answers with an error rather than data. Log loudly:
      // this is the signal that the database needs resuming by hand.
      console.error(`keep-alive: database answered ${res.status}; it may be paused`);
      return new Response('database unavailable', { status: 502 });
    }

    console.log('keep-alive: database reachable');
    return new Response('ok');
  } catch (error) {
    console.error('keep-alive: request failed', error);
    return new Response('request failed', { status: 502 });
  }
}

export const config = {
  schedule: '0 */6 * * *',
};
