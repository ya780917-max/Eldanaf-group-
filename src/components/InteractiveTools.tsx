import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
} from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageCircle,
  Scale,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {Lang} from '../data/i18n';
import type {TruckUnit} from '../data/fleet';

/* ------------------------- Top Scroll Progress Bar ------------------------ */
export function ScrollProgressBar() {
  const {scrollYProgress} = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{scaleX, transformOrigin: '0% 50%'}}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-primary-600 via-primary-400 to-primary-500"
    />
  );
}

/* ------------------------- Animated KPI Counter --------------------------- */
export function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  duration = 1200,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, {once: true, amount: 0.4});
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, value, duration]);

  return (
    <span ref={ref} className="tabular-nums" dir="ltr">
      {prefix}
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

/* ------------------------- Live Showroom Open Status ---------------------- */
export function ShowroomOpenStatus({
  lang,
  variant = 'dark',
}: {
  lang: Lang;
  variant?: 'dark' | 'light';
}) {
  const [isOpen, setIsOpen] = useState<boolean | null>(null);

  useEffect(() => {
    const compute = () => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Africa/Cairo',
          weekday: 'short',
          hour: 'numeric',
          hour12: false,
        }).formatToParts(new Date());
        const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
        const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? -1);
        // Sat - Thu, 09:00 - 19:00 Cairo time
        const openDay = weekday !== 'Fri';
        setIsOpen(openDay && hour >= 9 && hour < 19);
      } catch {
        setIsOpen(null);
      }
    };
    compute();
    const timer = window.setInterval(compute, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (isOpen === null) return null;
  const isAr = lang === 'ar';
  const iconColor = isOpen
    ? variant === 'dark'
      ? 'text-emerald-400'
      : 'text-emerald-700'
    : variant === 'dark'
      ? 'text-primary-300'
      : 'text-primary-600';
  const textColor = isOpen
    ? variant === 'dark'
      ? 'text-emerald-300'
      : 'text-emerald-700'
    : variant === 'dark'
      ? 'text-alabaster-300'
      : 'text-foreground-600';

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
      <Clock className={`h-3 w-3 shrink-0 ${iconColor}`} />
      <span className={textColor}>
        {isOpen
          ? isAr
            ? 'مفتوح الآن (حتى 7 م)'
            : 'Open now (until 7 PM)'
          : isAr
            ? 'مغلق الآن · يفتح السبت–الخميس 9 ص'
            : 'Closed · Open Sat–Thu 9 AM'}
      </span>
    </span>
  );
}

