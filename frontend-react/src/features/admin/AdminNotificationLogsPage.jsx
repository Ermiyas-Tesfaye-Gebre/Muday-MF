import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Play } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useBootstrap } from '../../hooks/useBootstrap';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminNotificationLogsPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const regions = bootstrap?.regionalCategories || [];

  const [channel, setChannel] = useState('ALL');
  const [deliveryStatus, setDeliveryStatus] = useState('ALL');
  const [regionCategoryId, setRegionCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [retryingId, setRetryingId] = useState(null);
  const [scanMsg, setScanMsg] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'notification-logs', channel, deliveryStatus, regionCategoryId, search],
    queryFn: async () => {
      const res = await apiClient.get('/admin/notifications/logs', {
        params: {
          channel,
          deliveryStatus,
          regionCategoryId: regionCategoryId || undefined,
          search: search || undefined,
          limit: 60,
        },
      });
      return res.data;
    },
  });

  const handleRetry = async (id) => {
    setRetryingId(id);
    try {
      await apiClient.post(`/admin/notifications/${id}/retry`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'notification-logs'] });
    } finally {
      setRetryingId(null);
    }
  };

  const handleRunScheduler = async () => {
    setScanMsg('');
    const res = await apiClient.post('/admin/notifications/run-scheduler');
    setScanMsg(isAm ? res.data.message.am : res.data.message.en);
    queryClient.invalidateQueries({ queryKey: ['admin', 'notification-logs'] });
  };

  const logs = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-stone-border p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Channels</option>
            <option value="SMS">SMS</option>
            <option value="EMAIL">Email</option>
            <option value="TELEGRAM">Telegram</option>
            <option value="VOICE_CALL_LOG">Voice Call Logs</option>
          </select>

          <select
            value={deliveryStatus}
            onChange={(e) => setDeliveryStatus(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">{t('common.allStatuses')}</option>
            <option value="SENT">{t('statuses.SENT')}</option>
            <option value="DELIVERED">{t('statuses.DELIVERED')}</option>
            <option value="FAILED">{t('statuses.FAILED')}</option>
            <option value="QUEUED">{t('statuses.QUEUED')}</option>
          </select>

          <select
            value={regionCategoryId}
            onChange={(e) => setRegionCategoryId(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs"
          >
            <option value="">{t('common.allRegions')}</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.category_code} - {isAm ? r.name_am : r.name_en}
              </option>
            ))}
          </select>

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('common.search')}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs w-52"
          />
        </div>

        {user?.role === 'SUPER_ADMIN' && (
          <button
            type="button"
            onClick={handleRunScheduler}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Automated Reminder Scan</span>
          </button>
        )}
      </div>

      {scanMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {scanMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-8 text-sm text-ink-muted">{t('common.loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Member &amp; Region</th>
                  <th className="px-4 py-3">Channel &amp; Recipient</th>
                  <th className="px-4 py-3">Obligation</th>
                  <th className="px-4 py-3">Message / Error</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-border">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-ink-muted">
                      {t('common.noRecords')}
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        {new Date(l.sent_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-mono font-bold text-forest-700">{l.member_code}</div>
                        <div className="font-medium">{isAm ? l.full_name_am : l.full_name_en}</div>
                        <div className="text-[11px] text-ink-muted">{l.region_code}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-stone-muted">
                          {l.channel}
                        </span>
                        <div className="font-mono text-[11px] text-ink-muted mt-1">{l.recipient_address}</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">{l.obligation_type}</td>
                      <td className="px-4 py-3 text-xs max-w-xs">
                        <div className="truncate text-ink-primary" title={l.message_body}>
                          {l.message_body}
                        </div>
                        {l.provider_error && (
                          <div className="text-[11px] text-red-700 mt-0.5">{l.provider_error}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.delivery_status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {l.delivery_status === 'FAILED' && (
                          <button
                            type="button"
                            disabled={retryingId === l.id}
                            onClick={() => handleRetry(l.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{t('admin.retryBtn')}</span>
                          </button>
                        )}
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
