// Loaders for third-party trackers. Nothing here runs unless the cookie
// consent in src/lib/consent.ts allows it; the root layout loads no tracker
// on its own.

import { ANALYTICS_CONFIG } from '@/config/analytics';

let tagManagerLoaded = false;

/**
 * Google Tag Manager. The container fires the Meta ad pixel, so this needs
 * the visitor's "ads" consent.
 */
export function loadTagManager(): void {
  if (tagManagerLoaded) return;
  tagManagerLoaded = true;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${ANALYTICS_CONFIG.GTM_CONTAINER_ID}`;
  document.head.appendChild(script);
}

const TRACKING_COOKIE = /^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/;

/** Remove analytics and ad cookies after the visitor withdraws consent. */
export function clearTrackingCookies(): void {
  const host = window.location.hostname;
  const parts = host.split('.');
  // The cookies may sit on the host or on any parent domain.
  const domains = ['', host, ...parts.slice(0, -1).map((_, i) => `.${parts.slice(i).join('.')}`)];

  for (const pair of document.cookie.split(';')) {
    const name = pair.split('=')[0].trim();
    if (!TRACKING_COOKIE.test(name)) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}

// Test hook: module state would otherwise leak between test cases.
export function resetTrackersForTests(): void {
  tagManagerLoaded = false;
}
