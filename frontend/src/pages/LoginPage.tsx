import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Atmosphere3DBackground } from '../components/Atmosphere3DBackground';
import { BreatheIQLogo } from '../components/BreatheIQLogo';
import { Button, Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const result = await signIn(email.trim(), password, rememberMe);
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col justify-center items-center px-4 py-10 relative">
      <Atmosphere3DBackground />
      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="flex flex-col items-center text-center gap-2">
          <BreatheIQLogo showTagline />
          <p className="text-xs text-text-secondary max-w-sm mt-1">
            Understand the air around you. See what may happen next.
          </p>
        </div>

        <Card className="p-6 sm:p-7 shadow-card">
          <div className="mb-5">
            <h1 className="text-xl font-semibold text-text-primary">Sign in to BreatheIQ</h1>
            <p className="text-xs text-text-secondary mt-1">
              Save your watched cities, traffic simulations, and personal preferences.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#D95757]/50 bg-[#D95757]/15 px-3.5 py-2.5 text-xs text-text-primary"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-text-secondary mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-text-secondary">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs text-healthy hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-10 py-2.5 text-sm text-text-primary placeholder:text-text-muted"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-text-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-border-strong bg-bg-secondary accent-[#26A69A]"
              />
              Keep me signed in on this device
            </label>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-4 pt-4 border-t border-border-subtle space-y-3">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>New to BreatheIQ?</span>
              <Link to="/register" className="font-semibold text-healthy hover:underline">
                Create an account
              </Link>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              onClick={() => navigate('/dashboard')}
            >
              Continue as Guest (Explore public air quality)
            </Button>
          </div>
        </Card>

        <div className="flex items-center justify-center gap-2 text-[11px] text-text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
          <span>
            {isSupabaseConfigured
              ? 'Secured with Supabase Authentication & Row Level Security'
              : 'Secured with salted PBKDF2 password hashing'}
          </span>
        </div>
      </div>
    </div>
  );
};
