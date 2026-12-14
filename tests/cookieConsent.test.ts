import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { join } from 'path';
import {
  ACCEPT_ALL,
  CONSENT_STORAGE_KEY,
  NECESSARY_ONLY,
  defaultConsent,
  parseStoredConsent,
  requiresOptIn,
} from '@/lib/consent';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = (path: string) => readFileSync(join(root, path), 'utf8');

describe('where consent must be asked first', () => {
  it.each(['Europe/London', 'Europe/Paris', 'Europe/Zurich', 'Atlantic/Reykjavik', 'Atlantic/Canary', 'Asia/Nicosia'])(
    '%s is opt-in',
    zone => expect(requiresOptIn(zone)).toBe(true)
  );

  it.each(['America/New_York', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Tashkent', 'Africa/Addis_Ababa'])(
    '%s is not',
    zone => expect(requiresOptIn(zone)).toBe(false)
  );

  it.each([undefined, null, ''])('an unknown zone (%s) is treated as opt-in', zone =>
    expect(requiresOptIn(zone)).toBe(true)
  );
});

describe('what applies before the visitor chooses', () => {
  it('in the US: analytics on, ad tracking off', () => {
    expect(defaultConsent({ timeZone: 'America/New_York' })).toEqual({ analytics: true, ads: false });
  });

  it('in Europe: everything off', () => {
    expect(defaultConsent({ timeZone: 'Europe/Berlin' })).toEqual({ analytics: false, ads: false });
  });

  it('with a Global Privacy Control signal: everything off, wherever the visitor is', () => {
    expect(defaultConsent({ timeZone: 'America/New_York', globalPrivacyControl: true })).toEqual(NECESSARY_ONLY);
  });

  it('ad tracking is never on by default', () => {
    for (const timeZone of ['America/New_York', 'Europe/Paris', 'Asia/Dubai', undefined]) {
      expect(defaultConsent({ timeZone }).ads).toBe(false);
    }
  });
});

describe('a saved choice', () => {
  it('round-trips', () => {
    expect(parseStoredConsent(JSON.stringify(ACCEPT_ALL))).toEqual(ACCEPT_ALL);
    expect(parseStoredConsent(JSON.stringify(NECESSARY_ONLY))).toEqual(NECESSARY_ONLY);
  });

  it.each([null, undefined, '', 'not json', 'null', '{}', '{"analytics":"yes","ads":true}', '{"analytics":true}'])(
    'is ignored when it is missing or malformed (%s)',
    raw => expect(parseStoredConsent(raw)).toBeNull()
  );
});

// A minimal browser: enough to see which scripts get added to the page.
function fakeBrowser(stored: string | null, timeZone = 'America/New_York') {
  const scripts: string[] = [];
  const cookieWrites: string[] = [];
  const storage = new Map<string, string>();
  if (stored !== null) storage.set(CONSENT_STORAGE_KEY, stored);

  const win = {
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
    },
    location: { pathname: '/', hostname: 'www.admissionsintelligence.ai' },
  } as Record<string, unknown>;

  vi.stubGlobal('window', win);
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('document', {
    createElement: () => ({}) as { src?: string },
    head: { appendChild: (el: { src?: string }) => void scripts.push(el.src ?? '') },
    get cookie() {
      return '_ga=GA1.1.1; _ga_PN8V5HGCQ9=GS1; _fbp=fb.1.2; sb-session=keep';
    },
    set cookie(value: string) {
      cookieWrites.push(value);
    },
  });
  vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
    resolvedOptions: () => ({ timeZone }),
  } as unknown as Intl.DateTimeFormat);

  return { scripts, cookieWrites };
}

describe('Google Analytics waits for consent', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const init = async () => (await import('@/services/analyticsService')).analyticsService.init();

  it('does not load after "Necessary only"', async () => {
    const { scripts } = fakeBrowser(JSON.stringify(NECESSARY_ONLY));
    await init();
    expect(scripts).toEqual([]);
  });

  it('does not load for a new visitor in Europe', async () => {
    const { scripts } = fakeBrowser(null, 'Europe/Paris');
    await init();
    expect(scripts).toEqual([]);
  });

  it('loads for a new visitor in the US', async () => {
    const { scripts } = fakeBrowser(null, 'America/Chicago');
    await init();
    expect(scripts).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-PN8V5HGCQ9']);
  });

  it('loads in Europe after "Accept all"', async () => {
    const { scripts } = fakeBrowser(JSON.stringify(ACCEPT_ALL), 'Europe/Paris');
    await init();
    expect(scripts).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-PN8V5HGCQ9']);
  });
});

describe('Tag Manager (the Meta pixel)', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads the container once, however often it is asked', async () => {
    const { scripts } = fakeBrowser(JSON.stringify(ACCEPT_ALL));
    const { loadTagManager } = await import('@/lib/trackers');
    loadTagManager();
    loadTagManager();
    expect(scripts).toEqual(['https://www.googletagmanager.com/gtm.js?id=GTM-PLNPF2QS']);
  });

  it('is only ever started from the cookie banner, behind the ads choice', () => {
    const callers: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name) && /loadTagManager\(/.test(readFileSync(path, 'utf8'))) {
          callers.push(path.slice(root.length));
        }
      }
    };
    walk(join(root, 'src'));
    expect(callers.sort()).toEqual(['src/components/CookieConsent.tsx', 'src/lib/trackers.ts']);
    expect(source('src/components/CookieConsent.tsx')).toContain('if (consent.ads) loadTagManager();');
  });

  it('withdrawing consent removes the tracking cookies and nothing else', async () => {
    const { cookieWrites } = fakeBrowser(JSON.stringify(ACCEPT_ALL));
    const { clearTrackingCookies } = await import('@/lib/trackers');
    clearTrackingCookies();

    const cleared = new Set(cookieWrites.map(w => w.split('=')[0]));
    expect([...cleared].sort()).toEqual(['_fbp', '_ga', '_ga_PN8V5HGCQ9']);
    expect(cookieWrites.every(w => w.includes('expires=Thu, 01 Jan 1970'))).toBe(true);
    // Set on the parent domain too, where Google and Meta put them.
    expect(cookieWrites.some(w => w.includes('domain=.admissionsintelligence.ai'))).toBe(true);
  });
});

describe('the page layout', () => {
  const layout = source('src/app/layout.tsx');

  it('starts no tracker on its own', () => {
    expect(layout).not.toContain('googletagmanager');
    expect(layout).not.toContain('gtag(');
    expect(layout).not.toContain('GTM-');
    expect(layout).not.toContain('fbq');
  });

  it('mounts the cookie banner', () => {
    expect(layout).toContain('<CookieConsent />');
  });
});
