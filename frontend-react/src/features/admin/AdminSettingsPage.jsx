import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Save, CheckCircle2, Plus } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AdminSettingsPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'settings-config'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/settings');
      return res.data.data;
    },
  });

  const { data: inquiriesData } = useQuery({
    queryKey: ['admin', 'inquiries'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/inquiries');
      return res.data.data || [];
    },
  });

  const { data: auditData } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/audit-logs');
      return res.data.data || [];
    },
  });

  const [settingsForm, setSettingsForm] = useState({});
  const [saveMsg, setSaveMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [newBank, setNewBank] = useState({
    bankCode: '',
    bankNameEn: '',
    bankNameAm: '',
    mudayAccountNumber: '',
  });

  useEffect(() => {
    if (data?.settingsMap) {
      setSettingsForm(data.settingsMap);
    }
  }, [data]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaveMsg('');
    setErrMsg('');
    try {
      await apiClient.patch('/admin/settings', settingsForm);
      setSaveMsg(isAm ? 'ቅንብሮች ተቀምጠዋል።' : 'Cooperative settings updated.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings-config'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'bootstrap'] });
    } catch (err) {
      setErrMsg(getApiErrorMessage(err, i18n.language));
    }
  };

  const handleAddBank = async (e) => {
    e.preventDefault();
    setErrMsg('');
    try {
      await apiClient.post('/admin/banks', { ...newBank, isActive: true });
      setNewBank({ bankCode: '', bankNameEn: '', bankNameAm: '', mudayAccountNumber: '' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings-config'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'bootstrap'] });
    } catch (err) {
      setErrMsg(getApiErrorMessage(err, i18n.language));
    }
  };

  if (isLoading || !data) {
    return <div className="bg-white rounded-2xl border border-stone-border p-8 text-sm text-ink-muted">{t('common.loading')}</div>;
  }

  return (
    <div className="space-y-6">
      {saveMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{saveMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">{errMsg}</div>
      )}

      {/* System Financial Parameters */}
      <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-stone-border p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-border pb-3">
          <h2 className="font-bold text-base text-forest-700">
            Cooperative Financial &amp; Reminder Parameters
          </h2>
          {!isSuperAdmin && (
            <span className="text-xs text-amber-700 font-semibold">Read-only (Super Admin required to edit)</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.settings.map((s) => (
            <div key={s.setting_key}>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                {isAm ? s.description_am : s.description_en}
              </label>
              <input
                disabled={!isSuperAdmin}
                value={settingsForm[s.setting_key] ?? s.setting_value}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, [s.setting_key]: e.target.value }))
                }
                className="w-full rounded-xl border border-stone-border px-3 py-2 text-xs font-mono disabled:bg-stone-100"
              />
            </div>
          ))}
        </div>

        {isSuperAdmin && (
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800"
          >
            <Save className="w-4 h-4" />
            <span>{t('common.save')}</span>
          </button>
        )}
      </form>

      {/* Partner Banks */}
      <div className="bg-white rounded-2xl border border-stone-border p-6 space-y-4 shadow-sm">
        <h2 className="font-bold text-base text-forest-700">Partner Banks Catalog</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.partnerBanks.map((b) => (
            <div key={b.id} className="p-3 rounded-xl bg-canvas border border-stone-border text-xs">
              <div className="font-mono font-bold text-forest-700">{b.bank_code}</div>
              <div className="font-semibold">{isAm ? b.bank_name_am : b.bank_name_en}</div>
              <div className="font-mono text-ink-muted mt-0.5">Acct: {b.muday_account_number}</div>
            </div>
          ))}
        </div>

        {isSuperAdmin && (
          <form onSubmit={handleAddBank} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-stone-border">
            <input
              required
              placeholder="Code (e.g. ABAY)"
              value={newBank.bankCode}
              onChange={(e) => setNewBank({ ...newBank, bankCode: e.target.value })}
              className="rounded-xl border border-stone-border px-3 py-2 text-xs font-mono"
            />
            <input
              required
              placeholder="Bank Name (EN)"
              value={newBank.bankNameEn}
              onChange={(e) => setNewBank({ ...newBank, bankNameEn: e.target.value })}
              className="rounded-xl border border-stone-border px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="የባንክ ስም (AM)"
              value={newBank.bankNameAm}
              onChange={(e) => setNewBank({ ...newBank, bankNameAm: e.target.value })}
              className="rounded-xl border border-stone-border px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Muday Account No."
              value={newBank.mudayAccountNumber}
              onChange={(e) => setNewBank({ ...newBank, mudayAccountNumber: e.target.value })}
              className="rounded-xl border border-stone-border px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-forest-700 text-white text-xs font-semibold px-3 py-2"
            >
              <Plus className="w-4 h-4" /> Add Bank
            </button>
          </form>
        )}
      </div>

      {/* Contact Inquiries & Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-border p-5 space-y-3">
          <h3 className="font-bold text-sm text-forest-700">Recent Contact Us Inquiries</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(inquiriesData || []).length === 0 ? (
              <div className="text-xs text-ink-muted">{t('common.noRecords')}</div>
            ) : (
              inquiriesData.map((inq) => (
                <div key={inq.id} className="p-3 rounded-xl bg-canvas border border-stone-border text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{inq.full_name} ({inq.phone})</span>
                    <span className="font-mono text-[11px] text-forest-700">{inq.status}</span>
                  </div>
                  <div className="font-bold mt-1">{inq.subject}</div>
                  <p className="text-ink-muted mt-0.5">{inq.message}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-border p-5 space-y-3">
          <h3 className="font-bold text-sm text-forest-700">Immutable Audit Logs</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(auditData || []).map((al) => (
              <div key={al.id} className="p-3 rounded-xl bg-canvas border border-stone-border text-xs">
                <div className="flex justify-between font-mono text-[11px] text-ink-muted">
                  <span className="font-bold text-forest-700">{al.action_type}</span>
                  <span>{new Date(al.created_at).toLocaleString()}</span>
                </div>
                <div className="mt-1 text-ink-primary">{isAm ? al.summary_am : al.summary_en}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
