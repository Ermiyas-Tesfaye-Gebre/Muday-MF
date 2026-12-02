import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FileCheck2, Search, MapPin, Landmark } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useBootstrap } from '../../hooks/useBootstrap';
import { formatEtb } from '../../utils/ethiopianCalendar';
import { StatusBadge } from '../../components/StatusBadge';
import { ReceiptViewerModal } from '../../components/ReceiptViewerModal';

export function AdminPaymentsPage() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: bootstrap } = useBootstrap();

  const regions = bootstrap?.regionalCategories || [];
  const banks = bootstrap?.partnerBanks || [];

  const [regionCategoryId, setRegionCategoryId] = useState(searchParams.get('regionId') || '');
  const [status, setStatus] = useState('ALL');
  const [paymentType, setPaymentType] = useState('ALL');
  const [bankId, setBankId] = useState('');
  const [billingPeriod, setBillingPeriod] = useState('');
  const [location, setLocation] = useState('');
  const [search, setSearch] = useState('');
  const [selectedPayment, setSelectedPayment] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'payments', regionCategoryId, status, paymentType, bankId, billingPeriod, location, search],
    queryFn: async () => {
      const res = await apiClient.get('/admin/payments', {
        params: {
          regionCategoryId: regionCategoryId || undefined,
          status,
          paymentType,
          bankId: bankId || undefined,
          billingPeriod: billingPeriod || undefined,
          location: location || undefined,
          search: search || undefined,
          limit: 60,
        },
      });
      return res.data;
    },
  });

  const payments = data?.data || [];
  const summary = data?.meta?.summary;

  return (
    <div className="space-y-5">
      {/* Multi-Dimensional Filter Bar */}
      <div className="bg-white rounded-2xl border border-stone-border p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-lg text-forest-700">{t('admin.paymentsTitle')}</h2>
          {summary && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                Approved: {formatEtb(summary.approvedAmountEtb)} ETB
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                Pending ({summary.pendingCount}): {formatEtb(summary.pendingAmountEtb)} ETB
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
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
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">{t('common.allStatuses')}</option>
            <option value="PENDING">{t('statuses.PENDING')}</option>
            <option value="APPROVED">{t('statuses.APPROVED')}</option>
            <option value="REJECTED">{t('statuses.REJECTED')}</option>
          </select>

          <select
            value={paymentType}
            onChange={(e) => setPaymentType(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">{t('common.allTypes')}</option>
            <option value="INITIAL_SHARE">{t('paymentTypes.INITIAL_SHARE')}</option>
            <option value="MONTHLY_SAVING">{t('paymentTypes.MONTHLY_SAVING')}</option>
            <option value="ADDITIONAL_SHARE">{t('paymentTypes.ADDITIONAL_SHARE')}</option>
            <option value="COMBINED_SHARE_AND_SAVING">{t('paymentTypes.COMBINED_SHARE_AND_SAVING')}</option>
          </select>

          <select
            value={bankId}
            onChange={(e) => setBankId(e.target.value)}
            className="rounded-xl border border-stone-border bg-white px-3 py-2 text-xs"
          >
            <option value="">{t('common.allBanks')}</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {isAm ? b.bank_name_am : b.bank_name_en}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={billingPeriod}
            onChange={(e) => setBillingPeriod(e.target.value)}
            className="rounded-xl border border-stone-border px-3 py-2 text-xs font-mono"
            title="Billing Period"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAm ? 'ስም፣ መለያ፣ FT...' : 'Name, ID, Bank Ref...'}
              className="w-full rounded-xl border border-stone-border pl-8 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={isAm ? 'በተከፈለበት ከተማ/ቅርንጫፍ አጣራ...' : 'Filter by deposit city / bank branch...'}
            className="rounded-xl border border-stone-border px-3 py-1.5 text-xs w-full sm:w-72"
          />
          <button
            type="button"
            onClick={() => {
              setRegionCategoryId('');
              setStatus('ALL');
              setPaymentType('ALL');
              setBankId('');
              setBillingPeriod('');
              setLocation('');
              setSearch('');
            }}
            className="px-3 py-1.5 rounded-xl border border-stone-border text-xs font-medium hover:bg-stone-100"
          >
            {t('common.reset')}
          </button>
        </div>
      </div>

      {/* Master Receipts Table */}
      <div className="bg-white rounded-2xl border border-stone-border overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-8 text-sm text-ink-muted">{t('common.loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-canvas text-xs uppercase text-ink-muted border-b border-stone-border">
                <tr>
                  <th className="px-4 py-3">Member &amp; ID</th>
                  <th className="px-4 py-3">{t('admin.registeredRegionCol')}</th>
                  <th className="px-4 py-3">Type &amp; Amount</th>
                  <th className="px-4 py-3">{t('admin.depositLocationCol')}</th>
                  <th className="px-4 py-3">Date &amp; Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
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
                    <tr key={p.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-bold text-forest-700">
                          {p.member?.memberCode}
                        </div>
                        <div className="font-semibold text-xs text-ink-primary">
                          {isAm ? p.member?.fullNameAm : p.member?.fullNameEn}
                        </div>
                        <div className="font-mono text-[11px] text-ink-muted">
                          {p.member?.phoneNumber}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-forest-50 border border-forest-200 text-xs font-semibold text-forest-800">
                          <MapPin className="w-3 h-3" />
                          <span>{p.registeredRegionCategory?.code}</span>
                        </div>
                        <div className="text-xs text-ink-primary mt-1 font-medium">
                          {isAm ? p.registeredRegionCategory?.nameAm : p.registeredRegionCategory?.nameEn}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-mono text-sm font-bold tabular-nums text-forest-700">
                          {formatEtb(p.amountPaidEtb)} {t('common.etb')}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {t(`paymentTypes.${p.paymentType}`)} ({p.billingPeriod})
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-ink-primary flex items-center gap-1">
                          <Landmark className="w-3 h-3 text-brass-600" />
                          <span>{p.paymentLocationCity}</span>
                        </div>
                        <div className="text-ink-muted">
                          {isAm ? p.bank?.nameAm : p.bank?.nameEn} — {p.bankBranchName}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-mono font-semibold">{p.bankReferenceNo}</div>
                        <div className="text-[11px] text-ink-muted">
                          {p.paymentDateEthiopian
                            ? isAm
                              ? p.paymentDateEthiopian.formattedAm
                              : p.paymentDateEthiopian.gregorianIso
                            : ''}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <StatusBadge status={p.verificationStatus} />
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(p)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                            p.verificationStatus === 'PENDING'
                              ? 'bg-forest-700 text-white hover:bg-forest-800'
                              : 'border border-stone-border hover:bg-stone-100'
                          }`}
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>
                            {p.verificationStatus === 'PENDING' ? t('common.review') : t('common.view')}
                          </span>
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

      {selectedPayment && (
        <ReceiptViewerModal
          payment={selectedPayment}
          onClose={() => setSelectedPayment(null)}
          onVerified={() => {
            queryClient.invalidateQueries({ queryKey: ['admin'] });
          }}
        />
      )}
    </div>
  );
}
