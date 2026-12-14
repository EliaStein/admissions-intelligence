import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import { FREE_SIGNUP_CREDITS } from '@/config/products';
import { ADVISING_PARTNER_NAME } from '@/config/advising';
import {
  ADULT_AGE,
  DISPUTE_TALK_DAYS,
  LEGAL_ENTITY,
  LEGAL_ROUTES,
  LEGAL_STATE,
  MIN_AGE,
  SITE_NAME,
  SUPPORT_EMAIL,
} from '@/config/legal';

export const metadata: Metadata = {
  title: `Terms of Service | ${SITE_NAME}`,
  description: `The terms for using ${SITE_NAME}: who can use it, how credits work, and what the feedback is and is not.`,
  alternates: { canonical: `https://admissionsintelligence.ai${LEGAL_ROUTES.terms}` },
};

export default function TermsPage() {
  const email = <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
  const freeReviews = FREE_SIGNUP_CREDITS === 1 ? 'one free review' : `${FREE_SIGNUP_CREDITS} free reviews`;

  return (
    <LegalPage title="Terms of Service" current={LEGAL_ROUTES.terms}>
      <p>
        These terms are an agreement between you and {LEGAL_ENTITY} (“we”, “us”), the {LEGAL_STATE} company that runs{' '}
        {SITE_NAME}. By creating an account or using the service, you agree to them. If you do not agree, please do
        not use the service.
      </p>

      <h2>1. Who can use the service</h2>
      <ul>
        <li>You must be at least {MIN_AGE} years old.</li>
        <li>
          If you are under {ADULT_AGE}, you need a parent or guardian’s permission, and they agree to these terms for
          you.
        </li>
        <li>Parents and guardians may create an account and submit essays for their own student.</li>
      </ul>

      <h2>2. What the service is</h2>
      <ul>
        <li>You submit a college essay and receive a written review of it.</li>
        <li>Reviews are written by an AI model, not by a person.</li>
        <li>
          A review is advice. It can be wrong or incomplete, and you decide what to change. It is not a substitute
          for a counselor or advisor.
        </li>
        <li>We do not guarantee admission to any college, and no review is a prediction of an admissions decision.</li>
      </ul>

      <h3>Academic integrity</h3>
      <ul>
        <li>
          We give feedback. We do not write or rewrite essays for you, and the essay you submit must be the
          student’s own work.
        </li>
        <li>
          Colleges and application platforms set their own rules on AI and outside help. You are responsible for
          following the rules of each one you apply to.
        </li>
      </ul>

      <h2>3. Your essays</h2>
      <ul>
        <li>Your essays are yours. We claim no ownership of them.</li>
        <li>
          You give us permission to store and process them so we can provide the service, as described in our{' '}
          <Link href={LEGAL_ROUTES.privacy}>Privacy Policy</Link>.
        </li>
        <li>
          Submit only your own essay, or your student’s essay if you are their parent or guardian. Do not submit
          someone else’s work without their permission.
        </li>
        <li>The review we send you is yours to use for your own applications.</li>
        <li>
          We may use combined information that does not identify anyone, such as how many essays were reviewed or
          how long reviews take, to improve the service.
        </li>
      </ul>

      <h2>4. Your account</h2>
      <ul>
        <li>Give accurate information when you sign up.</li>
        <li>Keep your password private. You are responsible for what happens on your account.</li>
        <li>Tell us at {email} if you think someone else has used it.</li>
      </ul>

      <h2>5. Credits and payment</h2>
      <ul>
        <li>One credit buys one review of one essay.</li>
        <li>
          Each person gets {freeReviews} with a new account. Creating extra accounts to collect more free reviews is
          not allowed.
        </li>
        <li>Prices are shown before you pay and are in US dollars. Payments are processed by Stripe.</li>
        <li>Credits do not expire. They cannot be transferred or sold.</li>
        <li>If we cannot produce a review, the credit goes back to your account automatically.</li>
        <li>
          Refunds follow our <Link href={LEGAL_ROUTES.refunds}>Refund Policy</Link>.
        </li>
        <li>We may change prices. A change never affects credits you have already bought.</li>
      </ul>

      <h2>6. Referrals</h2>
      <p>
        If we run a referral program, the reward and how to earn it are described on the site at the time. Referring
        yourself or creating accounts to earn rewards is not allowed. We may change or end the program, and we may
        remove rewards earned by breaking these rules.
      </p>

      <h2>7. What you may not do</h2>
      <ul>
        <li>Break the law or submit content you have no right to share.</li>
        <li>Try to break, overload or get around the security of the site.</li>
        <li>Copy the site or collect its content with automated tools.</li>
        <li>Resell reviews or offer the service to others as your own.</li>
      </ul>
      <p>We may limit unusually heavy use, such as submitting the same essay many times in a short period.</p>

      <h2>8. Advising calls</h2>
      <p>
        The site links to {ADVISING_PARTNER_NAME}, an affiliated college advising firm. Advising is a separate
        service with its own terms and prices. Nothing you buy here includes it.
      </p>

      <h2>9. Our content</h2>
      <p>
        The site, its software and its design belong to us. You may use them only to use the service as these terms
        allow.
      </p>

      <h2>10. Ending your account</h2>
      <ul>
        <li>You can stop using the service at any time and ask us to delete your account.</li>
        <li>We may suspend or close an account that breaks these terms.</li>
      </ul>

      <h2>11. No warranties</h2>
      <p>
        The service is provided “as is”. To the extent the law allows, we make no promises that it will be
        uninterrupted or error-free, or that a review will be accurate or will improve your result.
      </p>

      <h2>12. Limit of liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential losses, including admissions
        outcomes. Our total liability for any claim about the service is limited to the amount you paid us in the 12
        months before the claim, or $100 if that is more. Some places do not allow these limits, so they may not
        apply to you.
      </p>

      <h2>13. Disputes and governing law</h2>
      <p>
        If you have a problem with the service, email {email} first. You and we agree to spend {DISPUTE_TALK_DAYS}{' '}
        days trying to settle it informally before either of us goes to court.
      </p>
      <p>
        These terms are governed by the laws of the State of {LEGAL_STATE}. Disputes will be heard in the state or
        federal courts located in {LEGAL_STATE}, unless the law where you live gives you the right to bring them
        elsewhere.
      </p>

      <h2>14. Changes to these terms</h2>
      <p>
        If we change these terms we will update the date at the top. If the change is significant, we will email
        account holders before it takes effect. Using the service after that means you accept the new terms.
      </p>

      <h2>15. Contact</h2>
      <p>Questions about these terms go to {email}.</p>
    </LegalPage>
  );
}
