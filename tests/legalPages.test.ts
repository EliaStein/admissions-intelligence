import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href }, children),
}));
// The header needs a signed-in session and a router; the legal pages are
// tested without it.
vi.mock('@/components/Header', () => ({ Header: () => null }));
vi.mock('@/components/auth/GoogleAuthButton', () => ({
  GoogleAuthButton: () => React.createElement('button', null, 'Google'),
}));
vi.mock('@/services/authService', () => ({ authService: {} }));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => new Proxy({}, { get: () => () => {} }) }));
// The purchase page as a signed-in user sees it.
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 's@example.com' }, loading: false }),
}));
vi.mock('@/components/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
}));
vi.mock('@/app/utils/user-fetch', () => ({ UserFetch: { get: async () => ({ credits: 0 }), post: async () => ({}) } }));

import PrivacyPage from '@/app/privacy/page';
import TermsPage from '@/app/terms/page';
import RefundsPage from '@/app/refunds/page';
import sitemap from '@/app/sitemap';
import PurchaseCreditsPage from '@/app/purchase-credits/page';
import { Footer } from '@/components/Footer';
import { LegalConsentNote } from '@/components/LegalConsentNote';
import { CreateAccountForm } from '@/components/auth/CreateAccountForm';
import { LoginForm } from '@/components/auth/LoginForm';
import { ADVISING_PARTNER_NAME } from '@/config/advising';
import {
  DISPUTE_TALK_DAYS,
  EU_CONSENT_AGE,
  LEGAL_ENTITY,
  LEGAL_LAST_UPDATED,
  LEGAL_ROUTES,
  LEGAL_STATE,
  MIN_AGE,
  PRIVACY_REQUEST_DAYS,
  REFUND_WINDOW_DAYS,
  NAMED_PROVIDERS,
  REVIEW_PROBLEM_WINDOW_DAYS,
  SERVICE_PROVIDERS,
  SUPPORT_EMAIL,
} from '@/config/legal';

const render = (component: React.FC) => renderToStaticMarkup(React.createElement(component));
const source = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');
// Rendered text with tags and React's comment markers removed.
const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const privacy = render(PrivacyPage);
const terms = render(TermsPage);
const refunds = render(RefundsPage);

describe('every legal page', () => {
  it.each([
    ['privacy', privacy, 'Privacy Policy'],
    ['terms', terms, 'Terms of Service'],
    ['refunds', refunds, 'Refund Policy'],
  ])('%s has its title, the date it was last updated, and a way to reach us', (_name, html, title) => {
    expect(html).toContain(`<h1 class="text-3xl font-bold text-gray-900">${title}</h1>`);
    expect(html).toContain(`Last updated ${LEGAL_LAST_UPDATED}`);
    expect(html).toContain(`href="mailto:${SUPPORT_EMAIL}"`);
  });

  it.each([
    ['privacy', privacy, [LEGAL_ROUTES.terms, LEGAL_ROUTES.refunds]],
    ['terms', terms, [LEGAL_ROUTES.privacy, LEGAL_ROUTES.refunds]],
    ['refunds', refunds, [LEGAL_ROUTES.privacy, LEGAL_ROUTES.terms]],
  ])('%s links to the other two', (_name, html, others) => {
    for (const href of others) expect(html).toContain(`href="${href}"`);
  });
});

