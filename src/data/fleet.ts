import SEED_OVERRIDES_RAW from './fleet-overrides.seed.json';

export type CategoryId = 'rear' | 'side' | 'lowbed' | 'curtain' | 'tractor';

export interface TruckUnit {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  category: CategoryId;
  year: number;
  price: number;
  power: number;
  payload: number;
  mileage: number;
  badgeKey?: string;
  stock: number;
  status: 'available' | 'reserved' | 'sold';
  engine: string;
  gearbox: string;
  fuelTank: number;
  axles: string;
  cabin: string;
  emission: string;
  warranty: number;
  featuresAr: string[];
  featuresEn: string[];
  image: string;
  images?: string[];
  isCustom?: boolean;
}

export interface ServerFleetOverride {
  id: string;
  nameAr?: string;
  nameEn?: string;
  category?: CategoryId;
  year?: number;
  price?: number;
  power?: number;
  payload?: number;
  mileage?: number;
  stock?: number;
  status?: 'available' | 'reserved' | 'sold';
  image?: string;
  images?: string[];
  isCustom?: boolean;
  deleted?: boolean;
}

export const SEED_FLEET_OVERRIDES: ServerFleetOverride[] = Array.isArray(SEED_OVERRIDES_RAW)
  ? (SEED_OVERRIDES_RAW as ServerFleetOverride[])
  : [];

export const HERO_IMAGE = '/assets/aldanaf-hero.jpg';

export const CATEGORY_IMAGES: Record<CategoryId, string> = {
  rear: '/src/assets/images/cat_rear_tipper_1797360340520.jpg',
  side: '/src/assets/images/cat_side_tipper_1797360341552.jpg',
  lowbed: '/src/assets/images/cat_lowbed_trailer_1797360341651.jpg',
  curtain: '/src/assets/images/cat_curtain_trailer_1797360344530.jpg',
  tractor: '/src/assets/images/cat_tractor_head_1797360344494.jpg',
};

export function mergeFleetWithOverrides(
  baseFleet: TruckUnit[],
  overrides: ServerFleetOverride[]
): TruckUnit[] {
  const overrideMap = new Map(overrides.map((o) => [o.id, o]));

  const mergedBase = baseFleet
    .filter((u) => !overrideMap.get(u.id)?.deleted)
    .map((unit) => {
      const ov = overrideMap.get(unit.id);
      if (!ov) return unit;
      const mergedImages =
        ov.images && ov.images.length > 0
          ? ov.images
          : ov.image
            ? [ov.image]
            : unit.images && unit.images.length > 0
              ? unit.images
              : [unit.image];
      return {
        ...unit,
        price: ov.price ?? unit.price,
        stock: ov.stock ?? unit.stock,
        year: ov.year ?? unit.year,
        mileage: ov.mileage ?? unit.mileage,
        status: ov.status ?? unit.status,
        image: mergedImages[0] || unit.image,
        images: mergedImages,
      };
    });

  const customUnits: TruckUnit[] = overrides
    .filter((o) => o.isCustom && !o.deleted)
    .map((o) => {
      const cat: CategoryId = o.category ?? 'rear';
      const resolvedImages =
        o.images && o.images.length > 0
          ? o.images
          : o.image
            ? [o.image]
            : [CATEGORY_IMAGES[cat]];
      return {
        id: o.id,
        nameAr: o.nameAr || 'وحدة معرض الدنف جروب',
        nameEn: o.nameEn || o.nameAr || 'Danf Group Unit',
        descAr: 'وحدة مضافة حديثاً ومفحوصة في ورشة المعرض بالمنصورة.',
        descEn: 'Recently added showroom unit inspected in our Mansoura workshop.',
        category: cat,
        year: o.year || 2021,
        price: o.price || 2000000,
        power: o.power || 400,
        payload: o.payload || 0,
        mileage: o.mileage || 0,
        stock: o.stock ?? 1,
        status: o.status || 'available',
        engine: 'OM 501 LA · 12.0L',
        gearbox: '12 Speed Automatic',
        fuelTank: 400,
        axles: '6×4',
        cabin: 'Megaspace',
        emission: 'Euro 3',
        warranty: 6,
        featuresAr: ['فحص ورشة كامل', 'ملف صيانة موثق'],
        featuresEn: ['Full workshop check', 'Documented history'],
        image: resolvedImages[0] || CATEGORY_IMAGES[cat],
        images: resolvedImages,
        isCustom: true,
      };
    });

  return [...customUnits, ...mergedBase];
}

