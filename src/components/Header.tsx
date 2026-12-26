import {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Facebook,
  Globe,
  Lock,
  Menu,
  Phone,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import type {Lang} from '../data/i18n';
import {OwnerAuthForm, type AuthState} from './OwnerAuthForm';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  t: (key: string) => string;
  auth: AuthState;
  onAuthSuccess: (token: string, ownerPhone: string, source: 'env' | 'claimed') => void;
  onOpenDashboard: () => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

const NAV_LINKS = [
  {href: '#hero', key: 'nav.home'},
  {href: '#fleet', key: 'nav.fleet'},
  {href: '#gallery', key: 'nav.gallery'},
  {href: '#categories', key: 'nav.categories'},
  {href: '#services', key: 'nav.services'},
  {href: '#quote', key: 'nav.contact'},
];

export function Header({
  lang,
  onToggleLang,
  t,
  auth,
  onAuthSuccess,
  onOpenDashboard,
  onOpenAuthModal,
  onLogout,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerLoginOpen, setDrawerLoginOpen] = useState(true);
  const isAr = lang === 'ar';

  return (
    <header className="sticky top-0 z-40 border-b border-background-200 bg-background-50/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-8 px-4 md:h-20 md:px-8">
        {/* Zone 1: Brand wordmark */}
        <a href="#hero" className="flex items-center gap-3 shrink-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-obsidian-950 text-primary-400 ring-1 ring-primary-400/20 shadow-sm md:h-11 md:w-11">
            <Truck className="h-5 w-5 md:h-6 md:w-6" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-heading text-lg font-extrabold tracking-tight text-foreground-950 md:text-xl whitespace-nowrap">
              {t('brand.name')}
            </span>
            <span className="mt-1 text-[10px] font-medium tracking-wide text-foreground-500 md:text-[11px] whitespace-nowrap">
              {t('brand.sub')}
            </span>
          </span>
        </a>

        {/* Zone 2: Desktop Navigation */}
        <nav className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative py-1 whitespace-nowrap shrink-0 text-sm font-semibold text-foreground-700 transition-colors hover:text-primary-600 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:scale-x-0 after:bg-primary-600 after:transition-transform hover:after:scale-x-100"
            >
              {t(link.key)}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary actions + Mobile toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-700 transition-colors hover:border-foreground-950 hover:text-foreground-950 whitespace-nowrap shrink-0"
            aria-label="Switch language"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{isAr ? 'EN' : 'ع'}</span>
          </button>

          {auth.authenticated ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hidden h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-foreground-950 px-4 text-xs font-bold text-background-50 transition-colors hover:bg-foreground-800 sm:flex shrink-0"
            >
              <ShieldCheck className="h-4 w-4 text-primary-400" />
              <span>{t('header.ownerPanel')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="hidden h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-background-300 bg-background-50 px-3.5 text-xs font-semibold text-foreground-800 transition-colors hover:border-primary-600 hover:text-primary-600 sm:flex shrink-0"
            >
              <Lock className="h-3.5 w-3.5 text-primary-600" />
              <span>{t('header.ownerLogin')}</span>
            </button>
          )}

          <a
            href="#quote"
            className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-primary-600 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-700 sm:flex shrink-0"
          >
            <span>{t('header.cta')}</span>
            {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-background-300 text-foreground-800 lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-background-200 bg-background-50 px-4 pb-6 pt-3 lg:hidden">
          <nav className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-background-200/70 py-3 text-sm font-semibold text-foreground-800"
              >
                {t(link.key)}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-3">
            <a
              href="#quote"
              onClick={() => setMobileOpen(false)}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-primary-600 text-sm font-bold text-white shadow-sm"
            >
              {t('header.cta')}
            </a>

            <a
              href="tel:+201090050505"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-background-300 bg-background-100 text-sm font-semibold text-foreground-900"
            >
              <Phone className="h-4 w-4 text-primary-600" />
              <span className="font-num text-base font-bold tracking-wide" dir="ltr">
                +20 10 900 50 505
              </span>
            </a>

            <a
              href="https://www.facebook.com/ALDanaf.Group.Official"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-background-300 bg-background-50 text-sm font-semibold text-foreground-800"
            >
              <Facebook className="h-4 w-4 text-primary-600" />
              <span>{t('footer.facebook')}</span>
            </a>

            {/* Owner-only Login Box directly inside the mobile drawer */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setDrawerLoginOpen((prev) => !prev)}
                className="flex h-11 w-full cursor-pointer items-center justify-between rounded-lg border border-foreground-950/15 bg-background-100 px-4 text-sm font-bold text-foreground-950"
              >
                <span className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary-600" />
                  <span>{auth.authenticated ? t('header.ownerPanel') : t('header.ownerLogin')}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${drawerLoginOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {drawerLoginOpen && (
                <div className="mt-2.5">
                  <OwnerAuthForm
                    lang={lang}
                    auth={auth}
                    compact
                    onAuthSuccess={(token, ownerPhone, source) => {
                      onAuthSuccess(token, ownerPhone, source);
                      setMobileOpen(false);
                    }}
                    onOpenDashboard={() => {
                      setMobileOpen(false);
                      onOpenDashboard();
                    }}
                    onLogout={onLogout}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
