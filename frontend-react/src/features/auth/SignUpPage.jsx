import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserPlus, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBootstrap } from '../../hooks/useBootstrap';
import { getApiErrorMessage } from '../../api/client';
import { formatEtb } from '../../utils/ethiopianCalendar';

export function SignUpPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { register } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const navigate = useNavigate();

  const regions = bootstrap?.regionalCategories || [];
  const shareUnitPrice = bootstrap?.financialParameters?.shareUnitPriceEtb || 500;
  const minInitialShares = bootstrap?.financialParameters?.minInitialShares || 10;

  const [form, setForm] = useState({
    firstNameEn: '',
    fatherNameEn: '',
    grandfatherNameEn: '',
    fullNameAm: '',
    gender: 'MALE',
    phoneNumber: '',
    email: '',
    telegramUsername: '',
    nationalKebeleId: '',
    regionCategoryId: '',
    subCityOrZone: '',
    woredaKebele: '',
    residentialAddress: '',
    subscribedShareCount: minInitialShares,
    monthlySavingCommitmentEtb: 1000,
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (field, val) => {
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.regionCategoryId) {
      setErrorMsg(
        isAm
          ? 'እባክዎ የሚገኙበትን ክልል / ከተማ አስተዳደር ከ15ቱ ምድቦች ውስጥ ይምረጡ።'
          : 'Please select your regional category from the 15 standardized regions.'
      );
      return;
    }

    if (form.password !== form.confirmPassword) {
      setErrorMsg(
        isAm ? 'የይለፍ ቃል እና የይለፍ ቃል ማረጋገጫ አልተዛመዱም።' : 'Password and confirmation do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await register({
        ...form,
        regionCategoryId: Number(form.regionCategoryId),
        subscribedShareCount: Number(form.subscribedShareCount),
        monthlySavingCommitmentEtb: Number(form.monthlySavingCommitmentEtb),
        preferredLanguage: i18n.language === 'en' ? 'en' : 'am',
      });
      navigate('/member/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRegion = regions.find((r) => String(r.id) === String(form.regionCategoryId));

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm">
        <div className="flex items-start gap-4 border-b border-stone-border pb-6 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-forest-700 text-brass-400 flex items-center justify-center shrink-0">
            <UserPlus className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-forest-700">{t('auth.signUpTitle')}</h1>
            <p className="text-sm text-ink-muted mt-1">{t('auth.signUpSubtitle')}</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Mandatory 15-Category Regional Classification Card */}
          <div className="rounded-xl bg-forest-50 border border-forest-200 p-5 space-y-3">
            <label className="flex items-center gap-2 text-sm font-bold text-forest-800">
              <MapPin className="w-4 h-4 text-brass-600" />
              <span>{t('auth.regionCategory')}</span>
            </label>
            <select
              required
              value={form.regionCategoryId}
              onChange={(e) => handleChange('regionCategoryId', e.target.value)}
              className="w-full rounded-xl border border-forest-300 bg-white px-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-forest-600 focus:outline-none"
            >
              <option value="">
                {isAm
                  ? '-- እባክዎ ከ15ቱ ክልሎች/ከተማ አስተዳደሮች አንዱን ይምረጡ --'
                  : '-- Select 1 of the 15 Standardized Regional Categories --'}
              </option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {String(r.id).padStart(2, '0')} - {isAm ? `${r.name_am} (${r.name_en})` : `${r.name_en} (${r.name_am})`}
                </option>
              ))}
            </select>

            {selectedRegion && (
              <div className="text-xs text-forest-800 flex flex-wrap items-center gap-3 pt-1">
                <span className="font-mono font-bold bg-white px-2.5 py-1 rounded border border-forest-200">
                  Member ID Prefix: {selectedRegion.member_prefix}-2026-XXXXXX
                </span>
                <span>Hub: {selectedRegion.capital_hub}</span>
              </div>
            )}
          </div>

          {/* Names */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.firstNameEn')} *</label>
              <input
                required
                value={form.firstNameEn}
                onChange={(e) => handleChange('firstNameEn', e.target.value)}
                placeholder="Abebe"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.fatherNameEn')} *</label>
              <input
                required
                value={form.fatherNameEn}
                onChange={(e) => handleChange('fatherNameEn', e.target.value)}
                placeholder="Kebede"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.grandfatherNameEn')} *</label>
              <input
                required
                value={form.grandfatherNameEn}
                onChange={(e) => handleChange('grandfatherNameEn', e.target.value)}
                placeholder="Tessema"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{t('auth.fullNameAm')}</label>
              <input
                value={form.fullNameAm}
                onChange={(e) => handleChange('fullNameAm', e.target.value)}
                placeholder="አበበ ከበደ ተሰማ"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.gender')} *</label>
              <select
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-forest-600 focus:outline-none"
              >
                <option value="MALE">{t('auth.male')}</option>
                <option value="FEMALE">{t('auth.female')}</option>
                <option value="OTHER">{t('auth.other')}</option>
              </select>
            </div>
          </div>

          {/* Contact & ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.phoneNumber')} *</label>
              <input
                required
                value={form.phoneNumber}
                onChange={(e) => handleChange('phoneNumber', e.target.value)}
                placeholder="+251911234567"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.email')} *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="abebe@email.com"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.nationalId')} *</label>
              <input
                required
                value={form.nationalKebeleId}
                onChange={(e) => handleChange('nationalKebeleId', e.target.value)}
                placeholder="FAN / Kebele ID"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.telegramUsername')}</label>
              <input
                value={form.telegramUsername}
                onChange={(e) => handleChange('telegramUsername', e.target.value)}
                placeholder="@abebe_kebede"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Local Address */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.subCityOrZone')} *</label>
              <input
                required
                value={form.subCityOrZone}
                onChange={(e) => handleChange('subCityOrZone', e.target.value)}
                placeholder="Bole Sub-City / Adama"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.woredaKebele')}</label>
              <input
                value={form.woredaKebele}
                onChange={(e) => handleChange('woredaKebele', e.target.value)}
                placeholder="Woreda 03"
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.residentialAddress')}</label>
              <input
                value={form.residentialAddress}
                onChange={(e) => handleChange('residentialAddress', e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Shares & Commitments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-canvas border border-stone-border">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.subscribedShares')} *</label>
              <input
                required
                type="number"
                min={minInitialShares}
                value={form.subscribedShareCount}
                onChange={(e) => handleChange('subscribedShareCount', e.target.value)}
                className="w-full rounded-xl border border-stone-border bg-white px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
              <div className="text-xs text-forest-700 font-semibold mt-1">
                = {formatEtb(Number(form.subscribedShareCount || 0) * shareUnitPrice)} {t('common.etb')}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.monthlyCommitment')} *</label>
              <input
                required
                type="number"
                min={500}
                step={100}
                value={form.monthlySavingCommitmentEtb}
                onChange={(e) => handleChange('monthlySavingCommitmentEtb', e.target.value)}
                className="w-full rounded-xl border border-stone-border bg-white px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Passwords */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.password')} *</label>
              <input
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('auth.confirmPassword')} *</label>
              <input
                required
                minLength={8}
                type="password"
                value={form.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-stone-border">
            <div className="text-sm text-ink-muted">
              {t('auth.alreadyAccount')}{' '}
              <Link to="/signin" className="font-semibold text-forest-700 hover:underline">
                {t('nav.signIn')}
              </Link>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3.5 rounded-xl bg-forest-700 text-white font-bold text-sm hover:bg-forest-800 shadow-sm disabled:opacity-50"
            >
              {submitting ? t('common.loading') : t('auth.createAccountBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