describe('privacy policy', () => {
  it('names the company that runs the service', () => {
    expect(text(privacy)).toContain(`run by ${LEGAL_ENTITY}, a ${LEGAL_STATE} company`);
  });

  it('describes every outside company that handles user data', () => {
    expect(SERVICE_PROVIDERS.length).toBeGreaterThan(0);
    for (const provider of SERVICE_PROVIDERS) {
      expect(privacy).toContain(`<strong>${provider.label}.</strong>`);
      expect(text(privacy)).toContain(provider.purpose);
      expect(text(privacy)).toContain(`Receives: ${provider.receives}.`);
    }
  });

  it('names only the companies a customer deals with directly', () => {
    const body = text(privacy);
    const vendors = SERVICE_PROVIDERS.flatMap(p => p.vendors);
    const unnamed = [...vendors.filter(v => !NAMED_PROVIDERS.includes(v)), 'Claude', 'Facebook', 'Instagram'];
    expect(unnamed.length).toBeGreaterThan(3);
    for (const name of unnamed) expect(body).not.toMatch(new RegExp(`\\b${name}\\b`));
    for (const name of NAMED_PROVIDERS) expect(body).toContain(name);
    // A label is a company name only when that company is on the named list.
    for (const provider of SERVICE_PROVIDERS) {
      const labelIsVendor = provider.vendors.includes(provider.label);
      expect(labelIsVendor).toBe(provider.vendors.every(v => NAMED_PROVIDERS.includes(v)));
    }
  });

  it('offers the names on request', () => {
    expect(text(privacy)).toContain(`Email ${SUPPORT_EMAIL} if you want the name of any of them.`);
  });

  it('makes the promises the homepage FAQ relies on', () => {
    const body = text(privacy);
    expect(body).toContain('We do not sell your personal information.');
    expect(body).toContain('We do not use your essays to train AI models.');
    expect(body).toContain('We do not share your essays with colleges, schools or counselors.');
  });

  it('says the advertising tracker is opt-in and what it can collect', () => {
    const body = text(privacy);
    expect(body).toContain('only if you accept all cookies');
    expect(body).toContain('a scrambled copy of the name and email you type into forms');
    expect(body).toContain('It is off everywhere unless you choose “Accept all”.');
    expect(body).toContain('that partner may also use what it learns to show you ads on its own platforms');
  });

  it('explains the cookie choices and how to change them', () => {
    expect(privacy).toContain('<h2 id="cookies">Cookies and tracking</h2>');
    expect(privacy).toContain('>Cookie settings</button>');
    expect(text(privacy)).toContain('Global Privacy Control');
  });

  it('has a section for Europe and the UK', () => {
    const body = text(privacy);
    expect(privacy).toContain('<h2 id="europe">If you live in Europe or the UK</h2>');
    expect(body).toContain(`${LEGAL_ENTITY} decides how your information is used`);
    expect(body).toContain('With your consent, for analytics and advertising cookies.');
    expect(body).toContain('complain to your local data protection authority');
    expect(body).toContain(`Under ${EU_CONSENT_AGE}. A parent or guardian must give consent for you.`);
    expect(body).toContain('processed in the United States');
  });

  it('has a section for California', () => {
    const body = text(privacy);
    expect(privacy).toContain('<h2 id="california">If you live in California</h2>');
    expect(body).toContain('We do not sell personal information.');
    expect(body).toContain('the advertising tracker may count as “sharing” for advertising under California law');
    expect(body).toContain('You may have someone you authorize ask for you.');
  });

  it('says what goes to the AI provider', () => {
    const body = text(privacy);
    expect(body).toContain('written by an AI model run by an outside AI provider');
    expect(body).toContain('we send that provider the text of your essay and the essay prompt');
    expect(body).toContain('provider’s terms say it does not train its models on them either');
  });

  it('states the age rules and the time to answer a request', () => {
    const body = text(privacy);
    expect(body).toContain(`not for children under ${MIN_AGE}`);
    expect(body).toContain(`within ${PRIVACY_REQUEST_DAYS} days`);
  });
});

// The privacy page is only true while its vendor list matches what the app
// really uses. These checks fail when a vendor is added or removed in code
// without the list changing.
describe('vendor list matches the code', () => {
  const pkg = JSON.parse(source('package.json')) as { dependencies: Record<string, string> };
  const deps = Object.keys(pkg.dependencies);
  const layout = source('src/app/layout.tsx');
  const loaders = source('src/lib/trackers.ts') + source('src/services/analyticsService.ts');
  const names = SERVICE_PROVIDERS.flatMap(p => p.vendors);

  it.each([
    ['@anthropic-ai/sdk', 'Anthropic'],
    ['stripe', 'Stripe'],
    ['resend', 'Resend'],
    ['@supabase/supabase-js', 'Supabase'],
  ])('%s is installed and %s is listed', (dependency, provider) => {
    expect(deps).toContain(dependency);
    expect(names).toContain(provider);
  });

  it.each([
    ['googletagmanager.com', 'Google'],
    ['viral-loops.com', 'Viral Loops'],
  ])('the %s script is loaded and %s is listed', (host, provider) => {
    expect(layout + loaders).toContain(host);
    expect(names).toContain(provider);
  });

  it('lists Meta, whose pixel is fired by the Tag Manager container', () => {
    expect(loaders).toContain('gtm.js');
    expect(names).toContain('Meta');
  });

  it('has no data-handling SDK installed that the policy does not name', () => {
    const unlisted = deps.filter(d =>
      /openai|sendgrid|mailgun|mailchimp|postmark|twilio|posthog|sentry|segment|mixpanel|amplitude|intercom|hotjar|logrocket|datadog/i.test(d)
    );
    expect(unlisted).toEqual([]);
  });
});

