import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Target, Eye, MapPin, CheckCircle2 } from 'lucide-react';
import { useBootstrap } from '../../hooks/useBootstrap';

export function AboutUsPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { data: bootstrap } = useBootstrap();
  const regions = bootstrap?.regionalCategories || [];
  const eligibilityItems = t('about.eligibilityItems', { returnObjects: true }) || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="bg-forest-800 text-white rounded-2xl p-8 sm:p-10 shadow-sm">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brass-400 mb-3">
          <ShieldCheck className="w-4 h-4" />
          <span>{t('org.shortName')}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold mb-3">{t('about.title')}</h1>
        <p className="text-forest-100 max-w-3xl text-base leading-relaxed">{t('about.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-forest-700">{t('about.missionTitle')}</h2>
          <p className="text-sm text-ink-muted leading-relaxed">{t('about.missionBody')}</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-border p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-brass-50 text-brass-600 flex items-center justify-center">
            <Eye className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-forest-700">{t('about.visionTitle')}</h2>
          <p className="text-sm text-ink-muted leading-relaxed">{t('about.visionBody')}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8">
        <h2 className="text-xl font-bold text-forest-700 mb-4">{t('about.eligibilityTitle')}</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.isArray(eligibilityItems) &&
            eligibilityItems.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 p-4 rounded-xl bg-canvas border border-stone-border">
                <CheckCircle2 className="w-5 h-5 text-forest-700 shrink-0 mt-0.5" />
                <span className="text-sm text-ink-primary leading-relaxed">{item}</span>
              </li>
            ))}
        </ul>
      </div>

      <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-6">
          <MapPin className="w-5 h-5 text-brass-600" />
          <h2 className="text-xl font-bold text-forest-700">{t('about.regionsGridTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {regions.map((r) => (
            <div key={r.id} className="p-4 rounded-xl border border-stone-border bg-canvas/60">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-forest-700 text-white">
                  {String(r.id).padStart(2, '0')} · {r.category_code}
                </span>
                <span className="font-mono text-xs font-semibold text-brass-600">{r.member_prefix}-</span>
              </div>
              <div className="font-bold text-sm text-ink-primary">
                {isAm ? r.name_am : r.name_en}
              </div>
              <div className="text-xs text-ink-muted mt-0.5">
                {isAm ? r.name_en : r.name_am}
              </div>
              <div className="text-[11px] text-ink-muted mt-2">
                {r.capital_hub}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
