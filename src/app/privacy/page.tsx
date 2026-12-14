import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/LegalPage';
import { CookieSettingsLink } from '@/components/CookieSettingsLink';
import {
  ADULT_AGE,
  EU_CONSENT_AGE,
  LEGAL_ENTITY,
  LEGAL_ROUTES,
  LEGAL_STATE,
  MIN_AGE,
  PRIVACY_REQUEST_DAYS,
  SERVICE_PROVIDERS,
  SITE_NAME,
  SUPPORT_EMAIL,
} from '@/config/legal';

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description: `What ${SITE_NAME} collects, who handles it, and how to have it deleted.`,
  alternates: { canonical: `https://admissionsintelligence.ai${LEGAL_ROUTES.privacy}` },
};

export default function PrivacyPage() {
  const email = <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

  return (
    <LegalPage title="Privacy Policy" current={LEGAL_ROUTES.privacy}>
      <p>
        {SITE_NAME} gives students written feedback on their college essays. This page says what we collect to do
        that, who else handles it, and how to get it deleted.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We collect what we need to review your essay, run your account and take payment.</li>
        <li>We do not sell your personal information.</li>
        <li>We do not share your essays with colleges, schools or counselors.</li>
        <li>We do not use your essays to train AI models.</li>
        <li>You can ask us to delete your account, essays and reviews at any time.</li>
      </ul>

      <h2>Who we are</h2>
      <p>
        {SITE_NAME} is run by {LEGAL_ENTITY}, a {LEGAL_STATE} company. “We” and “us” on this page mean that company.
        Reach us at {email}.
      </p>

      <h2>What we collect</h2>
      <h3>Account details</h3>
      <p>
        Your first and last name, your email address, and whether you are a student or a parent. If you sign up with
        a password, our sign-in provider stores it in scrambled form and we cannot read it. If you sign in with
        Google, Google sends us your name and email address.
      </p>
      <h3>Essays and reviews</h3>
      <p>
        The essay you paste or upload, the school and prompt you choose, the student name and email you enter with
        it, and the review we send back. If you upload a file, we read the text out of it and do not keep the file.
      </p>
      <h3>Payments</h3>
      <p>
        Stripe collects your card details when you buy credits. We never see or store your full card number. We keep
        a record of what you bought, when, and how many credits you have used.
      </p>
      <h3>How you use the site</h3>
      <p>
        Pages you visit, buttons you click, the type of essay and school you pick, your device and browser, and your
        approximate location based on your IP address. This is collected with cookies, which you control (see{' '}
        <a href="#cookies">Cookies and tracking</a>). It never includes your essay text.
      </p>
      <h3>Referrals</h3>
      <p>
        If you sign up through a referral link or share your own, we record your name, email and referral code so the
        right person gets the reward.
      </p>
      <h3>Messages</h3>
      <p>Anything you send us by email.</p>

      <h2>How we use it</h2>
      <ul>
        <li>To write your review and email it to you.</li>
        <li>To run your account and keep track of your credits.</li>
        <li>To take payments and issue refunds.</li>
        <li>To answer your questions.</li>
        <li>
          To fix problems and improve the quality of our feedback. For this, a small number of our staff may read
          essays and reviews. We may also use combined figures that identify no one, such as how many essays were
          reviewed.
        </li>
        <li>To see how the site and our ads are performing.</li>
        <li>To run the referral program.</li>
        <li>
          To email you about your account and, now and then, about the service. Every marketing email has an
          unsubscribe link.
        </li>
      </ul>

      <h2>How AI is used</h2>
      <p>
        Your review is written by an AI model run by an outside AI provider. To get the review, we send that
        provider the text of your essay and the essay prompt. We do not send your name or email address, though
        anything you wrote inside the essay itself is included. We do not use your essays to train AI models, and our
        provider’s terms say it does not train its models on them either.
      </p>

      <h2>Who else handles your information</h2>
      <p>
        These are the outside companies that process information for us so the service can run. No one else receives
        it. Email {email} if you want the name of any of them.
      </p>
      <ul>
        {SERVICE_PROVIDERS.map(provider => (
          <li key={provider.label}>
            <strong>{provider.label}.</strong> {provider.purpose}.
            <br />
            <span className="text-gray-600">Receives: {provider.receives}.</span>
          </li>
        ))}
      </ul>
      <p>
        If you book a call with Great Expectations Advising from our site, you give your details to them directly on
        their booking page. We do not pass them your account or your essays.
      </p>
      <p>
        We may also disclose information if the law requires it, or to a buyer if the business is sold. A buyer would
        have to honor this policy.
      </p>

      <h2 id="cookies">Cookies and tracking</h2>
      <p>The site asks for your choice the first time you visit. There are three kinds of storage:</p>
      <ul>
        <li>
          <strong>Necessary.</strong> Storage in your browser that keeps you signed in, remembers your cookie choice,
          and saves an essay you have started so you do not lose it. The referral tool also loads on every page.
          These are always on.
        </li>
        <li>
          <strong>Analytics.</strong> Google Analytics counts visits and shows us which pages work. In the EU, the
          UK and the rest of Europe it stays off unless you accept. Elsewhere it is on until you choose “Necessary
          only”.
        </li>
        <li>
          <strong>Advertising.</strong> A tracker from our advertising partner measures how our ads perform. It is
          off everywhere unless you choose “Accept all”. When it is on, that partner may also use what it learns to
          show you ads on its own platforms.
        </li>
      </ul>
      <p>
        Change your choice at any time with <CookieSettingsLink className="underline text-primary-700" /> here or at
        the bottom of any page. If your browser sends a Global Privacy Control signal, analytics and advertising stay
        off unless you turn them on. The site works the same either way.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your account, essays and reviews until you ask us to delete them, so you can come back to past
        reviews. We keep payment records for as long as tax and accounting rules require.
      </p>

      <h2>Your choices</h2>
      <p>
        Email {email} from the address on your account to get a copy of your information, correct it, or have it
        deleted. We will act on it within {PRIVACY_REQUEST_DAYS} days. Deleting your account removes your essays and
        reviews as well. We honor these requests wherever you live, and we will never treat you differently for
        making one.
      </p>

      <h2>Students under {ADULT_AGE}</h2>
      <p>
        The service is not for children under {MIN_AGE}, and we do not knowingly collect their information. If you are{' '}
        {MIN_AGE} to {ADULT_AGE - 1}, use it only with a parent or guardian’s permission. Parents and guardians can
        email {email} to see or delete their student’s information.
      </p>

      <h2 id="europe">If you live in Europe or the UK</h2>
      <ul>
        <li>
          <strong>Who is responsible.</strong> {LEGAL_ENTITY} decides how your information is used (the
          “controller”).
        </li>
        <li>
          <strong>Why we are allowed to use it.</strong> To provide the service you asked for (contract). With your
          consent, for analytics and advertising cookies. For our legitimate interest in keeping the service secure
          and making it better. To meet legal duties, such as keeping payment records.
        </li>
        <li>
          <strong>Your rights.</strong> You can ask for a copy of your information, have it corrected or deleted,
          ask us to limit or stop using it, receive it in a portable form, and withdraw consent at any time. You can
          also complain to your local data protection authority.
        </li>
        <li>
          <strong>Under {EU_CONSENT_AGE}.</strong> A parent or guardian must give consent for you.
        </li>
        <li>
          <strong>Transfers.</strong> Your information is sent to and processed in the United States, where privacy
          law differs from yours.
        </li>
      </ul>

      <h2 id="california">If you live in California</h2>
      <ul>
        <li>
          <strong>Your rights.</strong> You can ask what personal information we hold about you, have it corrected
          or deleted, and you will not be treated differently for asking. What we collect and why is set out above.
        </li>
        <li>
          <strong>Selling and sharing.</strong> We do not sell personal information. If you choose “Accept all”
          cookies, the advertising tracker may count as “sharing” for advertising under California law. Choose “Necessary
          only”, or use a browser that sends a Global Privacy Control signal, and it stays off.
        </li>
        <li>
          <strong>How to ask.</strong> Email {email}. You may have someone you authorize ask for you.
        </li>
      </ul>

      <h2>Security</h2>
      <p>
        Information is encrypted on its way to us and where it is stored, and access is limited to the people who
        need it to run the service. No system is perfectly secure, so we cannot promise that nothing will ever go
        wrong. If a breach affects you, we will tell you.
      </p>

      <h2>Where it is stored</h2>
      <p>
        We operate from the United States and store information there. If you use the service from another country,
        your information is transferred to and processed in the United States.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy we will update the date at the top. If the change is significant, we will email
        account holders before it takes effect.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy go to {email}. See also our <Link href={LEGAL_ROUTES.terms}>Terms of Service</Link>{' '}
        and <Link href={LEGAL_ROUTES.refunds}>Refund Policy</Link>.
      </p>
    </LegalPage>
  );
}
