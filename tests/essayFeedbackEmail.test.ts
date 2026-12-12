import { describe, it, expect } from 'vitest';
import {
  renderEssayFeedbackEmail,
  ESSAY_FEEDBACK_SUBJECT,
} from '@/services/emailTemplates/essayFeedbackEmail';

const base = {
  studentName: 'Ada Lovelace',
  essayType: 'Supplemental Essay',
  feedbackMarkdown: '1. **Overall Verdict**\n   Strong start.\n\n- First point\n- Second point',
};

describe('renderEssayFeedbackEmail', () => {
  it('uses the subject students already know', () => {
    expect(renderEssayFeedbackEmail(base).subject).toBe(ESSAY_FEEDBACK_SUBJECT);
    expect(ESSAY_FEEDBACK_SUBJECT).toBe('Your Essay Feedback & Next-Step Suggestions 🌟');
  });

  it('renders the greeting, intro, feedback and sign-off', () => {
    const { html } = renderEssayFeedbackEmail(base);

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('Hi Ada Lovelace,');
    expect(html).toContain('Thank you for submitting your Supplemental Essay.');
    expect(html).toContain('<strong>Overall Verdict</strong>');
    expect(html).toContain('<li>First point</li>');
    expect(html).toContain('We’re excited to see how your essay evolves!');
    expect(html).toContain('Admissions Intelligence Team');
  });

  it('shrinks the paddings on phone-width screens', () => {
    const { html } = renderEssayFeedbackEmail(base);

    expect(html).toContain('@media only screen and (max-width: 480px)');
    for (const className of ['ai-outer', 'ai-card', 'ai-feedback']) {
      expect(html).toContain(`class="${className}"`);
    }
  });

  it('escapes the student name and essay type', () => {
    const { html } = renderEssayFeedbackEmail({
      ...base,
      studentName: '<img src=x onerror=alert(1)> & Co',
      essayType: '"Why us?" <b>essay</b>',
    });

    expect(html).not.toContain('<img src=x');
    expect(html).toContain('Hi &lt;img src=x onerror=alert(1)&gt; &amp; Co,');
    expect(html).toContain('&quot;Why us?&quot; &lt;b&gt;essay&lt;/b&gt;');
  });

  it('shows raw HTML in the feedback as text instead of rendering it', () => {
    const { html } = renderEssayFeedbackEmail({
      ...base,
      feedbackMarkdown:
        'Good work.\n\n<script>alert(1)</script>\n\nSee <a href="https://evil.example">this</a>.',
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<a href="https://evil.example">');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('gives a plain-text version with the feedback as written', () => {
    const { text } = renderEssayFeedbackEmail(base);

    expect(text).toContain('Hi Ada Lovelace,');
    expect(text).toContain('Thank you for submitting your Supplemental Essay.');
    expect(text).toContain(base.feedbackMarkdown);
    expect(text).toContain('Admissions Intelligence Team');
    expect(text).not.toContain('<p');
  });
});
