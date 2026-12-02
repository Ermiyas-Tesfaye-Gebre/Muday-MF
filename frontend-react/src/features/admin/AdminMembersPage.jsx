import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Download, Search, Send } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useBootstrap } from '../../hooks/useBootstrap';
import { formatEtb } from '../../utils/ethiopianCalendar';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminMembersPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { data: bootstrap } = useBootstrap();
  const regions = bootstrap?.regionalCategories || [];

  const [regionCategoryId, setRegionCategoryId] = useState('');
  const [accountStatus, setAccountStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'members', regionCategoryId, accountStatus, search],
    queryFn: async () => {
      const res = await apiClient.get('/admin/members', {
        params: {
          regionCategoryId: regionCategoryId || undefined,
          accountStatus,
          search: search || undefined,
          limit: 100,
        },
      });
      return res.data;
    },
  });

  const handleExportCsv = async () => {
    const res = await apiClient.get('/admin/members/export', {
      params: {
        regionCategoryId: regionCategoryId || undefined,
        accountStatus,
        search: search || undefined,
      },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `muday_sacco_members_${regionCategoryId || 'all_15_regions'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const members = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-stone-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={regionCategoryId}
            onChange={(e) => setRegionCategoryId(e.target.value)}
            className="rounded-xl border border-forest-300 bg-forest-50/50 px-3 py-2 text-xs font-semibold"
          >
            <option value="">{t('common.allRegions')}</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {String(r.id).padStart(2, '0')} - {isAm ? r.name_am : r.name_en}
              </option>
            ))}
          </select>

          <select
            value={accountStatus}
            onChange={(e) => setAccountStatus(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">{t('common.allStatuses')}</option>
            <option value="PENDING_INITIAL_SHARE">{t('statuses.PENDING_INITIAL_SHARE')}</option>
            <option value="ACTIVE_MEMBER">{t('statuses.ACTIVE_MEMBER')}</option>
            <option value="SUSPENDED">{t('statuses.SUSPENDED')}</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('common.search')}
              className="rounded-xl border border-stone-border pl-8 pr-3 py-2 text-xs w-60"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800"
        >
          <Download className="w-4 h-4" />
          <span>{t('common.exportCsv')}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-8 text-sm text-ink-muted">{t('common.loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
                <tr>
                  <th className="px-4 py-3">Member ID &amp; Name</th>
                  <th className="px-4 py-3">{t('admin.registeredRegionCol')}</th>
                  <th className="px-4 py-3">Contact &amp; Telegram</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Shares (ETB)</th>
                  <th className="px-4 py-3 text-right">Savings (ETB)</th>
                  <th className="px-4 py-3">Last Paid Month</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-border">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-ink-muted">
                      {t('common.noRecords')}
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-bold text-forest-700">{m.member_code}</div>
                        <div className="font-semibold text-xs">{isAm ? m.full_name_am : m.full_name_en}</div>
                        <div className="text-[11px] text-ink-muted">{m.sub_city_or_zone}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className="font-mono font-bold text-forest-700">{m.region_code}</span>
                        <div className="font-medium">{isAm ? m.region_name_am : m.region_name_en}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-mono">{m.phone_number}</div>
                        <div className="text-ink-muted">{m.email}</div>
                        {m.telegram_chat_id && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded mt-0.5">
                            <Send className="w-2.5 h-2.5" /> Telegram Linked
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={m.account_status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        <div className="font-bold">{formatEtb(m.approved_share_amount_etb)}</div>
                        <div className="text-[11px] text-ink-muted">
                          {m.approved_share_count}/{m.subscribed_share_count} sh
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums">
                        {formatEtb(m.approved_savings_amount_etb)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">
                        {m.last_paid_billing_period || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
