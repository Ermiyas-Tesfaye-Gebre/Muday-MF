import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Phone,
  Send,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  UserCheck,
  Landmark,
  Languages,
} from 'lucide-react';
import { setAppLanguage } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useBootstrap } from '../hooks/useBootstrap';

export function Navbar() {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { data: bootstrap } = useBootstrap();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLang = i18n.language === 'en' ? 'en' : 'am';
  const supportPhone = bootstrap?.organization?.supportPhone || '+251-11-667-8900';
  const telegramUrl = bootstrap?.organization?.telegramChannelUrl || 'https://t.me/MudaySaccoOfficial';

  const handleToggleLanguage = (lang) => {
    setAppLanguage(lang);
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-forest-50 text-forest-700 font-semibold'
        : 'text-ink-primary hover:bg-stone-muted/70'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-border">
      {/* Woven Ethiopian Tilet Accent */}
      <div className="tilet-accent-strip" />

      {/* Top Utility Bar */}
      <div className="bg-forest-700 text-white text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold tracking-wide truncate">
              ሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር
            </span>
            <span className="hidden md:inline text-brass-400">|</span>
            <span className="hidden md:inline font-medium text-forest-100 truncate">
              MUDAY SAVING AND CREDIT COOPERATIVE
            </span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href={`tel:${supportPhone.replace(/[^+\d]/g, '')}`}
              className="hidden sm:inline-flex items-center gap-1 text-forest-100 hover:text-white"
            >
              <Phone className="w-3.5 h-3.5 text-brass-400" />
              <span className="font-mono">{supportPhone}</span>
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 text-forest-100 hover:text-white"
            >
              <Send className="w-3.5 h-3.5 text-brass-400" />
              <span>Telegram</span>
            </a>

            {/* Instant Language Toggle Pill */}
            <div
              className="inline-flex items-center bg-forest-900/70 rounded-full p-0.5 border border-forest-600"
              role="group"
              aria-label="Language toggle"
            >
              <Languages className="w-3.5 h-3.5 text-brass-400 ml-2 mr-1" />
              <button
                type="button"
                onClick={() => handleToggleLanguage('am')}
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold transition-all ${
                  currentLang === 'am'
                    ? 'bg-brass-500 text-white shadow-sm'
                    : 'text-forest-100 hover:text-white'
                }`}
              >
                አማርኛ
              </button>
              <button
                type="button"
                onClick={() => handleToggleLanguage('en')}
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold transition-all ${
                  currentLang === 'en'
                    ? 'bg-brass-500 text-white shadow-sm'
                    : 'text-forest-100 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-forest-700 text-brass-400 flex items-center justify-center shadow-sm shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-forest-700 truncate">
                {t('org.shortName')}
              </div>
              <div className="text-[11px] text-ink-muted truncate hidden sm:block">
                {currentLang === 'am'
                  ? 'MUDAY SAVING AND CREDIT COOPERATIVE'
                  : 'ሙዳይ ብድር እና ቁጠባ ኃ/የተ/የህብረት ስራ ማህበር'}
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              {t('nav.about')}
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              {t('nav.contact')}
            </NavLink>

            {isAuthenticated ? (
              <div className="flex items-center gap-2 ml-3 pl-3 border-l border-stone-border">
                <NavLink
                  to="/member/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-forest-50 text-forest-700 hover:bg-forest-100"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{t('nav.memberPortal')}</span>
                </NavLink>

                {isAdmin && (
                  <NavLink
                    to="/admin/dashboard"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold bg-brass-500 text-white hover:bg-brass-600"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t('nav.adminConsole')}</span>
                  </NavLink>
                )}

                <span className="text-xs font-mono bg-stone-muted px-2 py-1 rounded text-ink-primary">
                  {user?.memberCode}
                </span>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('nav.signOut')}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 ml-3 pl-3 border-l border-stone-border">
                <Link
                  to="/signin"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-forest-700 hover:bg-forest-50"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-forest-700 text-white hover:bg-forest-800 shadow-sm"
                >
                  {t('nav.signUp')}
                </Link>
              </div>
            )}
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg text-ink-primary hover:bg-stone-muted"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-stone-border bg-white px-4 py-3 space-y-1">
          <NavLink to="/" end onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-stone-muted">
            {t('nav.home')}
          </NavLink>
          <NavLink to="/about" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-stone-muted">
            {t('nav.about')}
          </NavLink>
          <NavLink to="/contact" onClick={() => setMobileOpen(false)} className="block px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-stone-muted">
            {t('nav.contact')}
          </NavLink>

          <div className="pt-2 border-t border-stone-border space-y-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/member/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm font-semibold bg-forest-50 text-forest-700"
                >
                  {t('nav.memberPortal')} ({user?.memberCode})
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block px-3 py-2.5 rounded-lg text-sm font-semibold bg-brass-500 text-white"
                  >
                    {t('nav.adminConsole')}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  {t('nav.signOut')}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/signin"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2.5 rounded-lg text-sm font-semibold border border-forest-700 text-forest-700"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2.5 rounded-lg text-sm font-semibold bg-forest-700 text-white"
                >
                  {t('nav.signUp')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
