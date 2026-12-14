// Facts the privacy, terms and refund pages are built from. The pages read
// these so a number or a vendor is stated once and cannot drift between pages.

export const LEGAL_ENTITY = 'Admissions Intelligence LLC';
export const LEGAL_STATE = 'New York';
export const SITE_NAME = 'Admissions Intelligence';
export const SUPPORT_EMAIL = 'info@admissionsintelligence.ai';

// Change this whenever the wording of a legal page changes.
export const LEGAL_LAST_UPDATED = 'December 13, 2026';

export const MIN_AGE = 13;
export const ADULT_AGE = 18;

// Refund policy terms.
export const REFUND_WINDOW_DAYS = 30; // unused credits can be refunded this long after purchase
export const REVIEW_PROBLEM_WINDOW_DAYS = 14; // time to report a faulty review
export const SUPPORT_REPLY_BUSINESS_DAYS = 3;

// Privacy policy terms.
export const PRIVACY_REQUEST_DAYS = 30; // time to answer an access or deletion request

export const LEGAL_ROUTES = {
  privacy: '/privacy',
  terms: '/terms',
  refunds: '/refunds',
} as const;

export interface ServiceProvider {
  name: string;
  purpose: string;
  receives: string;
}

// Every outside company that handles user data. If the app starts or stops
// using a vendor, this list (and so the privacy page) has to change with it;
// tests/legalPages.test.ts checks it against the installed SDKs and scripts.
export const SERVICE_PROVIDERS: ServiceProvider[] = [
  {
    name: 'Supabase',
    purpose: 'Stores accounts, essays and reviews, and runs sign-in',
    receives: 'Account details, essays, reviews and credit history',
  },
  {
    name: 'Netlify',
    purpose: 'Hosts the website',
    receives: 'Everything you send to the site passes through it, along with your IP address',
  },
  {
    name: 'Anthropic',
    purpose: 'Its AI model, Claude, writes the review',
    receives: 'The essay text and the essay prompt. Not your name or email',
  },
  {
    name: 'Stripe',
    purpose: 'Takes payments',
    receives: 'Your email, card details and what you bought',
  },
  {
    name: 'Resend',
    purpose: 'Sends our emails',
    receives: 'Your name, your email address and the content of the email',
  },
  {
    name: 'Google',
    purpose: 'Sign in with Google, and Google Analytics to measure site use',
    receives: 'Pages viewed, buttons clicked, device and approximate location. Never essay text',
  },
  {
    name: 'Meta',
    purpose: 'Measures how our Facebook and Instagram ads perform',
    receives: 'Page views and checkout events, tied to a cookie. Never essay text',
  },
  {
    name: 'Viral Loops',
    purpose: 'Runs the referral program',
    receives: 'Your name, email and referral code, if you sign up through a referral link or share one',
  },
];
