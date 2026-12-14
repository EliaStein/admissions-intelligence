import React from 'react';
import Link from 'next/link';
import { ADULT_AGE, LEGAL_ROUTES } from '@/config/legal';

// Shown wherever an account can be created (sign-up, and Google sign-in,
// which creates an account for a first-time user).
export function LegalConsentNote() {
  return (
    <p className="text-xs text-gray-500 text-center">
      By continuing, you agree to our{' '}
      <Link href={LEGAL_ROUTES.terms} target="_blank" className="underline hover:text-primary-600">
        Terms of Service
      </Link>{' '}
      and{' '}
      <Link href={LEGAL_ROUTES.privacy} target="_blank" className="underline hover:text-primary-600">
        Privacy Policy
      </Link>
      . If you are under {ADULT_AGE}, a parent or guardian must agree for you.
    </p>
  );
}
