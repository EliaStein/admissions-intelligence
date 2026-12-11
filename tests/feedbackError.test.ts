import { describe, it, expect } from 'vitest';
import {
  FeedbackGenerationError,
  describeFeedbackFailure,
  describeProviderError,
} from '@/services/feedbackError';

describe('describeProviderError', () => {
  it('reports the HTTP status and provider code', () => {
    expect(describeProviderError({ status: 429, type: 'rate_limit_error' })).toBe(
      'anthropic 429 rate_limit_error'
    );
    expect(describeProviderError({ status: 401, type: 'authentication_error' })).toBe(
      'anthropic 401 authentication_error'
    );
  });

  it('never includes the provider message, which can echo part of the key', () => {
    const reason = describeProviderError({
      status: 401,
      type: 'authentication_error',
      message: 'invalid x-api-key: sk-ant-abc123',
    });
    expect(reason).not.toContain('sk-');
    expect(reason).not.toContain('abc123');
  });

  it('copes with errors that carry no status or code', () => {
    expect(describeProviderError(new Error('socket hang up'))).toBe('anthropic no-response error');
    expect(describeProviderError(undefined)).toBe('anthropic no-response unknown');
  });
});

describe('describeFeedbackFailure', () => {
  it('uses the reason carried by a FeedbackGenerationError', () => {
    expect(describeFeedbackFailure(new FeedbackGenerationError('anthropic 402 billing_error'))).toBe(
      'anthropic 402 billing_error'
    );
  });

  it('labels database errors by their code', () => {
    expect(describeFeedbackFailure({ code: '42501', message: 'permission denied' })).toBe(
      'saving feedback failed 42501'
    );
  });

  it('falls back to a generic reason', () => {
    expect(describeFeedbackFailure(new TypeError('x is not a function'))).toBe('unexpected typeerror');
    expect(describeFeedbackFailure('boom')).toBe('unknown');
  });

  it('keeps reasons short enough for a ledger description', () => {
    const long = new FeedbackGenerationError('x'.repeat(500));
    expect(long.reason.length).toBeLessThanOrEqual(80);
  });
});
