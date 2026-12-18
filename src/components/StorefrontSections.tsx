import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  CreditCard,
  Facebook,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import type {Lang} from '../data/i18n';
import {CATEGORIES, HERO_IMAGE, type CategoryId, type TruckUnit} from '../data/fleet';
import {createInquiryInFirestore} from '../services/firestoreData';

const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=ALDANAF%20GROUP%20Mansoura%20Dakahlia%20Egypt';

/* ----------------------------- Resilient Image ---------------------------- */
function TruckImage({
  src,
  fallbackSrc,
  alt,
  className,
}: {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [failedCompletely, setFailedCompletely] = useState(false);

  const activeSrc = failedSrc === src && fallbackSrc ? fallbackSrc : src;

  if (failedCompletely) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-background-100 to-background-200 text-foreground-600 ${className || ''}`}
      >
        <Truck className="h-10 w-10 text-primary-600" />
        <span className="mt-2 px-4 text-center text-xs font-semibold">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setFailedSrc(src);
        } else {
          setFailedCompletely(true);
        }
      }}
      className={className}
    />
  );
}

/* ----------------------------- Split Hero --------------------------------- */
export function HeroSection({
  lang,
  t,
  heroPhotoUrl,
}: {
  lang: Lang;
  t: (k: string) => string;
  heroPhotoUrl?: string | null;
}) {
  const isAr = lang === 'ar';
  return (
    <section
      id="hero"
      className="border-b border-background-200 bg-foreground-950 text-background-50"
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 py-10 md:px-8 md:py-16">
        <div className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Copy Column */}
          <div className="flex flex-col justify-between rounded-2xl border border-background-50/12 bg-background-50/[0.04] p-7 md:p-10 lg:col-span-6">
            <div>
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary-400 underline decoration-primary-400/40 underline-offset-4 hover:text-primary-300"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{t('hero.eyebrow')}</span>
              </a>
              <h1 className="mt-4 font-heading text-4xl font-extrabold leading-[1.15] text-background-50 [text-wrap:balance] md:text-5xl">
                {t('hero.title')}{' '}
                <span className="text-primary-400">{t('hero.titleAccent')}</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-background-200/85 md:text-base">
                {t('hero.desc')}
              </p>
            </div>

            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#fleet"
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary-600 px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-700 whitespace-nowrap shrink-0"
                >
                  <span>{t('hero.ctaPrimary')}</span>
                  {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </a>
                <a
                  href="#quote"
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-background-50/25 bg-background-50/5 px-6 text-sm font-bold text-background-50 transition-colors hover:border-primary-400 hover:text-primary-300 whitespace-nowrap shrink-0"
                >
                  <span>{t('hero.ctaSecondary')}</span>
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-background-50/12 pt-5 text-xs font-medium text-background-300">
                <span>{t('hero.chip1')}</span>
                <span aria-hidden="true" className="text-primary-400">·</span>
                <span>{t('hero.chip2')}</span>
                <span aria-hidden="true" className="text-primary-400">·</span>
                <span>{t('hero.chip3')}</span>
              </div>
            </div>
          </div>

          {/* Visual Showcase Column (Flagship Showroom Photo) */}
          <div className="relative min-h-[320px] overflow-hidden rounded-2xl border border-background-50/15 bg-foreground-900 lg:col-span-6">
            <TruckImage
              src={heroPhotoUrl || HERO_IMAGE}
              fallbackSrc={HERO_IMAGE}
              alt={t('brand.name')}
              className="h-full w-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-foreground-950/90 via-foreground-950/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-5 text-background-50 sm:p-6">
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2.5 rounded-xl border border-background-50/15 bg-foreground-950/80 px-3.5 py-2.5 backdrop-blur-md transition-colors hover:border-primary-400/60"
              >
                <MapPin className="h-4 w-4 shrink-0 text-primary-400" />
                <div>
                  <p className="text-[11px] font-semibold text-primary-300">
                    {t('quote.showroom')}
                  </p>
                  <p className="text-sm font-bold text-white">{t('quote.address')}</p>
                </div>
              </a>
              <a
                href="tel:+201090050505"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-background-50/20 bg-foreground-950/75 px-4 text-xs font-bold text-background-50 backdrop-blur-md transition-colors hover:border-primary-400 hover:text-primary-300 tabular-nums"
                dir="ltr"
              >
                <Phone className="h-3.5 w-3.5 text-primary-400" />
                <span>+20 10 900 50 505</span>
              </a>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column KPI Ribbon */}
        <div className="mt-8 grid grid-cols-2 divide-y divide-background-50/12 rounded-2xl border border-background-50/12 bg-background-50/[0.03] md:grid-cols-4 md:divide-x md:divide-y-0 rtl:md:divide-x-reverse">
          {[
            {value: '+1,200', key: 'stats.trucks'},
            {value: '18', key: 'stats.years'},
            {value: '24/7', key: 'stats.support'},
            {value: '98%', key: 'stats.satisfaction'},
          ].map((stat) => (
            <div key={stat.key} className="px-6 py-5">
              <p className="font-heading text-2xl font-extrabold text-primary-400 tabular-nums md:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs font-medium text-background-300">{t(stat.key)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Bento Categories --------------------------- */
export function CategoriesSection({
  lang,
  t,
  onSelectCategory,
}: {
  lang: Lang;
  t: (k: string) => string;
  onSelectCategory: (cat: CategoryId) => void;
}) {
  const isAr = lang === 'ar';
  return (
    <section id="categories" className="w-full scroll-mt-20 bg-background-50 py-16 md:py-24">
      <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-wider text-primary-600">
              {t('categories.eyebrow')}
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold leading-tight text-foreground-950 [text-wrap:balance] md:text-4xl">
              {t('categories.title')}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-foreground-600">{t('categories.desc')}</p>
        </div>

        {/* Asymmetric 6-column Bento Grid */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {CATEGORIES.map((cat, index) => {
            const isMarquee = index < 2;
            return (
              <a
                key={cat.id}
                href="#fleet"
                onClick={() => onSelectCategory(cat.id)}
                className={`group relative block overflow-hidden rounded-2xl border border-background-200 bg-foreground-950 ${
                  isMarquee ? 'h-72 lg:col-span-3' : 'h-64 lg:col-span-2'
                }`}
              >
                <TruckImage
                  src={cat.image}
                  alt={t(cat.nameKey)}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground-950 via-foreground-950/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
                  <div>
                    <h3 className="font-heading text-xl font-bold text-background-50">
                      {t(cat.nameKey)}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-background-200">{t(cat.descKey)}</p>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white transition-transform duration-200 group-hover:scale-105">
                    {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Fleet & Details ---------------------------- */
export function FleetSection({
  lang,
  t,
  fleet,
  selectedCategory,
  onSelectCategory,
  onRequestQuote,
}: {
  lang: Lang;
  t: (k: string) => string;
  fleet: TruckUnit[];
  selectedCategory: CategoryId | 'all';
  onSelectCategory: (cat: CategoryId | 'all') => void;
  onRequestQuote: (unitName: string) => void;
}) {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc' | 'power'>('newest');
  const [activeUnit, setActiveUnit] = useState<TruckUnit | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fleet
      .filter((u) => (selectedCategory === 'all' ? true : u.category === selectedCategory))
      .filter((u) => {
        if (!q) return true;
        return (
          u.nameAr.toLowerCase().includes(q) ||
          u.nameEn.toLowerCase().includes(q) ||
          String(u.year).includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'priceAsc') return a.price - b.price;
        if (sortBy === 'priceDesc') return b.price - a.price;
        if (sortBy === 'power') return b.power - a.power;
        return b.year - a.year;
      });
  }, [fleet, selectedCategory, search, sortBy]);

  return (
    <section id="fleet" className="w-full scroll-mt-20 border-y border-background-200 bg-background-100 py-16 md:py-24">
      <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-wider text-primary-600">{t('fleet.eyebrow')}</p>
            <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 [text-wrap:balance] md:text-4xl">
              {t('fleet.title')}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-foreground-600">{t('fleet.desc')}</p>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-background-200 bg-background-50 p-1.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-primary-600 text-white'
                  : 'text-foreground-600 hover:text-foreground-950'
              }`}
            >
              {t('catalog.allCategories')}
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-primary-600 text-white'
                    : 'text-foreground-600 hover:text-foreground-950'
                }`}
              >
                {t(cat.nameKey)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalog.search')}
                className="h-10 w-full rounded-lg border border-background-300 bg-background-50 pe-3 ps-9 text-xs text-foreground-950 focus:border-primary-600 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-10 rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-800"
            >
              <option value="newest">{t('catalog.sortNewest')}</option>
              <option value="priceAsc">{t('catalog.sortPriceAsc')}</option>
              <option value="priceDesc">{t('catalog.sortPriceDesc')}</option>
              <option value="power">{t('catalog.sortPower')}</option>
            </select>
          </div>
        </div>

        <p className="mt-4 text-xs font-semibold text-foreground-500 tabular-nums">
          {filtered.length} {t('catalog.results')}
        </p>

        {/* Fleet Grid */}
        {filtered.length === 0 ? (
          fleet.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-background-200 bg-foreground-950 p-10 text-center text-background-50">
              <Truck className="mx-auto h-10 w-10 text-primary-400" />
              <h3 className="mt-3 font-heading text-xl font-bold text-background-50">
                {t('catalog.yardEmptyTitle')}
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-background-300">
                {t('catalog.yardEmptyDesc')}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={`https://wa.me/201090050505?text=${encodeURIComponent(
                    isAr
                      ? 'السلام عليكم، أستفسر عن الشاحنات المتاحة حالياً في معرض الدنف جروب بالمنصورة.'
                      : 'Hello, I am inquiring about trucks currently available at Danf Group Mansoura.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t('contact.whatsappNow')}</span>
                </a>
                <a
                  href="tel:+201090050505"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-background-50/25 px-5 text-xs font-bold text-background-50 hover:border-primary-400 hover:text-primary-300 tabular-nums"
                  dir="ltr"
                >
                  <Phone className="h-4 w-4 text-primary-400" />
                  <span>+20 10 900 50 505</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-background-200 bg-background-50 p-10 text-center">
              <h3 className="text-base font-bold text-foreground-900">{t('catalog.empty')}</h3>
              <p className="mt-1 text-sm text-foreground-600">{t('catalog.emptyDesc')}</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  onSelectCategory('all');
                }}
                className="mt-4 cursor-pointer rounded-lg bg-primary-600 px-5 py-2.5 text-xs font-bold text-white"
              >
                {t('catalog.reset')}
              </button>
            </div>
          )
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((unit) => {
              const title = isAr ? unit.nameAr : unit.nameEn;
              const priceFormatted = unit.price.toLocaleString('en-US');
              const mileageFormatted = unit.mileage.toLocaleString('en-US');
              const unitWaUrl = `https://wa.me/201090050505?text=${encodeURIComponent(
                isAr
                  ? `السلام عليكم، أستفسر عن الوحدة: ${title} (${priceFormatted} ج.م)`
                  : `Hello, I am inquiring about: ${title} (${priceFormatted} EGP)`
              )}`;

              return (
                <article
                  key={unit.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-background-200 bg-background-50 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-500/60 hover:shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => setActiveUnit(unit)}
                    className="relative block h-56 w-full cursor-pointer overflow-hidden bg-background-200 text-start"
                  >
                    <TruckImage
                      src={unit.image}
                      alt={title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground-950/85 to-transparent p-3.5">
                      <span className="text-xs font-semibold text-background-50 tabular-nums">
                        {unit.year} · {t(`status.${unit.status}`)}
                      </span>
                    </div>
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs text-foreground-500">
                      <span className="font-bold text-primary-600">{t(`cat.${unit.category}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t('fleet.used')}</span>
                      {unit.badgeKey && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-accent-600">{t(unit.badgeKey)}</span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-2 font-heading text-lg font-bold text-foreground-950">
                      <button
                        type="button"
                        onClick={() => setActiveUnit(unit)}
                        className="cursor-pointer text-start transition-colors hover:text-primary-600"
                      >
                        {title}
                      </button>
                    </h3>

                    <div className="mt-4 grid grid-cols-3 divide-x divide-background-200 border-y border-background-200 py-3 text-center rtl:divide-x-reverse">
                      <div>
                        <p className="text-sm font-bold text-foreground-950 tabular-nums">
                          {unit.power > 0 ? unit.power : '—'}
                        </p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.hp')}</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground-950 tabular-nums">
                          {unit.payload > 0 ? unit.payload : '—'}
                        </p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.ton')}</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground-950 tabular-nums">{mileageFormatted}</p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.km')}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between">
                      <p className="font-heading text-2xl font-extrabold text-foreground-950 tabular-nums">
                        {priceFormatted}{' '}
                        <span className="text-xs font-bold text-primary-600">{t('fleet.egp')}</span>
                      </p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-foreground-500">{t('fleet.priceNote')}</p>

                    <div className="mt-5 flex items-center gap-2 pt-1">
                      <a
                        href="#quote"
                        onClick={() => onRequestQuote(`${title} — ${unit.year}`)}
                        className="flex h-10 flex-1 items-center justify-center rounded-lg bg-primary-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-primary-700 whitespace-nowrap shrink-0"
                      >
                        {t('fleet.quote')}
                      </a>
                      <a
                        href={unitWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('fleet.whatsapp')}
                        aria-label={t('fleet.whatsapp')}
                        className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-600/10 px-3 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{t('fleet.whatsapp')}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setActiveUnit(unit)}
                        className="flex h-10 cursor-pointer items-center justify-center rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-800 transition-colors hover:border-foreground-950 whitespace-nowrap shrink-0"
                      >
                        {t('fleet.details')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Two-Column Unit Details Modal */}
      {activeUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground-950/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-background-300 bg-background-50 shadow-2xl">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="relative h-64 bg-background-200 md:col-span-5 md:h-auto">
                <TruckImage
                  src={activeUnit.image}
                  alt={isAr ? activeUnit.nameAr : activeUnit.nameEn}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setActiveUnit(null)}
                  aria-label="Close"
                  className="absolute end-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-foreground-950/80 text-background-50 md:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 md:col-span-7">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-primary-600">
                      {t(`cat.${activeUnit.category}`)} · {activeUnit.year} · {t(`status.${activeUnit.status}`)}
                    </p>
                    <h3 className="mt-1 font-heading text-xl font-bold text-foreground-950">
                      {isAr ? activeUnit.nameAr : activeUnit.nameEn}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveUnit(null)}
                    aria-label="Close"
                    className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-background-300 text-foreground-600 hover:text-foreground-950 md:flex"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 font-heading text-2xl font-extrabold text-foreground-950 tabular-nums">
                  {activeUnit.price.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-semibold text-foreground-500">{t('fleet.egp')}</span>
                </p>

                <p className="mt-3 text-xs leading-6 text-foreground-600">
                  {isAr ? activeUnit.descAr : activeUnit.descEn}
                </p>

                <h4 className="mt-5 text-xs font-bold text-foreground-950">{t('detail.specs')}</h4>
                <div className="mt-2.5 grid grid-cols-2 gap-3 border-y border-background-200 py-3.5 text-xs">
                  <div>
                    <span className="text-foreground-500">{t('detail.engine')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950">{activeUnit.engine}</p>
                  </div>
                  <div>
                    <span className="text-foreground-500">{t('detail.gearbox')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950">{activeUnit.gearbox}</p>
                  </div>
                  <div>
                    <span className="text-foreground-500">{t('detail.axles')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950 tabular-nums">{activeUnit.axles}</p>
                  </div>
                  <div>
                    <span className="text-foreground-500">{t('detail.cabin')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950">{activeUnit.cabin}</p>
                  </div>
                  <div>
                    <span className="text-foreground-500">{t('detail.fuelTank')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950 tabular-nums">
                      {activeUnit.fuelTank} {t('detail.liters')}
                    </p>
                  </div>
                  <div>
                    <span className="text-foreground-500">{t('detail.warranty')}</span>
                    <p className="mt-0.5 font-semibold text-foreground-950 tabular-nums">
                      {activeUnit.warranty} {t('detail.months')}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-foreground-700">
                  {(isAr ? activeUnit.featuresAr : activeUnit.featuresEn).map((feat) => (
                    <span key={feat} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary-600" />
                      <span>{feat}</span>
                    </span>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <a
                    href="#quote"
                    onClick={() => {
                      onRequestQuote(`${isAr ? activeUnit.nameAr : activeUnit.nameEn} — ${activeUnit.year}`);
                      setActiveUnit(null);
                    }}
                    className="flex h-11 flex-1 items-center justify-center rounded-lg bg-primary-600 px-5 text-xs font-bold text-white hover:bg-primary-700"
                  >
                    {t('fleet.quote')}
                  </a>
                  <a
                    href="tel:+201090050505"
                    className="flex h-11 items-center justify-center gap-2 rounded-lg border border-background-300 px-4 text-xs font-semibold text-foreground-800"
                  >
                    <Phone className="h-4 w-4 text-primary-600" />
                    <span className="tabular-nums" dir="ltr">
                      +20 10 900 50 505
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ----------------------------- Services & Why ----------------------------- */
export function ServicesAndWhySections({t}: {t: (k: string) => string}) {
  return (
    <>
      <section id="services" className="w-full scroll-mt-20 bg-background-50 py-16 md:py-24">
        <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-wider text-primary-600">{t('services.eyebrow')}</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 [text-wrap:balance] md:text-4xl">
                {t('services.title')}
              </h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-foreground-600">{t('services.desc')}</p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[
              {icon: Wrench, num: '01', title: 'services.maintenance', desc: 'services.maintenanceDesc'},
              {icon: Truck, num: '02', title: 'services.parts', desc: 'services.partsDesc'},
              {icon: CreditCard, num: '03', title: 'services.finance', desc: 'services.financeDesc'},
              {icon: Award, num: '04', title: 'services.delivery', desc: 'services.deliveryDesc'},
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-5 rounded-2xl border border-background-200 bg-background-100/50 p-6 transition-colors hover:border-primary-400/50"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-foreground-950 text-primary-400">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-heading text-xs font-bold text-primary-600 tabular-nums">{item.num}</p>
                    <h3 className="mt-1 font-heading text-lg font-bold text-foreground-950">
                      {t(item.title)}
                    </h3>
                    <p className="mt-1.5 text-xs leading-6 text-foreground-600">{t(item.desc)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="why" className="w-full scroll-mt-20 bg-foreground-950 py-16 text-background-50 md:py-24">
        <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold tracking-wider text-primary-400">{t('why.eyebrow')}</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-background-50 [text-wrap:balance] md:text-4xl">
                {t('why.title')}
              </h2>
              <p className="mt-4 text-sm leading-7 text-background-300">{t('why.desc')}</p>
            </div>

            <div className="divide-y divide-background-50/15 border-y border-background-50/15 lg:col-span-7">
              {[
                {num: '01.', title: 'why.point1', desc: 'why.point1Desc'},
                {num: '02.', title: 'why.point2', desc: 'why.point2Desc'},
                {num: '03.', title: 'why.point3', desc: 'why.point3Desc'},
                {num: '04.', title: 'why.point4', desc: 'why.point4Desc'},
                {num: '05.', title: 'why.point5', desc: 'why.point5Desc'},
              ].map((pt) => (
                <div key={pt.num} className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline">
                  <p className="font-heading text-sm font-bold text-primary-400 tabular-nums sm:col-span-2">
                    {pt.num}
                  </p>
                  <div className="sm:col-span-10">
                    <h3 className="font-heading text-base font-bold text-background-50">{t(pt.title)}</h3>
                    <p className="mt-1 text-xs leading-6 text-background-300">{t(pt.desc)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="w-full border-b border-background-200 bg-background-50 py-16 md:py-20">
        <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
          <p className="text-xs font-bold tracking-wider text-primary-600">{t('testimonials.eyebrow')}</p>
          <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 md:text-4xl">
            {t('testimonials.title')}
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <blockquote
                key={idx}
                className="flex flex-col justify-between rounded-2xl border border-background-200 bg-background-100/60 p-6"
              >
                <p className="text-sm leading-7 text-foreground-800">
                  &ldquo;{t(`testimonials.quote${idx}`)}&rdquo;
                </p>
                <footer className="mt-5 border-t border-background-200 pt-3">
                  <p className="text-xs font-bold text-foreground-950">{t(`testimonials.name${idx}`)}</p>
                  <p className="text-[11px] text-foreground-500">{t(`testimonials.role${idx}`)}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ------------------------------ Quote Section ----------------------------- */
export function QuoteSection({
  lang,
  t,
  fleet,
  preselectedModel,
}: {
  lang: Lang;
  t: (k: string) => string;
  fleet: TruckUnit[];
  preselectedModel: string;
}) {
  const isAr = lang === 'ar';
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [model, setModel] = useState(preselectedModel);
  const [requestType, setRequestType] = useState<'inspection' | 'purchase'>('inspection');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedWaUrl, setSubmittedWaUrl] = useState<string | null>(null);

  const activeModel = model || preselectedModel;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (
      !name.trim() ||
      !phone.trim() ||
      !company.trim() ||
      !activeModel.trim() ||
      !preferredDate.trim() ||
      !email.trim() ||
      !message.trim()
    ) {
      setError(
        isAr
          ? 'يرجى ملء جميع الحقول المطلوبة قبل إرسال الطلب.'
          : 'Please fill in all required fields before submitting.'
      );
      return;
    }

    if (name.trim().length < 2) {
      setError(isAr ? 'يرجى إدخال الاسم بالكامل.' : 'Please enter your full name.');
      return;
    }
    if (phone.trim().length < 6) {
      setError(isAr ? 'يرجى إدخال رقم موبايل صحيح.' : 'Please enter a valid phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        company: company.trim(),
        phone: phone.trim(),
        email: email.trim(),
        model: activeModel,
        requestType,
        preferredDate,
        message: message.trim(),
      };

      await createInquiryInFirestore(payload);

      // Fire instant mobile notifications (ntfy / Telegram) via backend
      await fetch('/api/inquiries', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      }).catch(() => {});

      const lines = [
        isAr ? 'طلب جديد من موقع الدنف جروب' : 'New Request — Danf Group',
        `${t('form.name')}: ${name.trim()}`,
        `${t('form.company')}: ${company.trim()}`,
        `${t('form.phone')}: ${phone.trim()}`,
        `${t('form.email')}: ${email.trim()}`,
        `${t('form.model')}: ${activeModel}`,
        `${t('form.requestType')}: ${
          requestType === 'purchase' ? t('form.requestTypeBuy') : t('form.requestTypeInspect')
        }`,
        `${t('form.preferredDate')}: ${preferredDate}`,
        `${t('form.message')}: ${message.trim()}`,
      ].filter(Boolean);

      setSubmittedWaUrl(`https://wa.me/201090050505?text=${encodeURIComponent(lines.join('\n'))}`);
      setName('');
      setCompany('');
      setPhone('');
      setEmail('');
      setModel('');
      setPreferredDate('');
      setMessage('');
    } catch {
      setError(isAr ? 'حدث خطأ أثناء حفظ الطلب، يرجى المحاولة مرة أخرى.' : 'Failed to save inquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="quote" className="w-full scroll-mt-20 bg-background-100 py-16 md:py-24">
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 gap-10 px-4 md:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-bold tracking-wider text-primary-600">{t('quote.eyebrow')}</p>
          <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 [text-wrap:balance] md:text-4xl">
            {t('quote.title')}
          </h2>
          <p className="mt-3 text-sm leading-7 text-foreground-600">{t('quote.desc')}</p>

          <div className="mt-8 space-y-5 rounded-2xl border border-background-200 bg-background-50 p-6 text-sm">
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 text-primary-600 shrink-0" />
              <div>
                <p className="text-xs text-foreground-500">{t('quote.phone')}</p>
                <a
                  href="tel:+201090050505"
                  className="font-bold text-foreground-950 hover:text-primary-600 tabular-nums"
                  dir="ltr"
                >
                  +20 10 900 50 505
                </a>
              </div>
            </div>
            <a
              href={GOOGLE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-lg transition-colors hover:text-primary-600"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
              <div>
                <p className="text-xs text-foreground-500">{t('quote.showroom')}</p>
                <p className="inline-flex items-center gap-1.5 font-semibold text-foreground-950 underline decoration-primary-500/60 underline-offset-4 group-hover:text-primary-600">
                  <span>{t('quote.address')}</span>
                </p>
                <p className="mt-0.5 text-xs text-foreground-500">{t('quote.hours')}</p>
              </div>
            </a>
            <div className="flex items-start gap-3">
              <Facebook className="mt-0.5 h-4 w-4 text-primary-600 shrink-0" />
              <div>
                <p className="text-xs text-foreground-500">{t('quote.facebook')}</p>
                <a
                  href="https://www.facebook.com/ALDanaf.Group.Official"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-foreground-950 hover:text-primary-600"
                >
                  ALDanaf.Group.Official
                </a>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-background-200 bg-background-50 p-6 shadow-sm md:p-8 lg:col-span-7"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.name')} *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950 focus:border-primary-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.phone')} *
              </label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="010XXXXXXXX"
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950 focus:border-primary-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.company')} *
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950 focus:border-primary-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.model')} *
              </label>
              <select
                value={activeModel}
                onChange={(e) => setModel(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950"
              >
                <option value="">{t('form.modelPlaceholder')}</option>
                {fleet.map((u) => {
                  const label = `${isAr ? u.nameAr : u.nameEn} — ${u.year}`;
                  return (
                    <option key={u.id} value={label}>
                      {label}
                    </option>
                  );
                })}
                <option value={t('form.otherModel')}>{t('form.otherModel')}</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <span className="mb-2 block text-xs font-semibold text-foreground-700">
              {t('form.requestType')} *
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['inspection', 'purchase'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setRequestType(type)}
                  className={`cursor-pointer rounded-xl border p-3 text-start transition-colors ${
                    requestType === type
                      ? 'border-primary-600 bg-primary-50'
                      : 'border-background-300 bg-background-50'
                  }`}
                >
                  <p className="text-xs font-bold text-foreground-950">
                    {type === 'inspection' ? t('form.requestTypeInspect') : t('form.requestTypeBuy')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-foreground-600">
                    {type === 'inspection' ? t('form.requestTypeInspectHint') : t('form.requestTypeBuyHint')}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.preferredDate')} *
              </label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground-700">
                {t('form.email')} *
              </label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@example.com"
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm text-foreground-950"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-xs font-semibold text-foreground-700">
              {t('form.message')} *
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder={t('form.messagePlaceholder')}
              className="w-full rounded-lg border border-background-300 bg-background-50 p-3 text-sm text-foreground-950 focus:border-primary-600 focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-accent-600/30 bg-accent-600/10 px-3 py-2 text-xs font-semibold text-accent-700">
              {error}
            </p>
          )}

          {submittedWaUrl && (
            <div className="mt-4 rounded-xl border border-primary-500/40 bg-primary-50 p-4">
              <p className="text-xs font-semibold text-foreground-900">{t('form.success')}</p>
              <a
                href={submittedWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-foreground-950 px-4 py-2 text-xs font-bold text-background-50"
              >
                <MessageCircle className="h-4 w-4 text-primary-400" />
                <span>{t('form.waButton')}</span>
              </a>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-primary-600 text-sm font-bold text-white transition-colors hover:bg-primary-700 disabled:opacity-60"
          >
            {submitting ? t('form.submitting') : t('form.submit')}
          </button>
        </form>
      </div>
    </section>
  );
}

/* --------------------------------- Footer --------------------------------- */
export function FooterSection({
  t,
  onOpenOwnerAuth,
  authenticated,
  onOpenDashboard,
  onOpenQr,
}: {
  t: (k: string) => string;
  onOpenOwnerAuth: () => void;
  authenticated: boolean;
  onOpenDashboard: () => void;
  onOpenQr: () => void;
}) {
  return (
    <footer className="bg-foreground-950 text-background-200">
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 gap-8 px-4 py-12 md:grid-cols-3 md:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-background-50">{t('brand.name')}</p>
              <p className="text-xs text-background-300">{t('brand.sub')}</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-6 text-background-300">{t('footer.about')}</p>
        </div>

        <div>
          <h3 className="text-sm font-bold text-background-50">{t('footer.quickLinks')}</h3>
          <ul className="mt-3 space-y-2 text-xs text-background-300">
            <li>
              <a href="#fleet" className="hover:text-primary-400">
                {t('nav.fleet')}
              </a>
            </li>
            <li>
              <a href="#gallery" className="hover:text-primary-400">
                {t('nav.gallery')}
              </a>
            </li>
            <li>
              <a href="#categories" className="hover:text-primary-400">
                {t('nav.categories')}
              </a>
            </li>
            <li>
              <a href="#services" className="hover:text-primary-400">
                {t('nav.services')}
              </a>
            </li>
            <li>
              <a href="#quote" className="hover:text-primary-400">
                {t('nav.contact')}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold text-background-50">{t('footer.contactTitle')}</h3>
          <a
            href={GOOGLE_MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs text-background-300 underline decoration-primary-400/50 underline-offset-4 hover:text-primary-400"
          >
            <MapPin className="h-3.5 w-3.5 text-primary-400 shrink-0" />
            <span>{t('quote.address')}</span>
          </a>
          <div className="mt-2">
            <a
              href="tel:+201090050505"
              className="inline-block text-sm font-bold text-primary-400 tabular-nums"
              dir="ltr"
            >
              +20 10 900 50 505
            </a>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {authenticated ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-primary-400/40 bg-primary-600/20 px-3.5 py-2 text-xs font-bold text-primary-400"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t('header.ownerPanel')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenOwnerAuth}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-background-50/20 px-3.5 py-2 text-xs font-semibold text-background-200 hover:border-primary-400 hover:text-primary-400"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{t('header.ownerLogin')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-background-50/20 px-3.5 py-2 text-xs font-semibold text-background-200 hover:border-primary-400 hover:text-primary-400"
            >
              <QrCode className="h-3.5 w-3.5 text-primary-400" />
              <span>QR</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-background-50/10 py-4 text-center text-xs text-background-300">
        © {new Date().getFullYear()} {t('brand.name')}
      </div>
    </footer>
  );
}

/* ------------------------- Floating Quick-Contact Dock -------------------- */
export function FloatingContactDock({lang, t}: {lang: Lang; t: (k: string) => string}) {
  const isAr = lang === 'ar';
  const waHref = `https://wa.me/201090050505?text=${encodeURIComponent(
    isAr
      ? 'السلام عليكم، أستفسر عن الشاحنات والسناد المتاح في معرض الدنف جروب بالمنصورة.'
      : 'Hello, I would like to inquire about available trucks at Danf Group Mansoura.'
  )}`;

  return (
    <div
      aria-label={isAr ? 'تواصل سريع' : 'Quick Contact'}
      className="fixed bottom-4 end-4 z-30 flex items-center gap-2"
    >
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-emerald-700 whitespace-nowrap"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>{t('contact.whatsappNow')}</span>
      </a>
      <a
        href="tel:+201090050505"
        aria-label={t('contact.callNow')}
        className="flex h-11 items-center gap-1.5 rounded-xl border border-primary-400/40 bg-foreground-950 px-3.5 text-xs font-bold text-primary-400 shadow-lg transition-transform hover:-translate-y-0.5 hover:text-primary-300 whitespace-nowrap"
      >
        <Phone className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">{t('contact.callNow')}</span>
      </a>
    </div>
  );
}
