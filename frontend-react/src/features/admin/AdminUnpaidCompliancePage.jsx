import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  BellRing,
  PhoneCall,
  Mail,
  Send,
  MessageSquare,
  CheckCircle2,
  X,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useBootstrap } from '../../hooks/useBootstrap';
import { formatEtb, getCurrentBillingPeriod } from '../../utils/ethiopianCalendar';

export function AdminUnpaidCompliancePage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const regions = bootstrap?.regionalCategories || [];

  const [queue, setQueue] = useState('UNPAID_INITIAL_SHARE');
  const [regionCategoryId, setRegionCategoryId] = useState(searchParams.get('regionId') || '');
  const [billingPeriod, setBillingPeriod] = useState(getCurrentBillingPeriod());
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Composer State
  const [channels, setChannels] = useState(['SMS', 'EMAIL', 'TELEGRAM']);
  const [language, setLanguage] = useState('bilingual');
  const [templateCode, setTemplateCode] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [overrideThrottle, setOverrideThrottle] = useState(false);
  const [sending, setSending] = useState(false);
  const [dispatchResult, setDispatchResult] = useState(null);
  const [dispatchError, setDispatchError] = useState('');

  // Voice Call Log Modal
  const [voiceMember, setVoiceMember] = useState(null);
  const [callOutcomeNote, setCallOutcomeNote] = useState('');
  const [loggingCall, setLoggingCall] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'compliance', queue, regionCategoryId, billingPeriod, search],
    queryFn: async () => {
      const res = await apiClient.get('/admin/compliance/unpaid', {
        params: {
          queue,
          regionCategoryId: regionCategoryId || undefined,
          billingPeriod,
          search: search || undefined,
          limit: 100,
        },
      });
      return res.data;
    },
  });

  const { data: templatesData } = useQuery({
    queryKey: ['admin', 'templates'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/notifications/templates');
      return res.data.data || [];
    },
  });

  const members = data?.data || [];
  const templates = templatesData || [];

  const toggleSelectAll = () => {
    if (selectedIds.length === members.length && members.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(members.map((m) => m.id));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleChannel = (ch) => {
    setChannels((prev) => (prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]));
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    setDispatchError('');
    setDispatchResult(null);

    if (selectedIds.length === 0) {
      setDispatchError(isAm ? 'እባክዎ ቢያንስ አንድ አባል ይምረጡ።' : 'Select at least one unpaid member.');
      return;
    }
    if (channels.length === 0) {
      setDispatchError(isAm ? 'ቢያንስ አንድ የማሳወቂያ መንገድ ይምረጡ።' : 'Select at least one channel.');
      return;
    }

    setSending(true);
    try {
      const res = await apiClient.post('/admin/notifications/send', {
        memberIds: selectedIds,
        regionCategoryId: regionCategoryId ? Number(regionCategoryId) : null,
        obligationType: queue,
        billingPeriod,
        channels,
        language,
        templateCode: templateCode || null,
        customNote: customNote || undefined,
        overrideThrottle,
      });
      setDispatchResult(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    } catch (err) {
      setDispatchError(getApiErrorMessage(err, i18n.language));
    } finally {
      setSending(false);
    }
  };

  const handleSaveVoiceCall = async (e) => {
    e.preventDefault();
    if (!voiceMember) return;
    setLoggingCall(true);
    try {
      await apiClient.post('/admin/notifications/voice-call', {
        memberId: voiceMember.id,
        obligationType: queue,
        billingPeriod,
        callOutcomeNote,
      });
      setVoiceMember(null);
      setCallOutcomeNote('');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    } finally {
      setLoggingCall(false);
    }
  };

  const activeTemplate = templates.find(
    (tpl) =>
      tpl.template_code ===
      (templateCode ||
        (queue === 'UNPAID_INITIAL_SHARE' ? 'TPL_INITIAL_SHARE_REMINDER' : 'TPL_MONTHLY_SAVING_REMINDER'))
  );

  return (
    <div className="space-y-6">
      {/* Tabs & Filters */}
      <div className="bg-white rounded-2xl border border-stone-border p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-lg text-forest-700">{t('admin.unpaidTitle')}</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setQueue('UNPAID_INITIAL_SHARE');
                setSelectedIds([]);
                setDispatchResult(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                queue === 'UNPAID_INITIAL_SHARE'
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-canvas text-ink-primary border-stone-border hover:bg-amber-50'
              }`}
            >
              {t('admin.queueA')}
            </button>
            <button
              type="button"
              onClick={() => {
                setQueue('OVERDUE_MONTHLY_SAVING');
                setSelectedIds([]);
                setDispatchResult(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                queue === 'OVERDUE_MONTHLY_SAVING'
                  ? 'bg-red-700 text-white border-red-800'
                  : 'bg-canvas text-ink-primary border-stone-border hover:bg-red-50'
              }`}
            >
              {t('admin.queueB')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={regionCategoryId}
            onChange={(e) => {
              setRegionCategoryId(e.target.value);
              setSelectedIds([]);
            }}
            className="rounded-xl border border-forest-300 bg-forest-50/50 px-3 py-2 text-xs font-semibold"
          >
            <option value="">{t('common.allRegions')}</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {String(r.id).padStart(2, '0')} - {isAm ? r.name_am : r.name_en}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={billingPeriod}
            onChange={(e) => setBillingPeriod(e.target.value)}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs font-mono"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('common.search')}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Unpaid Members Table */}
      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
        <div className="px-5 py-3 bg-canvas border-b border-stone-border flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={members.length > 0 && selectedIds.length === members.length}
              onChange={toggleSelectAll}
              className="rounded accent-forest-700"
            />
            <span>
              {t('admin.selectAllVisible')} ({selectedIds.length} / {members.length})
            </span>
          </label>
          <span className="text-ink-muted">Total Flagged: {data?.meta?.total ?? members.length}</span>
        </div>

        {isLoading ? (
          <div className="p-8 text-sm text-ink-muted">{t('common.loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
                <tr>
                  <th className="px-4 py-3 w-10"></th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">{t('admin.registeredRegionCol')}</th>
                  <th className="px-4 py-3">Channels (Phone / Email / TG)</th>
                  <th className="px-4 py-3">Obligation Detail</th>
                  <th className="px-4 py-3">Last Notified</th>
                  <th className="px-4 py-3 text-right">Voice Call</th>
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
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(m.id)}
                          onChange={() => toggleOne(m.id)}
                          className="rounded accent-forest-700"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-bold text-forest-700">{m.member_code}</div>
                        <div className="font-semibold text-xs">{isAm ? m.full_name_am : m.full_name_en}</div>
                        <div className="text-[11px] text-ink-muted">
                          {m.days_since_registration} days since sign up
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className="font-mono font-bold text-forest-700">{m.region_code}</span>
                        <div>{isAm ? m.region_name_am : m.region_name_en}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs space-y-0.5">
                        <div className="font-mono">{m.phone_number}</div>
                        <div className="text-ink-muted">{m.email}</div>
                        <div className={m.telegram_chat_id ? 'text-sky-700 font-semibold' : 'text-stone-400'}>
                          {m.telegram_chat_id ? 'Telegram Verified' : 'Telegram Not Linked'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {queue === 'UNPAID_INITIAL_SHARE' ? (
                          <span className="font-mono font-bold text-amber-800">
                            Subscribed {m.subscribed_share_count} shares
                          </span>
                        ) : (
                          <div>
                            <div className="font-mono font-bold text-red-700">
                              {formatEtb(m.monthly_saving_commitment_etb)} ETB due
                            </div>
                            <div className="text-[11px] text-ink-muted">
                              Last paid: {m.last_paid_billing_period || 'Never'}
                            </div>
                          </div>
                        )}
                        {m.pending_receipts_count > 0 && (
                          <div className="text-[11px] font-semibold text-forest-700 mt-0.5">
                            ({m.pending_receipts_count} pending receipt uploaded)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-muted">
                        {m.last_notified_at ? new Date(m.last_notified_at).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        <a
                          href={`tel:${m.phone_number}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-border text-xs font-medium hover:bg-stone-100"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-forest-700" />
                          <span>Call</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setVoiceMember(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-muted text-xs font-semibold hover:bg-stone-200"
                        >
                          {t('admin.callLogBtn')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Multi-Channel Notification Dispatcher Console */}
      <form
        onSubmit={handleDispatch}
        className="bg-forest-900 text-white rounded-2xl p-6 space-y-5 shadow-lg border border-forest-700"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 text-brass-400" />
            <h3 className="text-lg font-bold">{t('admin.composerTitle')}</h3>
          </div>
          <span className="px-3 py-1 rounded-full bg-forest-800 border border-forest-600 text-xs font-mono">
            Selected Members: {selectedIds.length}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Channels */}
          <div>
            <div className="text-xs font-semibold text-forest-200 mb-2">{t('admin.channelsLabel')}</div>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'SMS', label: 'Phone / SMS', icon: MessageSquare },
                { key: 'EMAIL', label: 'Email', icon: Mail },
                { key: 'TELEGRAM', label: 'Telegram Bot', icon: Send },
              ].map((c) => {
                const active = channels.includes(c.key);
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => toggleChannel(c.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-brass-500 text-white border-brass-400'
                        : 'bg-forest-800 text-forest-200 border-forest-700'
                    }`}
                  >
                    <c.icon className="w-3.5 h-3.5" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language */}
          <div>
            <label className="block text-xs font-semibold text-forest-200 mb-2">
              {t('admin.languageLabel')}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-forest-800 border border-forest-600 px-3 py-2 text-xs text-white"
            >
              <option value="bilingual">Bilingual (አማርኛ + English)</option>
              <option value="am">Amharic Only (አማርኛ)</option>
              <option value="en">English Only</option>
            </select>
          </div>

          {/* Template Selector */}
          <div>
            <label className="block text-xs font-semibold text-forest-200 mb-2">
              {t('admin.templateLabel')}
            </label>
            <select
              value={templateCode}
              onChange={(e) => setTemplateCode(e.target.value)}
              className="w-full rounded-xl bg-forest-800 border border-forest-600 px-3 py-2 text-xs text-white"
            >
              <option value="">-- Default for Selected Queue --</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.template_code}>
                  {isAm ? tpl.title_am : tpl.title_en}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeTemplate && (
          <div className="rounded-xl bg-forest-800/80 border border-forest-700 p-4 text-xs text-forest-100 space-y-2">
            <div className="font-bold text-brass-400">Template Preview (Variables Interpolated Per Member):</div>
            {(language === 'am' || language === 'bilingual') && <p>{activeTemplate.body_am}</p>}
            {(language === 'en' || language === 'bilingual') && <p>{activeTemplate.body_en}</p>}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-forest-200 mb-1">
            {t('admin.customNoteLabel')}
          </label>
          <input
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Optional custom note (used for General Notice or appended context)..."
            className="w-full rounded-xl bg-forest-800 border border-forest-600 px-3.5 py-2.5 text-xs text-white placeholder-forest-300"
          />
        </div>

        {user?.role === 'SUPER_ADMIN' && (
          <label className="inline-flex items-center gap-2 text-xs text-forest-100 cursor-pointer">
            <input
              type="checkbox"
              checked={overrideThrottle}
              onChange={(e) => setOverrideThrottle(e.target.checked)}
              className="accent-brass-500"
            />
            <span>{t('admin.overrideThrottle')}</span>
          </label>
        )}

        {dispatchError && (
          <div className="p-3 rounded-xl bg-red-900/60 border border-red-400 text-red-100 text-xs">
            {dispatchError}
          </div>
        )}

        {dispatchResult && (
          <div className="p-4 rounded-xl bg-emerald-900/60 border border-emerald-400 text-emerald-100 text-xs flex flex-wrap items-center gap-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            <span>
              Batch <strong>{dispatchResult.batchId}</strong>: Dispatched{' '}
              <strong>{dispatchResult.dispatchedCount}</strong>, Failed{' '}
              <strong>{dispatchResult.failedCount}</strong>, Throttled (24h){' '}
              <strong>{dispatchResult.throttledCount}</strong>
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brass-500 text-white font-bold text-sm hover:bg-brass-600 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{sending ? t('common.loading') : t('admin.dispatchBtn')}</span>
        </button>
      </form>

      {/* Voice Call Log Modal */}
      {voiceMember && (
        <div className="fixed inset-0 z-50 bg-forest-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-border p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-forest-700">{t('admin.callLogBtn')}</h3>
              <button type="button" onClick={() => setVoiceMember(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-ink-muted">
              {voiceMember.full_name_en} ({voiceMember.phone_number})
            </div>
            <form onSubmit={handleSaveVoiceCall} className="space-y-3">
              <textarea
                required
                rows={3}
                value={callOutcomeNote}
                onChange={(e) => setCallOutcomeNote(e.target.value)}
                placeholder="e.g., Answered — promised to deposit at CBE Bole tomorrow morning"
                className="w-full rounded-xl border border-stone-border p-3 text-sm"
              />
              <button
                type="submit"
                disabled={loggingCall}
                className="w-full py-2.5 rounded-xl bg-forest-700 text-white font-semibold text-sm"
              >
                {loggingCall ? t('common.loading') : t('common.save')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
