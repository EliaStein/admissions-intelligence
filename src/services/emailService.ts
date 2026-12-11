import 'server-only';
import { Resend } from 'resend';
import { ConfigService, CONFIG_KEYS } from './configService';
import { renderEssayFeedbackEmail } from './emailTemplates/essayFeedbackEmail';

// Must be an address on a domain verified in Resend (admissionsintelligence.ai).
export const EMAIL_FROM_ADDRESS = 'info@admissionsintelligence.ai';
export const EMAIL_FROM = `Admissions Intelligence <${EMAIL_FROM_ADDRESS}>`;

export class EmailService {
  private static client: Resend | null = null;

  private static async getClient(): Promise<Resend> {
    if (this.client) return this.client;

    const apiKey = await ConfigService.getConfigValue(CONFIG_KEYS.RESEND_API_KEY);
    if (!apiKey) {
      throw new Error('Resend API key not found in configuration');
    }

    this.client = new Resend(apiKey);
    return this.client;
  }

  public static async sendEssayFeedbackEmail(
    toEmail: string,
    studentName: string,
    essayType: string,
    feedback: string
  ): Promise<void> {
    try {
      const client = await this.getClient();
      const { subject, html, text } = renderEssayFeedbackEmail({
        studentName,
        essayType,
        feedbackMarkdown: feedback,
      });

      // The SDK reports API failures (bad key, unverified domain, rate limit)
      // in `error` instead of throwing; only network failures throw.
      const { error } = await client.emails.send({
        from: EMAIL_FROM,
        to: [toEmail],
        replyTo: EMAIL_FROM_ADDRESS,
        subject,
        html,
        text,
      });

      if (error) {
        throw new Error(`Resend rejected the email (${error.name}): ${error.message}`);
      }
    } catch (error) {
      console.error('Error sending essay feedback email:', error);
      throw new Error('Failed to send essay feedback email', { cause: error });
    }
  }
}
