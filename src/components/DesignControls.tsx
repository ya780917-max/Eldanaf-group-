import {type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import {Check, Moon, Palette, RotateCcw, Sun, Type, X} from 'lucide-react';
import type {Lang} from '../data/i18n';

export type ThemeMode = 'light' | 'dark';
export type ColorPalette = 'bronze' | 'steel' | 'charcoal';
export type FontPreset = 'cairo' | 'readex' | 'alexandria';

const STORAGE_THEME = 'danaf-theme';
const STORAGE_PALETTE = 'danaf-palette';
const STORAGE_FONT = 'danaf-font';

const PALETTE_OPTIONS: {
  id: ColorPalette;
  labelAr: string;
  labelEn: string;
  swatchObsidian: string;
  swatchAccent: string;
  swatchLight: string;
}[] = [
  {
    id: 'bronze',
    labelAr: 'برونزي فاخر',
    labelEn: 'Bronze Obsidian',
    swatchObsidian: '#191c22',
    swatchAccent: '#b87432',
    swatchLight: '#f6f3ee',
  },
  {
    id: 'steel',
    labelAr: 'أزرق فولاذي',
    labelEn: 'Steel Navy',
    swatchObsidian: '#122138',
    swatchAccent: '#d98a2b',
    swatchLight: '#f2f5fa',
  },
  {
    id: 'charcoal',
    labelAr: 'فحمي ونحاسي',
    labelEn: 'Matte Copper',
    swatchObsidian: '#1b1b1e',
    swatchAccent: '#e25c24',
    swatchLight: '#f4f4f6',
  },
];

const FONT_OPTIONS: {
  id: FontPreset;
  labelAr: string;
  labelEn: string;
  subAr: string;
  subEn: string;
  family: string;
}[] = [
  {
    id: 'cairo',
    labelAr: 'Cairo',
    labelEn: 'Cairo',
    subAr: 'صناعي قوي',
    subEn: 'Bold Industrial',
    family: '"Cairo", sans-serif',
  },
  {
    id: 'readex',
    labelAr: 'Readex Pro',
    labelEn: 'Readex Pro',
    subAr: 'عصري فاخر',
    subEn: 'Modern Luxury',
    family: '"Readex Pro", sans-serif',
  },
  {
    id: 'alexandria',
    labelAr: 'Alexandria',
    labelEn: 'Alexandria',
    subAr: 'كلاسيكي هادئ',
    subEn: 'Classic Clean',
    family: '"Alexandria", sans-serif',
  },
];

function readInitialTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(STORAGE_THEME) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readInitialPalette(): ColorPalette {
  try {
    const val = window.localStorage.getItem(STORAGE_PALETTE);
    if (val === 'steel' || val === 'charcoal' || val === 'bronze') return val;
    return 'bronze';
  } catch {
    return 'bronze';
  }
}

function readInitialFont(): FontPreset {
  try {
    const val = window.localStorage.getItem(STORAGE_FONT);
    if (val === 'cairo' || val === 'readex' || val === 'alexandria') return val;
    return 'cairo';
  } catch {
    return 'cairo';
  }
}

/* --------------------- Floating Appearance Studio --------------------- */
export function DesignControls({lang}: {lang: Lang}) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [palette, setPalette] = useState<ColorPalette>(readInitialPalette);
  const [font, setFont] = useState<FontPreset>(readInitialFont);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      window.localStorage.setItem(STORAGE_PALETTE, palette);
    } catch {
      // ignore storage errors
    }
  }, [palette]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', font);
    try {
      window.localStorage.setItem(STORAGE_FONT, font);
    } catch {
      // ignore storage errors
    }
  }, [font]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const isDefault = theme === 'light' && palette === 'bronze' && font === 'cairo';

  const handleReset = () => {
    setTheme('light');
    setPalette('bronze');
    setFont('cairo');
  };

  return (
    <div ref={panelRef} className="fixed bottom-4 start-4 z-30">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{opacity: 0, y: 12, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 10, scale: 0.96}}
            transition={{duration: 0.18}}
            role="dialog"
            aria-label={isAr ? 'تخصيص مظهر الموقع' : 'Customize Appearance'}
            className="mb-3 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-background-300 bg-background-50/95 p-4 text-foreground-950 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-background-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-600/15 text-primary-600">
                  <Palette className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-heading text-xs font-extrabold text-foreground-950">
                    {isAr ? 'تخصيص المظهر' : 'Appearance Studio'}
                  </p>
                  <p className="text-[10px] text-foreground-500">
                    {isAr ? 'الألوان والخطوط والوضع الليلي' : 'Theme, palette & typography'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-foreground-500 hover:bg-background-200 hover:text-foreground-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="mt-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-foreground-700">
                {theme === 'dark' ? <Moon className="h-3.5 w-3.5 text-primary-500" /> : <Sun className="h-3.5 w-3.5 text-primary-600" />}
                <span>{isAr ? 'وضع العرض' : 'Display Mode'}</span>
              </p>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-background-200 bg-background-100 p-1">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                    theme === 'light'
                      ? 'bg-background-50 text-foreground-950 shadow-sm'
                      : 'text-foreground-500 hover:text-foreground-900'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5 text-primary-600" />
                  <span>{isAr ? 'فاتح' : 'Light'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                    theme === 'dark'
                      ? 'bg-obsidian-950 text-alabaster-50 shadow-sm'
                      : 'text-foreground-500 hover:text-foreground-900'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5 text-primary-400" />
                  <span>{isAr ? 'داكن' : 'Dark'}</span>
                </button>
              </div>
            </div>

            {/* Color Palettes */}
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-foreground-700">
                <Palette className="h-3.5 w-3.5 text-primary-600" />
                <span>{isAr ? 'نظام الألوان' : 'Color Palette'}</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                {PALETTE_OPTIONS.map((opt) => {
                  const active = palette === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPalette(opt.id)}
                      className={`group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-all ${
                        active
                          ? 'border-primary-600 bg-primary-50 ring-1 ring-primary-500/40'
                          : 'border-background-200 bg-background-100/70 hover:border-foreground-400'
                      }`}
                    >
                      <span className="flex h-6 w-full overflow-hidden rounded-md border border-black/10">
                        <span className="flex-1" style={{backgroundColor: opt.swatchObsidian}} />
                        <span className="flex-1" style={{backgroundColor: opt.swatchAccent}} />
                        <span className="flex-1" style={{backgroundColor: opt.swatchLight}} />
                      </span>
                      <span className="text-[10px] font-bold leading-tight text-foreground-900">
                        {isAr ? opt.labelAr : opt.labelEn}
                      </span>
                      {active && (
                        <span className="absolute -top-1.5 end-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Pairings */}
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-foreground-700">
                <Type className="h-3.5 w-3.5 text-primary-600" />
                <span>{isAr ? 'تنسيق الخطوط' : 'Typography'}</span>
              </p>
              <div className="space-y-1.5">
                {FONT_OPTIONS.map((opt) => {
                  const active = font === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFont(opt.id)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-start transition-colors ${
                        active
                          ? 'border-primary-600 bg-primary-50'
                          : 'border-background-200 bg-background-100/60 hover:border-foreground-400'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{fontFamily: opt.family}}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground-950 text-xs font-bold text-background-50"
                        >
                          أ
                        </span>
                        <div>
                          <p
                            style={{fontFamily: opt.family}}
                            className="text-xs font-bold text-foreground-950"
                          >
                            {isAr ? opt.labelAr : opt.labelEn}
                          </p>
                          <p className="text-[10px] text-foreground-500">
                            {isAr ? opt.subAr : opt.subEn}
                          </p>
                        </div>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-primary-600" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {!isDefault && (
              <button
                type="button"
                onClick={handleReset}
                className="mt-3.5 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-background-300 text-[11px] font-semibold text-foreground-700 transition-colors hover:border-foreground-950 hover:text-foreground-950"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{isAr ? 'استعادة الإعداد الافتراضي' : 'Reset Defaults'}</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Trigger Button */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={isAr ? 'تخصيص الألوان والخطوط' : 'Customize colors and fonts'}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-alabaster-50/15 bg-obsidian-950 px-3.5 text-xs font-bold text-alabaster-50 shadow-lg backdrop-blur-md transition-transform hover:-translate-y-0.5 hover:border-primary-400"
        >
          <Palette className="h-4 w-4 shrink-0 text-primary-400" />
          <span className="hidden sm:inline">{isAr ? 'المظهر' : 'Style'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          aria-label={theme === 'dark' ? (isAr ? 'التبديل للوضع الفاتح' : 'Switch to light mode') : (isAr ? 'التبديل للوضع الداكن' : 'Switch to dark mode')}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-background-300 bg-background-50/95 text-foreground-900 shadow-lg backdrop-blur-md transition-transform hover:-translate-y-0.5 hover:border-primary-500"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-primary-400" />
          ) : (
            <Moon className="h-4 w-4 text-primary-600" />
          )}
        </button>
      </div>
    </div>
  );
}

/* --------------------- 3D Tilt + Metallic Sheen Card --------------------- */
export function TiltCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(50);
  const sheenOpacity = useMotionValue(0);

  const springX = useSpring(rotateX, {stiffness: 220, damping: 24, mass: 0.6});
  const springY = useSpring(rotateY, {stiffness: 220, damping: 24, mass: 0.6});
  const smoothSheen = useSpring(sheenOpacity, {stiffness: 200, damping: 26});
  const sheenBg = useMotionTemplate`radial-gradient(360px circle at ${sheenX}% ${sheenY}%, color-mix(in oklch, var(--pri-300) 18%, transparent), transparent 65%)`;

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rotateY.set((px - 0.5) * 6.5);
    rotateX.set((0.5 - py) * 5.5);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
    sheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    sheenOpacity.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        prefersReduced
          ? undefined
          : {
              transformPerspective: 1100,
              rotateX: springX,
              rotateY: springY,
            }
      }
      className={`relative ${className}`}
    >
      {children}
      {!prefersReduced && (
        <motion.div
          aria-hidden="true"
          style={{background: sheenBg, opacity: smoothSheen}}
          className="pointer-events-none absolute inset-0 z-[3] rounded-2xl"
        />
      )}
    </motion.div>
  );
}

/* ------------------- Subtle Magnetic Primary CTA Wrap ------------------- */
export function MagneticWrap({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, {stiffness: 260, damping: 20});
  const springY = useSpring(y, {stiffness: 260, damping: 20});

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((e.clientX - (rect.left + rect.width / 2)) * 0.14);
    y.set((e.clientY - (rect.top + rect.height / 2)) * 0.18);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={prefersReduced ? undefined : {x: springX, y: springY}}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* ------------------- Architectural Diagonal Divider ------------------- */
export function DiagonalDivider({
  topClass,
  bottomClass,
  flip = false,
}: {
  topClass: string;
  bottomClass: string;
  flip?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative -my-px h-8 w-full overflow-hidden md:h-11 ${topClass}`}
    >
      <svg
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        className={`block h-full w-full ${bottomClass} ${flip ? 'scale-x-[-1]' : ''}`}
      >
        <polygon points="0,48 1440,6 1440,48" fill="currentColor" />
        <line
          x1="0"
          y1="48"
          x2="1440"
          y2="6"
          stroke="var(--pri-500)"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}
