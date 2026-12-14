import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import {
  LEGAL_ROUTES,
  REFUND_WINDOW_DAYS,
  REVIEW_PROBLEM_WINDOW_DAYS,
  SITE_NAME,
  SUPPORT_EMAIL,
  SUPPORT_REPLY_BUSINESS_DAYS,
} from '@/config/legal';

export const metadata: Metadata = {
  title: `Refund Policy | ${SITE_NAME}`,
  description: `When ${SITE_NAME} refunds essay review credits, and how to ask.`,
  alternates: { canonical: `https://admissionsintelligence.ai${LEGAL_ROUTES.refunds}` },
};

export default function RefundsPage() {
  const email = <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

  return (
    <LegalPage title="Refund Policy" current={LEGAL_ROUTES.refunds}>
      <h2>The short version</h2>
      <ul>
        <li>
          <strong>Unused credits:</strong> full refund within {REFUND_WINDOW_DAYS} days of purchase.
        </li>
        <li>
          <strong>Used credits:</strong> not refundable, because the review is delivered as soon as you submit.
        </li>
        <li>
          <strong>A review that failed or came back broken:</strong> you get the credit back.
        </li>
        <li>
          <strong>Billing mistakes:</strong> always refunded in full.
        </li>
      </ul>

      <h2>Unused credits</h2>
      <p>
        If you bought credits and have not used them, email us within {REFUND_WINDOW_DAYS} days of the purchase and
        we will refund them. If you bought a pack and used part of it, we refund the unused credits at the price you
        paid per credit.
      </p>
      <p>
        After {REFUND_WINDOW_DAYS} days we do not refund credits, but they never expire, so you can still use them.
      </p>

      <h2>Used credits</h2>
      <p>
        A credit is used when you submit an essay and receive its review. Because the review is delivered right
        away, a used credit is not refundable. Disagreeing with the feedback is not grounds for a refund, but we do
        want to hear about it.
      </p>

      <h2>When a review goes wrong</h2>
      <ul>
        <li>
          <strong>The review could not be produced.</strong> The credit goes back to your account automatically. You
          do not need to do anything.
        </li>
        <li>
          <strong>The review is blank, cut off, or about the wrong essay.</strong> Email us within{' '}
          {REVIEW_PROBLEM_WINDOW_DAYS} days. We will run it again or return the credit, whichever you prefer.
        </li>
      </ul>

      <h2>Billing mistakes</h2>
      <p>
        If you were charged twice, or charged for something you did not buy, tell us and we will refund it in full,
        however long ago it happened.
      </p>

      <h2>Free and reward credits</h2>
      <p>
        Your first review is free, and referral rewards are free credits too. Free credits have no cash value and
        cannot be refunded. When we count your unused credits, we treat the free ones as the first ones you used, so
        the credits left are the ones you paid for.
      </p>

      <h2>How to ask</h2>
      <p>
        Email {email} from the address on your account and tell us the date of the purchase. We reply within{' '}
        {SUPPORT_REPLY_BUSINESS_DAYS} business days. Refunds go back to the card or payment method you used, through
        Stripe, and usually show up 5 to 10 business days after we send them.
      </p>
      <p>
        If you see a charge you do not recognize, please email us before disputing it with your bank. We can usually
        sort it out faster.
      </p>

      <p>
        See also our <Link href={LEGAL_ROUTES.terms}>Terms of Service</Link> and{' '}
        <Link href={LEGAL_ROUTES.privacy}>Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
