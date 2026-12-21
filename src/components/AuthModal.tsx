'use client';

import React, { useState, memo } from 'react';
import { X } from 'lucide-react';
import { LoginForm } from './auth/LoginForm';
import { CreateAccountForm } from './auth/CreateAccountForm';
import { ForgotPasswordForm } from './auth/ForgotPasswordForm';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  if (!isOpen) return null;

  // Every way out goes through here, so reopening the pop-up starts on the
  // sign-in form, not a leftover reset form.
  const close = () => {
    setShowForgotPassword(false);
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      close();
    }
  };

  const handleSuccess = () => {
    onSuccess?.();
    close();
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-[60]"
      onClick={handleBackdropClick}
    >
      {/* A column with a scrolling body: the sign-up form is taller than most
          laptop and phone screens once the password rules show, and a
          clipped card hid its Sign up button and any error below it. */}
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-6 flex justify-between items-start border-b border-gray-200 shrink-0">
          <div>
            <h3 className="text-xl font-semibold text-gray-900">
              {showForgotPassword
                ? 'Forgot your password?'
                : isLogin
                  ? 'Sign in to your account'
                  : 'Create your account'}
            </h3>
            {!showForgotPassword && (
              <p className="text-sm text-gray-500 mt-1">
                {isLogin ? "Don't have an account? " : 'Already have an account? '}
                <button
                  onClick={() => setIsLogin(!isLogin)}
                  className="font-medium text-primary-600 hover:text-primary-500"
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </p>
            )}
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-500 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          {showForgotPassword ? (
            <ForgotPasswordForm onBack={() => setShowForgotPassword(false)} />
          ) : isLogin ? (
            <LoginForm
              onSuccess={handleSuccess}
              onForgotPassword={() => setShowForgotPassword(true)}
            />
          ) : (
            <CreateAccountForm onSuccess={handleSuccess} />
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(AuthModal);
