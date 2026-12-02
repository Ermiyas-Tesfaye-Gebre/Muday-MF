import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth, ADMIN_ROLES } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../api/client';

export function SignInPage() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      const fromPath = location.state?.from?.pathname;
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (ADMIN_ROLES.includes(user.role)) {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/member/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (id, pw) => {
    setIdentifier(id);
    setPassword(pw);
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-forest-700 text-brass-400 flex items-center justify-center mx-auto mb-3">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-forest-700">{t('auth.signInTitle')}</h1>
          <p className="text-sm text-ink-muted">{t('auth.signInSubtitle')}</p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-primary mb-1">
              {t('auth.identifier')} *
            </label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="+251911234567 or abebe@mudaysacco.et"
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-ink-primary">{t('auth.password')} *</label>
              <Link to="/forgot-password" className="text-xs font-medium text-forest-700 hover:underline">
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-forest-700 text-white font-bold text-sm hover:bg-forest-800 disabled:opacity-50"
          >
            {submitting ? t('common.loading') : t('auth.signInBtn')}
          </button>
        </form>

        <div className="text-center text-sm text-ink-muted pt-2 border-t border-stone-border">
          {t('auth.noAccount')}{' '}
          <Link to="/signup" className="font-semibold text-forest-700 hover:underline">
            {t('auth.registerHere')}
          </Link>
        </div>

        {/* Seeded Demo Quick-Fill Helper */}
        <div className="rounded-xl bg-canvas border border-stone-border p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            {t('auth.demoAccounts')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('admin@mudaysacco.et', 'Admin@12345')}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-stone-border hover:border-forest-600 text-xs text-left"
            >
              <ShieldCheck className="w-4 h-4 text-brass-600 shrink-0" />
              <div>
                <div className="font-bold text-ink-primary">Super Admin</div>
                <div className="font-mono text-[11px] text-ink-muted">admin@mudaysacco.et</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('abebe@mudaysacco.et', 'Member@12345')}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-stone-border hover:border-forest-600 text-xs text-left"
            >
              <UserCheck className="w-4 h-4 text-forest-700 shrink-0" />
              <div>
                <div className="font-bold text-ink-primary">Member (Addis Ababa)</div>
                <div className="font-mono text-[11px] text-ink-muted">abebe@mudaysacco.et</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
