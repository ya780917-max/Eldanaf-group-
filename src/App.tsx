import {lazy, Suspense, useCallback, useEffect, useState} from 'react';
import {MotionConfig} from 'motion/react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {X} from 'lucide-react';
import {
  BASE_FLEET,
  SEED_FLEET_OVERRIDES,
  mergeFleetWithOverrides,
  type CategoryId,
  type ServerFleetOverride,
  type TruckUnit,
} from './data/fleet';
import {TRANSLATIONS, type Lang} from './data/i18n';
import {auth as firebaseAuth, isAuthorizedOwnerUser} from './firebase';
import {fetchFleetOverrides} from './services/firestoreData';
import {Header} from './components/Header';
import {DesignControls} from './components/DesignControls';
import {FinancingCalculator, ScrollProgressBar} from './components/InteractiveTools';
import {OwnerAuthForm, type AuthState} from './components/OwnerAuthForm';
import {ShowroomGallerySection} from './components/ShowroomGallerySection';

const OwnerDashboard = lazy(() =>
  import('./components/OwnerDashboard').then((m) => ({default: m.OwnerDashboard}))
);
const QrCodeModal = lazy(() =>
  import('./components/QrCodeModal').then((m) => ({default: m.QrCodeModal}))
);
import {
  CategoriesSection,
  FleetSection,
  FloatingContactDock,
  FooterSection,
  HeroSection,
  QuoteSection,
  ServicesAndWhySections,
} from './components/StorefrontSections';

function mergeOverrideLists(
  seed: ServerFleetOverride[],
  cloud: ServerFleetOverride[]
): ServerFleetOverride[] {
  const byId = new Map<string, ServerFleetOverride>();
  for (const item of seed) {
    byId.set(item.id, item);
  }
  for (const item of cloud) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [preselectedModel, setPreselectedModel] = useState('');
  const [prefilledMessage, setPrefilledMessage] = useState('');
  const [fleet, setFleet] = useState<TruckUnit[]>(() =>
    mergeFleetWithOverrides(BASE_FLEET, SEED_FLEET_OVERRIDES)
  );

  // Token held strictly in React memory (never persisted in localStorage/sessionStorage)
  const [auth, setAuth] = useState<AuthState>({
    configured: false,
    source: 'none',
    authenticated: false,
    ownerPhone: null,
    token: null,
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const t = useCallback((key: string) => TRANSLATIONS[lang][key] ?? key, [lang]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
    });
    return unsubscribe;
  }, []);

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
      const cloudOverrides = await fetchFleetOverrides();
      const mergedOverrides = mergeOverrideLists(SEED_FLEET_OVERRIDES, cloudOverrides);
      setFleet(mergeFleetWithOverrides(BASE_FLEET, mergedOverrides));
    } catch {
      // Fall back cleanly if offline
    }
  }, []);

  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', {cache: 'no-store'});
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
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
    if (auth.token) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${auth.token}`},
      }).catch(() => {});
    }
    setAuth((prev) => ({
      ...prev,
      authenticated: false,
      ownerPhone: null,
      token: null,
    }));
    setDashboardOpen(false);
  }

  const cloudOwnerVerified = isAuthorizedOwnerUser(firebaseUser);

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-background-50 text-foreground-950">
      <ScrollProgressBar />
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
          fleet={fleet}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
        />
        <FleetSection
          lang={lang}
          t={t}
          fleet={fleet}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onRequestQuote={(unitName, note) => {
            setPreselectedModel(unitName);
            if (note) setPrefilledMessage(note);
          }}
        />
        <ShowroomGallerySection lang={lang} t={t} />
        <FinancingCalculator
          lang={lang}
          fleet={fleet}
          onApplyPlanToQuote={(modelLabel, planSummary) => {
            if (modelLabel) setPreselectedModel(modelLabel);
            setPrefilledMessage(planSummary);
          }}
        />
        <ServicesAndWhySections lang={lang} t={t} />
        <QuoteSection
          lang={lang}
          t={t}
          fleet={fleet}
          preselectedModel={preselectedModel}
          prefilledMessage={prefilledMessage}
        />
      </main>

      <FooterSection
        t={t}
        authenticated={auth.authenticated}
        onOpenOwnerAuth={() => setAuthModalOpen(true)}
        onOpenDashboard={() => setDashboardOpen(true)}
        onOpenQr={() => setQrModalOpen(true)}
      />

      <FloatingContactDock lang={lang} t={t} />
      <DesignControls lang={lang} />

      {/* Desktop / Modal Owner Login */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/75 p-4 backdrop-blur-sm">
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

      {/* Owner Protected Management Dashboard (lazy-loaded) */}
      {dashboardOpen && (
        <Suspense fallback={null}>
          <OwnerDashboard
            open={dashboardOpen}
            onClose={() => setDashboardOpen(false)}
            lang={lang}
            auth={auth}
            fleet={fleet}
            firebaseUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            cloudOwnerVerified={cloudOwnerVerified}
            onRefreshFleet={loadFleet}
            onCredentialsUpdated={(token, ownerPhone) =>
              setAuth((prev) => ({...prev, token, ownerPhone}))
            }
            onLogout={handleLogout}
          />
        </Suspense>
      )}

      {qrModalOpen && (
        <Suspense fallback={null}>
          <QrCodeModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} lang={lang} />
        </Suspense>
      )}
    </div>
    </MotionConfig>
  );
}