describe('terms of service', () => {
  const body = text(terms);

  it('names the parties and the governing law', () => {
    expect(body).toContain(`agreement between you and ${LEGAL_ENTITY}`);
    expect(body).toContain(`governed by the laws of the State of ${LEGAL_STATE}`);
  });

  it('sets the minimum age and requires a parent for minors', () => {
    expect(body).toContain(`You must be at least ${MIN_AGE} years old.`);
    expect(body).toContain('you need a parent or guardian’s permission');
  });

  it('says reviews are AI-written advice with no admissions guarantee', () => {
    expect(body).toContain('Reviews are written by an AI model, not by a person.');
    expect(body).toContain('We do not guarantee admission to any college');
  });

  it('matches what the site promises about credits', () => {
    expect(body).toContain('Each person gets one free review with a new account.');
    expect(body).toContain('Credits do not expire.');
    expect(source('src/components/Pricing.tsx')).toContain('Credits never expire');
  });

  it('has an academic integrity section', () => {
    expect(terms).toContain('<h3>Academic integrity</h3>');
    expect(body).toContain('We do not write or rewrite essays for you');
    expect(body).toContain('You are responsible for following the rules of each one you apply to.');
    expect(body).toContain('It is not a substitute for a counselor or advisor.');
  });

  it('asks for an informal attempt before court, and has no arbitration clause', () => {
    expect(body).toContain(`spend ${DISPUTE_TALK_DAYS} days trying to settle it informally`);
    expect(body.toLowerCase()).not.toContain('arbitration');
    expect(body.toLowerCase()).not.toContain('class action');
  });

  it('keeps advising separate from what is sold here', () => {
    expect(body).toContain(`The site links to ${ADVISING_PARTNER_NAME}`);
  });
});

describe('refund policy', () => {
  const body = text(refunds);

  it('refunds a purchase only while none of its credits have been used', () => {
    expect(body).toContain(`A purchase you have not used: full refund within ${REFUND_WINDOW_DAYS} days.`);
    expect(body).toContain('have not used any of them');
    expect(body).toContain(`After ${REFUND_WINDOW_DAYS} days we do not refund credits, but they never expire`);
  });

  it('makes a purchase final once a credit from it is used, pack included', () => {
    expect(body).toContain('a purchase is final once you have used a credit from it');
    expect(body).toContain('That includes the remaining credits in a pack.');
    // The earlier, more generous rule must not survive anywhere on the page.
    expect(body).not.toContain('price you paid per credit');
  });

  it('still makes a failed or broken review right', () => {
    expect(body).toContain('The credit goes back to your account automatically.');
    expect(body).toContain(`Email us within ${REVIEW_PROBLEM_WINDOW_DAYS} days.`);
    expect(body).toContain('charged twice');
  });

  it('says how to ask, without promising a reply time', () => {
    expect(body).toContain('from the address on your account and tell us the date of the purchase');
    expect(body).not.toMatch(/reply within/i);
  });

  it('is quoted with the same window on the purchase page a signed-in user sees', () => {
    const purchase = render(PurchaseCreditsPage);
    // The real page, past its sign-in gate and loading state.
    expect(purchase).toContain('Purchase Credits');
    expect(purchase).toContain('Can I get a refund?');
    expect(text(purchase)).toContain(
      `A purchase can be refunded within ${REFUND_WINDOW_DAYS} days if you have not used any of its credits. See our Refund Policy .`
    );
    expect(purchase).toMatch(new RegExp(`<a href="${LEGAL_ROUTES.refunds}"[^>]*>Refund Policy</a>`));
  });

  it('says free and reward credits are not refundable and count as used first', () => {
    expect(body).toContain('Free credits have no cash value and cannot be refunded.');
    expect(body).toContain('using a free credit does not make a purchase final');
  });
});

describe('where the pages are linked from', () => {
  it('footer links to all three, from any page', () => {
    const footer = render(Footer);
    for (const href of Object.values(LEGAL_ROUTES)) expect(footer).toContain(`href="${href}"`);
    expect(footer).toContain('>Cookie settings</button>');
    // In-page anchors only worked on the homepage.
    expect(footer).not.toMatch(/href="#/);
  });

  it('the consent note links to the terms and the privacy policy', () => {
    const note = render(LegalConsentNote);
    expect(note).toContain(`href="${LEGAL_ROUTES.terms}"`);
    expect(note).toContain(`href="${LEGAL_ROUTES.privacy}"`);
    expect(text(note)).toContain('a parent or guardian must agree for you');
  });

  it.each([
    ['sign-up form', CreateAccountForm],
    ['sign-in form', LoginForm],
  ])('the %s shows the consent note', (_name, form) => {
    const html = render(form as React.FC);
    expect(html).toContain(`href="${LEGAL_ROUTES.terms}"`);
    expect(html).toContain(`href="${LEGAL_ROUTES.privacy}"`);
  });

  it('sitemap lists all three', () => {
    const urls = sitemap().map(entry => entry.url);
    for (const path of Object.values(LEGAL_ROUTES)) {
      expect(urls).toContain(`https://admissionsintelligence.ai${path}`);
    }
  });
});

describe('homepage FAQ', () => {
  const faq = source('src/components/FAQ.tsx');

  it('no longer claims essays are never shared with anyone', () => {
    expect(faq).not.toContain('never shared with others');
  });

  it('says the essay goes to an AI provider and points to the privacy policy', () => {
    expect(faq).toContain('processed by our AI provider');
    expect(faq).toContain('Our Privacy Policy explains who handles your information.');
    expect(faq).not.toContain('lists everyone');
  });
});
