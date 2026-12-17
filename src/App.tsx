import {useCallback, useEffect, useState} from 'react';
import {X} from 'lucide-react';
import {BASE_FLEET, CATEGORY_IMAGES, type CategoryId, type TruckUnit} from './data/fleet';
import {TRANSLATIONS, type Lang} from './data/i18n';
import {Header} from './components/Header';
import {OwnerAuthForm, type AuthState} from './components/OwnerAuthForm';
import {OwnerDashboard} from './components/OwnerDashboard';
import {QrCodeModal} from './components/QrCodeModal';
import {ShowroomGallerySection} from './components/ShowroomGallerySection';
import {
  CategoriesSection,
  FleetSection,
  FooterSection,
  HeroSection,
  QuoteSection,
  ServicesAndWhySections,
} from './components/StorefrontSections';

interface ServerFleetOverride {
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
  isCustom?: boolean;
  deleted?: boolean;
}

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [preselectedModel, setPreselectedModel] = useState('');
  const [fleet, setFleet] = useState<TruckUnit[]>(BASE_FLEET);

  // Token held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [auth, setAuth] = useState<AuthState>({
    configured: false,
    source: 'none',
    authenticated: false,
    ownerPhone: null,
    token: null,
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const t = useCallback((key: string) => TRANSLATIONS[lang][key] ?? key, [lang]);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const loadFleet = useCallback(async () => {
    try {
      const res = await fetch('/api/fleet-overrides', {cache: 'no-store'});
      if (!res.ok) return;
      const data = await res.json();
      const overrides: ServerFleetOverride[] = Array.isArray(data.overrides) ? data.overrides : [];
      const overrideMap = new Map(overrides.map((o) => [o.id, o]));

      const mergedBase = BASE_FLEET.filter((u) => !overrideMap.get(u.id)?.deleted).map((unit) => {
        const ov = overrideMap.get(unit.id);
        if (!ov) return unit;
        return {
          ...unit,
          price: ov.price ?? unit.price,
          stock: ov.stock ?? unit.stock,
          year: ov.year ?? unit.year,
          mileage: ov.mileage ?? unit.mileage,
          status: ov.status ?? unit.status,
          image: ov.image ?? unit.image,
        };
      });

      const customUnits: TruckUnit[] = overrides
        .filter((o) => o.isCustom && !o.deleted)
        .map((o) => {
          const cat: CategoryId = o.category ?? 'rear';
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
            image: o.image || CATEGORY_IMAGES[cat],
            isCustom: true,
          };
        });

      setFleet([...customUnits, ...mergedBase]);
    } catch {
      // Keep base catalog if offline
    }
  }, []);

  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', {cache: 'no-store'});
      if (!res.ok) return;
      const data = await res.json();
      setAuth((prev) => ({
        ...prev,
        configured: Boolean(data.configured),
        source: data.source || 'none',
      }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
    void loadFleet();
  }, [loadAuthStatus, loadFleet]);

  function handleAuthSuccess(token: string, ownerPhone: string, source: 'env' | 'claimed') {
    setAuth({
      configured: true,
      source,
      authenticated: true,
      ownerPhone,
      token,
    });
    setAuthModalOpen(false);
    setDashboardOpen(true);
  }

  function handleLogout() {
    setAuth((prev) => ({
      ...prev,
      authenticated: false,
      ownerPhone: null,
      token: null,
    }));
    setDashboardOpen(false);
  }

  return (
    <div className="min-h-screen bg-background-50 text-foreground-950">
      {quotaExceeded && (
        <div
          role="alert"
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 9999,
            background: '#FEF3C7',
            color: '#92400E',
            borderBottom: '1px solid #F59E0B',
            padding: '10px 16px',
            font: '500 13px/1.4 system-ui, sans-serif',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span>
            This app&apos;s demo Google Maps API quota is exhausted (100 req/day).{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              style={{textDecoration: 'underline', fontWeight: 600, color: '#78350F'}}
            >
              Learn how to upgrade to your own Google Cloud project
            </a>
          </span>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            style={{background: 'transparent', border: 'none', color: '#92400E', fontSize: 16, cursor: 'pointer'}}
          >
            ✕
          </button>
        </div>
      )}
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        t={t}
        auth={auth}
        onAuthSuccess={handleAuthSuccess}
        onOpenDashboard={() => setDashboardOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <main>
        <HeroSection lang={lang} t={t} />
        <CategoriesSection
          lang={lang}
          t={t}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
        />
        <FleetSection
          lang={lang}
          t={t}
          fleet={fleet}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onRequestQuote={(unitName) => setPreselectedModel(unitName)}
        />
        <ShowroomGallerySection lang={lang} t={t} />
        <ServicesAndWhySections t={t} />
        <QuoteSection lang={lang} t={t} fleet={fleet} preselectedModel={preselectedModel} />
      </main>

      <FooterSection
        t={t}
        authenticated={auth.authenticated}
        onOpenOwnerAuth={() => setAuthModalOpen(true)}
        onOpenDashboard={() => setDashboardOpen(true)}
        onOpenQr={() => setQrModalOpen(true)}
      />

      {/* Desktop / Modal Owner Login */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground-950/70 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-xl border border-background-300 bg-background-50 p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close"
              className="absolute end-4 top-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-foreground-500 hover:bg-background-200 hover:text-foreground-950"
            >
              <X className="h-4 w-4" />
            </button>
            <OwnerAuthForm
              lang={lang}
              auth={auth}
              onAuthSuccess={handleAuthSuccess}
              onOpenDashboard={() => {
                setAuthModalOpen(false);
                setDashboardOpen(true);
              }}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Owner Protected Management Dashboard */}
      <OwnerDashboard
        open={dashboardOpen}
        onClose={() => setDashboardOpen(false)}
        lang={lang}
        auth={auth}
        fleet={fleet}
        onRefreshFleet={loadFleet}
        onCredentialsUpdated={(token, ownerPhone) =>
          setAuth((prev) => ({...prev, token, ownerPhone}))
        }
        onLogout={handleLogout}
      />

      <QrCodeModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} lang={lang} />
    </div>
  );
}
