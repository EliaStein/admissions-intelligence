import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { send, ResendMock } = vi.hoisted(() => {
  const send = vi.fn();
  // A regular function so it can be called with `new`.
  const ResendMock = vi.fn(function () {
    return { emails: { send } };
  });
  return { send, ResendMock };
});

vi.mock('resend', () => ({ Resend: ResendMock }));

// EmailService caches its client, so each test loads a fresh copy.
async function loadService() {
  vi.resetModules();
  return (await import('@/services/emailService')).EmailService;
}

const FEEDBACK = '**Overall Verdict**\n\n- A clear strength';

beforeEach(() => {
  send.mockReset();
  ResendMock.mockClear();
  send.mockResolvedValue({ data: { id: 'email-1' }, error: null });
  vi.stubEnv('RESEND_API_KEY', 're_test_key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('EmailService.sendEssayFeedbackEmail', () => {
  it('sends the rendered feedback through Resend from the info@ address', async () => {
    const EmailService = await loadService();
    await EmailService.sendEssayFeedbackEmail(
      'student@example.com',
      'Ada Lovelace',
      'Personal Statement',
      FEEDBACK
    );

    expect(ResendMock).toHaveBeenCalledWith('re_test_key');
    expect(send).toHaveBeenCalledTimes(1);

    const message = send.mock.calls[0][0];
    expect(message.from).toBe('Admissions Intelligence <info@admissionsintelligence.ai>');
    expect(message.to).toEqual(['student@example.com']);
    expect(message.replyTo).toBe('info@admissionsintelligence.ai');
    expect(message.subject).toBe('Your Essay Feedback & Next-Step Suggestions 🌟');
    expect(message.html).toContain('Hi Ada Lovelace,');
    expect(message.html).toContain('Thank you for submitting your Personal Statement.');
    expect(message.html).toContain('<strong>Overall Verdict</strong>');
    expect(message.html).toContain('<li>A clear strength</li>');
    expect(message.text).toContain('**Overall Verdict**');
  });

  it('creates the Resend client once and reuses it', async () => {
    const EmailService = await loadService();
    await EmailService.sendEssayFeedbackEmail('a@example.com', 'A', 'Supplemental Essay', FEEDBACK);
    await EmailService.sendEssayFeedbackEmail('b@example.com', 'B', 'Supplemental Essay', FEEDBACK);

    expect(ResendMock).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('throws when Resend returns an error, keeping the reason as the cause', async () => {
    send.mockResolvedValue({
      data: null,
      error: { name: 'validation_error', message: 'The domain is not verified.' },
    });
    const EmailService = await loadService();

    const failure = await EmailService.sendEssayFeedbackEmail(
      'student@example.com',
      'Ada Lovelace',
      'Personal Statement',
      FEEDBACK
    ).catch((error: Error) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe('Failed to send essay feedback email');
    expect(((failure as Error).cause as Error).message).toBe(
      'Resend rejected the email (validation_error): The domain is not verified.'
    );
  });

  it('throws when the network call itself fails', async () => {
    send.mockRejectedValue(new Error('fetch failed'));
    const EmailService = await loadService();

    await expect(
      EmailService.sendEssayFeedbackEmail('student@example.com', 'Ada', 'Personal Statement', FEEDBACK)
    ).rejects.toThrow('Failed to send essay feedback email');
  });

  it('throws without calling Resend when RESEND_API_KEY is not set', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const EmailService = await loadService();

    const failure = await EmailService.sendEssayFeedbackEmail(
      'student@example.com',
      'Ada',
      'Personal Statement',
      FEEDBACK
    ).catch((error: Error) => error);

    expect((failure as Error).message).toBe('Failed to send essay feedback email');
    expect(((failure as Error).cause as Error).message).toBe(
      'Resend API key not found in configuration'
    );
    expect(ResendMock).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});
