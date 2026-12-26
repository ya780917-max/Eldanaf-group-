import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion, useScroll, useTransform} from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Facebook,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import type {Lang} from '../data/i18n';
import {CATEGORIES, HERO_IMAGE, type CategoryId, type TruckUnit} from '../data/fleet';
import {createInquiryInFirestore} from '../services/firestoreData';
import {DiagonalDivider, MagneticWrap, TiltCard} from './DesignControls';
import {
  AnimatedCounter,
  InspectionChecklist,
  ShowroomOpenStatus,
  TestimonialsCarousel,
  UnitComparisonModal,
} from './InteractiveTools';

const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=ALDANAF%20GROUP%20Mansoura%20Dakahlia%20Egypt';

/* ----------------------------- Resilient Image ---------------------------- */
function TruckImage({
  src,
  fallbackSrc,
  alt,
  className,
  loading = 'lazy',
  fetchPriority,
}: {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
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
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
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
}: {
  lang: Lang;
  t: (k: string) => string;
}) {
  const isAr = lang === 'ar';
  const heroRef = useRef<HTMLElement | null>(null);
  const {scrollYProgress} = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const photoY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const photoScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  return (
    <>
    <section
      ref={heroRef}
      id="hero"
      className="industrial-grid relative overflow-hidden bg-obsidian-950 text-alabaster-50"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 start-1/4 h-80 w-80 rounded-full bg-primary-500/10 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-[1320px] px-4 py-10 md:px-8 md:py-16">
        <div className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Copy Column */}
          <motion.div
            initial={{opacity: 0, y: 14}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.42, ease: [0.22, 1, 0.36, 1]}}
            className="flex flex-col justify-between rounded-2xl border border-alabaster-50/12 bg-alabaster-50/[0.04] p-7 backdrop-blur-sm md:p-10 lg:col-span-6"
          >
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
              <h1 className="mt-4 font-heading text-4xl font-extrabold leading-[1.15] text-alabaster-50 [text-wrap:balance] md:text-5xl">
                {t('hero.title')}{' '}
                <span className="text-primary-400">{t('hero.titleAccent')}</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-alabaster-200/85 md:text-base">
                {t('hero.desc')}
              </p>
            </div>

            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-3">
                <MagneticWrap>
                  <a
                    href="#fleet"
                    className="shimmer-border-cta inline-flex h-12 items-center gap-2 rounded-lg px-6 text-sm font-bold text-white shadow-lg transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                  >
                    <span>{t('hero.ctaPrimary')}</span>
                    {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </a>
                </MagneticWrap>
                <a
                  href="#quote"
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-alabaster-50/25 bg-alabaster-50/5 px-6 text-sm font-bold text-alabaster-50 transition-colors hover:border-primary-400 hover:text-primary-300 whitespace-nowrap shrink-0"
                >
                  <span>{t('hero.ctaSecondary')}</span>
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-alabaster-50/12 pt-5 text-xs font-medium text-alabaster-300">
                <span>{t('hero.chip1')}</span>
                <span aria-hidden="true" className="text-primary-400">·</span>
                <span>{t('hero.chip2')}</span>
                <span aria-hidden="true" className="text-primary-400">·</span>
                <span>{t('hero.chip3')}</span>
              </div>
            </div>
          </motion.div>

          {/* Visual Showcase Column (Flagship Showroom Photo with Scroll Parallax & Chamfer Frame) */}
          <motion.div
            initial={{opacity: 0, y: 18}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1]}}
            className="chamfer-accent metallic-sheen flex flex-col overflow-hidden border border-alabaster-50/15 bg-obsidian-900 shadow-2xl lg:col-span-6"
          >
            <div className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-obsidian-950">
              <motion.div
                style={{y: photoY, scale: photoScale}}
                className="h-full w-full will-change-transform"
              >
                <TruckImage
                  src={HERO_IMAGE}
                  alt={t('brand.name')}
                  loading="eager"
                  fetchPriority="high"
                  className="h-full w-full object-cover object-center"
                />
              </motion.div>
            </div>
            <div className="relative z-[3] flex flex-wrap items-center justify-between gap-3 border-t border-alabaster-50/12 bg-obsidian-950/95 px-4 py-3.5 text-alabaster-50 sm:px-5">
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2.5 transition-colors hover:text-primary-300"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-600/20 text-primary-400">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <p className="text-[11px] font-semibold text-primary-300">
                      {t('quote.showroom')}
                    </p>
                    <ShowroomOpenStatus lang={lang} />
                  </div>
                  <p className="text-xs font-bold text-white sm:text-sm">{t('quote.address')}</p>
                </div>
              </a>
              <a
                href="tel:+201090050505"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-alabaster-50/20 bg-alabaster-50/5 px-3.5 font-num text-sm font-bold text-alabaster-50 transition-colors hover:border-primary-400 hover:text-primary-300"
                dir="ltr"
              >
                <Phone className="h-3.5 w-3.5 text-primary-400" />
                <span>+20 10 900 50 505</span>
              </a>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column KPI Ribbon with Animated Counters */}
        <motion.div
          initial={{opacity: 0, y: 14}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.4, delay: 0.16}}
          className="mt-8 grid grid-cols-2 divide-y divide-alabaster-50/12 rounded-2xl border border-alabaster-50/12 bg-alabaster-50/[0.03] backdrop-blur-sm md:grid-cols-4 md:divide-x md:divide-y-0 rtl:md:divide-x-reverse"
        >
          <div className="px-6 py-5">
            <p className="font-num text-3xl font-bold text-primary-400 md:text-4xl">
              <AnimatedCounter value={1200} prefix="+" />
            </p>
            <p className="mt-1 text-xs font-medium text-alabaster-300">{t('stats.trucks')}</p>
          </div>
          <div className="px-6 py-5">
            <p className="font-num text-3xl font-bold text-primary-400 md:text-4xl">
              <AnimatedCounter value={18} />
            </p>
            <p className="mt-1 text-xs font-medium text-alabaster-300">{t('stats.years')}</p>
          </div>
          <div className="px-6 py-5">
            <p className="font-num text-3xl font-bold text-primary-400 md:text-4xl" dir="ltr">
              24/7
            </p>
            <p className="mt-1 text-xs font-medium text-alabaster-300">{t('stats.support')}</p>
          </div>
          <div className="px-6 py-5">
            <p className="font-num text-3xl font-bold text-primary-400 md:text-4xl">
              <AnimatedCounter value={98} suffix="%" />
            </p>
            <p className="mt-1 text-xs font-medium text-alabaster-300">{t('stats.satisfaction')}</p>
          </div>
        </motion.div>
      </div>
    </section>
    <DiagonalDivider topClass="bg-obsidian-950" bottomClass="text-background-50" />
    </>
  );
}

