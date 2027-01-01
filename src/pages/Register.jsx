import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSupabase } from '../contexts/SupabaseContext';
import { getPasswordStrength } from '../utils/chatHelpers';
import {
  AlertCircleIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  MessageSquareIcon,
  SpinnerIcon,
} from '../components/Icons';

function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signUp, configError } = useSupabase();
  const navigate = useNavigate();

  const strength = getPasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);

    try {
      const { data, error: signUpError } = await signUp({ email, password });
      if (signUpError) throw signUpError;

      // When email confirmation is disabled, Supabase returns a live session immediately.
      if (data?.session) {
        navigate('/');
        return;
      }

      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (configError) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-auth-glow p-4">
        <div className="w-full max-w-md p-8 space-y-4 bg-panel/90 rounded-2xl border border-white/10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
            <AlertCircleIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-white">Configuration Error</h1>
          <p className="text-sm text-slate-400">
            Please configure your Supabase environment variables in{' '}
            <code className="px-1.5 py-0.5 rounded bg-elevated text-indigo-300 text-xs">
              chat_frontend/.env
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center min-h-screen bg-auth-glow px-4 py-10 overflow-hidden">
      <div className="w-full max-w-[420px] animate-slide-up">
        {/* Brand mark */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-xl shadow-indigo-950/70 ring-1 ring-white/20 mb-4">
            <MessageSquareIcon className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Start messaging friends and teams in seconds
          </p>
        </div>

        {/* Auth card */}
        <div className="bg-panel/85 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/50">
          {success ? (
            <div className="text-center space-y-4 py-2 animate-fade-in">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <CheckIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-100">Check your inbox</h2>
                <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                  We created your account for{' '}
                  <span className="text-slate-200 font-medium">{email}</span>. Verify your email if
                  required, then sign in.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center justify-center w-full px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl shadow-lg shadow-indigo-950/60 transition-all"
              >
                Go to Sign In
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl animate-fade-in">
                  <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <form className="space-y-4" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <MailIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated/90 border border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <LockIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated/90 border border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                      placeholder="At least 6 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  {password && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 flex gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              strength.score >= step ? strength.color : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-slate-400 w-10 text-right">
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <LockIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`block w-full pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated/90 border rounded-xl focus:outline-none focus:ring-2 transition-all ${
                        confirmPassword && !passwordsMatch
                          ? 'border-rose-500/50 focus:border-rose-500/70 focus:ring-rose-500/20'
                          : passwordsMatch
                          ? 'border-emerald-500/40 focus:border-emerald-500/60 focus:ring-emerald-500/20'
                          : 'border-white/[0.08] focus:border-indigo-500/60 focus:ring-indigo-500/20'
                      }`}
                      placeholder="Re-enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl shadow-lg shadow-indigo-950/60 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <SpinnerIcon className="w-4 h-4" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <span>Create account</span>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/[0.06] text-center">
                <p className="text-sm text-slate-400">
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Register;
