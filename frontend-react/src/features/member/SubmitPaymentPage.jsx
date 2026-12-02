import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UploadCloud, FileImage, CheckCircle2, Calendar, Landmark } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useBootstrap } from '../../hooks/useBootstrap';
import { formatEtb, getCurrentBillingPeriod, toEthiopianDate } from '../../utils/ethiopianCalendar';

export function SubmitPaymentPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: bootstrap } = useBootstrap();

  const banks = bootstrap?.partnerBanks || [];
  const shareUnitPrice = bootstrap?.financialParameters?.shareUnitPriceEtb || 500;
  const resubmitFromId = searchParams.get('resubmitFrom');
  const initialTypeParam = searchParams.get('type');

  const defaultType =
    initialTypeParam ||
    (user?.accountStatus === 'PENDING_INITIAL_SHARE' ? 'INITIAL_SHARE' : 'MONTHLY_SAVING');

  const nowLocalIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  const [form, setForm] = useState({
    paymentType: defaultType,
    billingPeriod: getCurrentBillingPeriod(),
    amountPaidEtb:
      defaultType === 'INITIAL_SHARE'
        ? (user?.profile?.subscribedShareCount || 10) * shareUnitPrice
        : user?.profile?.monthlySavingCommitmentEtb || 1000,
    shareComponentEtb: '',
    savingComponentEtb: '',
    paymentDate: nowLocalIso,
    paymentLocationCity: user?.profile?.subCityOrZone || '',
    bankId: '',
    bankBranchName: '',
    bankReferenceNo: '',
    memberNote: '',
  });
  const [receiptFile, setReceiptFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!resubmitFromId) return;
    apiClient
      .get(`/payments/${resubmitFromId}`)
      .then((res) => {
        const p = res.data.data;
        if (!p) return;
        setForm({
          paymentType: p.paymentType,
          billingPeriod: p.billingPeriod,
          amountPaidEtb: p.amountPaidEtb,
          shareComponentEtb: p.shareComponentEtb || '',
          savingComponentEtb: p.savingComponentEtb || '',
          paymentDate: p.paymentDate ? new Date(p.paymentDate).toISOString().slice(0, 16) : nowLocalIso,
          paymentLocationCity: p.paymentLocationCity,
          bankId: String(p.bank?.id || ''),
          bankBranchName: p.bankBranchName,
          bankReferenceNo: p.bankReferenceNo,
          memberNote: p.memberNote || '',
        });
      })
      .catch(() => {});
  }, [resubmitFromId]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        isAm ? 'የደረሰኝ ፋይል መጠን ከ10 MB መብለጥ የለበትም።' : 'Receipt file must be 10 MB or smaller.'
      );
      return;
    }
    setErrorMsg('');
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!receiptFile) {
      setErrorMsg(
        isAm ? 'እባክዎ የክፍያ ደረሰኝ ፋይል ያያይዙ።' : 'Please upload your bank deposit receipt file.'
      );
      return;
    }

    const fd = new FormData();
    fd.append('paymentType', form.paymentType);
    fd.append('billingPeriod', form.billingPeriod);
    fd.append('amountPaidEtb', String(form.amountPaidEtb));
    if (form.paymentType === 'COMBINED_SHARE_AND_SAVING') {
      fd.append('shareComponentEtb', String(form.shareComponentEtb || 0));
      fd.append('savingComponentEtb', String(form.savingComponentEtb || 0));
    }
    fd.append('paymentDate', new Date(form.paymentDate).toISOString());
    fd.append('paymentLocationCity', form.paymentLocationCity);
    fd.append('bankId', String(form.bankId));
    fd.append('bankBranchName', form.bankBranchName);
    fd.append('bankReferenceNo', form.bankReferenceNo);
    if (form.memberNote) fd.append('memberNote', form.memberNote);
    if (resubmitFromId) fd.append('resubmittedFromPaymentId', resubmitFromId);
    fd.append('receiptFile', receiptFile);

    setSubmitting(true);
    try {
      const res = await apiClient.post('/payments/submit', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const msg = isAm ? res.data.message.am : res.data.message.en;
      setSuccessMsg(`${msg} (${res.data.data.paymentTrackingNo})`);
      queryClient.invalidateQueries({ queryKey: ['member'] });
      setTimeout(() => navigate('/member/payments/history'), 1200);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, i18n.language));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBank = banks.find((b) => String(b.id) === String(form.bankId));
  const ethPreview = toEthiopianDate(form.paymentDate);

  return (
    <div className="bg-white rounded-2xl border border-stone-border p-6 sm:p-8 shadow-sm max-w-4xl">
      <div className="border-b border-stone-border pb-5 mb-6">
        <h2 className="text-xl font-bold text-forest-700">{t('member.submitFormTitle')}</h2>
        <p className="text-sm text-ink-muted mt-1">{t('member.submitFormSubtitle')}</p>
      </div>

      {resubmitFromId && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
          {t('member.resubmitBanner', { id: resubmitFromId })}
        </div>
      )}

      {successMsg && (
        <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Payment Purpose & Billing Month */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.paymentPurpose')}</label>
            <select
              required
              value={form.paymentType}
              onChange={(e) => setForm({ ...form, paymentType: e.target.value })}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-forest-600 focus:outline-none"
            >
              <option value="INITIAL_SHARE">{t('paymentTypes.INITIAL_SHARE')}</option>
              <option value="MONTHLY_SAVING">{t('paymentTypes.MONTHLY_SAVING')}</option>
              <option value="ADDITIONAL_SHARE">{t('paymentTypes.ADDITIONAL_SHARE')}</option>
              <option value="COMBINED_SHARE_AND_SAVING">
                {t('paymentTypes.COMBINED_SHARE_AND_SAVING')}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.billingMonth')}</label>
            <input
              required
              type="month"
              value={form.billingPeriod}
              onChange={(e) => setForm({ ...form, billingPeriod: e.target.value })}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Amount & Combined Split */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.amountPaid')}</label>
            <input
              required
              type="number"
              min={1}
              step="0.01"
              value={form.amountPaidEtb}
              onChange={(e) => setForm({ ...form, amountPaidEtb: e.target.value })}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono font-bold focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>

          {form.paymentType === 'COMBINED_SHARE_AND_SAVING' && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('member.shareComponent')} *</label>
                <input
                  required
                  type="number"
                  min={1}
                  step="0.01"
                  value={form.shareComponentEtb}
                  onChange={(e) => setForm({ ...form, shareComponentEtb: e.target.value })}
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('member.savingComponent')} *</label>
                <input
                  required
                  type="number"
                  min={1}
                  step="0.01"
                  value={form.savingComponentEtb}
                  onChange={(e) => setForm({ ...form, savingComponentEtb: e.target.value })}
                  className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </>
          )}
        </div>

        {/* When Paid (with Ethiopian Calendar Helper) & Where Paid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.paymentDate')}</label>
            <input
              required
              type="datetime-local"
              value={form.paymentDate}
              onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
            {ethPreview && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-brass-600 font-semibold">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {t('common.ethiopianCalendar')}: {isAm ? ethPreview.formattedAm : ethPreview.formattedEn}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.paymentLocation')}</label>
            <input
              required
              value={form.paymentLocationCity}
              onChange={(e) => setForm({ ...form, paymentLocationCity: e.target.value })}
              placeholder={isAm ? 'ምሳሌ፡ አዲስ አበባ - ቦሌ ክፍለ ከተማ' : 'e.g., Addis Ababa - Bole Sub-City'}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Which Bank, Which Branch, Bank Ref No */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.bankName')}</label>
            <select
              required
              value={form.bankId}
              onChange={(e) => setForm({ ...form, bankId: e.target.value })}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-forest-600 focus:outline-none"
            >
              <option value="">-- {t('member.bankName')} --</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {isAm ? b.bank_name_am : b.bank_name_en}
                </option>
              ))}
            </select>
            {selectedBank && (
              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-mono text-forest-700 bg-forest-50 px-2 py-0.5 rounded">
                <Landmark className="w-3 h-3" />
                <span>Muday Acct: {selectedBank.muday_account_number}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.bankBranch')}</label>
            <input
              required
              value={form.bankBranchName}
              onChange={(e) => setForm({ ...form, bankBranchName: e.target.value })}
              placeholder={isAm ? 'ምሳሌ፡ ቦሌ መድኃኔዓለም ቅርንጫፍ' : 'e.g., Bole Medhanialem Branch'}
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('member.bankReference')}</label>
            <input
              required
              value={form.bankReferenceNo}
              onChange={(e) => setForm({ ...form, bankReferenceNo: e.target.value })}
              placeholder="FT26336K81920"
              className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm font-mono focus:ring-2 focus:ring-forest-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Note */}
        <div>
          <label className="block text-xs font-semibold mb-1">{t('member.memberNote')}</label>
          <input
            value={form.memberNote}
            onChange={(e) => setForm({ ...form, memberNote: e.target.value })}
            className="w-full rounded-xl border border-stone-border px-3.5 py-2.5 text-sm"
          />
        </div>

        {/* Receipt File Upload + Preview */}
        <div className="rounded-xl border-2 border-dashed border-stone-border p-5 bg-canvas/50 space-y-3">
          <label className="block text-xs font-bold text-forest-700">{t('member.receiptUpload')}</label>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            onChange={handleFileChange}
            className="block w-full text-xs text-ink-muted file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-forest-700 file:text-white hover:file:bg-forest-800"
          />

          {receiptFile && (
            <div className="flex items-center gap-4 pt-2">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Receipt preview"
                  className="w-24 h-24 object-cover rounded-lg border border-stone-border bg-white"
                />
              ) : (
                <div className="w-20 h-20 rounded-lg border border-stone-border bg-white flex items-center justify-center text-forest-700">
                  <FileImage className="w-8 h-8" />
                </div>
              )}
              <div className="text-xs">
                <div className="font-semibold text-ink-primary">{receiptFile.name}</div>
                <div className="text-ink-muted">
                  {(receiptFile.size / 1024).toFixed(1)} KB · {formatEtb(form.amountPaidEtb)} {t('common.etb')}
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-forest-700 text-white font-bold text-sm hover:bg-forest-800 shadow-sm disabled:opacity-50"
        >
          <UploadCloud className="w-4 h-4" />
          <span>{submitting ? t('common.loading') : t('member.submitReceiptBtn')}</span>
        </button>
      </form>
    </div>
  );
}
