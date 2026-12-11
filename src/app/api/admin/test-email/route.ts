import { NextRequest, NextResponse } from 'next/server';
import { AdminGuard } from '../../../../lib/admin-guard';
import { EmailService } from '../../../../services/emailService';

const SAMPLE_FEEDBACK = `**This is a test email.** It was sent from the admin dashboard to check that feedback emails are being delivered. No essay was reviewed.

1. **Overall Verdict**
   A sample verdict sentence, so you can see how a numbered section looks.

2. **Key Strengths**

- First sample strength.
- Second sample strength, with *emphasis* and a [link](https://admissionsintelligence.ai).

3. **Priority Improvements**

- First sample improvement.
- Second sample improvement.

**1. Topic & Originality of Perspective**
A sample paragraph of detailed commentary. Real feedback has several of these, one per area of the essay.
`;

/**
 * Sends a sample feedback email through the production email path. The
 * recipient is always the signed-in admin's own address and is never read from
 * the request, so this cannot be used to email anyone else.
 */
export async function POST(request: NextRequest) {
  const guardResult = await AdminGuard.validate(request);
  if (!guardResult.success) {
    return guardResult.response;
  }

  const toEmail = guardResult.user.email;
  if (!toEmail) {
    return NextResponse.json(
      { error: 'Your admin account has no email address to send to' },
      { status: 400 }
    );
  }

  try {
    await EmailService.sendEssayFeedbackEmail(
      toEmail,
      'Admin',
      'Personal Statement',
      SAMPLE_FEEDBACK
    );
    return NextResponse.json({ success: true, sentTo: toEmail });
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const reason = cause instanceof Error ? cause.message : 'Unknown error';
    return NextResponse.json({ error: 'Test email failed', reason }, { status: 502 });
  }
}
