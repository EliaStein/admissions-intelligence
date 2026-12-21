import { describe, it, expect, vi, beforeEach } from 'vitest';
import Anthropic from '@anthropic-ai/sdk';
import { AIService, FEEDBACK_MODEL } from '@/services/aiService';
import { ConfigService } from '@/services/configService';
import { FeedbackGenerationError } from '@/services/feedbackError';

const create = vi.fn();

// Swap in a fake client so no request leaves the machine; the real SDK module
// stays loaded so its error classes behave as they do in production.
function useFakeClient() {
  vi.spyOn(AIService as unknown as { getClient: () => Promise<unknown> }, 'getClient').mockResolvedValue({
    beta: { messages: { create } },
  });
}

function reply(overrides: Record<string, unknown> = {}) {
  return {
    stop_reason: 'end_turn',
    stop_details: null,
    content: [
      { type: 'thinking', thinking: '' },
      { type: 'text', text: '**Overall Verdict** Strong start.' },
    ],
    ...overrides,
  };
}

const generate = () => AIService.generateFeedback('Why us?', 'My essay text', true, 3, 650);

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(FeedbackGenerationError);
    return (error as FeedbackGenerationError).reason;
  }
  throw new Error('expected generateFeedback to throw');
}

beforeEach(() => {
  vi.restoreAllMocks();
  create.mockReset();
  (AIService as unknown as { anthropicClient: unknown }).anthropicClient = null;
});

describe('AIService.generateFeedback — request', () => {
  it('sends the essay to Claude with the review prompt and no sampling overrides', async () => {
    useFakeClient();
    create.mockResolvedValue(reply());

    const feedback = await generate();
    expect(feedback).toBe('**Overall Verdict** Strong start.');

    const params = create.mock.calls[0][0];
    expect(params.model).toBe(FEEDBACK_MODEL);
    expect(params.system).toContain('Admissions Officer AI');
    expect(params.messages).toEqual([
      { role: 'user', content: 'Why us?\n\n---\n\nessay content (word count = 3 words):\nMy essay text' },
    ]);
    // This model rejects temperature/top_p and assistant prefill with a 400.
    expect(params).not.toHaveProperty('temperature');
    expect(params).not.toHaveProperty('top_p');
    expect(params.messages.at(-1).role).toBe('user');
  });

  it('returns only the text, not the thinking blocks', async () => {
    useFakeClient();
    create.mockResolvedValue(
      reply({ content: [{ type: 'thinking', thinking: 'private notes' }, { type: 'text', text: 'Part one. ' }, { type: 'text', text: 'Part two.' }] })
    );
    expect(await generate()).toBe('Part one. Part two.');
  });
});

describe('AIService.generateFeedback — failures carry a reason', () => {
  it('names the missing key without calling the API', async () => {
    vi.spyOn(ConfigService, 'getConfigValue').mockResolvedValue(null);
    expect(await reasonOf(generate())).toBe('missing anthropic_api_key env var');
    expect(create).not.toHaveBeenCalled();
  });

  it('reports an API error by status and type', async () => {
    useFakeClient();
    create.mockRejectedValue(
      Anthropic.APIError.generate(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, undefined, new Headers())
    );
    expect(await reasonOf(generate())).toBe('anthropic 401 authentication_error');
  });

  it('reports a timeout', async () => {
    useFakeClient();
    create.mockRejectedValue(new Anthropic.APIConnectionTimeoutError());
    expect(await reasonOf(generate())).toBe('anthropic no-response apiconnectiontimeouterror');
  });

  it('puts one overall deadline on the call so retries cannot outlast the request', async () => {
    useFakeClient();
    create.mockResolvedValue(reply());
    await generate();
    const options = create.mock.calls[0][1];
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(options.signal.aborted).toBe(false);
  });

  it('reports hitting that deadline', async () => {
    useFakeClient();
    create.mockRejectedValue(new Anthropic.APIUserAbortError());
    expect(await reasonOf(generate())).toBe('anthropic no-response apiuseraborterror');
  });

  it('treats a safety decline as a failure, not as feedback', async () => {
    useFakeClient();
    create.mockResolvedValue(reply({ stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'general_harms' }, content: [] }));
    expect(await reasonOf(generate())).toBe('anthropic refusal general_harms');
  });

  it('rejects a review that was cut off or came back empty', async () => {
    useFakeClient();
    create.mockResolvedValueOnce(reply({ stop_reason: 'max_tokens' }));
    expect(await reasonOf(generate())).toBe('anthropic max_tokens');

    create.mockResolvedValueOnce(reply({ content: [{ type: 'thinking', thinking: '' }] }));
    expect(await reasonOf(generate())).toBe('anthropic empty response');
  });
});

describe('AIService.processAIFeedbackRequest — required fields', () => {
  const request = (overrides: Record<string, unknown> = {}) => ({
    essay: {
      student_first_name: 'Gavin',
      student_last_name: '',
      student_email: 'student@example.com',
      student_college: null,
      selected_prompt: 'Why us?',
      personal_statement: true,
      essay_content: 'My essay text',
      ...overrides,
    },
    user_info: { user_id: 'user-1', email: 'student@example.com' },
  }) as unknown as Parameters<typeof AIService.processAIFeedbackRequest>[0];

  // A Google account with a one-word name has no last name. Requiring one
  // failed every review for those students before the model was called.
  it('reviews an essay from a student with no last name', async () => {
    useFakeClient();
    create.mockResolvedValue(reply());

    const result = await AIService.processAIFeedbackRequest(request());

    expect(create).toHaveBeenCalledTimes(1);
    expect(result.feedback).toBe('**Overall Verdict** Strong start.');
    expect(result.essay_analysis.student_name).toBe('Gavin');
  });

  it('names the missing field when one is really required', async () => {
    useFakeClient();

    const reason = await reasonOf(AIService.processAIFeedbackRequest(request({ student_first_name: '' })));

    expect(reason).toBe('missing required field student_first_name');
    expect(create).not.toHaveBeenCalled();
  });
});
