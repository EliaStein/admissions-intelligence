import { describe, it, expect } from 'vitest';
import {
  FeedbackGenerationError,
  describeFeedbackFailure,
  describeOpenAIError,
} from '@/services/feedbackError';

describe('describeOpenAIError', () => {
  it('reports the HTTP status and provider code', () => {
    expect(describeOpenAIError({ status: 429, code: 'insufficient_quota' })).toBe(
      'openai 429 insufficient_quota'
    );
    expect(describeOpenAIError({ status: 401, code: 'invalid_api_key' })).toBe(
      'openai 401 invalid_api_key'
    );
  });

  it('never includes the provider message, which can echo part of the key', () => {
    const reason = describeOpenAIError({
      status: 401,
      code: 'invalid_api_key',
      message: 'Incorrect API key provided: sk-proj-abc123',
    });
    expect(reason).not.toContain('sk-');
    expect(reason).not.toContain('abc123');
  });

  it('copes with errors that carry no status or code', () => {
    expect(describeOpenAIError(new Error('socket hang up'))).toBe('openai no-response error');
    expect(describeOpenAIError(undefined)).toBe('openai no-response unknown');
  });
});

describe('describeFeedbackFailure', () => {
  it('uses the reason carried by a FeedbackGenerationError', () => {
    expect(describeFeedbackFailure(new FeedbackGenerationError('openai 429 insufficient_quota'))).toBe(
      'openai 429 insufficient_quota'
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
