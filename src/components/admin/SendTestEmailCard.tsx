'use client';

import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { supabase } from '../../lib/supabase';

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; sentTo: string }
  | { kind: 'failed'; reason: string };

export function SendTestEmailCard() {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const sendTestEmail = async () => {
    setStatus({ kind: 'sending' });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('No active session');
      }

      const response = await fetch('/api/admin/test-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      // A gateway timeout comes back as HTML, not JSON.
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(body.reason || body.error || `Test email failed (HTTP ${response.status})`);
      }
      setStatus({ kind: 'sent', sentTo: body.sentTo });
    } catch (error) {
      setStatus({
        kind: 'failed',
        reason: error instanceof Error ? error.message : 'Test email failed',
      });
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <Mail className="h-8 w-8 text-primary-600" />
        </div>
        <div className="ml-4">
          <h3 className="text-lg font-medium text-gray-900">Feedback email</h3>
          <p className="text-gray-600">Send yourself a sample feedback email</p>
        </div>
      </div>

      <button
        type="button"
        onClick={sendTestEmail}
        disabled={status.kind === 'sending'}
        className="mt-4 px-4 py-2 rounded-md bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
      >
        {status.kind === 'sending' ? 'Sending…' : 'Send test email'}
      </button>

      <p className="mt-3 text-sm" role="status" aria-live="polite">
        {status.kind === 'sent' && (
          <span className="text-green-700">Sent to {status.sentTo}. Check your inbox.</span>
        )}
        {status.kind === 'failed' && (
          <span className="text-red-700">Not sent: {status.reason}</span>
        )}
      </p>
    </div>
  );
}
