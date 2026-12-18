import {useState} from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {Lang} from '../data/i18n';

export interface AuthState {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
  authenticated: boolean;
  ownerPhone: string | null;
  token: string | null;
}

interface OwnerAuthFormProps {
  lang: Lang;
  auth: AuthState;
  onAuthSuccess: (token: string, ownerPhone: string, source: 'env' | 'claimed') => void;
  onOpenDashboard: () => void;
  onLogout: () => void;
  compact?: boolean;
}

export function OwnerAuthForm({
  lang,
  auth,
  onAuthSuccess,
  onOpenDashboard,
  onLogout,
  compact = false,
}: OwnerAuthFormProps) {
  const isAr = lang === 'ar';
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (auth.authenticated) {
    return (
      <div className="rounded-xl border border-primary-500/30 bg-primary-50 p-4">
        <div className="flex items-center gap-2.5 text-foreground-950">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white">
            <UserCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-foreground-950">
              {isAr ? 'تم تسجيل دخول المالك' : 'Owner Authenticated'}
            </p>
            <p className="truncate text-xs text-foreground-600 tabular-nums" dir="ltr">
              {auth.ownerPhone}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenDashboard}
            className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-foreground-950 px-3 text-xs font-bold text-background-50 transition-colors hover:bg-foreground-800 whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{isAr ? 'لوحة المالك' : 'Dashboard'}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-700 transition-colors hover:border-accent-600 hover:text-accent-600 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isAr ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>
    );
  }

  const isFirstRun = !auth.configured;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!phone.trim() || !password) {
      setError(isAr ? 'اكتب رقم التليفون وكلمة المرور.' : 'Enter phone number and password.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isFirstRun ? '/api/auth/claim' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone: phone.trim(), password}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ||
            (isAr
              ? `تعذر تسجيل الدخول (${res.status}).`
              : `Authentication failed (${res.status}).`)
        );
        return;
      }
      if (!data.token || !data.ownerPhone) {
        setError(isAr ? 'استجابة غير متوقعة من الخادم.' : 'Unexpected server response.');
        return;
      }

      setPhone('');
      setPassword('');
      onAuthSuccess(data.token, data.ownerPhone, data.source || 'claimed');
    } catch {
      setError(isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={`rounded-xl border border-background-300 bg-background-100/80 ${compact ? 'p-3.5' : 'p-5'}`}
    >
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-foreground-950 text-primary-400">
          <Lock className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-foreground-950">
            {isFirstRun
              ? isAr
                ? 'تفعيل دخول المالك لأول مرة'
                : 'First-Run Owner Setup'
              : isAr
                ? 'تسجيل دخول المالك فقط'
                : 'Owner-Only Login'}
          </h3>
          <p className="text-[11px] leading-4 text-foreground-600">
            {isFirstRun
              ? isAr
                ? 'سجّل رقم تليفونك وكلمة المرور لقفل لوحة التحكم عليك وحدك.'
                : 'Claim your phone number and password to lock admin access.'
              : isAr
                ? 'ادخل برقم التليفون وكلمة المرور للوصول لصفحة التعديل.'
                : 'Sign in with owner phone number and password.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-foreground-700">
            {isAr ? 'رقم التليفون' : 'Phone Number'}
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-400" />
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010XXXXXXXX"
              autoComplete="tel"
              className="h-11 w-full rounded-lg border border-background-300 bg-background-50 pe-3 ps-9 text-sm text-foreground-950 placeholder:text-foreground-400 focus:border-primary-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-foreground-700">
            {isAr ? 'كلمة المرور' : 'Password'}
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-400" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isFirstRun ? (isAr ? '6 أحرف على الأقل' : 'Min 6 characters') : '••••••••'}
              autoComplete={isFirstRun ? 'new-password' : 'current-password'}
              className="h-11 w-full rounded-lg border border-background-300 bg-background-50 pe-10 ps-9 text-sm text-foreground-950 placeholder:text-foreground-400 focus:border-primary-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute end-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-foreground-500 hover:text-foreground-900"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-accent-600/30 bg-accent-600/10 px-3 py-2 text-xs font-semibold text-accent-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-foreground-950 text-sm font-bold text-background-50 transition-colors hover:bg-foreground-800 disabled:opacity-60"
        >
          <Lock className="h-4 w-4 text-primary-400" />
          <span>
            {loading
              ? isAr
                ? 'جاري التحقق...'
                : 'Verifying...'
              : isFirstRun
                ? isAr
                  ? 'حفظ ودخول المالك'
                  : 'Save & Lock Owner Access'
                : isAr
                  ? 'دخول المالك'
                  : 'Sign In as Owner'}
          </span>
        </button>
      </form>
    </div>
  );
}
