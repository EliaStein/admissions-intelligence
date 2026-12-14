'use client';

import React from 'react';
import { OPEN_COOKIE_SETTINGS_EVENT } from '@/lib/consent';

// Reopens the cookie banner so a visitor can change their choice.
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
      className={className}
    >
      Cookie settings
    </button>
  );
}
