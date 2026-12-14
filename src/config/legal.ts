// Facts the privacy, terms and refund pages are built from. The pages read
// these so a number or a vendor is stated once and cannot drift between pages.

export const LEGAL_ENTITY = 'Admissions Intelligence LLC';
export const LEGAL_STATE = 'New York';
export const SITE_NAME = 'Admissions Intelligence';
export const SUPPORT_EMAIL = 'info@admissionsintelligence.ai';

// Change this whenever the wording of a legal page changes.
export const LEGAL_LAST_UPDATED = 'December 14, 2026';

export const MIN_AGE = 13;
export const ADULT_AGE = 18;
export const EU_CONSENT_AGE = 16; // below this, European law requires a parent's consent

// Refund policy terms.
export const REFUND_WINDOW_DAYS = 30; // an untouched purchase can be refunded this long after it was made
export const REVIEW_PROBLEM_WINDOW_DAYS = 14; // time to report a faulty review
export const DISPUTE_TALK_DAYS = 30; // time to try to settle a dispute informally before court

// Privacy policy terms.
export const PRIVACY_REQUEST_DAYS = 30; // time to answer an access or deletion request

export const LEGAL_ROUTES = {
  privacy: '/privacy',
  terms: '/terms',
  refunds: '/refunds',
} as const;

export interface ServiceProvider {
  // What the privacy page calls it. A company name only where the customer
  // already deals with that company directly (checkout, sign-in).
  label: string;
  // The actual companies behind the label. Not shown on the page; the tests
  // use it to check the list against the installed SDKs and scripts.
  vendors: string[];
  purpose: string;
  receives: string;
}

// Every outside company that handles user data, described by what it does.
// If the app starts or stops using a vendor, this list (and so the privacy
// page) has to change with it; tests/legalPages.test.ts checks it against the
// installed SDKs and scripts.
export const SERVICE_PROVIDERS: ServiceProvider[] = [
  {
    label: 'Database and sign-in provider',
    vendors: ['Supabase'],
    purpose: 'Stores accounts, essays and reviews, and runs sign-in',
    receives: 'Account details, essays, reviews and credit history',
  },
  {
    label: 'Website host',
    vendors: ['Netlify'],
    purpose: 'Hosts the website',
    receives: 'Everything you send to the site passes through it, along with your IP address',
  },
  {
    label: 'AI provider',
    vendors: ['Anthropic'],
    purpose: 'Its AI model writes the review',
    receives: 'The essay text and the essay prompt. Not your name or email',
  },
  {
    label: 'Stripe',
    vendors: ['Stripe'],
    purpose: 'Takes payments',
    receives: 'Your email, card details and what you bought',
  },
  {
    label: 'Email delivery service',
    vendors: ['Resend'],
    purpose: 'Sends our emails',
    receives: 'Your name, your email address and the content of the email',
  },
  {
    label: 'Google',
    vendors: ['Google'],
    purpose: 'Sign in with Google, and Google Analytics to measure site use',
    receives: 'Pages viewed, buttons clicked, the essay type and school you pick, device and approximate location. Never essay text',
  },
  {
    label: 'Advertising partner',
    vendors: ['Meta'],
    purpose: 'Measures how our ads perform, only if you accept all cookies',
    receives:
      'Page views, button clicks and checkout steps, and a scrambled copy of the name and email you type into forms, which it uses to match the visit to an account. Never essay text',
  },
  {
    label: 'Referral tool',
    vendors: ['Viral Loops'],
    purpose: 'Runs the referral program',
    receives:
      'Your name, email and referral code if you sign up through a referral link. It loads on every page, so it also sees your IP address',
  },
];

// The only companies the privacy page names. Everything else is described by
// type, so swapping a provider does not mean rewriting the policy.
export const NAMED_PROVIDERS = ['Stripe', 'Google'];
