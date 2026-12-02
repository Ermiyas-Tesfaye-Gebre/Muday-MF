import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Landmark, Phone, Mail, Send } from 'lucide-react';
import { useBootstrap } from '../hooks/useBootstrap';

export function Footer() {
  const { t, i18n } = useTranslation();
  const { data: bootstrap } = useBootstrap();
  const org = bootstrap?.organization;
  const ethToday = bootstrap?.calendar?.todayEthiopian;

  return (
    <footer className="bg-forest-900 text-forest-100 mt-16 border-t border-forest-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2.5 text-white font-bold text-base mb-3">
            <Landmark className="w-5 h-5 text-brass-400" />
            <span>{t('org.fullName')}</span>
          </div>
          <p className="text-sm text-forest-200 leading-relaxed">{t('org.tagline')}</p>
          {ethToday && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-forest-800 border border-forest-700 text-xs">
              <span className="text-brass-400 font-semibold">
                {i18n.language === 'am' ? ethToday.formattedAm : ethToday.formattedEn}
              </span>
              <span className="text-forest-200 font-mono">({ethToday.gregorianIso})</span>
            </div>
          )}
        </div>

        <div>
          <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-3">
            {i18n.language === 'am' ? 'ፈጣን አገናኞች' : 'Quick Navigation'}
          </h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/" className="hover:text-brass-400 transition-colors">{t('nav.home')}</Link></li>
            <li><Link to="/about" className="hover:text-brass-400 transition-colors">{t('nav.about')}</Link></li>
            <li><Link to="/contact" className="hover:text-brass-400 transition-colors">{t('nav.contact')}</Link></li>
            <li><Link to="/signup" className="hover:text-brass-400 transition-colors">{t('nav.signUp')}</Link></li>
            <li><Link to="/signin" className="hover:text-brass-400 transition-colors">{t('nav.signIn')}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-3">
            {t('contact.hqTitle')}
          </h3>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-brass-400" />
              <span className="font-mono">{org?.supportPhone || '+251-11-667-8900'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-brass-400" />
              <span>{org?.supportEmail || 'support@mudaysacco.et'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-brass-400" />
              <a
                href={org?.telegramChannelUrl || 'https://t.me/MudaySaccoOfficial'}
                target="_blank"
                rel="noreferrer"
                className="hover:text-brass-400 underline"
              >
                @MudaySaccoOfficial
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-forest-800 py-4 text-center text-xs text-forest-200/80">
        © {new Date().getFullYear()} MUDAY SAVING AND CREDIT COOPERATIVE (ሙዳይ ብድር እና ቁጠባ ኃላፊነቱ የተወሰነ የህብረት ስራ ማህበር)
      </div>
    </footer>
  );
}
