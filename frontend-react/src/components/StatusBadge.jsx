import React from 'react';
import { useTranslation } from 'react-i18next';

const BADGE_STYLES = {
  ACTIVE_MEMBER: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SENT: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DELIVERED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PENDING_INITIAL_SHARE: 'bg-amber-50 text-amber-800 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  QUEUED: 'bg-amber-50 text-amber-800 border-amber-200',
  REJECTED: 'bg-red-50 text-red-800 border-red-200',
  FAILED: 'bg-red-50 text-red-800 border-red-200',
  UNPAID: 'bg-red-50 text-red-800 border-red-200',
  SUSPENDED: 'bg-stone-100 text-stone-700 border-stone-300',
};

export function StatusBadge({ status }) {
  const { t } = useTranslation();
  const style = BADGE_STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}>
      {t(`statuses.${status}`, status)}
    </span>
  );
}