/* ----------------------------- Bento Categories --------------------------- */
export function CategoriesSection({
  lang,
  t,
  fleet = [],
  onSelectCategory,
}: {
  lang: Lang;
  t: (k: string) => string;
  fleet?: TruckUnit[];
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
            const count = fleet.filter((u) => u.category === cat.id).length;
            return (
              <motion.a
                key={cat.id}
                href="#fleet"
                initial={{opacity: 0, y: 16}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.2}}
                transition={{duration: 0.3, delay: index * 0.05}}
                onClick={() => onSelectCategory(cat.id)}
                className={`metallic-sheen group relative block overflow-hidden rounded-2xl border border-background-200 bg-obsidian-950 transition-colors hover:border-primary-500/60 ${
                  isMarquee ? 'h-72 lg:col-span-3' : 'h-64 lg:col-span-2'
                }`}
              >
                <TruckImage
                  src={cat.image}
                  alt={t(cat.nameKey)}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 z-[3] flex items-end justify-between gap-4 p-5">
                  <div>
                    <h3 className="font-heading text-xl font-bold text-alabaster-50">
                      {t(cat.nameKey)}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-alabaster-200">
                      {t(cat.descKey)}
                      {count > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-num text-sm font-bold text-primary-300">
                            {count} <span className="font-heading text-xs">{isAr ? 'وحدة' : count === 1 ? 'unit' : 'units'}</span>
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white transition-transform duration-200 group-hover:scale-105">
                    {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </span>
                </div>
              </motion.a>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Fleet & Details ---------------------------- */
const FAVORITES_STORAGE_KEY = 'eldanaf_favorites_v1';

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
  onRequestQuote: (unitName: string, note?: string) => void;
}) {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc' | 'power'>('newest');
  const [activeUnit, setActiveUnit] = useState<TruckUnit | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [yearFilter, setYearFilter] = useState<'all' | '2020plus' | 'older'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'reserved' | 'sold'>('all');
  const [onlySaved, setOnlySaved] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedUnitId, setCopiedUnitId] = useState<string | null>(null);
  const [quickDownPct, setQuickDownPct] = useState<number>(30);
  const [quickMonths, setQuickMonths] = useState<number>(36);

  const maxCatalogPrice = useMemo(() => {
    const highest = fleet.reduce((m, u) => Math.max(m, u.price), 3500000);
    return Math.ceil(highest / 250000) * 250000;
  }, [fleet]);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const activeMaxPrice = maxPrice ?? maxCatalogPrice;

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compareUnits = useMemo(
    () => compareIds.map((id) => fleet.find((u) => u.id === id)).filter((u): u is TruckUnit => Boolean(u)),
    [compareIds, fleet]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fleet
      .filter((u) => (selectedCategory === 'all' ? true : u.category === selectedCategory))
      .filter((u) => (onlySaved ? favorites.includes(u.id) : true))
      .filter((u) => (statusFilter === 'all' ? true : u.status === statusFilter))
      .filter((u) => {
        if (yearFilter === '2020plus') return u.year >= 2020;
        if (yearFilter === 'older') return u.year < 2020;
        return true;
      })
      .filter((u) => u.price <= activeMaxPrice)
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
  }, [
    fleet,
    selectedCategory,
    onlySaved,
    favorites,
    statusFilter,
    yearFilter,
    activeMaxPrice,
    search,
    sortBy,
  ]);

  const activeFilterCount =
    (yearFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (maxPrice !== null && maxPrice < maxCatalogPrice ? 1 : 0);

  const resetAllFilters = () => {
    setSearch('');
    setYearFilter('all');
    setStatusFilter('all');
    setMaxPrice(null);
    setOnlySaved(false);
    onSelectCategory('all');
  };

  const activeGallery = useMemo(() => {
    if (!activeUnit) return [];
    if (activeUnit.images && activeUnit.images.length > 0) return activeUnit.images;
    return activeUnit.image ? [activeUnit.image] : [];
  }, [activeUnit]);

  useEffect(() => {
    setActivePhotoIdx(0);
  }, [activeUnit?.id]);

  useEffect(() => {
    if (!activeUnit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveUnit(null);
        return;
      }
      if (activeGallery.length > 1) {
        if (e.key === 'ArrowRight') {
          setActivePhotoIdx((idx) =>
            isAr ? (idx - 1 + activeGallery.length) % activeGallery.length : (idx + 1) % activeGallery.length
          );
          return;
        }
        if (e.key === 'ArrowLeft') {
          setActivePhotoIdx((idx) =>
            isAr ? (idx + 1) % activeGallery.length : (idx - 1 + activeGallery.length) % activeGallery.length
          );
          return;
        }
      }
      const list = filtered.length > 0 ? filtered : fleet;
      const idx = list.findIndex((u) => u.id === activeUnit.id);
      if (idx < 0) return;
      if (e.key === 'ArrowRight') {
        const nextIdx = isAr ? (idx - 1 + list.length) % list.length : (idx + 1) % list.length;
        setActiveUnit(list[nextIdx]);
      } else if (e.key === 'ArrowLeft') {
        const prevIdx = isAr ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
        setActiveUnit(list[prevIdx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeUnit, activeGallery.length, filtered, fleet, isAr]);

  const browseList = filtered.length > 0 ? filtered : fleet;
  const activeIdx = activeUnit ? browseList.findIndex((u) => u.id === activeUnit.id) : -1;

  const quickMonthly = useMemo(() => {
    if (!activeUnit) return 0;
    const principal = activeUnit.price * (1 - quickDownPct / 100);
    const monthlyRate = 0.16 / 12;
    const factor = Math.pow(1 + monthlyRate, quickMonths);
    return Math.round((principal * (monthlyRate * factor)) / (factor - 1));
  }, [activeUnit, quickDownPct, quickMonths]);

  const copyUnitSpecs = async (unit: TruckUnit) => {
    const title = isAr ? unit.nameAr : unit.nameEn;
    const summary = isAr
      ? `${title} | السعر: ${unit.price.toLocaleString('en-US')} ج.م | القدرة: ${unit.power} حصان | العداد: ${unit.mileage.toLocaleString('en-US')} كم | معرض الدنف جروب بالمنصورة (01090050505)`
      : `${title} | Price: ${unit.price.toLocaleString('en-US')} EGP | Power: ${unit.power} HP | Mileage: ${unit.mileage.toLocaleString('en-US')} km | Danf Group Mansoura (+201090050505)`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedUnitId(unit.id);
      window.setTimeout(() => setCopiedUnitId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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
              onClick={() => {
                setOnlySaved(false);
                onSelectCategory('all');
              }}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all' && !onlySaved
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
                onClick={() => {
                  setOnlySaved(false);
                  onSelectCategory(cat.id);
                }}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id && !onlySaved
                    ? 'bg-primary-600 text-white'
                    : 'text-foreground-600 hover:text-foreground-950'
                }`}
              >
                {t(cat.nameKey)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlySaved((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                onlySaved
                  ? 'bg-accent-600 text-white'
                  : 'text-foreground-600 hover:text-foreground-950'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${onlySaved ? 'fill-current' : ''}`} />
              <span>
                {isAr ? 'المحفوظة' : 'Saved'} ({favorites.length})
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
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

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                showFilters || activeFilterCount > 0
                  ? 'border-primary-600 bg-primary-50 text-primary-700'
                  : 'border-background-300 bg-background-50 text-foreground-800 hover:border-foreground-950'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>
                {isAr ? 'فلاتر متقدمة' : 'Filters'}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters Panel */}
        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div
              initial={{opacity: 0, height: 0}}
              animate={{opacity: 1, height: 'auto'}}
              exit={{opacity: 0, height: 0}}
              transition={{duration: 0.2}}
              className="overflow-hidden"
            >
              <div className="mt-4 grid grid-cols-1 gap-5 rounded-2xl border border-background-200 bg-background-50 p-5 md:grid-cols-3">
                <div>
                  <span className="mb-2 block text-xs font-bold text-foreground-700">
                    {isAr ? 'سنة الموديل' : 'Model Year'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {id: 'all' as const, label: isAr ? 'الكل' : 'All'},
                      {id: '2020plus' as const, label: isAr ? '2020 فأحدث' : '2020+'},
                      {id: 'older' as const, label: isAr ? '2019 وأقدم' : '2019 & older'},
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setYearFilter(opt.id)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          yearFilter === opt.id
                            ? 'border-foreground-950 bg-foreground-950 text-background-50'
                            : 'border-background-300 text-foreground-700 hover:border-foreground-950'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-bold text-foreground-700">
                    {isAr ? 'حالة الوحدة' : 'Availability'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', 'available', 'reserved', 'sold'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          statusFilter === st
                            ? 'border-foreground-950 bg-foreground-950 text-background-50'
                            : 'border-background-300 text-foreground-700 hover:border-foreground-950'
                        }`}
                      >
                        {st === 'all' ? (isAr ? 'الكل' : 'All') : t(`status.${st}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-foreground-700">
                      {isAr ? 'الحد الأقصى للسعر' : 'Max Price'}
                    </span>
                    <span className="text-xs font-extrabold text-primary-600 tabular-nums">
                      {activeMaxPrice.toLocaleString('en-US')} {t('fleet.egp')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1000000}
                    max={maxCatalogPrice}
                    step={50000}
                    value={activeMaxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-background-200 accent-primary-600"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground-500 tabular-nums">
            {filtered.length} {t('catalog.results')}
          </p>
          {(activeFilterCount > 0 || onlySaved || search.trim() || selectedCategory !== 'all') && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="cursor-pointer text-xs font-bold text-primary-600 underline underline-offset-4 hover:text-primary-700"
            >
              {t('catalog.reset')}
            </button>
          )}
        </div>

        {/* Fleet Grid */}
        {filtered.length === 0 ? (
          fleet.length === 0 ? (
            <div className="industrial-grid mt-8 rounded-2xl border border-alabaster-50/15 bg-obsidian-950 p-10 text-center text-alabaster-50">
              <Truck className="mx-auto h-10 w-10 text-primary-400" />
              <h3 className="mt-3 font-heading text-xl font-bold text-alabaster-50">
                {t('catalog.yardEmptyTitle')}
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-alabaster-300">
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
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-alabaster-50/25 px-5 font-num text-sm font-bold text-alabaster-50 hover:border-primary-400 hover:text-primary-300"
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
                onClick={resetAllFilters}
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
              const isFav = favorites.includes(unit.id);
              const isCompared = compareIds.includes(unit.id);
              const unitWaUrl = `https://wa.me/201090050505?text=${encodeURIComponent(
                isAr
                  ? `السلام عليكم، أستفسر عن الوحدة: ${title} (${priceFormatted} ج.م)`
                  : `Hello, I am inquiring about: ${title} (${priceFormatted} EGP)`
              )}`;

              return (
                <TiltCard key={unit.id} className="h-full rounded-2xl">
                <motion.article
                  layout
                  initial={{opacity: 0, y: 12}}
                  animate={{opacity: 1, y: 0}}
                  transition={{duration: 0.22}}
                  className={`metallic-sheen group flex h-full flex-col overflow-hidden rounded-2xl border bg-background-50 transition-all duration-200 hover:shadow-xl ${
                    isCompared
                      ? 'border-primary-600 ring-1 ring-primary-500/40'
                      : 'border-background-200 hover:border-primary-500/60'
                  }`}
                >
                  <div className="relative h-56 w-full overflow-hidden bg-background-200">
                    <button
                      type="button"
                      onClick={() => setActiveUnit(unit)}
                      className="block h-full w-full cursor-pointer text-start"
                    >
                      <TruckImage
                        src={unit.image}
                        alt={title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </button>

                    {/* Top Interactive Controls: Favorite + Compare */}
                    <div className="absolute end-3 top-3 z-[4] flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(unit.id)}
                        aria-label={isFav ? (isAr ? 'إزالة من المحفوظة' : 'Remove favorite') : (isAr ? 'حفظ الوحدة' : 'Save unit')}
                        className={`pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg backdrop-blur-sm transition-colors ${
                          isFav
                            ? 'bg-accent-600 text-white'
                            : 'bg-obsidian-950/70 text-white hover:bg-accent-600'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(unit.id)}
                        aria-label={isCompared ? (isAr ? 'إزالة من المقارنة' : 'Remove from compare') : (isAr ? 'أضف للمقارنة' : 'Add to compare')}
                        className={`pointer-events-auto flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold backdrop-blur-sm transition-colors ${
                          isCompared
                            ? 'bg-primary-600 text-white'
                            : 'bg-obsidian-950/70 text-white hover:bg-primary-600'
                        }`}
                      >
                        <Scale className="h-3.5 w-3.5" />
                        <span>{isCompared ? (isAr ? 'محددة' : 'Added') : (isAr ? 'قارن' : 'Compare')}</span>
                      </button>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] flex items-center justify-between gap-2 bg-gradient-to-t from-obsidian-950/85 to-transparent p-3.5">
                      <span className="text-xs font-semibold text-alabaster-50">
                        <span className="font-num text-sm">{unit.year}</span> · {t(`status.${unit.status}`)}
                      </span>
                      {(unit.images?.length ?? 1) > 1 && (
                        <span className="inline-flex items-center gap-1 font-num text-xs font-bold text-primary-300">
                          <Camera className="h-3.5 w-3.5" />
                          <span>{unit.images!.length}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative z-[4] flex flex-1 flex-col p-5">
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
                        <p className="font-num text-lg font-bold text-foreground-950">
                          {unit.power > 0 ? unit.power : '—'}
                        </p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.hp')}</p>
                      </div>
                      <div>
                        <p className="font-num text-lg font-bold text-foreground-950">
                          {unit.payload > 0 ? unit.payload : '—'}
                        </p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.ton')}</p>
                      </div>
                      <div>
                        <p className="font-num text-lg font-bold text-foreground-950">{mileageFormatted}</p>
                        <p className="text-[11px] text-foreground-500">{t('fleet.km')}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between">
                      <p className="font-num text-3xl font-bold text-foreground-950">
                        {priceFormatted}{' '}
                        <span className="font-heading text-xs font-bold text-primary-600">{t('fleet.egp')}</span>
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
                        className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-600/10 px-3 text-xs font-bold text-emerald-700 dark:text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white whitespace-nowrap shrink-0"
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
                </motion.article>
                </TiltCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Comparison Bar (Stacked cleanly above Appearance Studio trigger) */}
      <AnimatePresence>
        {compareUnits.length > 0 && (
          <motion.div
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 20}}
            className="fixed bottom-[68px] start-4 z-30 flex items-center gap-2 rounded-xl border border-primary-400/50 bg-obsidian-950 px-3 py-2 text-alabaster-50 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white transition-colors hover:bg-primary-700 whitespace-nowrap"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>
                {isAr ? `قارن (${compareUnits.length}/3)` : `Compare (${compareUnits.length}/3)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              aria-label={isAr ? 'مسح المقارنة' : 'Clear comparison'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-alabaster-50/20 text-alabaster-200 hover:bg-alabaster-50/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Comparison Modal */}
      <UnitComparisonModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        units={compareUnits}
        lang={lang}
        t={t}
        onRemove={(id) => toggleCompare(id)}
        onRequestQuote={(unitName) => onRequestQuote(unitName)}
      />

      {/* Enhanced Interactive Unit Details Modal */}
      {activeUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveUnit(null);
          }}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.96, y: 12}}
            animate={{opacity: 1, scale: 1, y: 0}}
            transition={{duration: 0.18}}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-background-300 bg-background-50 shadow-2xl"
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="flex flex-col bg-obsidian-950/95 md:col-span-5">
                <div className="relative h-64 w-full flex-1 bg-background-200 md:min-h-[300px]">
                  <TruckImage
                    src={activeGallery[activePhotoIdx] || activeUnit.image}
                    alt={`${isAr ? activeUnit.nameAr : activeUnit.nameEn} — ${activePhotoIdx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {activeGallery.length > 1 && (
                    <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setActivePhotoIdx((idx) => (idx - 1 + activeGallery.length) % activeGallery.length)
                        }
                        aria-label={isAr ? 'الصورة السابقة' : 'Previous photo'}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-obsidian-950/80 text-white backdrop-blur-sm hover:bg-primary-600"
                      >
                        {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                      </button>
                      <span className="rounded-md bg-obsidian-950/80 px-2.5 py-1 font-num text-xs font-bold text-white backdrop-blur-sm">
                        {activePhotoIdx + 1} / {activeGallery.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((idx) => (idx + 1) % activeGallery.length)}
                        aria-label={isAr ? 'الصورة التالية' : 'Next photo'}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-obsidian-950/80 text-white backdrop-blur-sm hover:bg-primary-600"
                      >
                        {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveUnit(null)}
                    aria-label="Close"
                    className="absolute end-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-obsidian-950/80 text-alabaster-50 md:hidden"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {activeGallery.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto bg-background-100 p-2.5">
                    {activeGallery.map((imgSrc, idx) => (
                      <button
                        key={`${activeUnit.id}-thumb-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        aria-label={isAr ? `عرض الصورة ${idx + 1}` : `View photo ${idx + 1}`}
                        className={`h-14 w-18 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition-all ${
                          idx === activePhotoIdx
                            ? 'border-primary-600 opacity-100'
                            : 'border-transparent opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={imgSrc}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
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
                  <div className="flex items-center gap-1.5 shrink-0">
                    {browseList.length > 1 && activeIdx >= 0 && (
                      <div className="flex items-center gap-1 rounded-lg border border-background-200 bg-background-100 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveUnit(browseList[(activeIdx - 1 + browseList.length) % browseList.length])
                          }
                          aria-label={isAr ? 'الوحدة السابقة' : 'Previous unit'}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-foreground-700 hover:bg-background-50 hover:text-foreground-950"
                        >
                          {isAr ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                        </button>
                        <span className="px-1 text-[10px] font-bold text-foreground-600 tabular-nums">
                          {activeIdx + 1}/{browseList.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveUnit(browseList[(activeIdx + 1) % browseList.length])}
                          aria-label={isAr ? 'الوحدة التالية' : 'Next unit'}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-foreground-700 hover:bg-background-50 hover:text-foreground-950"
                        >
                          {isAr ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveUnit(null)}
                      aria-label="Close"
                      className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-background-300 text-foreground-600 hover:text-foreground-950 md:flex"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-heading text-2xl font-extrabold text-foreground-950 tabular-nums">
                    {activeUnit.price.toLocaleString('en-US')}{' '}
                    <span className="text-xs font-semibold text-foreground-500">{t('fleet.egp')}</span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyUnitSpecs(activeUnit)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-background-300 px-2.5 text-[11px] font-bold text-foreground-700 hover:border-foreground-950"
                    >
                      {copiedUnitId === activeUnit.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-700">{isAr ? 'تم النسخ' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{isAr ? 'نسخ' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `${isAr ? activeUnit.nameAr : activeUnit.nameEn} — ${activeUnit.price.toLocaleString('en-US')} ${t('fleet.egp')} | ${window.location.href}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-600/10 px-2.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{isAr ? 'مشاركة' : 'Share'}</span>
                    </a>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-6 text-foreground-600">
                  {isAr ? activeUnit.descAr : activeUnit.descEn}
                </p>

                <h4 className="mt-4 text-xs font-bold text-foreground-950">{t('detail.specs')}</h4>
                <div className="mt-2 grid grid-cols-2 gap-3 border-y border-background-200 py-3 text-xs">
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

                {/* Quick Embedded Finance Preview */}
                <div className="mt-4 rounded-xl border border-background-200 bg-background-100/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-foreground-700">
                      {isAr ? 'حساب قسط سريع (تقديري)' : 'Quick Installment Estimate'}
                    </span>
                    <span className="font-heading text-sm font-extrabold text-primary-600 tabular-nums">
                      {quickMonthly.toLocaleString('en-US')} {t('fleet.egp')}/{isAr ? 'شهر' : 'mo'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-foreground-500">{isAr ? 'المقدم:' : 'Down:'}</span>
                    {[25, 35, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setQuickDownPct(pct)}
                        className={`cursor-pointer rounded-md px-2 py-1 font-bold tabular-nums ${
                          quickDownPct === pct
                            ? 'bg-foreground-950 text-primary-400'
                            : 'bg-background-50 text-foreground-700 border border-background-300'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                    <span className="ms-2 text-foreground-500">{isAr ? 'المدة:' : 'Term:'}</span>
                    {[24, 36, 48].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setQuickMonths(m)}
                        className={`cursor-pointer rounded-md px-2 py-1 font-bold tabular-nums ${
                          quickMonths === m
                            ? 'bg-foreground-950 text-primary-400'
                            : 'bg-background-50 text-foreground-700 border border-background-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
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

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <a
                    href="#quote"
                    onClick={() => {
                      const label = `${isAr ? activeUnit.nameAr : activeUnit.nameEn} — ${activeUnit.year}`;
                      const note = isAr
                        ? `طلب معاينة/تمويل سريع: مقدم ${quickDownPct}% لمدة ${quickMonths} شهر (قسط تقديري ${quickMonthly.toLocaleString('en-US')} ج.م).`
                        : `Quick inquiry: ${quickDownPct}% down over ${quickMonths} months (est. ${quickMonthly.toLocaleString('en-US')} EGP/mo).`;
                      onRequestQuote(label, note);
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
          </motion.div>
        </div>
      )}
    </section>
  );
}

/* ----------------------------- Services & Why ----------------------------- */
export function ServicesAndWhySections({lang, t}: {lang: Lang; t: (k: string) => string}) {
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

          {/* Interactive Bento Services Layout */}
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6">
            {[
              {icon: Wrench, num: '01', title: 'services.maintenance', desc: 'services.maintenanceDesc', span: 'md:col-span-4', featured: true},
              {icon: Truck, num: '02', title: 'services.parts', desc: 'services.partsDesc', span: 'md:col-span-2', featured: false},
              {icon: CreditCard, num: '03', title: 'services.finance', desc: 'services.financeDesc', span: 'md:col-span-2', featured: false},
              {icon: Award, num: '04', title: 'services.delivery', desc: 'services.deliveryDesc', span: 'md:col-span-4', featured: false},
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{opacity: 0, y: 14}}
                  whileInView={{opacity: 1, y: 0}}
                  viewport={{once: true, amount: 0.2}}
                  transition={{duration: 0.28, delay: idx * 0.05}}
                  className={`${item.span} flex items-start gap-5 rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                    item.featured
                      ? 'shimmer-border industrial-grid text-alabaster-50'
                      : 'metallic-sheen border border-background-200 bg-background-100/60 hover:border-primary-400/60'
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                      item.featured
                        ? 'bg-primary-600 text-white'
                        : 'bg-obsidian-950 text-primary-400 ring-1 ring-primary-400/20'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p
                      className={`font-num text-sm font-bold ${
                        item.featured ? 'text-primary-300' : 'text-primary-600'
                      }`}
                    >
                      {item.num}
                    </p>
                    <h3
                      className={`mt-1 font-heading text-lg font-bold ${
                        item.featured ? 'text-alabaster-50' : 'text-foreground-950'
                      }`}
                    >
                      {t(item.title)}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-6 ${
                        item.featured ? 'text-alabaster-300' : 'text-foreground-600'
                      }`}
                    >
                      {t(item.desc)}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <DiagonalDivider topClass="bg-background-50" bottomClass="text-obsidian-950" flip />

      <section id="why" className="industrial-grid w-full scroll-mt-20 bg-obsidian-950 py-16 text-alabaster-50 md:py-24">
        <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold tracking-wider text-primary-400">{t('why.eyebrow')}</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-alabaster-50 [text-wrap:balance] md:text-4xl">
                {t('why.title')}
              </h2>
              <p className="mt-4 text-sm leading-7 text-alabaster-300">{t('why.desc')}</p>
              <InspectionChecklist lang={lang} />
            </div>

            <div className="divide-y divide-alabaster-50/15 border-y border-alabaster-50/15 lg:col-span-7 lg:self-start">
              {[
                {num: '01.', title: 'why.point1', desc: 'why.point1Desc'},
                {num: '02.', title: 'why.point2', desc: 'why.point2Desc'},
                {num: '03.', title: 'why.point3', desc: 'why.point3Desc'},
                {num: '04.', title: 'why.point4', desc: 'why.point4Desc'},
                {num: '05.', title: 'why.point5', desc: 'why.point5Desc'},
              ].map((pt, idx) => (
                <motion.div
                  key={pt.num}
                  initial={{opacity: 0, x: 10}}
                  whileInView={{opacity: 1, x: 0}}
                  viewport={{once: true, amount: 0.2}}
                  transition={{duration: 0.26, delay: idx * 0.04}}
                  className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline"
                >
                  <p className="font-num text-base font-bold text-primary-400 sm:col-span-2">
                    {pt.num}
                  </p>
                  <div className="sm:col-span-10">
                    <h3 className="font-heading text-base font-bold text-alabaster-50">{t(pt.title)}</h3>
                    <p className="mt-1 text-xs leading-6 text-alabaster-300">{t(pt.desc)}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <DiagonalDivider topClass="bg-obsidian-950" bottomClass="text-background-50" />

      <section className="w-full border-b border-background-200 bg-background-50 py-16 md:py-20">
        <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
          <p className="text-xs font-bold tracking-wider text-primary-600">{t('testimonials.eyebrow')}</p>
          <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 md:text-4xl">
            {t('testimonials.title')}
          </h2>
          <TestimonialsCarousel lang={lang} t={t} />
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
  prefilledMessage = '',
}: {
  lang: Lang;
  t: (k: string) => string;
  fleet: TruckUnit[];
  preselectedModel: string;
  prefilledMessage?: string;
}) {
  const isAr = lang === 'ar';
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [model, setModel] = useState(preselectedModel);
  const [requestType, setRequestType] = useState<'inspection' | 'purchase'>('inspection');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState(prefilledMessage);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedWaUrl, setSubmittedWaUrl] = useState<string | null>(null);
  const [phoneCopied, setPhoneCopied] = useState(false);

  useEffect(() => {
    if (preselectedModel) {
      setModel(preselectedModel);
    }
  }, [preselectedModel]);

  useEffect(() => {
    if (prefilledMessage) {
      setMessage(prefilledMessage);
    }
  }, [prefilledMessage]);

  const activeModel = model || preselectedModel;

  const copyHotline = async () => {
    try {
      await navigator.clipboard.writeText('+201090050505');
      setPhoneCopied(true);
      window.setTimeout(() => setPhoneCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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

      const [cloudResult, apiResult] = await Promise.allSettled([
        createInquiryInFirestore(payload),
        fetch('/api/inquiries', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(payload),
        }).then((r) => {
          if (!r.ok) throw new Error(`API ${r.status}`);
          return r;
        }),
      ]);

      if (cloudResult.status === 'rejected' && apiResult.status === 'rejected') {
        throw new Error('both_failed');
      }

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
              <div className="flex-1">
                <p className="text-xs text-foreground-500">{t('quote.phone')}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="tel:+201090050505"
                    className="font-bold text-foreground-950 hover:text-primary-600 tabular-nums"
                    dir="ltr"
                  >
                    +20 10 900 50 505
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyHotline()}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-background-300 px-2 text-[11px] font-semibold text-foreground-700 hover:border-foreground-950"
                  >
                    {phoneCopied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-300">{isAr ? 'تم النسخ' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{isAr ? 'نسخ' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="mt-1">
                  <ShowroomOpenStatus lang={lang} variant="light" />
                </div>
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
    <footer className="industrial-grid bg-obsidian-950 text-alabaster-200">
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 gap-8 px-4 py-12 md:grid-cols-3 md:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-heading text-lg font-bold text-alabaster-50">{t('brand.name')}</p>
              <p className="text-xs text-alabaster-300">{t('brand.sub')}</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-6 text-alabaster-300">{t('footer.about')}</p>
        </div>

        <div>
          <h3 className="text-sm font-bold text-alabaster-50">{t('footer.quickLinks')}</h3>
          <ul className="mt-3 space-y-2 text-xs text-alabaster-300">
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
          <h3 className="text-sm font-bold text-alabaster-50">{t('footer.contactTitle')}</h3>
          <a
            href={GOOGLE_MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs text-alabaster-300 underline decoration-primary-400/50 underline-offset-4 hover:text-primary-400"
          >
            <MapPin className="h-3.5 w-3.5 text-primary-400 shrink-0" />
            <span>{t('quote.address')}</span>
          </a>
          <div className="mt-2">
            <a
              href="tel:+201090050505"
              className="inline-block font-num text-lg font-bold text-primary-400"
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
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-alabaster-50/20 px-3.5 py-2 text-xs font-semibold text-alabaster-200 hover:border-primary-400 hover:text-primary-400"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{t('header.ownerLogin')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-alabaster-50/20 px-3.5 py-2 text-xs font-semibold text-alabaster-200 hover:border-primary-400 hover:text-primary-400"
            >
              <QrCode className="h-3.5 w-3.5 text-primary-400" />
              <span>QR</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-alabaster-50/10 py-4 text-center text-xs text-alabaster-300">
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
        className="flex h-11 items-center gap-1.5 rounded-xl border border-primary-400/40 bg-obsidian-950 px-3.5 text-xs font-bold text-primary-400 shadow-lg transition-transform hover:-translate-y-0.5 hover:text-primary-300 whitespace-nowrap"
      >
        <Phone className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">{t('contact.callNow')}</span>
      </a>
    </div>
  );
}
