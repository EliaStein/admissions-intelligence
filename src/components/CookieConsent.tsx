'use client';

import React, { useCallback, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ACCEPT_ALL,
  NECESSARY_ONLY,
  OPEN_COOKIE_SETTINGS_EVENT,
  browserRequiresOptIn,
  currentConsent,
  readStoredConsent,
  saveConsent,
  type Consent,
} from '@/lib/consent';
import { clearTrackingCookies, loadTagManager } from '@/lib/trackers';
import { analyticsService } from '@/services/analyticsService';
import { LEGAL_ROUTES } from '@/config/legal';

// Start whatever the consent allows. Both loaders are safe to call twice.
function applyConsent(consent: Consent) {
  if (consent.analytics) analyticsService.init();
  if (consent.ads) loadTagManager();
}

// Whether the banner is showing. Kept outside React so the footer's "Cookie
// settings" link can reopen it, and read with useSyncExternalStore so the
// server render (always closed) and the first client render agree.
let bannerOpen: boolean | null = null;
const listeners = new Set<() => void>();

function setBannerOpen(open: boolean) {
  bannerOpen = open;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  const reopen = () => setBannerOpen(true);
  listeners.add(listener);
  window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
  return () => {
    listeners.delete(listener);
    window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
  };
}

// Open until the visitor has made a choice.
function getSnapshot() {
  if (bannerOpen === null) bannerOpen = readStoredConsent() === null;
  return bannerOpen;
}

const getServerSnapshot = () => false;

/**
 * Cookie banner. It is the only place trackers are started from: Google
 * Analytics when analytics is allowed, Tag Manager (and with it the Meta
 * pixel) only after "Accept all".
 */
export function CookieConsent() {
  const open = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    applyConsent(currentConsent());
  }, []);

  const choose = useCallback((choice: Consent) => {
    const before = currentConsent();
    saveConsent(choice);
    setBannerOpen(false);

    const withdrawn = (before.analytics && !choice.analytics) || (before.ads && !choice.ads);
    if (withdrawn) {
      // A tracker that is already running cannot be unloaded. Clear its
      // cookies and reload so the page comes back without it.
      clearTrackingCookies();
      window.location.reload();
      return;
    }
    applyConsent(choice);
  }, []);

  if (!open) return null;

  // Only reached in the browser: the server snapshot is always closed.
  const optIn = browserRequiresOptIn();

  return (
    <div
      role="region"
      aria-label="Cookie choices"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)]"
    >
      <div className="max-w-6xl mx-auto px-4 py-4 sm:flex sm:items-center sm:gap-6">
        <p className="text-sm text-gray-700 sm:flex-1">
          {optIn
            ? 'With your OK, we use cookies to measure how the site is used and how our ads perform.'
            : 'We use cookies to measure how the site is used. With your OK, we also use them to measure our ads.'}{' '}
          <Link href={`${LEGAL_ROUTES.privacy}#cookies`} className="underline text-primary-700 hover:text-primary-800">
            Privacy Policy
          </Link>
        </p>
        <div className="mt-3 flex gap-3 sm:mt-0 sm:shrink-0">
          <button
            type="button"
            onClick={() => choose(NECESSARY_ONLY)}
            className="flex-1 sm:flex-none rounded-md border border-gray-400 bg-white px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            Necessary only
          </button>
          <button
            type="button"
            onClick={() => choose(ACCEPT_ALL)}
            className="flex-1 sm:flex-none rounded-md border border-gray-900 bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
