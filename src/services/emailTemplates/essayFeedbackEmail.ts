import { Marked } from 'marked';

export interface EssayFeedbackEmailInput {
  studentName: string;
  essayType: string;
  /** The review as the AI wrote it, in markdown. */
  feedbackMarkdown: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const ESSAY_FEEDBACK_SUBJECT = 'Your Essay Feedback & Next-Step Suggestions 🌟';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

// Raw HTML inside the markdown is shown as text instead of being passed
// through: the review is model output written about a user-supplied essay, so
// nothing in it should be able to add its own markup to the email.
const markdown = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
  },
});

const PARAGRAPH = 'margin: 0 0 20px 0;';

/**
 * The essay feedback email. This is the layout and copy of the SendGrid
 * dynamic template the app used before it moved to Resend, kept in the repo so
 * the design is versioned with the code that sends it. The one addition is the
 * media query: the original's 40px paddings left a phone about 145px of text
 * width, so they shrink on narrow screens.
 */
export function renderEssayFeedbackEmail(input: EssayFeedbackEmailInput): RenderedEmail {
  const studentName = input.studentName.trim();
  const essayType = input.essayType.trim();
  const feedbackHtml = markdown.parse(input.feedbackMarkdown, { async: false });

  const intro =
    `Thank you for submitting your ${essayType}. We’ve finished a close evaluation and put ` +
    'together detailed, section-by-section feedback to help you refine both the story and the ' +
    'craft. You’ll find it below:';
  const outro = 'We’re excited to see how your essay evolves!';
  const signature = 'Admissions Intelligence Team';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your Essay Feedback</title>
  <style>
    @media only screen and (max-width: 480px) {
      .ai-outer { padding: 12px !important; }
      .ai-card { padding: 20px !important; }
      .ai-feedback { padding: 14px !important; }
      .ai-feedback ol, .ai-feedback ul { padding-left: 24px !important; }
    }
  </style>
</head>
<body style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.6; color: #333333; margin: 0; padding: 0;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr>
      <td class="ai-outer" style="padding: 40px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; border: 1px solid #dddddd; border-radius: 5px;">
          <tr>
            <td class="ai-card" style="padding: 40px;">
              <p style="${PARAGRAPH}">Hi ${escapeHtml(studentName)},</p>
              <p style="${PARAGRAPH}">${escapeHtml(intro)}</p>
              <div class="ai-feedback" style="background-color: #f9f9f9; padding: 20px; border-radius: 5px; margin: 0 0 20px 0;">
${feedbackHtml}
              </div>
              <p style="${PARAGRAPH}">${escapeHtml(outro)}</p>
              <p style="margin: 0;">${escapeHtml(signature)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  const text = [
    `Hi ${studentName},`,
    intro,
    input.feedbackMarkdown.trim(),
    outro,
    signature,
  ].join('\n\n') + '\n';

  return { subject: ESSAY_FEEDBACK_SUBJECT, html, text };
}