/* ------------------------- Interactive Financing Calculator --------------- */
export function FinancingCalculator({
  lang,
  fleet,
  onApplyPlanToQuote,
}: {
  lang: Lang;
  fleet: TruckUnit[];
  onApplyPlanToQuote: (modelLabel: string, planSummary: string) => void;
}) {
  const isAr = lang === 'ar';
  const [selectedUnitId, setSelectedUnitId] = useState<string>('custom');
  const [customPrice, setCustomPrice] = useState<number>(2250000);
  const [downPct, setDownPct] = useState<number>(30);
  const [months, setMonths] = useState<number>(36);
  const [tradeIn, setTradeIn] = useState<number>(0);
  const [annualRate, setAnnualRate] = useState<number>(16);

  const selectedUnit = useMemo(
    () => (selectedUnitId === 'custom' ? null : fleet.find((u) => u.id === selectedUnitId) ?? null),
    [fleet, selectedUnitId]
  );

  const unitPrice = selectedUnit ? selectedUnit.price : customPrice;
  const safeTradeIn = Math.min(tradeIn, Math.round(unitPrice * 0.6));
  const rawDownPayment = Math.round((unitPrice * downPct) / 100);
  const effectiveUpfront = Math.min(unitPrice, Math.max(rawDownPayment, safeTradeIn));
  const cashDownNeeded = Math.max(0, rawDownPayment - safeTradeIn);
  const financedPrincipal = Math.max(0, unitPrice - Math.max(rawDownPayment, safeTradeIn));

  const monthlyPayment = useMemo(() => {
    if (financedPrincipal <= 0) return 0;
    const monthlyRate = annualRate / 100 / 12;
    if (monthlyRate <= 0) return Math.round(financedPrincipal / months);
    const factor = Math.pow(1 + monthlyRate, months);
    return Math.round((financedPrincipal * (monthlyRate * factor)) / (factor - 1));
  }, [financedPrincipal, annualRate, months]);

  const totalPayable = monthlyPayment * months + effectiveUpfront;
  const downShare = unitPrice > 0 ? Math.min(100, Math.round((cashDownNeeded / unitPrice) * 100)) : 0;
  const tradeShare = unitPrice > 0 ? Math.min(100 - downShare, Math.round((safeTradeIn / unitPrice) * 100)) : 0;
  const loanShare = Math.max(0, 100 - downShare - tradeShare);

  const modelLabel = selectedUnit
    ? `${isAr ? selectedUnit.nameAr : selectedUnit.nameEn} — ${selectedUnit.year}`
    : isAr
      ? `وحدة بقيمة ${unitPrice.toLocaleString('en-US')} ج.م`
      : `Unit priced ${unitPrice.toLocaleString('en-US')} EGP`;

  const planSummary = isAr
    ? `طلب تمويل تقديري: السعر ${unitPrice.toLocaleString('en-US')} ج.م | المقدم ${downPct}% (${rawDownPayment.toLocaleString('en-US')} ج.م)${
        safeTradeIn > 0 ? ` | استبدال ${safeTradeIn.toLocaleString('en-US')} ج.م` : ''
      } | المدة ${months} شهر | القسط الشهري التقديري ${monthlyPayment.toLocaleString('en-US')} ج.م.`
    : `Estimated financing plan: Price ${unitPrice.toLocaleString('en-US')} EGP | Down payment ${downPct}% (${rawDownPayment.toLocaleString('en-US')} EGP)${
        safeTradeIn > 0 ? ` | Trade-in ${safeTradeIn.toLocaleString('en-US')} EGP` : ''
      } | Term ${months} months | Est. monthly ${monthlyPayment.toLocaleString('en-US')} EGP.`;

  const waHref = `https://wa.me/201090050505?text=${encodeURIComponent(
    `${isAr ? 'السلام عليكم،' : 'Hello,'} ${modelLabel}\n${planSummary}`
  )}`;

  return (
    <section
      id="calculator"
      className="w-full scroll-mt-20 border-b border-background-200 bg-background-100 py-16 md:py-24"
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-primary-600">
              <Calculator className="h-4 w-4 shrink-0" />
              <span>{isAr ? 'حاسبة التقسيط والاستبدال' : 'Financing & Trade-In Estimator'}</span>
            </div>
            <h2 className="mt-2 font-heading text-3xl font-bold text-foreground-950 [text-wrap:balance] md:text-4xl">
              {isAr ? 'احسب قسطك الشهري فوراً' : 'Estimate Your Monthly Plan Instantly'}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-foreground-600">
            {isAr
              ? 'اختر وحدة من المعرض أو حدد السعر، وجرّب نسب المقدم وقيمة استبدال عربيتك القديمة لتقدير القسط المناسب لشغلك.'
              : 'Pick a yard unit or set a target price, then adjust down payment and trade-in value to preview your monthly installment.'}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-6 rounded-2xl border border-background-200 bg-background-50 p-6 md:p-8 lg:col-span-7">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-foreground-800">
                {isAr ? 'اختر الوحدة (أو سعر مخصص)' : 'Select Unit (or custom price)'}
              </label>
              <select
                value={selectedUnitId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedUnitId(id);
                  const found = fleet.find((u) => u.id === id);
                  if (found) {
                    setCustomPrice(found.price);
                  }
                }}
                className="h-11 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm font-semibold text-foreground-950 focus:border-primary-600 focus:outline-none"
              >
                <option value="custom">
                  {isAr ? 'سعر مخصص (تحكم بالمؤشر بالأسفل)' : 'Custom price (use slider below)'}
                </option>
                {fleet.map((u) => (
                  <option key={u.id} value={u.id}>
                    {isAr ? u.nameAr : u.nameEn} — {u.price.toLocaleString('en-US')} {isAr ? 'ج.م' : 'EGP'}
                  </option>
                ))}
              </select>
            </div>

            {/* Unit Price Slider */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-foreground-800">
                  {isAr ? 'سعر الوحدة' : 'Unit Price'}
                </span>
                <span className="font-heading text-base font-extrabold text-foreground-950 tabular-nums">
                  {unitPrice.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-semibold text-primary-600">{isAr ? 'ج.م' : 'EGP'}</span>
                </span>
              </div>
              <input
                type="range"
                min={1000000}
                max={5000000}
                step={50000}
                value={unitPrice}
                onChange={(e) => {
                  setSelectedUnitId('custom');
                  setCustomPrice(Number(e.target.value));
                }}
                className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-background-200 accent-primary-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-foreground-500 tabular-nums" dir="ltr">
                <span>1,000,000</span>
                <span>3,000,000</span>
                <span>5,000,000</span>
              </div>
            </div>

            {/* Down Payment Slider */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-foreground-800">
                  {isAr ? 'نسبة المقدم' : 'Down Payment'}
                </span>
                <span className="font-heading text-base font-extrabold text-foreground-950 tabular-nums">
                  {downPct}% · {rawDownPayment.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-semibold text-foreground-500">{isAr ? 'ج.م' : 'EGP'}</span>
                </span>
              </div>
              <input
                type="range"
                min={25}
                max={70}
                step={5}
                value={downPct}
                onChange={(e) => setDownPct(Number(e.target.value))}
                className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-background-200 accent-primary-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-foreground-500 tabular-nums" dir="ltr">
                <span>25%</span>
                <span>45%</span>
                <span>70%</span>
              </div>
            </div>

            {/* Trade-in Slider */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-foreground-800">
                  {isAr ? 'قيمة استبدال عربيتك القديمة (اختياري)' : 'Trade-In Value (optional)'}
                </span>
                <span className="font-heading text-base font-extrabold text-foreground-950 tabular-nums">
                  {safeTradeIn.toLocaleString('en-US')}{' '}
                  <span className="text-xs font-semibold text-foreground-500">{isAr ? 'ج.م' : 'EGP'}</span>
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.round(unitPrice * 0.6)}
                step={50000}
                value={safeTradeIn}
                onChange={(e) => setTradeIn(Number(e.target.value))}
                className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-background-200 accent-primary-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-foreground-500 tabular-nums" dir="ltr">
                <span>0</span>
                <span>{Math.round(unitPrice * 0.3).toLocaleString('en-US')}</span>
                <span>{Math.round(unitPrice * 0.6).toLocaleString('en-US')}</span>
              </div>
            </div>

            {/* Term Buttons & Rate */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <span className="mb-2 block text-xs font-bold text-foreground-800">
                  {isAr ? 'مدة السداد (بالأشهر)' : 'Duration (months)'}
                </span>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-background-200 bg-background-100 p-1">
                  {[12, 24, 36, 48].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonths(m)}
                      className={`h-9 cursor-pointer rounded-lg text-xs font-bold transition-colors tabular-nums ${
                        months === m
                          ? 'bg-foreground-950 text-primary-400'
                          : 'text-foreground-600 hover:text-foreground-950'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-foreground-800">
                    {isAr ? 'نسبة العائد التقديرية سنوياً' : 'Est. Annual Rate'}
                  </span>
                  <span className="text-xs font-bold text-primary-600 tabular-nums">{annualRate}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  value={annualRate}
                  onChange={(e) => setAnnualRate(Number(e.target.value))}
                  className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-background-200 accent-primary-600"
                />
              </div>
            </div>
          </div>

          {/* Result Column */}
          <div className="shimmer-border industrial-grid flex flex-col justify-between rounded-2xl p-6 text-alabaster-50 shadow-xl md:p-8 lg:col-span-5">
            <div>
              <p className="text-xs font-bold text-primary-400">
                {isAr ? 'القسط الشهري التقديري' : 'Estimated Monthly Payment'}
              </p>
              <motion.p
                key={monthlyPayment}
                initial={{opacity: 0.6, y: 4}}
                animate={{opacity: 1, y: 0}}
                transition={{duration: 0.18}}
                className="font-num mt-2 text-5xl font-bold text-white md:text-6xl"
              >
                {monthlyPayment.toLocaleString('en-US')}{' '}
                <span className="font-heading text-base font-bold text-primary-400">{isAr ? 'ج.م' : 'EGP'}</span>
              </motion.p>
              <p className="mt-1 text-xs text-alabaster-300">
                {isAr
                  ? `لمدة ${months} شهر · تقدير استرشادي قابل للتعديل عند التعاقد`
                  : `Over ${months} months · indicative estimate subject to approval`}
              </p>

              {/* Stacked Composition Bar */}
              <div className="mt-6">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-alabaster-50/15">
                  <div
                    style={{width: `${downShare}%`}}
                    className="h-full bg-primary-400 transition-all duration-300"
                  />
                  <div
                    style={{width: `${tradeShare}%`}}
                    className="h-full bg-emerald-400 transition-all duration-300"
                  />
                  <div
                    style={{width: `${loanShare}%`}}
                    className="h-full bg-alabaster-50/35 transition-all duration-300"
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-alabaster-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-primary-400" />
                    <span>
                      {isAr ? 'مقدم نقدي' : 'Cash down'} ({downShare}%)
                    </span>
                  </span>
                  {safeTradeIn > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                      <span>
                        {isAr ? 'استبدال' : 'Trade-in'} ({tradeShare}%)
                      </span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-alabaster-50/35" />
                    <span>
                      {isAr ? 'مبلغ التمويل' : 'Financed'} ({loanShare}%)
                    </span>
                  </span>
                </div>
              </div>

              <div className="mt-6 divide-y divide-alabaster-50/12 border-y border-alabaster-50/12 text-xs">
                <div className="flex items-center justify-between py-3">
                  <span className="text-alabaster-300">
                    {isAr ? 'المقدم النقدي المطلوب' : 'Cash Down Required'}
                  </span>
                  <span className="font-num text-base font-bold text-white">
                    {cashDownNeeded.toLocaleString('en-US')} <span className="font-heading text-[11px]">{isAr ? 'ج.م' : 'EGP'}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-alabaster-300">
                    {isAr ? 'المبلغ المموّل' : 'Financed Principal'}
                  </span>
                  <span className="font-num text-base font-bold text-white">
                    {financedPrincipal.toLocaleString('en-US')} <span className="font-heading text-[11px]">{isAr ? 'ج.م' : 'EGP'}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-alabaster-300">
                    {isAr ? 'الإجمالي التقريبي' : 'Estimated Total'}
                  </span>
                  <span className="font-num text-base font-bold text-primary-300">
                    {totalPayable.toLocaleString('en-US')} <span className="font-heading text-[11px]">{isAr ? 'ج.م' : 'EGP'}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <a
                href="#quote"
                onClick={() => onApplyPlanToQuote(selectedUnit ? modelLabel : '', planSummary)}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 text-xs font-bold text-white transition-colors hover:bg-primary-700"
              >
                <span>{isAr ? 'أدرج الخطة في طلب السعر' : 'Use in Quote Request'}</span>
                {isAr ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-600/20 px-4 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{isAr ? 'أرسل واتساب' : 'Send WhatsApp'}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------- Interactive Inspection Accordion --------------- */
export function InspectionChecklist({lang}: {lang: Lang}) {
  const isAr = lang === 'ar';
  const [openIdx, setOpenIdx] = useState<number>(0);

  const items = isAr
    ? [
        {
          title: 'المحرك والجيربوكس',
          summary: 'كشف كمبيوتر وضغط واختبار حرارة على الطريق',
          points: [
            'فحص ضغط السلندرات وتبخير الزيت ودورة التبريد',
            'اختبار نقلات الجيربوكس الأوتوماتيك/العادي تحت حمل',
            'فحص التربو والطلمبات وحالة السيور والكراسي',
          ],
        },
        {
          title: 'الشاسيه والبودي والكابينة',
          summary: 'تأكيد استقامة الشاسيه وخلوه من الكسور واللحام',
          points: [
            'مراجعة رقم الشاسيه ومطابقته التامة للأوراق الرسمية',
            'فحص الكابينة، الصاج، السوست والمقصات بدون مفاجآت',
            'اختبار التكييف، العدادات، الإضاءة وكاميرا الرجوع',
          ],
        },
        {
          title: 'نظام الهيدروليك والسناد',
          summary: 'فحص رفع وتنزيل الصندوق بدون تسريب زيت',
          points: [
            'اختبار البستم الهيدروليكي والوصلات والخراطيم تحت الضغط',
            'مراجعة الأبواب الخلفية/الجانبية وسلامة القواعد',
            'فحص المحاور، الكرونات وأنظمة التوازن الخلفية',
          ],
        },
        {
          title: 'الفرامل والإطارات والأمان',
          summary: 'تجهيز كامل للطرق السريعة ومواقع العمل الثقيل',
          points: [
            'اختبار ضغط الهواء، فرامل ABS وRetarder وموزعات الهواء',
            'مراجعة عمق نقشة الإطارات وحالة الجنوط والاستبن',
            'فحص البطارية والدينامو والضفيرة الكهربائية بالكامل',
          ],
        },
      ]
    : [
        {
          title: 'Engine & Gearbox',
          summary: 'Computer diagnostics, compression & road thermal test',
          points: [
            'Cylinder pressure, oil blow-by, and cooling circuit inspection',
            'Transmission shifting tested under load across all ranges',
            'Turbo, fuel pump, belts, and engine mount condition',
          ],
        },
        {
          title: 'Chassis, Body & Cabin',
          summary: 'Straight-frame verification with zero hidden welds',
          points: [
            'Chassis number cross-checked against official registration papers',
            'Cabin panels, leaf springs, and suspension mounts checked',
            'AC, gauges, lighting, and reverse camera verified',
          ],
        },
        {
          title: 'Hydraulics & Tipper Body',
          summary: 'Full lift cycle testing with zero fluid leaks',
          points: [
            'Hydraulic cylinder, valves, and hoses tested under pressure',
            'Rear/side gate latches and sub-frame welds inspected',
            'Axles, differentials, and stability linkages checked',
          ],
        },
        {
          title: 'Brakes, Tyres & Safety',
          summary: 'Highway and heavy-site readiness verification',
          points: [
            'Air pressure, ABS, retarder, and brake chambers tested',
            'Tyre tread depth, rims, and spare wheel audited',
            'Batteries, alternator, and wiring harness verified',
          ],
        },
      ];

  return (
    <div className="mt-8 rounded-2xl border border-alabaster-50/15 bg-alabaster-50/[0.04] p-5 backdrop-blur-sm md:p-6">
      <div className="flex items-center gap-2.5 text-primary-400">
        <ShieldCheck className="h-5 w-5 shrink-0" />
        <h3 className="font-heading text-base font-bold text-white">
          {isAr ? 'بنود فحص الورشة التفاعلية قبل التسليم' : 'Interactive Pre-Delivery Workshop Checklist'}
        </h3>
      </div>

      <div className="mt-4 divide-y divide-alabaster-50/12">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.title} className="py-1">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-start transition-colors hover:text-primary-300"
              >
                <div>
                  <p className="text-sm font-bold text-alabaster-50">
                    <span className="font-num me-1.5 text-primary-400">{`0${idx + 1}.`}</span>
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-alabaster-300">{item.summary}</p>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-primary-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul
                    initial={{opacity: 0, height: 0}}
                    animate={{opacity: 1, height: 'auto'}}
                    exit={{opacity: 0, height: 0}}
                    transition={{duration: 0.2}}
                    className="space-y-2 overflow-hidden pb-3 text-xs text-alabaster-200"
                  >
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------- Interactive Testimonials Carousel -------------- */
export function TestimonialsCarousel({lang, t}: {lang: Lang; t: (k: string) => string}) {
  const isAr = lang === 'ar';
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const items = [1, 2, 3].map((idx) => ({
    id: idx,
    quote: t(`testimonials.quote${idx}`),
    name: t(`testimonials.name${idx}`),
    role: t(`testimonials.role${idx}`),
  }));

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [paused, items.length]);

  const current = items[index];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="mt-8 rounded-2xl border border-background-200 bg-background-100/60 p-6 md:p-10"
    >
      <div className="min-h-[140px] md:min-h-[120px]">
        <AnimatePresence mode="wait">
          <motion.blockquote
            key={current.id}
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.22}}
          >
            <p className="font-heading text-lg font-semibold leading-8 text-foreground-900 md:text-2xl md:leading-10">
              &ldquo;{current.quote}&rdquo;
            </p>
            <footer className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-bold text-foreground-950">{current.name}</span>
              <span aria-hidden="true" className="text-primary-600">·</span>
              <span className="text-foreground-600">{current.role}</span>
            </footer>
          </motion.blockquote>
        </AnimatePresence>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-background-200 pt-4">
        <div className="flex items-center gap-2">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`${idx + 1} / ${items.length}`}
              className={`h-2 cursor-pointer rounded-full transition-all duration-200 ${
                index === idx ? 'w-7 bg-primary-600' : 'w-2 bg-background-300 hover:bg-primary-400'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
            aria-label={isAr ? 'السابق' : 'Previous'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-background-300 bg-background-50 text-foreground-700 transition-colors hover:border-foreground-950"
          >
            {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % items.length)}
            aria-label={isAr ? 'التالي' : 'Next'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-background-300 bg-background-50 text-foreground-700 transition-colors hover:border-foreground-950"
          >
            {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Side-by-Side Unit Comparison Modal ------------- */
export function UnitComparisonModal({
  open,
  onClose,
  units,
  lang,
  t,
  onRemove,
  onRequestQuote,
}: {
  open: boolean;
  onClose: () => void;
  units: TruckUnit[];
  lang: Lang;
  t: (k: string) => string;
  onRemove: (id: string) => void;
  onRequestQuote: (unitName: string) => void;
}) {
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || units.length === 0) return null;

  const minPrice = Math.min(...units.map((u) => u.price));
  const maxYear = Math.max(...units.map((u) => u.year));
  const maxPower = Math.max(...units.map((u) => u.power));
  const minMileage = Math.min(...units.map((u) => u.mileage));

  const rows: Array<{
    label: string;
    render: (u: TruckUnit) => string;
    isBest?: (u: TruckUnit) => boolean;
  }> = [
    {
      label: isAr ? 'السعر' : 'Price',
      render: (u) => `${u.price.toLocaleString('en-US')} ${t('fleet.egp')}`,
      isBest: (u) => units.length > 1 && u.price === minPrice,
    },
    {
      label: isAr ? 'الموديل (السنة)' : 'Year',
      render: (u) => String(u.year),
      isBest: (u) => units.length > 1 && u.year === maxYear,
    },
    {
      label: isAr ? 'القدرة' : 'Power',
      render: (u) => (u.power > 0 ? `${u.power} ${t('fleet.hp')}` : '—'),
      isBest: (u) => units.length > 1 && u.power === maxPower && u.power > 0,
    },
    {
      label: isAr ? 'الحمولة' : 'Payload',
      render: (u) => (u.payload > 0 ? `${u.payload} ${t('fleet.ton')}` : '—'),
    },
    {
      label: isAr ? 'العداد' : 'Mileage',
      render: (u) => `${u.mileage.toLocaleString('en-US')} ${t('fleet.km')}`,
      isBest: (u) => units.length > 1 && u.mileage === minMileage,
    },
    {label: t('detail.engine'), render: (u) => u.engine},
    {label: t('detail.gearbox'), render: (u) => u.gearbox},
    {label: t('detail.axles'), render: (u) => u.axles},
    {label: t('detail.cabin'), render: (u) => u.cabin},
    {
      label: t('detail.warranty'),
      render: (u) => `${u.warranty} ${t('detail.months')}`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{opacity: 0, scale: 0.96, y: 12}}
        animate={{opacity: 1, scale: 1, y: 0}}
        transition={{duration: 0.18}}
        className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-background-300 bg-background-50 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-background-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 text-primary-600" />
            <h3 className="font-heading text-lg font-bold text-foreground-950">
              {isAr ? `مقارنة بين ${units.length} وحدات` : `Compare ${units.length} Units`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-background-300 text-foreground-700 hover:bg-background-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-auto p-4 md:p-6">
          <table className="w-full min-w-[600px] border-collapse text-start text-xs">
            <thead>
              <tr>
                <th className="w-36 border-b border-background-200 pb-4 text-start font-bold text-foreground-500">
                  {isAr ? 'المواصفة' : 'Spec'}
                </th>
                {units.map((u) => (
                  <th key={u.id} className="border-b border-background-200 px-3 pb-4 text-start align-top">
                    <div className="relative overflow-hidden rounded-xl border border-background-200 bg-background-100">
                      <img
                        src={u.image}
                        alt={isAr ? u.nameAr : u.nameEn}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(u.id)}
                        aria-label={isAr ? 'إزالة من المقارنة' : 'Remove'}
                        className="absolute end-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-obsidian-950/80 text-white hover:bg-accent-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 font-heading text-sm font-bold text-foreground-950">
                      {isAr ? u.nameAr : u.nameEn}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 font-semibold text-foreground-600">{row.label}</td>
                  {units.map((u) => {
                    const best = row.isBest?.(u) ?? false;
                    return (
                      <td
                        key={u.id}
                        className={`px-3 py-3 font-num text-sm ${
                          best ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-foreground-950'
                        }`}
                      >
                        {row.render(u)}
                        {best && (
                          <span className="ms-1.5 font-heading text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            {isAr ? '✓ الأفضل' : '✓ Best'}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="pt-4" />
                {units.map((u) => (
                  <td key={u.id} className="px-3 pt-4">
                    <a
                      href="#quote"
                      onClick={() => {
                        onRequestQuote(`${isAr ? u.nameAr : u.nameEn} — ${u.year}`);
                        onClose();
                      }}
                      className="flex h-10 items-center justify-center rounded-lg bg-primary-600 px-3 text-xs font-bold text-white transition-colors hover:bg-primary-700"
                    >
                      <Truck className="me-1.5 h-3.5 w-3.5" />
                      {t('fleet.quote')}
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
