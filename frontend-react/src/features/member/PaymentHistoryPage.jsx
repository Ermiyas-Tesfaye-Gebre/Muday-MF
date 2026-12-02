import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Eye, FileDown, RotateCcw } from 'lucide-react';
import { apiClient } from '../../api/client';
import { formatEtb } from '../../utils/ethiopianCalendar';
import { StatusBadge } from '../../components/StatusBadge';
import { ReceiptViewerModal } from '../../components/ReceiptViewerModal';

export function PaymentHistoryPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [inspectPayment, setInspectPayment] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['member', 'payments', typeFilter, statusFilter],
    queryFn: async () => {
      const res = await apiClient.get('/payments/my-history', {
        params: { type: typeFilter, status: statusFilter, limit: 50 },
      });
      return res.data;
    },
  });

  const handleDownloadVoucher = async (p) => {
    const res = await apiClient.get(`/payments/${p.id}/voucher`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MudaySACCO_Voucher_${p.paymentTrackingNo}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const payments = data?.data || [];

  return (
    <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-stone-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-bold text-lg text-forest-700">{t('member.historyTitle')}</h2>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">{t('common.allTypes')}</option>
            <option value="INITIAL_SHARE">{t('paymentTypes.INITIAL_SHARE')}</option>
            <option value="MONTHLY_SAVING">{t('paymentTypes.MONTHLY_SAVING')}</option>
            <option value="ADDITIONAL_SHARE">{t('paymentTypes.ADDITIONAL_SHARE')}</option>
            <option value="COMBINED_SHARE_AND_SAVING">{t('paymentTypes.COMBINED_SHARE_AND_SAVING')}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">{t('common.allStatuses')}</option>
            <option value="PENDING">{t('statuses.PENDING')}</option>
            <option value="APPROVED">{t('statuses.APPROVED')}</option>
            <option value="REJECTED">{t('statuses.REJECTED')}</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-sm text-ink-muted">{t('common.loading')}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
              <tr>
                <th className="px-5 py-3">Tracking / Date</th>
                <th className="px-5 py-3">{t('member.paymentPurpose')}</th>
                <th className="px-5 py-3">{t('member.amountPaid')}</th>
                <th className="px-5 py-3">{t('member.bankName')} &amp; {t('member.bankBranch')}</th>
                <th className="px-5 py-3">{t('member.paymentLocation')}</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-ink-muted">
                    {t('common.noRecords')}
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas/40">
                    <td className="px-5 py-4">
                      <div className="font-mono text-xs font-bold text-forest-700">{p.paymentTrackingNo}</div>
                      <div className="text-[11px] text-ink-muted">
                        {p.paymentDateEthiopian
                          ? isAm
                            ? p.paymentDateEthiopian.formattedAm
                            : `${p.paymentDateEthiopian.gregorianIso} (${p.paymentDateEthiopian.formattedEn})`
                          : ''}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-xs">{t(`paymentTypes.${p.paymentType}`)}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{p.billingPeriod}</div>
                    </td>
                    <td className="px-5 py-4 font-mono font-bold tabular-nums">
                      {formatEtb(p.amountPaidEtb)} {t('common.etb')}
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <div className="font-semibold">{isAm ? p.bank?.nameAm : p.bank?.nameEn}</div>
                      <div className="text-ink-muted">
                        {p.bankBranchName} · {p.bankReferenceNo}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs">{p.paymentLocationCity}</td>
                    <td className="px-5 py-4 space-y-1">
                      <StatusBadge status={p.verificationStatus} />
                      {p.adminReviewNote && (
                        <div className="text-[11px] text-ink-muted max-w-[200px] truncate" title={p.adminReviewNote}>
                          {p.adminReviewNote}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectPayment(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-border text-xs font-medium hover:bg-stone-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('common.view')}</span>
                      </button>

                      {p.verificationStatus === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleDownloadVoucher(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>{t('common.downloadVoucher')}</span>
                        </button>
                      )}

                      {p.verificationStatus === 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/member/payments/new?resubmitFrom=${p.id}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('common.resubmit')}</span>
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
