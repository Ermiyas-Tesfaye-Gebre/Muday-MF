import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Landmark,
  MapPin,
  ShieldCheck,
  Wallet,
  Calculator,
  Building2,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { useBootstrap } from '../../hooks/useBootstrap';
import { formatEtb } from '../../utils/ethiopianCalendar';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { data: bootstrap } = useBootstrap();

  const unitPrice = bootstrap?.financialParameters?.shareUnitPriceEtb || 500;
  const minShares = bootstrap?.financialParameters?.minInitialShares || 10;
  const defaultMonthly = bootstrap?.financialParameters?.defaultMonthlySavingEtb || 1000;

  const [shareCount, setShareCount] = useState(minShares);
  const [monthlyAmount, setMonthlyAmount] = useState(defaultMonthly);

  const initialEquity = Number(shareCount || 0) * unitPrice;
  const annualSaving = Number(monthlyAmount || 0) * 12;
  const combinedTotal = initialEquity + annualSaving;

  const stats = bootstrap?.publicStats;
  const regions = bootstrap?.regionalCategories || [];
  const banks = bootstrap?.partnerBanks || [];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-forest-800 text-white relative overflow-hidden border-b border-forest-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-forest-700 border border-forest-600 text-xs font-semibold tracking-wide text-brass-400">
              <MapPin className="w-3.5 h-3.5" />
              <span>{t('home.heroEyebrow')}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
              {t('home.heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-forest-100 leading-relaxed max-w-2xl">
              {t('home.heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-brass-500 text-white font-bold text-sm hover:bg-brass-600 shadow-lg transition-all"
              >
                <span>{t('home.ctaJoin')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signin"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-forest-700 text-white font-semibold text-sm border border-forest-600 hover:bg-forest-600 transition-all"
              >
                <span>{t('home.ctaSignIn')}</span>
              </Link>
            </div>
          </div>

          {/* Live Cooperative Snapshot Ledger */}
          <div className="lg:col-span-5 bg-white text-ink-primary rounded-2xl p-6 shadow-2xl border border-stone-border space-y-5">
            <div className="flex items-center justify-between border-b border-stone-border pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-forest-700">
                  {t('org.shortName')}
                </div>
                <div className="text-xs text-ink-muted">
                  {bootstrap?.calendar?.todayEthiopian
                    ? isAm
                      ? bootstrap.calendar.todayEthiopian.formattedAm
                      : bootstrap.calendar.todayEthiopian.formattedEn
                    : ''}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                15 REGIONS ACTIVE
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-canvas border border-stone-border">
                <div className="text-xs text-ink-muted flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-forest-700" />
                  <span>{t('home.stats.members')}</span>
                </div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-forest-700 mt-1">
                  {stats?.totalMembers ?? '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-canvas border border-stone-border">
                <div className="text-xs text-ink-muted flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brass-600" />
                  <span>{t('home.stats.regions')}</span>
                </div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-forest-700 mt-1">
                  {stats?.totalRegions ?? 15}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-canvas border border-stone-border">
                <div className="text-xs text-ink-muted flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-forest-700" />
                  <span>{t('home.stats.banks')}</span>
                </div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-forest-700 mt-1">
                  {stats?.totalPartnerBanks ?? 12}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-canvas border border-stone-border">
                <div className="text-xs text-ink-muted flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-brass-600" />
                  <span>{t('home.stats.shareCapital')}</span>
                </div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-forest-700 mt-1">
                  {formatEtb(stats?.totalShareCapitalEtb || 0)}
                </div>
              </div>
            </div>

            <div className="text-xs text-ink-muted bg-forest-50 border border-forest-100 rounded-xl p-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-forest-700 shrink-0" />
              <span>
                {isAm
                  ? `1 አክሲዮን = ${formatEtb(unitPrice)} ብር | ዝቅተኛ መነሻ = ${minShares} አክሲዮኖች`
                  : `Par Share Value = ${formatEtb(unitPrice)} ETB | Minimum Onboarding = ${minShares} Shares`}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-forest-700">{t('home.productsTitle')}</h2>
          <p className="text-ink-muted mt-2">{t('home.productsSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Landmark,
              title: t('home.products.shareTitle'),
              desc: t('home.products.shareDesc'),
            },
            {
              icon: Wallet,
              title: t('home.products.monthlyTitle'),
              desc: t('home.products.monthlyDesc'),
            },
            {
              icon: MapPin,
              title: t('home.products.regionalTitle'),
              desc: t('home.products.regionalDesc'),
            },
            {
              icon: ShieldCheck,
              title: t('home.products.creditTitle'),
              desc: t('home.products.creditDesc'),
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white rounded-2xl border border-stone-border p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center mb-4">
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-ink-primary mb-2">{item.title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Share & Savings Calculator */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-2 text-forest-700 font-bold text-xl">
              <Calculator className="w-6 h-6 text-brass-500" />
              <h2>{t('home.calcTitle')}</h2>
            </div>
            <p className="text-sm text-ink-muted">{t('home.calcSubtitle')}</p>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm font-medium mb-1">
                  <label htmlFor="calc-shares">{t('home.calcShares')}</label>
                  <span className="font-mono font-bold text-forest-700">
                    {shareCount} {t('common.shares')}
                  </span>
                </div>
                <input
                  id="calc-shares"
                  type="range"
                  min={minShares}
                  max={200}
                  step={1}
                  value={shareCount}
                  onChange={(e) => setShareCount(Number(e.target.value))}
                  className="w-full accent-forest-700"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm font-medium mb-1">
                  <label htmlFor="calc-monthly">{t('home.calcMonthly')}</label>
                  <span className="font-mono font-bold text-forest-700">
                    {formatEtb(monthlyAmount)} {t('common.etb')}
                  </span>
                </div>
                <input
                  id="calc-monthly"
                  type="range"
                  min={500}
                  max={25000}
                  step={500}
                  value={monthlyAmount}
                  onChange={(e) => setMonthlyAmount(Number(e.target.value))}
                  className="w-full accent-brass-500"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-canvas border border-stone-border">
              <div className="text-xs text-ink-muted">{t('home.calcInitialTotal')}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-forest-700 mt-1">
                {formatEtb(initialEquity)} {t('common.etb')}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-canvas border border-stone-border">
              <div className="text-xs text-ink-muted">{t('home.calcAnnualSaving')}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-forest-700 mt-1">
                {formatEtb(annualSaving)} {t('common.etb')}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-forest-700 text-white">
              <div className="text-xs text-forest-100">{t('home.calcCombined')}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-brass-400 mt-1">
                {formatEtb(combinedTotal)} {t('common.etb')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 15 Regional Categories & Partner Banks Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl border border-stone-border p-6">
          <h3 className="font-bold text-lg text-forest-700 mb-3">
            {t('about.regionsGridTitle')}
          </h3>
          <div className="flex flex-wrap gap-2">
            {regions.map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-canvas border border-stone-border text-xs"
              >
                <span className="font-mono font-bold text-forest-700">{r.member_prefix}</span>
                <span className="text-ink-primary">{isAm ? r.name_am : r.name_en}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-border p-6">
          <h3 className="font-bold text-lg text-forest-700 mb-3">
            {isAm ? 'አጋር ባንኮች እና የክፍያ መንገዶች' : 'Approved Ethiopian Partner Banks & Channels'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {banks.slice(0, 8).map((b) => (
              <div
                key={b.id}
                className="px-3 py-2 rounded-lg bg-canvas border border-stone-border flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-ink-primary truncate">
                  {isAm ? b.bank_name_am : b.bank_name_en}
                </span>
                <span className="font-mono text-forest-700 ml-2 shrink-0">{b.muday_account_number}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
