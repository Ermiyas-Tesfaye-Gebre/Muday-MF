import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Users, UserCheck, AlertCircle, Clock, FileCheck2, Landmark, ArrowUpRight } from 'lucide-react';
import { apiClient } from '../../api/client';
import { formatEtb, getCurrentBillingPeriod } from '../../utils/ethiopianCalendar';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const [billingPeriod, setBillingPeriod] = useState(getCurrentBillingPeriod());

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'regions-summary', billingPeriod],
    queryFn: async () => {
      const res = await apiClient.get('/admin/regions/summary', { params: { billingPeriod } });
      return res.data.data;
    },
  });

  if (isLoading || !data) {
    return <div className="bg-white rounded-2xl border border-stone-border p-8 text-sm text-ink-muted">{t('common.loading')}</div>;
  }

  const { totals, regions } = data;
  const maxMembers = Math.max(1, ...regions.map((r) => r.totalMembers));

  return (
    <div className="space-y-6">
      {/* Billing Period Selector + KPI Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-stone-border px-5 py-3.5">
        <div className="text-sm font-bold text-forest-700">
          {t('admin.regionalBreakdownTitle')}
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-ink-muted">{t('member.billingMonth')}:</label>
          <input
            type="month"
            value={billingPeriod}
            onChange={(e) => setBillingPeriod(e.target.value)}
            className="rounded-xl border border-stone-border px-3 py-1.5 text-xs font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: t('admin.totalMembers'), val: totals.totalMembers, icon: Users, color: 'text-forest-700' },
          { label: t('admin.activeMembers'), val: totals.activeMembers, icon: UserCheck, color: 'text-emerald-700' },
          { label: t('admin.unpaidInitial'), val: totals.unpaidInitialShareMembers, icon: AlertCircle, color: 'text-amber-700' },
          { label: t('admin.overdueMonthly'), val: totals.overdueMonthlyMembers, icon: Clock, color: 'text-red-700' },
          { label: t('admin.pendingReceipts'), val: totals.pendingVerificationsCount, icon: FileCheck2, color: 'text-brass-600' },
          { label: t('admin.periodCollected'), val: formatEtb(totals.periodCollectedEtb), icon: Landmark, color: 'text-forest-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-2xl border border-stone-border p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
              <span className="truncate">{kpi.label}</span>
              <kpi.icon className={`w-4 h-4 shrink-0 ${kpi.color}`} />
            </div>
            <div className={`text-xl font-extrabold font-mono tabular-nums ${kpi.color}`}>{kpi.val}</div>
          </div>
        ))}
      </div>

      {/* 15-Category Regional Distribution Bar Chart & Table */}
      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-stone-border flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base text-forest-700">{t('admin.regionalBreakdownTitle')}</h2>
            <p className="text-xs text-ink-muted">
              {isAm
                ? '12 ክልሎች፣ 2 የከተማ አስተዳደሮች እና 1 ፌዴራል/ዲያስፖራ ምድብ (ጠቅላላ 15)'
                : 'All 12 Regional States, 2 Chartered Cities, and Federal / Diaspora (15 Categories)'}
            </p>
          </div>
          <Link
            to="/admin/compliance/unpaid"
            className="inline-flex items-center gap-1 text-xs font-bold text-forest-700 hover:underline"
          >
            <span>{t('nav.unpaidNotifier')}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
              <tr>
                <th className="px-4 py-3"># / Code</th>
                <th className="px-4 py-3">{t('admin.registeredRegionCol')}</th>
                <th className="px-4 py-3">Members &amp; Share Bar</th>
                <th className="px-4 py-3 text-right">Unpaid Init.</th>
                <th className="px-4 py-3 text-right">Paid Month</th>
                <th className="px-4 py-3 text-right">Overdue</th>
                <th className="px-4 py-3 text-right">Pending Slips</th>
                <th className="px-4 py-3 text-right">Share Equity (ETB)</th>
                <th className="px-4 py-3 text-right">Savings (ETB)</th>
                <th className="px-4 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {regions.map((r) => {
                const widthPct = Math.round((r.totalMembers / maxMembers) * 100);
                return (
                  <tr key={r.regionCategoryId} className="hover:bg-canvas/50">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-forest-700 whitespace-nowrap">
                      {String(r.regionCategoryId).padStart(2, '0')} · {r.categoryCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-xs text-ink-primary">
                        {isAm ? r.nameAm : r.nameEn}
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        {isAm ? r.nameEn : r.nameAm}
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[160px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold w-6">{r.totalMembers}</span>
                        <div className="flex-1 h-2 rounded-full bg-stone-muted overflow-hidden">
                          <div
                            className="h-full bg-forest-700 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-amber-700">
                      {r.unpaidInitialShareMembers}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-700">
                      {r.paidMonthlyMembers}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-red-700">
                      {r.overdueMonthlyMembers}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-brass-600">
                      {r.pendingVerificationsCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatEtb(r.totalApprovedShareEtb)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatEtb(r.totalApprovedSavingsEtb)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        to={`/admin/payments?regionId=${r.regionCategoryId}`}
                        className="px-2 py-1 rounded bg-forest-50 text-forest-800 border border-forest-200 text-[11px] font-semibold hover:bg-forest-100"
                      >
                        Payments
                      </Link>
                      <Link
                        to={`/admin/compliance/unpaid?regionId=${r.regionCategoryId}`}
                        className="px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold hover:bg-amber-100"
                      >
                        Unpaid
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
