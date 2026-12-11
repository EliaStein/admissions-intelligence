// Why this exists: when feedback generation fails the student's credit is
// refunded, and the only durable record of that failure is the refund row in
// `credit_transactions`. Netlify keeps function logs for about a day, so a
// failure that nobody looks at within that window used to be undiagnosable —
// every refund just said "feedback generation failed". The helpers here turn
// an error into a short reason that is safe to store in that row.

const MAX_REASON_LENGTH = 80;

/** Thrown by AIService when a review can't be generated. `reason` is short and
 * never contains provider messages, which can echo part of an API key. */
export class FeedbackGenerationError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    const clean = sanitizeReason(reason);
    super(`Failed to generate AI feedback (${clean})`);
    this.name = 'FeedbackGenerationError';
    this.reason = clean;
  }
}

function sanitizeReason(reason: string): string {
  const clean = reason
    .toLowerCase()
    .replace(/[^a-z0-9_ .-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_REASON_LENGTH);
  return clean || 'unknown';
}

/** Reason for an error thrown by the model provider's SDK: HTTP status plus
 * the provider's machine-readable error type (e.g. "anthropic 401
 * authentication_error", "anthropic no-response apiconnectiontimeouterror"). */
export function describeProviderError(error: unknown): string {
  const e = (error ?? {}) as { status?: unknown; type?: unknown; code?: unknown; name?: unknown };
  const status = typeof e.status === 'number' ? String(e.status) : 'no-response';
  const code = [e.type, e.code, e.name].find((v): v is string => typeof v === 'string' && v.length > 0);
  return sanitizeReason(`anthropic ${status} ${code ?? 'unknown'}`);
}

/** Reason for whatever the feedback step threw, for the refund ledger row. */
export function describeFeedbackFailure(error: unknown): string {
  if (error instanceof FeedbackGenerationError) return error.reason;

  // Supabase/PostgREST errors are plain objects with a `code`, not Errors.
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && code.length > 0) {
    return sanitizeReason(`saving feedback failed ${code}`);
  }

  if (error instanceof Error) return sanitizeReason(`unexpected ${error.name}`);
  return 'unknown';
}
