import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone, Mail, Clock, Send, CheckCircle2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useBootstrap } from '../../hooks/useBootstrap';

export function ContactUsPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { data: bootstrap } = useBootstrap();
  const regions = bootstrap?.regionalCategories || [];
  const org = bootstrap?.organization;

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    regionCategoryId: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await apiClient.post('/public/contact', {
        ...form,
        regionCategoryId: form.regionCategoryId ? Number(form.regionCategoryId) : null,
      });
      setSuccessMsg(t('contact.success'));
      setForm({ fullName: '', phone: '', email: '', regionCategoryId: '', subject: '', message: '' });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-extrabold text-forest-700">{t('contact.title')}</h1>
        <p className="text-ink-muted mt-2">{t('contact.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-forest-800 text-white rounded-2xl p-6 sm:p-8 space-y-6 h-fit">
          <h2 className="text-xl font-bold text-brass-400">{t('contact.hqTitle')}</h2>
          <div className="space-y-4 text-sm text-forest-100">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-brass-400 shrink-0 mt-0.5" />
              <span>{t('contact.hqAddress')}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-brass-400 shrink-0" />
              <span className="font-mono">{org?.supportPhone || '+251-11-667-8900'}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-brass-400 shrink-0" />
              <span>{org?.supportEmail || 'support@mudaysacco.et'}</span>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-brass-400 shrink-0 mt-0.5" />
              <span>{t('contact.officeHours')}</span>
            </div>
            <div className="flex items-center gap-3">
              <Send className="w-5 h-5 text-brass-400 shrink-0" />
              <a
                href={org?.telegramChannelUrl || 'https://t.me/MudaySaccoOfficial'}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-white"
              >
                @MudaySaccoOfficial
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm">
          <h2 className="text-xl font-bold text-forest-700 mb-5">{t('contact.formTitle')}</h2>

          {successMsg && (
            <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.fullName')} *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.phone')} *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+2519..."
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.email')}</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.region')}</label>
                <select
                  value={form.regionCategoryId}
                  onChange={(e) => setForm({ ...form, regionCategoryId: e.target.value })}
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-forest-600 focus:outline-none"
                >
                  <option value="">-- {t('common.allRegions')} --</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {String(r.id).padStart(2, '0')} - {isAm ? r.name_am : r.name_en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.subject')} *</label>
              <input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">{t('contact.message')} *</label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-forest-700 text-white font-semibold text-sm hover:bg-forest-800 disabled:opacity-50"
            >
              {submitting ? t('common.loading') : t('contact.submit')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
