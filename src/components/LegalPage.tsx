import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LEGAL_LAST_UPDATED, LEGAL_ROUTES } from '@/config/legal';

const LEGAL_LINKS = [
  { href: LEGAL_ROUTES.privacy, label: 'Privacy Policy' },
  { href: LEGAL_ROUTES.terms, label: 'Terms of Service' },
  { href: LEGAL_ROUTES.refunds, label: 'Refund Policy' },
];

interface LegalPageProps {
  title: string;
  current: string;
  children: React.ReactNode;
}

// Shared frame for the privacy, terms and refund pages.
export function LegalPage({ title, current, children }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <nav aria-label="Legal pages" className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {LEGAL_LINKS.map(link =>
            link.href === current ? (
              <span key={link.href} aria-current="page" className="font-semibold text-gray-900">
                {link.label}
              </span>
            ) : (
              <Link key={link.href} href={link.href} className="text-primary-700 hover:text-primary-800 underline">
                {link.label}
              </Link>
            )
          )}
        </nav>
        <article className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sm:p-10">
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="mt-2 text-sm text-gray-500">Last updated {LEGAL_LAST_UPDATED}</p>
          <div className="feedback-prose mt-8">{children}</div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
