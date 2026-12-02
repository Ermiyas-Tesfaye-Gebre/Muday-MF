import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  UploadCloud,
  Landmark,
  Wallet,
  Calendar,
  Send,
  CheckCircle2,
  Eye,
  FileDown,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatEtb } from '../../utils/ethiopianCalendar';
import { StatusBadge } from '../../components/StatusBadge';
import { ReceiptViewerModal } from '../../components/ReceiptViewerModal';

export function MemberDashboardPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { refreshMe } = useAuth();
  const queryClient = useQueryClient();

  const [tgLinkData, setTgLinkData] = useState(null);
  const [tgLoading, setTgLoading] = useState(false);
  const [tgMessage, setTgMessage] = useState('');
  const [inspectPayment, setInspectPayment] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['member', 'dashboard'],
    queryFn: async () => {
      const res = await apiClient.get('/member/dashboard');
      return res.data.data;
    },
  });

  const handleGenerateTelegram = async () => {
    setTgLoading(true);
    setTgMessage('');
    try {
      const res = await apiClient.post('/auth/telegram-link');
      setTgLinkData(res.data.data);
    } catch (err) {
      setTgMessage(getApiErrorMessage(err, i18n.language));
    } finally {
      setTgLoading(false);
    }
  };

  const handleSimulateTelegramVerify = async () => {
    if (!tgLinkData?.verificationToken) return;
    setTgLoading(true);
    try {
      await apiClient.post('/auth/telegram-link/verify', {
        verificationToken: tgLinkData.verificationToken,
        chatId: `TG-${Date.now()}`,
      });
      await refreshMe();
      queryClient.invalidateQueries({ queryKey: ['member', 'dashboard'] });
      setTgLinkData(null);
      setTgMessage(t('member.telegramLinked'));
    } catch (err) {
      setTgMessage(getApiErrorMessage(err, i18n.language));
    } finally {
      setTgLoading(false);
    }
  };

  const handleDownloadVoucher = async (payment) => {
    const res = await apiClient.get(`/payments/${payment.id}/voucher`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MudaySACCO_Voucher_${payment.paymentTrackingNo}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading || !data) {
    return <div className="bg-white rounded-2xl border border-stone-border p-8 text-sm text-ink-muted">{t('common.loading')}</div>;
  }

  const { member, financialSummary, recentPayments } = data;
  const isPendingInitial = member.accountStatus === 'PENDING_INITIAL_SHARE';

  return (
    <div className="space-y-6">
      {/* Pending Initial Share Onboarding Banner */}
      {isPendingInitial && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-amber-900 text-base">
                {t('member.pendingInitialBannerTitle')}
              </h2>
              <p className="text-sm text-amber-800 mt-1">
                {t('member.pendingInitialBannerBody', {
                  region: isAm ? member.regionCategory.nameAm : member.regionCategory.nameEn,
                  amount: formatEtb(financialSummary.targetInitialShareEtb),
                  shares: member.profile.subscribedShareCount,
                })}
              </p>
            </div>
          </div>
          <Link
            to="/member/payments/new?type=INITIAL_SHARE"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-700 text-white font-bold text-sm hover:bg-amber-800 shrink-0"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t('member.uploadInitialNow')}</span>
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-stone-border p-5">
          <div className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-forest-700" />
            <span>{t('member.shareEquityLabel')}</span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-forest-700 mt-2">
            {formatEtb(financialSummary.approvedShareAmountEtb)} <span className="text-sm">{t('common.etb')}</span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {financialSummary.approvedShareCount} / {member.profile.subscribedShareCount} {t('common.shares')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-border p-5">
          <div className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-brass-600" />
            <span>{t('member.monthlySavingsLabel')}</span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-forest-700 mt-2">
            {formatEtb(financialSummary.approvedSavingsAmountEtb)} <span className="text-sm">{t('common.etb')}</span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {isAm ? 'ወርሃዊ ግዴታ' : 'Monthly Commitment'}: {formatEtb(financialSummary.monthlySavingCommitmentEtb)} {t('common.etb')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-border p-5">
          <div className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-forest-700" />
            <span>{t('member.currentMonthLabel')} ({financialSummary.currentBillingPeriod})</span>
          </div>
          <div className="mt-2.5">
            <StatusBadge status={financialSummary.currentMonthStatus} />
          </div>
          {financialSummary.todayEthiopian && (
            <div className="text-xs text-brass-600 font-medium mt-2">
              {isAm ? financialSummary.todayEthiopian.formattedAm : financialSummary.todayEthiopian.formattedEn}
            </div>
          )}
        </div>

        {/* Telegram Linking Box */}
        <div className="bg-white rounded-2xl border border-stone-border p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-ink-muted flex items-center gap-1.5">
              <Send className="w-4 h-4 text-sky-600" />
              <span>{t('member.telegramBoxTitle')}</span>
            </div>
            {member.telegramLinked ? (
              <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('member.telegramLinked')}</span>
              </div>
            ) : (
              <p className="text-xs text-ink-muted mt-1.5">{t('member.telegramUnlinked')}</p>
            )}
          </div>

          {!member.telegramLinked && (
            <div className="mt-3 space-y-2">
              {!tgLinkData ? (
                <button
                  type="button"
                  disabled={tgLoading}
                  onClick={handleGenerateTelegram}
                  className="w-full py-2 px-3 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                >
                  {t('member.connectTelegramBtn')}
                </button>
              ) : (
                <div className="space-y-1.5">
                  <a
                    href={tgLinkData.deepLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-center py-1.5 px-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold underline truncate"
                  >
                    Open @MudaySaccoBot
                  </a>
                  <button
                    type="button"
                    disabled={tgLoading}
                    onClick={handleSimulateTelegramVerify}
                    className="w-full py-1.5 px-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    {t('member.simulateVerifyBtn')}
                  </button>
                </div>
              )}
            </div>
          )}
          {tgMessage && <div className="text-[11px] text-emerald-700 mt-1">{tgMessage}</div>}
        </div>
      </div>

      {/* Recent Payment Submissions */}
      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-border flex items-center justify-between">
          <h2 className="font-bold text-base text-forest-700">{t('member.recentPaymentsTitle')}</h2>
          <Link
            to="/member/payments/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t('nav.submitReceipt')}</span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
              <tr>
                <th className="px-5 py-3">Tracking</th>
                <th className="px-5 py-3">{t('member.paymentPurpose')}</th>
                <th className="px-5 py-3">{t('member.amountPaid')}</th>
                <th className="px-5 py-3">{t('member.bankName')} &amp; {t('member.bankBranch')}</th>
                <th className="px-5 py-3">{t('member.paymentLocation')}</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {recentPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-ink-muted text-sm">
                    {t('common.noRecords')}
                  </td>
                </tr>
              ) : (
                recentPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-forest-700">
                      {p.payment_tracking_no}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-xs">{t(`paymentTypes.${p.payment_type}`)}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{p.billing_period}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums">
                      {formatEtb(p.amount_paid_etb)} {t('common.etb')}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="font-semibold">{isAm ? p.bank_name_am : p.bank_name_en}</div>
                      <div className="text-ink-muted">{p.bank_branch_name} · Ref: {p.bank_reference_no}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">{p.payment_location_city}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.verification_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setInspectPayment({
                            id: p.id,
                            paymentTrackingNo: p.payment_tracking_no,
                            paymentType: p.payment_type,
                            billingPeriod: p.billing_period,
                            amountPaidEtb: p.amount_paid_etb,
                            shareComponentEtb: p.share_component_etb,
                            savingComponentEtb: p.saving_component_etb,
                            paymentDate: p.payment_date,
                            paymentLocationCity: p.payment_location_city,
                            bankBranchName: p.bank_branch_name,
                            bankReferenceNo: p.bank_reference_no,
                            memberNote: p.member_note,
                            verificationStatus: p.verification_status,
                            adminReviewNote: p.admin_review_note,
                            member: {
                              memberCode: p.member_code,
                              fullNameEn: p.full_name_en,
                              fullNameAm: p.full_name_am,
                            },
                            registeredRegionCategory: {
                              code: p.region_code,
                              nameEn: p.region_name_en,
                              nameAm: p.region_name_am,
                            },
                            bank: { nameEn: p.bank_name_en, nameAm: p.bank_name_am },
                            receipt: { originalName: p.receipt_original_name, mimeType: p.receipt_mime_type },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-border text-xs font-medium hover:bg-stone-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('common.view')}</span>
                      </button>

                      {p.verification_status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadVoucher({
                              id: p.id,
                              paymentTrackingNo: p.payment_tracking_no,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest-50 text-forest-800 border border-forest-200 text-xs font-semibold hover:bg-forest-100"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {inspectPayment && (
        <ReceiptViewerModal
          payment={inspectPayment}
          readOnly
          onClose={() => setInspectPayment(null)}
        />
      )}
    </div>
  );
}
