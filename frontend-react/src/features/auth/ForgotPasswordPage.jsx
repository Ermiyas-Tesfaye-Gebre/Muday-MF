import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState('EMAIL');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { identifier, channel });
      if (res.data?.data?.devPreviewOtp) {
        setDevOtpHint(res.data.data.devPreviewOtp);
      }
      setMessage(
        i18n.language === 'am'
          ? 'ባለ 6 አሃዝ የማረጋገጫ ኮድ ተልኳል።'
          : 'A 6-digit OTP verification code has been dispatched.'
      );
      setStep(2);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', { identifier, otp, newPassword });
      navigate('/signin', { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-forest-700 text-brass-400 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-forest-700">{t('auth.forgotTitle')}</h1>
        </div>

        {message && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            {message}
            {devOtpHint && (
              <div className="font-mono font-bold mt-1">Sandbox OTP Preview: {devOtpHint}</div>
            )}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {errorMsg}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.identifier')} *</label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.otpChannel')}</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS / Phone</option>
                <option value="TELEGRAM">Telegram Bot</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-forest-700 text-white font-semibold text-sm"
            >
              {loading ? t('common.loading') : t('auth.sendOtpBtn')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.otpCode')} *</label>
              <input
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono tracking-widest"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.newPassword')} *</label>
              <input
                required
                minLength={8}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-forest-700 text-white font-semibold text-sm"
            >
              {loading ? t('common.loading') : t('auth.resetBtn')}
            </button>
          </form>
        )}

        <div className="text-center text-xs">
          <Link to="/signin" className="text-forest-700 hover:underline font-semibold">
            ← {t('nav.signIn')}
          </Link>
        </div>
      </div>
    </div>
  );
}
