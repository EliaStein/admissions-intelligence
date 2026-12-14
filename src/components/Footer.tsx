import React from 'react';
import Link from 'next/link';
import { GraduationCap, Mail } from 'lucide-react';
import { LEGAL_ROUTES } from '@/config/legal';
import { CookieSettingsLink } from '@/components/CookieSettingsLink';

export function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <GraduationCap className="w-6 h-6 text-primary-500" />
              <span className="text-xl font-bold text-white">(A)dmissions (I)ntelligence</span>
            </div>
            <p className="text-sm">
              Empowering students to craft compelling college essays through feedback.
            </p>
          </div>
          
          <div>
            <h3 className="text-lg font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              <li>
                <Link href="/" className="hover:text-primary-400 transition-colors">Home</Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-primary-400 transition-colors">Features</Link>
              </li>
              <li>
                <Link href="/essay-wizard" className="hover:text-primary-400 transition-colors">Get Started</Link>
              </li>
            </ul>
          </div>
          
          <div>
            <h3 className="text-lg font-semibold mb-4">Contact</h3>
            <div className="space-y-4">
              <a href="mailto:info@admissionsintelligence.ai" 
                 className="flex items-center space-x-2 hover:text-primary-400 transition-colors">
                <Mail className="w-5 h-5" />
                <span>info@admissionsintelligence.ai</span>
              </a>
            </div>
          </div>
        </div>
        
        <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm">
          <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-6 gap-y-2 mb-4">
            <Link href={LEGAL_ROUTES.privacy} className="hover:text-primary-400 transition-colors">Privacy Policy</Link>
            <Link href={LEGAL_ROUTES.terms} className="hover:text-primary-400 transition-colors">Terms of Service</Link>
            <Link href={LEGAL_ROUTES.refunds} className="hover:text-primary-400 transition-colors">Refund Policy</Link>
            <CookieSettingsLink className="hover:text-primary-400 transition-colors" />
          </nav>
          <p>&copy; {new Date().getFullYear()} (A)dmissions (I)ntelligence. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}