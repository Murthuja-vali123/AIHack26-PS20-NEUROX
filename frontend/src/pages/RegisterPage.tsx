import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { Atmosphere3DBackground } from '../components/Atmosphere3DBackground';
import { BreatheIQLogo } from '../components/BreatheIQLogo';
import { Button, Card } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await signUp(fullName.trim(), email.trim(), password);
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.message?.includes('signed in')) {
      navigate('/dashboard', { replace: true });
      return;
    }
    setSuccess(result.message || 'Account created! Check your email to verify.');
  };

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col justify-center items-center px-4 py-10 relative">
      <Atmosphere3DBackground />
      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="flex flex-col items-center text-center gap-2">
          <BreatheIQLogo showTagline />
        </div>

        <Card className="p-6 sm:p-7 border-border-subtle shadow-card">
          <div className="mb-5">
            <h1 className="text-xl font-semibold text-text-primary">Create your account</h1>
            <p className="text-xs text-text-secondary mt-1">
              Save watchlists, policy simulations, and environmental reports in your private workspace.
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

          {success && (
            <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-text-secondary mb-1.5">
                Full name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-text-secondary mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-medium text-text-secondary mb-1.5">
                Password (min. 8 characters)
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-medium text-text-secondary mb-1.5">
                Confirm password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl bg-bg-secondary border border-border-subtle pl-10 pr-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 pt-4 border-t border-border-subtle space-y-3">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Already have an account?</span>
              <Link to="/login" className="font-semibold text-healthy hover:underline">
                Sign in
              </Link>
            </div>
            <Link to="/dashboard" className="block">
              <Button type="button" variant="secondary" size="md" className="w-full">
                Continue as Guest
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
