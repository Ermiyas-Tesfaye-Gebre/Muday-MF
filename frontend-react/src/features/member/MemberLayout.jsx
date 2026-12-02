import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, UploadCloud, History } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';

export function MemberLayout() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { user } = useAuth();

  const tabClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-forest-700 text-white shadow-sm'
        : 'bg-white text-ink-primary border border-stone-border hover:bg-forest-50'
    }`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-stone-border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-forest-700 text-brass-400">
              {user?.memberCode}
            </span>
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded bg-forest-50 text-forest-800 border border-forest-200">
              {user?.regionCategory?.code} ·{' '}
              {isAm ? user?.regionCategory?.nameAm : user?.regionCategory?.nameEn}
            </span>
            <StatusBadge status={user?.accountStatus} />
          </div>
          <h1 className="text-xl font-bold text-ink-primary mt-2">
            {isAm ? user?.profile?.fullNameAm : user?.profile?.fullNameEn}
          </h1>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          <NavLink to="/member/dashboard" className={tabClass}>
            <LayoutDashboard className="w-4 h-4" />
            <span>{t('nav.dashboard')}</span>
          </NavLink>
          <NavLink to="/member/payments/new" className={tabClass}>
            <UploadCloud className="w-4 h-4" />
            <span>{t('nav.submitReceipt')}</span>
          </NavLink>
          <NavLink to="/member/payments/history" className={tabClass}>
            <History className="w-4 h-4" />
            <span>{t('nav.paymentHistory')}</span>
          </NavLink>
        </nav>
      </div>

      <Outlet />
    </div>
  );
}
