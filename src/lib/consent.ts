// Cookie consent: what the visitor has agreed to, and what applies before
// they choose. Kept free of React so it can be unit-tested and read by the
// analytics service.

export interface Consent {
  // Google Analytics: how the site is used.
  analytics: boolean;
  // Google Tag Manager, which loads the Meta ad pixel.
  ads: boolean;
}

export const CONSENT_STORAGE_KEY = 'ai_cookie_consent';
export const OPEN_COOKIE_SETTINGS_EVENT = 'ai:open-cookie-settings';

export const ACCEPT_ALL: Consent = { analytics: true, ads: true };
export const NECESSARY_ONLY: Consent = { analytics: false, ads: false };

// Time zones outside "Europe/" that belong to the EU, EEA or UK.
const OPT_IN_ZONES_OUTSIDE_EUROPE_PREFIX = new Set([
  'Africa/Ceuta',
  'Arctic/Longyearbyen',
  'Asia/Famagusta',
  'Asia/Nicosia',
  'Atlantic/Azores',
  'Atlantic/Canary',
  'Atlantic/Faroe',
  'Atlantic/Madeira',
  'Atlantic/Reykjavik',
]);

/**
 * Whether the visitor is somewhere that requires asking before setting
 * analytics cookies (EU, EEA, UK, Switzerland). Decided from the browser's
 * time zone: it needs no server lookup and keeps every page static. Every
 * "Europe/" zone counts, which takes in a few countries with no such rule;
 * asking there costs nothing. An unknown zone is treated as opt-in.
 */
export function requiresOptIn(timeZone: string | undefined | null): boolean {
  if (!timeZone) return true;
  return timeZone.startsWith('Europe/') || OPT_IN_ZONES_OUTSIDE_EUROPE_PREFIX.has(timeZone);
}

/**
 * What applies until the visitor chooses. Ad tracking is never on by default.
 * Analytics is on by default only where the law allows notice-and-opt-out,
 * and never when the browser sends a Global Privacy Control signal.
 */
export function defaultConsent(env: { timeZone?: string | null; globalPrivacyControl?: boolean }): Consent {
  if (env.globalPrivacyControl) return { ...NECESSARY_ONLY };
  return { analytics: !requiresOptIn(env.timeZone), ads: false };
}

export function parseStoredConsent(raw: string | null | undefined): Consent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Consent> | null;
    if (!value || typeof value.analytics !== 'boolean' || typeof value.ads !== 'boolean') return null;
    return { analytics: value.analytics, ads: value.ads };
  } catch {
    return null;
  }
}

function browserEnv(): { timeZone?: string; globalPrivacyControl: boolean } {
  let timeZone: string | undefined;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    timeZone = undefined;
  }
  const gpc = typeof navigator !== 'undefined' &&
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  return { timeZone, globalPrivacyControl: gpc };
}

/** The visitor's saved choice, or null if they have not made one. */
export function readStoredConsent(): Consent | null {
  try {
    return parseStoredConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function browserDefaultConsent(): Consent {
  return defaultConsent(browserEnv());
}

export function browserRequiresOptIn(): boolean {
  return requiresOptIn(browserEnv().timeZone);
}

/** The consent in force right now: the saved choice, else the default. */
export function currentConsent(): Consent {
  if (typeof window === 'undefined') return { ...NECESSARY_ONLY };
  return readStoredConsent() ?? browserDefaultConsent();
}

export function saveConsent(consent: Consent): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  } catch {
    // Storage blocked (private mode): the choice lasts for this page only.
  }
}
