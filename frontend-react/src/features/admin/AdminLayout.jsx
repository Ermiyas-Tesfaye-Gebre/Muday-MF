import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  FileCheck2,
  Users,
  BellRing,
  ClipboardList,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function AdminLayout() {
  const { t, i18n } = useTranslation();
  const isAm = i18n.language === 'am';
  const { user } = useAuth();

  const tabClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-forest-700 text-white shadow-sm'
        : 'bg-white text-ink-primary border border-stone-border hover:bg-forest-50'
    }`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-forest-800 text-white rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brass-400">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {user?.role} · {user?.memberCode}
            </span>
          </div>
          <h1 className="text-xl font-extrabold mt-1">{t('admin.dashboardTitle')}</h1>
          <p className="text-xs text-forest-100 mt-0.5">
            {isAm ? user?.profile?.fullNameAm : user?.profile?.fullNameEn}
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          <NavLink to="/admin/dashboard" className={tabClass}>
            <BarChart3 className="w-4 h-4" />
            <span>{t('nav.regionalOverview')}</span>
          </NavLink>
          <NavLink to="/admin/payments" className={tabClass}>
            <FileCheck2 className="w-4 h-4" />
            <span>{t('nav.paymentsMaster')}</span>
          </NavLink>
          <NavLink to="/admin/members" className={tabClass}>
            <Users className="w-4 h-4" />
            <span>{t('nav.memberDirectory')}</span>
          </NavLink>
          <NavLink to="/admin/compliance/unpaid" className={tabClass}>
            <BellRing className="w-4 h-4" />
            <span>{t('nav.unpaidNotifier')}</span>
          </NavLink>
          <NavLink to="/admin/notifications/logs" className={tabClass}>
            <ClipboardList className="w-4 h-4" />
            <span>{t('nav.notificationLogs')}</span>
          </NavLink>
          <NavLink to="/admin/settings" className={tabClass}>
            <Settings className="w-4 h-4" />
            <span>{t('nav.settings')}</span>
          </NavLink>
        </nav>
      </div>

      <Outlet />
    </div>
  );
}
