// @vitest-environment jsdom
//
// The real sign-in pop-up with its real forms. Only Supabase and the sign-up
// services are faked.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { installMemoryStorage } from './helpers/browserStorage';

const signInWithPassword = vi.fn();
const resetPasswordForEmail = vi.fn();
const from = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => from(...args),
    auth: {
      signInWithPassword: (...args: unknown[]) => signInWithPassword(...args),
      resetPasswordForEmail: (...args: unknown[]) => resetPasswordForEmail(...args),
    },
  },
}));
vi.mock('@/services/authService', () => ({ authService: { signUp: vi.fn(), signInWithGoogle: vi.fn() } }));
vi.mock('@/hooks/useAnalytics', () => ({ useAnalytics: () => new Proxy({}, { get: () => () => {} }) }));

import AuthModal from '@/components/AuthModal';
import { INVALID_CREDENTIALS_MESSAGE } from '@/components/auth/LoginForm';

const onClose = vi.fn();
const onSuccess = vi.fn();
const open = () => render(<AuthModal isOpen onClose={onClose} onSuccess={onSuccess} />);

beforeEach(() => {
  installMemoryStorage();
  onClose.mockReset();
  onSuccess.mockReset();
  from.mockReset();
  signInWithPassword.mockReset();
  resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function signIn(email: string, password: string) {
  fireEvent.change(screen.getByPlaceholderText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('AuthModal — forgot password', () => {
  // The link was rendered with no handler, so clicking it did nothing.
  it('opens the reset form from the sign-in form, and sends the reset email', async () => {
    open();
    fireEvent.click(screen.getByText('Forgot your password?', { selector: 'button' }));

    expect(screen.getByText(/we'll send you a link to reset your password/i)).toBeTruthy();
    expect(screen.queryByPlaceholderText('Password')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('Email address'), { target: { value: 'student@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset/i }));

    await screen.findByText('Check your email');
    expect(resetPasswordForEmail).toHaveBeenCalledWith('student@example.com', expect.objectContaining({ redirectTo: expect.stringContaining('/reset-password') }));
  });

  it('goes back to sign-in, and reopens on sign-in after being closed', () => {
    const view = open();
    fireEvent.click(screen.getByText('Forgot your password?', { selector: 'button' }));
    fireEvent.click(screen.getByText(/back to sign in/i));
    expect(screen.getByPlaceholderText('Password')).toBeTruthy();

    fireEvent.click(screen.getByText('Forgot your password?', { selector: 'button' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    view.rerender(<AuthModal isOpen={false} onClose={onClose} onSuccess={onSuccess} />);
    view.rerender(<AuthModal isOpen onClose={onClose} onSuccess={onSuccess} />);
    expect(screen.getByText('Sign in to your account')).toBeTruthy();
    expect(screen.getByPlaceholderText('Password')).toBeTruthy();
  });
});

describe('LoginForm — wrong email or password', () => {
  // It used to look the email up to choose between "wrong password" and "no
  // account". A signed-out visitor cannot read the accounts table, so a wrong
  // password was always reported as "No account found... create a new account".
  it('shows one message and does not look the email up', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    open();
    signIn('returning@example.com', 'not-the-password');

    await screen.findByText(INVALID_CREDENTIALS_MESSAGE);
    expect(screen.queryByText(/No account found/)).toBeNull();
    expect(from).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('still reports success', async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    open();
    signIn('returning@example.com', 'the-password');

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('AuthModal — layout', () => {
  // jsdom does no layout, so this only pins the classes; the scroll itself was
  // checked in a browser. The card must be a column whose body scrolls, or the
  // sign-up button falls below the card on laptop and phone screens.
  it('has a body that scrolls inside a capped card', () => {
    const { container } = open();
    const card = container.querySelector('.max-h-\\[90vh\\]')!;
    expect(card.className).toContain('flex-col');
    expect(card.querySelector('.overflow-y-auto')!.contains(screen.getByPlaceholderText('Password'))).toBe(true);
  });
});
