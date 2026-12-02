import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  CheckCircle2,
  XCircle,
  MapPin,
  Landmark,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { formatEtb } from '../utils/ethiopianCalendar';
import { StatusBadge } from './StatusBadge';

export function ReceiptViewerModal({ payment, onClose, onVerified, readOnly = false }) {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';

  const [blobUrl, setBlobUrl] = useState(null);
  const [blobError, setBlobError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    let currentUrl = null;
    setBlobUrl(null);
    setBlobError('');

    apiClient
      .get(`/payments/${payment.id}/receipt`, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        currentUrl = URL.createObjectURL(res.data);
        setBlobUrl(currentUrl);
      })
      .catch((err) => {
        if (!active) return;
        setBlobError(getApiErrorMessage(err, i18n.language));
      });

    return () => {
      active = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [payment.id, i18n.language]);

  const handleDecision = async (action) => {
    setActionError('');
    if (action === 'REJECT' && reviewNote.trim().length < 4) {
      setActionError(
        isAm
          ? 'ደረሰኝ ውድቅ ሲደረግ ምክንያቱን መጻፍ ግዴታ ነው።'
          : 'Please enter a clear rejection reason before rejecting.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.patch(`/admin/payments/${payment.id}/verify`, {
        action,
        adminReviewNote: reviewNote.trim() || undefined,
      });
      if (onVerified) onVerified();
      onClose();
    } catch (err) {
      setActionError(getApiErrorMessage(err, i18n.language));
    } finally {
      setSubmitting(false);
    }
  };

  const isPdf = payment.receipt?.mimeType === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 bg-forest-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-stone-border shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-forest-700 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-brass-400" />
              <span>{t('admin.verifyModalTitle')}</span>
              <span className="font-mono text-sm bg-forest-800 px-2.5 py-0.5 rounded text-brass-400">
                {payment.paymentTrackingNo}
              </span>
            </h2>
            <p className="text-xs text-forest-100 mt-0.5">
              {payment.member?.fullNameAm} / {payment.member?.fullNameEn} ({payment.member?.memberCode})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-forest-800 text-forest-100 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Screen Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Pane: Receipt Preview */}
          <div className="lg:col-span-7 bg-stone-100 border-b lg:border-b-0 lg:border-r border-stone-border flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 bg-white border-b border-stone-border flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted truncate">
                {payment.receipt?.originalName}
              </span>
              <div className="flex items-center gap-1.5">
                {!isPdf && (
                  <>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                      className="p-1.5 rounded border border-stone-border hover:bg-stone-100"
                      title="Zoom In"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                      className="p-1.5 rounded border border-stone-border hover:bg-stone-100"
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      className="p-1.5 rounded border border-stone-border hover:bg-stone-100"
                      title="Rotate"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </>
                )}
                {blobUrl && (
                  <a
                    href={blobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-stone-border hover:bg-stone-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-4 min-h-[320px]">
              {blobError ? (
                <div className="text-sm text-red-700 bg-red-50 px-4 py-3 rounded-lg border border-red-200">
                  {blobError}
                </div>
              ) : !blobUrl ? (
                <div className="text-sm text-ink-muted">{t('common.loading')}</div>
              ) : isPdf ? (
                <iframe title="Receipt PDF" src={blobUrl} className="w-full h-[500px] rounded border bg-white" />
              ) : (
                <img
                  src={blobUrl}
                  alt={payment.receipt?.originalName}
                  style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
                  className="max-w-full max-h-[500px] object-contain transition-transform shadow-md rounded bg-white"
                />
              )}
            </div>
          </div>

          {/* Right Pane: Registered Region vs Deposit Metadata + Verification Actions */}
          <div className="lg:col-span-5 p-6 overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <StatusBadge status={payment.verificationStatus} />
              <span className="text-2xl font-bold font-mono tabular-nums text-forest-700">
                {formatEtb(payment.amountPaidEtb)} {t('common.etb')}
              </span>
            </div>

            {/* Dual Regional Attribution Box (BRL-05) */}
            <div className="rounded-xl bg-forest-50 border border-forest-200 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-forest-700 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-forest-700">
                    {t('admin.registeredRegionCol')}
                  </div>
                  <div className="text-sm font-bold text-ink-primary">
                    {payment.registeredRegionCategory?.code} —{' '}
                    {isAm
                      ? payment.registeredRegionCategory?.nameAm
                      : payment.registeredRegionCategory?.nameEn}
                  </div>
                </div>
              </div>

              <div className="border-t border-forest-200 pt-2.5 flex items-start gap-2.5">
                <Landmark className="w-4 h-4 text-brass-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-brass-600">
                    {t('admin.depositLocationCol')}
                  </div>
                  <div className="text-sm font-semibold text-ink-primary">
                    {payment.paymentLocationCity}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {isAm ? payment.bank?.nameAm : payment.bank?.nameEn} — {payment.bankBranchName}
                  </div>
                </div>
              </div>
            </div>

            {/* Transaction Ledger Details */}
            <dl className="grid grid-cols-2 gap-3 text-sm border border-stone-border rounded-xl p-4 bg-canvas/50">
              <div>
                <dt className="text-xs text-ink-muted">{t('member.paymentPurpose')}</dt>
                <dd className="font-semibold mt-0.5">{t(`paymentTypes.${payment.paymentType}`)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('member.billingMonth')}</dt>
                <dd className="font-mono font-semibold mt-0.5">{payment.billingPeriod}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('member.bankReference')}</dt>
                <dd className="font-mono font-bold text-forest-700 mt-0.5">{payment.bankReferenceNo}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('member.paymentDate')}</dt>
                <dd className="mt-0.5">
                  <div className="font-mono text-xs">{new Date(payment.paymentDate).toLocaleString()}</div>
                  {payment.paymentDateEthiopian && (
                    <div className="text-xs text-brass-600 font-medium">
                      {isAm
                        ? payment.paymentDateEthiopian.formattedAm
                        : payment.paymentDateEthiopian.formattedEn}
                    </div>
                  )}
                </dd>
              </div>

              {(payment.shareComponentEtb > 0 || payment.savingComponentEtb > 0) && (
                <div className="col-span-2 pt-2 border-t border-stone-border flex items-center justify-between text-xs">
                  <span>
                    {t('member.shareComponent')}: <strong>{formatEtb(payment.shareComponentEtb)}</strong>
                  </span>
                  <span>
                    {t('member.savingComponent')}: <strong>{formatEtb(payment.savingComponentEtb)}</strong>
                  </span>
                </div>
              )}

              {payment.memberNote && (
                <div className="col-span-2 pt-2 border-t border-stone-border">
                  <dt className="text-xs text-ink-muted">{t('member.memberNote')}</dt>
                  <dd className="text-xs mt-0.5">{payment.memberNote}</dd>
                </div>
              )}
            </dl>

            {/* Verification Controls */}
            {!readOnly && payment.verificationStatus === 'PENDING' ? (
              <div className="space-y-3 pt-2 border-t border-stone-border">
                <label className="block text-xs font-semibold text-ink-primary">
                  {t('admin.reviewNoteLabel')}
                </label>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    isAm
                      ? 'የማረጋገጫ ወይም የውድቅ ማድረጊያ ማስታወሻ እዚህ ይጻፉ...'
                      : 'Optional verification note, or mandatory reason if rejecting...'
                  }
                  className="w-full rounded-xl border border-stone-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                />

                {actionError && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                    {actionError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDecision('APPROVE')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('admin.approveBtn')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDecision('REJECT')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{t('admin.rejectBtn')}</span>
                  </button>
                </div>
              </div>
            ) : (
              payment.adminReviewNote && (
                <div className="rounded-xl bg-stone-muted p-3.5 text-xs">
                  <div className="font-semibold text-ink-primary mb-1">Admin Review Note:</div>
                  <div className="text-ink-muted">{payment.adminReviewNote}</div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