export const CATEGORIES: Array<{id: CategoryId; nameKey: string; descKey: string; image: string}> = [
  {id: 'rear', nameKey: 'cat.rear', descKey: 'cat.rearDesc', image: CATEGORY_IMAGES.rear},
  {id: 'side', nameKey: 'cat.side', descKey: 'cat.sideDesc', image: CATEGORY_IMAGES.side},
  {id: 'lowbed', nameKey: 'cat.lowbed', descKey: 'cat.lowbedDesc', image: CATEGORY_IMAGES.lowbed},
  {id: 'curtain', nameKey: 'cat.curtain', descKey: 'cat.curtainDesc', image: CATEGORY_IMAGES.curtain},
  {id: 'tractor', nameKey: 'cat.tractor', descKey: 'cat.tractorDesc', image: CATEGORY_IMAGES.tractor},
];

export const BASE_FLEET: TruckUnit[] = [
  {
    id: 'snad-khalfy-2545-2021',
    nameAr: 'سناد خلفي 2545 — موديل 2021',
    nameEn: 'Rear Tipper 2545 — 2021',
    descAr:
      'رأس مرسيدس أكتروس 2545 بمحرك 12 لتر وقدرة 449 حصان، مع مقطورة قلاب خلفي 3 محاور بحمولة 40 طن. خضعت لفحص الورشة الكامل ومناسبة لنقل الرمل والزلط ومواد الردم.',
    descEn:
      'Mercedes Actros 2545 tractor with 12L 449 HP engine paired with a 3-axle 40-ton rear tipping trailer. Fully workshop inspected for sand, gravel, and backfill haulage.',
    category: 'rear',
    year: 2021,
    price: 2450000,
    power: 449,
    payload: 40,
    mileage: 285000,
    badgeKey: 'fleet.badge.popular',
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 6,
    featuresAr: ['صندوق سناد هيدروليكي', 'فرامل Retarder', 'ABS و ASR', 'تكييف أوتوماتيك', 'إطارات جديدة', 'ملف صيانة موثق'],
    featuresEn: ['Hydraulic tipper body', 'Retarder brake', 'ABS & ASR', 'Automatic climate', 'New tyres', 'Service history'],
    image: CATEGORY_IMAGES.rear,
  },
  {
    id: 'snad-khalfy-2645-2022',
    nameAr: 'سناد خلفي 2645 — موديل 2022',
    nameEn: 'Rear Tipper 2645 — 2022',
    descAr:
      'أحدث وحدة في المعرض، رأس أكتروس 2645 بكابينة Megaspace ومقطورة قلاب خلفي بحالة ممتازة. العداد 198,000 كم فقط وجاهزة للتسليم فوراً بعد الفحص.',
    descEn:
      'Newest unit in the yard: Actros 2645 Megaspace cab with rear tipper trailer in top shape. Only 198,000 km with new tyres and ready for immediate delivery.',
    category: 'rear',
    year: 2022,
    price: 3150000,
    power: 449,
    payload: 42,
    mileage: 198000,
    badgeKey: 'fleet.badge.new',
    stock: 2,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'PowerShift · 12 سرعة أوتوماتيك',
    fuelTank: 480,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 6,
    featuresAr: ['صندوق سناد هيدروليكي', 'فرامل Retarder', 'كاميرا خلفية', 'تكييف أوتوماتيك', 'ملف صيانة موثق'],
    featuresEn: ['Hydraulic tipper body', 'Retarder brake', 'Rear camera', 'Automatic climate', 'Service history'],
    image: CATEGORY_IMAGES.rear,
  },
  {
    id: 'snad-khalfy-2545-2019',
    nameAr: 'سناد خلفي 2545 — موديل 2019',
    nameEn: 'Rear Tipper 2545 — 2019',
    descAr:
      'وحدة اقتصادية مناسبة لبداية الشغل أو تكبير الأسطول، بمحرك 449 حصان ومقطورة قلاب خلفي 3 محاور، مع ملف صيانة موثق وإطارات حديثة.',
    descEn:
      'Economical unit ideal for expanding fleets, 449 HP engine with 3-axle rear tipping trailer, documented service history, and recent tyres.',
    category: 'rear',
    year: 2019,
    price: 1950000,
    power: 449,
    payload: 40,
    mileage: 435000,
    badgeKey: 'fleet.badge.value',
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 3,
    featuresAr: ['صندوق سناد هيدروليكي', 'فرامل ABS', 'إطارات جديدة', 'ملف صيانة موثق'],
    featuresEn: ['Hydraulic tipper body', 'ABS brakes', 'New tyres', 'Service history'],
    image: CATEGORY_IMAGES.rear,
  },
  {
    id: 'snad-janby-2640-2020',
    nameAr: 'سناد جانبي 2640 — موديل 2020',
    nameEn: 'Side Tipper 2640 — 2020',
    descAr:
      'رأس أكتروس 2640 بقدرة 394 حصان مع مقطورة تفريغ جانبي 3 محاور بحمولة 42 طن، مناسبة للمواقع الضيقة ومشاريع الطرق.',
    descEn:
      'Actros 2640 (394 HP) paired with a 3-axle 42-ton side dumping trailer built for narrow construction sites and roadworks.',
    category: 'side',
    year: 2020,
    price: 2250000,
    power: 394,
    payload: 42,
    mileage: 320000,
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 6,
    featuresAr: ['تفريغ جانبي هيدروليك', 'ABS و ASR', 'تكييف أوتوماتيك', 'إطارات جديدة'],
    featuresEn: ['Side hydraulic dump', 'ABS & ASR', 'Automatic climate', 'New tyres'],
    image: CATEGORY_IMAGES.side,
  },
  {
    id: 'snad-janby-3mahwar-2018',
    nameAr: 'سناد جانبي 3 محاور — موديل 2018',
    nameEn: '3-Axle Side Tipper — 2018',
    descAr:
      'رأس مرسيدس مع مقطورة تفريغ جانبي حمولة 38 طن. تم تغيير الإطارات وضبط الهيدروليك قبل العرض، خيار اقتصادي ممتاز.',
    descEn:
      'Mercedes tractor with 38-ton side-dumping trailer. Serviced hydraulics and fresh tyres prior to listing.',
    category: 'side',
    year: 2018,
    price: 1480000,
    power: 394,
    payload: 38,
    mileage: 512000,
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 3,
    featuresAr: ['تفريغ جانبي هيدروليك', 'فرامل ABS', 'إطارات حديثة', 'ملف صيانة'],
    featuresEn: ['Side hydraulic dump', 'ABS brakes', 'Recent tyres', 'Service file'],
    image: CATEGORY_IMAGES.side,
  },
  {
    id: 'lowbed-actros-2040-2019',
    nameAr: 'لوبد 4 محاور مع رأس 2040 — موديل 2019',
    nameEn: '4-Axle Lowbed + Actros 2040 — 2019',
    descAr:
      'رأس أكتروس 2040 بقدرة 394 حصان مع مقطورة لوبد 4 محاور بحمولة 55 طن لنقل اللوادر والحفارات والمعدات الثقيلة بين المواقع.',
    descEn:
      'Actros 2040 tractor (394 HP) with 4-axle 55-ton lowbed trailer engineered for transporting excavators, loaders, and heavy plant.',
    category: 'lowbed',
    year: 2019,
    price: 2850000,
    power: 394,
    payload: 55,
    mileage: 365000,
    badgeKey: 'fleet.badge.popular',
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 6,
    featuresAr: ['فرامل Retarder', 'مثبت سرعة', 'ABS و ASR', 'إطارات جديدة', 'ملف صيانة موثق'],
    featuresEn: ['Retarder brake', 'Cruise control', 'ABS & ASR', 'New tyres', 'Service history'],
    image: CATEGORY_IMAGES.lowbed,
  },
  {
    id: 'satayr-actros-1840-2018',
    nameAr: 'مقطورة ستائر مع رأس 1840 — موديل 2018',
    nameEn: 'Curtain Trailer + Actros 1840 — 2018',
    descAr:
      'وحدة نقل بضائع عامة بحمولة 30 طن، مناسبة للخطوط بين المحافظات والمصانع، الجوانب والفرش بحالة سليمة بعد الفحص والتجديد.',
    descEn:
      '30-ton general cargo tautliner unit suited for factory and intercity routes, with refurbished side curtains and decking.',
    category: 'curtain',
    year: 2018,
    price: 1750000,
    power: 394,
    payload: 30,
    mileage: 468000,
    stock: 1,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '4×2',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 3,
    featuresAr: ['فرامل ABS', 'مثبت سرعة', 'إطارات جديدة', 'ملف صيانة موثق'],
    featuresEn: ['ABS brakes', 'Cruise control', 'New tyres', 'Service history'],
    image: CATEGORY_IMAGES.curtain,
  },
  {
    id: 'ras-actros-2040-2020',
    nameAr: 'رأس تريلا أكتروس 2040 — موديل 2020',
    nameEn: 'Tractor Unit Actros 2040 — 2020',
    descAr:
      'وحدة سحب منفصلة بدون مقطورة، بمحرك 394 حصان وكابينة Megaspace، مناسبة لمن لديه مقطورته بالفعل أو لعمل خطوط النقل الثقيل.',
    descEn:
      'Standalone tractor head (394 HP) with Megaspace cabin, ready for operators with existing semi-trailers.',
    category: 'tractor',
    year: 2020,
    price: 1850000,
    power: 394,
    payload: 0,
    mileage: 298000,
    badgeKey: 'fleet.badge.new',
    stock: 2,
    status: 'available',
    engine: 'OM 501 LA · 12.0L · 6 سلندر',
    gearbox: 'EPS · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '6×4',
    cabin: 'Megaspace',
    emission: 'Euro 3',
    warranty: 6,
    featuresAr: ['فرامل Retarder', 'كاميرا خلفية', 'تكييف أوتوماتيك', 'مثبت سرعة'],
    featuresEn: ['Retarder brake', 'Rear camera', 'Automatic climate', 'Cruise control'],
    image: CATEGORY_IMAGES.tractor,
  },
  {
    id: 'ras-man-tgs-2018',
    nameAr: 'رأس تريلا مان TGS 18.440 — موديل 2018',
    nameEn: 'Tractor Unit MAN TGS 18.440 — 2018',
    descAr:
      'محرك مان 10.5 لتر بقدرة 440 حصان وناقل حركة ZF أوتوماتيك، وحدة سحب منفصلة بسعر اقتصادي وملف صيانة موثق.',
    descEn:
      'MAN 10.5L 440 HP engine with ZF automatic transmission—an economical standalone tractor head with full service history.',
    category: 'tractor',
    year: 2018,
    price: 1450000,
    power: 440,
    payload: 0,
    mileage: 540000,
    badgeKey: 'fleet.badge.value',
    stock: 1,
    status: 'available',
    engine: 'MAN D20 · 10.5L · 6 سلندر',
    gearbox: 'ZF · 12 سرعة أوتوماتيك',
    fuelTank: 400,
    axles: '4×2',
    cabin: 'TGX XLX',
    emission: 'Euro 3',
    warranty: 3,
    featuresAr: ['فرامل ABS', 'مثبت سرعة', 'إطارات جديدة', 'ملف صيانة موثق'],
    featuresEn: ['ABS brakes', 'Cruise control', 'New tyres', 'Service history'],
    image: CATEGORY_IMAGES.tractor,
  },
];
