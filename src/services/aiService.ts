import 'server-only';

import Anthropic from '@anthropic-ai/sdk';
import { CONFIG_KEYS, ConfigService } from './configService';
import { API_PERSONAL_STATEMENT_AND_RULES_PROMPT, CAPS_FEEDBACK_PROMPT, SUPPLEMENTAL_FEEDBACK_PROMPT } from '../prompts/aiService.prompt';
import { AiFeedbackRequest, AiFeedbackResponse } from '../types/aiService';
import { FeedbackGenerationError, describeProviderError } from './feedbackError';

// The review is the product and volume is tiny, so this is chosen on quality:
// at a few cents a review the price gap to the smaller model doesn't matter.
export const FEEDBACK_MODEL = 'claude-sonnet-5-5';

// Thinking is always on for this model; effort sets how much. Measured on a
// full-length essay (2026-12-11): `medium` took 15-18s and `low` was no
// faster, because the time goes to writing the ~750-word review. Anything
// higher has to fit the deadline below, so measure before raising it.
const FEEDBACK_EFFORT = 'medium';

// A ceiling, not a target: the prompt asks for under 750 words. Thinking
// counts toward this number, so a tight cap would cut reviews off mid-sentence.
const MAX_OUTPUT_TOKENS = 16000;

// Netlify cuts a request off with a 504 after 30 seconds (measured on this
// site, 2026-12-11). The route consumes the credit before calling the model
// and refunds it in a catch block, so a request that is cut off would leave
// the student charged with an error page. The whole call, retries included,
// therefore gives up at 24s: that leaves time to refund and answer cleanly.
const FEEDBACK_DEADLINE_MS = 24_000;

export class AIService {

  private static anthropicClient: Anthropic | null = null;

  private static async getClient(): Promise<Anthropic> {
    if (this.anthropicClient) return this.anthropicClient;

    const apiKey = await ConfigService.getConfigValue(CONFIG_KEYS.ANTHROPIC_API_KEY);
    if (!apiKey) throw new FeedbackGenerationError('missing ANTHROPIC_API_KEY env var');

    // Retries (the SDK default, for overloads and dropped connections) are
    // safe because the deadline below bounds the total, not each attempt.
    return this.anthropicClient = new Anthropic({ apiKey, timeout: FEEDBACK_DEADLINE_MS });
  }

  private static constructSystemPrompt(isPersonalStatement: boolean, maxWordCount: number | null): string {
    const feedbackPrompt = isPersonalStatement ? CAPS_FEEDBACK_PROMPT : SUPPLEMENTAL_FEEDBACK_PROMPT;
    return `${feedbackPrompt}\n\n${API_PERSONAL_STATEMENT_AND_RULES_PROMPT(maxWordCount)}`;
  }

  public static countWords(text: string): number {
    return text.split(/\s+/).filter(word => word.length > 0).length;
  }

  public static async generateFeedback(
    essayPrompt: string,
    essayContent: string,
    isPersonalStatement: boolean,
    wordCount: number,
    maxWordCount: number | null
  ): Promise<string> {
    const client = await this.getClient();
    const systemPrompt = this.constructSystemPrompt(isPersonalStatement, maxWordCount);
    const userContent = `${essayPrompt}\n\n---\n\nessay content (word count = ${wordCount} words):\n${essayContent}`;

    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await client.beta.messages.create({
        model: FEEDBACK_MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }],
        output_config: { effort: FEEDBACK_EFFORT },
        // If a safety classifier declines the request, let the API retry it on
        // the model Anthropic recommends instead of returning nothing.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      }, { signal: AbortSignal.timeout(FEEDBACK_DEADLINE_MS) });
    } catch (error) {
      console.error('Anthropic API error:', error);
      throw new FeedbackGenerationError(describeProviderError(error));
    }

    // A decline is a normal 200 response, so it has to be checked for
    // explicitly; an essay on a sensitive topic can trigger one.
    if (response.stop_reason === 'refusal') {
      const category = response.stop_details?.category ?? 'uncategorized';
      throw new FeedbackGenerationError(`anthropic refusal ${category}`);
    }
    if (response.stop_reason === 'max_tokens') {
      throw new FeedbackGenerationError('anthropic max_tokens');
    }

    const feedback = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text')
      .map(block => block.text)
      .join('')
      .trim();

    if (!feedback) throw new FeedbackGenerationError('anthropic empty response');
    return feedback;
  }

  public static validateEssayRequest(body: AiFeedbackRequest): { isValid: boolean; error?: string } {
    if (!body.essay) {
      return { isValid: false, error: 'Essay data is required' };
    }

    const { essay } = body;
    // word_count (the prompt's stated limit) is deliberately NOT required: it
    // is absent whenever the school states no limit, and a falsy check here
    // would reject those submissions outright.
    // student_last_name is not required either: a Google account whose name
    // is one word ("Gavin") has a profile with a blank last name, and
    // requiring it failed every review for those students (2026-12-18/21).
    const requiredFields = [
      'student_first_name',
      'student_email',
      'selected_prompt',
      'essay_content'
    ];

    for (const field of requiredFields) {
      if (!essay[field as keyof typeof essay]) {
        return { isValid: false, error: `Missing required field: ${field}` };
      }
    }

    return { isValid: true };
  }

  public static async processAIFeedbackRequest(body: AiFeedbackRequest): Promise<AiFeedbackResponse> {
    const validation = this.validateEssayRequest(body);
    // A FeedbackGenerationError so the refund row names the missing field; a
    // plain Error was recorded only as "unexpected error".
    if (!validation.isValid) throw new FeedbackGenerationError(validation.error ?? 'invalid essay request');

    const { essay } = body;
    const calculatedWordCount = this.countWords(essay.essay_content);

    const feedback = await this.generateFeedback(
      essay.selected_prompt,
      essay.essay_content,
      essay.personal_statement,
      calculatedWordCount,
      essay.word_count ?? null
    );

    return {
      success: true,
      message: 'AI feedback generated successfully',
      feedback: feedback,
      essay_analysis: {
        word_count: calculatedWordCount,
        character_count: essay.essay_content.length,
        essay_type: essay.personal_statement ? 'Personal Statement' : 'Supplemental Essay',
        student_name: `${essay.student_first_name} ${essay.student_last_name ?? ''}`.trim(),
        prompt: essay.selected_prompt
      },
      generated_at: new Date().toISOString(),
      essay_id: essay.id || 'pending'
    };
  }
}
