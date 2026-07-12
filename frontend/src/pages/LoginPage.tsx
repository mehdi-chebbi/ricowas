import { type FC, type FormEvent, useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
import type { ApiError } from '../types/auth';

const LoginPage: FC = () => {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const emailRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [lockedInfo, setLockedInfo] = useState<{ message: string; retryAfterSeconds: number } | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);

  // Countdown timer for account lockout
  useEffect(() => {
    if (countdown <= 0) {
      setLockedInfo(null);
      return;
    }
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setLockedInfo(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError("Veuillez entrer votre email.");
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      setError('Veuillez entrer votre mot de passe.');
      return;
    }

    setLoading(true);
    setLockedInfo(null);
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      const apiErr = (err as { response?: { data?: ApiError; status?: number } })?.response?.data;
      if (apiErr?.code === 'ACCOUNT_LOCKED') {
        setLockedInfo({ message: apiErr.error, retryAfterSeconds: apiErr.retry_after_seconds || 0 });
        setCountdown(apiErr.retry_after_seconds || 0);
        setError('');
      } else {
        setError(apiErr?.error || 'Erreur de connexion');
      }
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 via-emerald-50 to-amber-50 p-5">
      <div className="w-full max-w-[440px]">
        {/* Logo section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 bg-white rounded-2xl px-6 py-3 shadow-lg shadow-brand-500/10 mb-3">
            <div className="w-10 h-10 rounded-[10px] bg-gradient-to-br from-brand-500 to-teal-500 flex items-center justify-center text-white text-lg font-bold">
              R
            </div>
            <span className="font-serif text-2xl text-slate-800 tracking-wider">RICOWAS</span>
          </div>
          <p className="text-sm text-slate-500">
            Plateforme de Suivi des Non-Objections — UGPR &amp; UGPN
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl p-10 shadow-xl shadow-brand-500/8">
          <h1 className="text-xl font-bold text-slate-800 mb-1">Connexion</h1>
          <p className="text-sm text-slate-400 mb-7">
            Entrez vos identifiants pour accéder à la plateforme
          </p>

          {lockedInfo && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-4 mb-5">
              <div className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-red-700">Compte verrouillé</p>
                  <p className="text-sm text-red-600 mt-0.5">
                    {lockedInfo.message}
                  </p>
                  {countdown > 0 && (
                    <p className="text-xs text-red-500 mt-1.5 font-mono tabular-nums">
                      Réessayez dans {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, '0')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {error && !lockedInfo && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Email
              </label>
              <input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                autoComplete="email"
                autoFocus
                className="w-full px-4 py-3 rounded-xl border-1.5 border-slate-200 bg-slate-50 text-slate-800 text-sm outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full px-4 py-3 rounded-xl border-1.5 border-slate-200 bg-slate-50 text-slate-800 text-sm outline-none transition-all focus:border-brand-500 focus:bg-white focus:ring-3 focus:ring-brand-500/10 placeholder:text-slate-300 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-semibold text-sm rounded-xl transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-500/25 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none flex items-center justify-center gap-2"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          RICOWAS NO Tracker v3.0 · Production Build
        </p>
      </div>
    </div>
  );
};

export default LoginPage;