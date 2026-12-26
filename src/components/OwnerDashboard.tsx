import {useEffect, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  AlertTriangle,
  BellRing,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  ImagePlus,
  KeyRound,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type {Lang} from '../data/i18n';
import type {CategoryId, TruckUnit} from '../data/fleet';
import {
  OWNER_EMAIL,
  isAuthorizedOwnerUser,
  logOut as firebaseLogOut,
  signInWithGoogle,
} from '../firebase';
import {
  MAX_MULTI_IMAGE_LENGTH,
  MAX_UNIT_IMAGES,
  addFleetUnitInFirestore,
  clearAllFleetUnitsInFirestore,
  deleteFleetUnitInFirestore,
  deleteInquiryFromFirestore,
  emptyRejectedInquiriesInFirestore,
  fetchInquiriesFromFirestore,
  updateFleetUnitInFirestore,
  updateInquiryStatusInFirestore,
} from '../services/firestoreData';
import type {AuthState} from './OwnerAuthForm';
import {QrCodePanel} from './QrCodeModal';

interface InquiryItem {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  model: string;
  requestType: 'inspection' | 'purchase';
  preferredDate: string;
  message: string;
  status: 'new' | 'confirmed' | 'rejected' | 'contacted' | 'booked' | 'closed';
  createdAt: string;
}

interface OwnerDashboardProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  auth: AuthState;
  fleet: TruckUnit[];
  firebaseUser: User | null;
  firebaseAuthReady: boolean;
  cloudOwnerVerified: boolean;
  onRefreshFleet: () => Promise<void>;
  onCredentialsUpdated: (token: string, ownerPhone: string) => void;
  onLogout: () => void;
}

export function OwnerDashboard({
  open,
  onClose,
  lang,
  auth,
  fleet,
  firebaseUser,
  firebaseAuthReady,
  cloudOwnerVerified,
  onRefreshFleet,
  onCredentialsUpdated,
  onLogout,
}: OwnerDashboardProps) {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'inquiries' | 'trash' | 'fleet' | 'qr' | 'notifications' | 'security'>('inquiries');
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  // New unit state
  const [newNameAr, setNewNameAr] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryId>('rear');
  const [newYear, setNewYear] = useState('2021');
  const [newPrice, setNewPrice] = useState('2300000');
  const [newPower, setNewPower] = useState('449');
  const [newPayload, setNewPayload] = useState('40');
  const [newMileage, setNewMileage] = useState('250000');
  const [newImages, setNewImages] = useState<string[]>([]);
  const [newImageUrlDraft, setNewImageUrlDraft] = useState('');
  const [uploadingNewImage, setUploadingNewImage] = useState(false);
  const [uploadingUnitId, setUploadingUnitId] = useState<string | null>(null);
  const [expandedPhotosUnitId, setExpandedPhotosUnitId] = useState<string | null>(null);
  const [unitUrlDrafts, setUnitUrlDrafts] = useState<Record<string, string>>({});
  const [deletingUnitId, setDeletingUnitId] = useState<string | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Price editing state
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});

  // Mobile push notification state
  const [notifStatus, setNotifStatus] = useState<{
    configured: boolean;
    source: 'env' | 'saved' | 'default' | 'none';
    ephemeral: boolean;
    ntfyConfigured: boolean;
    ntfyMasked: string | null;
    telegramConfigured: boolean;
    telegramChatIdMasked: string | null;
  }>({
    configured: false,
    source: 'none',
    ephemeral: false,
    ntfyConfigured: false,
    ntfyMasked: null,
    telegramConfigured: false,
    telegramChatIdMasked: null,
  });
  const [ntfyTopicInput, setNtfyTopicInput] = useState('');
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [telegramChatIdInput, setTelegramChatIdInput] = useState('');
  const [savingNotif, setSavingNotif] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [notifIsError, setNotifIsError] = useState(false);
  const [copiedTopic, setCopiedTopic] = useState(false);

  // Security update state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPhone, setNewPhone] = useState(auth.ownerPhone || '');
  const [newPassword, setNewPassword] = useState('');
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);
  const [cloudAuthError, setCloudAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !auth.token) return;
    setNewPhone(auth.ownerPhone || '');
    void fetchNotificationSettings();
  }, [open, auth.token]);

  useEffect(() => {
    if (!open || !auth.token || !firebaseAuthReady || !cloudOwnerVerified) {
      if (!cloudOwnerVerified) setInquiries([]);
      return;
    }
    if (tab === 'inquiries' || tab === 'trash') {
      void fetchInquiries();
    }
  }, [open, auth.token, firebaseAuthReady, cloudOwnerVerified, tab]);

  function showFeedback(message: string, isError = false) {
    setFeedbackIsError(isError);
    setFeedback(message);
  }

  function describeWriteError(err: unknown, fallbackAr: string, fallbackEn: string): string {
    const raw = err instanceof Error ? err.message : String(err || '');
    if (raw.includes('Quota exceeded')) {
      return isAr
        ? 'تم استهلاك الحد اليومي المجاني لقاعدة البيانات.'
        : 'Daily database quota exceeded.';
    }
    if (raw.includes('permission-denied') || raw.includes('insufficient permissions')) {
      return isAr
        ? `مرفوض من قاعدة البيانات — تأكد أنك مسجل بحساب المالك (${OWNER_EMAIL}).`
        : `Permission denied — ensure you are signed in as ${OWNER_EMAIL}.`;
    }
    if (raw.includes('offline') || raw.includes('unavailable')) {
      return isAr
        ? 'لا يوجد اتصال مستقر بقاعدة البيانات حالياً — تأكد من الإنترنت وحاول مرة أخرى.'
        : 'Database currently unreachable — check your connection and retry.';
    }
    if (raw.includes('invalid-argument') || raw.includes('exceeds the maximum allowed size')) {
      return isAr
        ? 'حجم البيانات أو الصور كبير جداً — جرب صوراً أقل أو أصغر.'
        : 'Payload or images too large — try fewer or smaller photos.';
    }
    return isAr ? fallbackAr : fallbackEn;
  }

  async function handleCopyDomain(host: string) {
    try {
      await navigator.clipboard.writeText(host);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleConnectGoogleOwner(): Promise<boolean> {
    setConnectingCloud(true);
    setCloudAuthError(null);
    setUnauthorizedHost(null);
    try {
      const cred = await signInWithGoogle();
      if (!isAuthorizedOwnerUser(cred.user)) {
        const signedEmail = cred.user?.email || '';
        const msg = isAr
          ? `الحساب المسجل (${signedEmail}) ليس حساب المالك المصرّح به (${OWNER_EMAIL}). يرجى اختيار حساب جوجل الخاص بالمالك.`
          : `Signed in as ${signedEmail}. Please sign in with the authorized owner email (${OWNER_EMAIL}).`;
        setCloudAuthError(msg);
        showFeedback(msg, true);
        return false;
      }
      showFeedback(
        isAr
          ? 'تم تفعيل الحفظ السحابي الدائم! كل الإضافات والحذف الآن محفوظة نهائياً.'
          : 'Permanent cloud storage connected!',
        false
      );
      return true;
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as {code?: unknown}).code) : '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'eldanaf-group.vercel.app';
        const msg = isAr
          ? `الدومين (${host}) غير مضاف في إعدادات تسجيل الدخول بـ Firebase — أضفه في Authorized domains ليشتغل الإضافة والحذف على Vercel.`
          : `Domain (${host}) is not listed in Firebase Authorized domains.`;
        setUnauthorizedHost(host);
        setCloudAuthError(msg);
        showFeedback(msg, true);
      } else if (code === 'auth/popup-blocked') {
        const msg = isAr
          ? 'المتصفح منع نافذة تسجيل دخول جوجل — اسمح بـ Popups لهذا الموقع ثم أعد المحاولة.'
          : 'Popup blocked by browser. Please allow popups and retry.';
        setCloudAuthError(msg);
        showFeedback(msg, true);
      } else if (code === 'auth/network-request-failed') {
        const msg = isAr
          ? 'تعذر الاتصال بخدمة تسجيل دخول جوجل — تحقق من الإنترنت وحاول مرة أخرى.'
          : 'Network error connecting to Google Sign-In.';
        setCloudAuthError(msg);
        showFeedback(msg, true);
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const msg = isAr
          ? `تعذر ربط حساب جوجل${code ? ` (${code})` : ''}، حاول مرة أخرى.`
          : `Could not sign in with Google${code ? ` (${code})` : ''}.`;
        setCloudAuthError(msg);
        showFeedback(msg, true);
      }
      return false;
    } finally {
      setConnectingCloud(false);
    }
  }

  async function ensureCloudVerified(): Promise<boolean> {
    if (cloudOwnerVerified) return true;
    return handleConnectGoogleOwner();
  }

  async function fetchInquiries() {
    if (!auth.token || !cloudOwnerVerified) return;
    setLoadingInquiries(true);
    try {
      const list = await fetchInquiriesFromFirestore();
      setInquiries(list);
    } catch (err: unknown) {
      showFeedback(
        describeWriteError(
          err,
          'تعذر تحميل طلبات العملاء من قاعدة البيانات — تأكد من الاتصال وحساب المالك.',
          'Could not load customer inquiries.'
        ),
        true
      );
    } finally {
      setLoadingInquiries(false);
    }
  }

  async function fetchNotificationSettings() {
    if (!auth.token) return;
    try {
      const res = await fetch('/api/notifications/settings', {
        cache: 'no-store',
        headers: {Authorization: `Bearer ${auth.token}`},
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      setNotifStatus({
        configured: Boolean(data.configured),
        source: data.source || 'none',
        ephemeral: Boolean(data.ephemeral),
        ntfyConfigured: Boolean(data.ntfyConfigured),
        ntfyMasked: data.ntfyMasked ?? null,
        telegramConfigured: Boolean(data.telegramConfigured),
        telegramChatIdMasked: data.telegramChatIdMasked ?? null,
      });
    } catch {
      // ignore
    }
  }

  function generateRandomNtfyTopic() {
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const topic = `danaf-alerts-${hex}`;
    setNtfyTopicInput(topic);
    setNotifMsg(null);
  }

  async function handleCopyNtfyTopic() {
    if (!ntfyTopicInput.trim()) return;
    try {
      await navigator.clipboard.writeText(ntfyTopicInput.trim());
      setCopiedTopic(true);
      setTimeout(() => setCopiedTopic(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSaveNotifications(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.token) return;
    setSavingNotif(true);
    setNotifMsg(null);
    setNotifIsError(false);
    try {
      const res = await fetch('/api/notifications/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
        body: JSON.stringify({
          ntfyTopic: ntfyTopicInput.trim(),
          telegramBotToken: telegramTokenInput.trim(),
          telegramChatId: telegramChatIdInput.trim(),
        }),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotifIsError(true);
        setNotifMsg(data.error || (isAr ? 'تعذر حفظ إعدادات الإشعارات.' : 'Failed to save notification settings.'));
        return;
      }
      if (typeof data.ntfyTopicCleaned === 'string' && data.ntfyTopicCleaned) {
        setNtfyTopicInput(data.ntfyTopicCleaned);
      }
      setNotifStatus({
        configured: Boolean(data.configured),
        source: data.source || 'saved',
        ephemeral: Boolean(data.ephemeral),
        ntfyConfigured: Boolean(data.ntfyConfigured),
        ntfyMasked: data.ntfyMasked ?? null,
        telegramConfigured: Boolean(data.telegramConfigured),
        telegramChatIdMasked: data.telegramChatIdMasked ?? null,
      });
      setNotifIsError(false);
      setNotifMsg(
        isAr
          ? 'تم حفظ قناة الإشعارات بنجاح! اضغط "إرسال إشعار تجريبي" للتأكد على هاتفك.'
          : 'Notification channel saved. Send a test alert to verify on your phone.'
      );
    } finally {
      setSavingNotif(false);
    }
  }

  async function handleTestNotification() {
    if (!auth.token) return;
    setTestingNotif(true);
    setNotifMsg(null);
    setNotifIsError(false);
    try {
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
        body: JSON.stringify({
          ntfyTopic: ntfyTopicInput.trim(),
          telegramBotToken: telegramTokenInput.trim(),
          telegramChatId: telegramChatIdInput.trim(),
        }),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotifIsError(true);
        setNotifMsg(data.error || (isAr ? 'فشل إرسال الإشعار التجريبي.' : 'Test notification failed.'));
        return;
      }
      if (typeof data.ntfyTopicCleaned === 'string' && data.ntfyTopicCleaned) {
        setNtfyTopicInput(data.ntfyTopicCleaned);
        setNotifStatus((prev) => ({
          ...prev,
          configured: true,
          ntfyConfigured: true,
        }));
      }
      setNotifIsError(false);
      setNotifMsg(
        isAr
          ? 'تم إرسال الإشعار التجريبي الآن إلى ntfy! افتح التطبيق على تليفونك وتأكد من الاشتراك بنفس الكود بالضبط.'
          : 'Test notification sent! Make sure your ntfy app is subscribed to this exact topic.'
      );
    } finally {
      setTestingNotif(false);
    }
  }

  async function updateInquiryStatus(
    id: string,
    status: InquiryItem['status'],
    customFeedback?: string
  ) {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;
    try {
      await updateInquiryStatusInFirestore(id, status);
      setInquiries((prev) => prev.map((inq) => (inq.id === id ? {...inq, status} : inq)));
      if (customFeedback) {
        setFeedback(customFeedback);
      } else if (status === 'confirmed') {
        setFeedback(isAr ? 'تم تأكيد الطلب.' : 'Request confirmed.');
      } else if (status === 'rejected') {
        setFeedback(
          isAr ? 'تم رفض الطلب ونقله إلى سلة المهملات.' : 'Request rejected and moved to trash.'
        );
      }
    } catch {
      setFeedback(isAr ? 'تعذر تحديث حالة الطلب.' : 'Could not update request status.');
    }
  }

  async function deleteInquiryPermanently(id: string) {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;
    try {
      await deleteInquiryFromFirestore(id);
      setInquiries((prev) => prev.filter((inq) => inq.id !== id));
      setFeedback(isAr ? 'تم حذف الطلب نهائياً.' : 'Request permanently deleted.');
    } catch {
      setFeedback(isAr ? 'تعذر حذف الطلب.' : 'Could not delete request.');
    }
  }

  async function handleEmptyTrash() {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;
    const rejectedIds = inquiries.filter((inq) => inq.status === 'rejected').map((inq) => inq.id);
    try {
      await emptyRejectedInquiriesInFirestore(rejectedIds);
      setInquiries((prev) => prev.filter((inq) => inq.status !== 'rejected'));
      setConfirmEmptyTrash(false);
      setFeedback(isAr ? 'تم إفراغ سلة المهملات.' : 'Trash emptied.');
    } catch {
      setFeedback(isAr ? 'تعذر إفراغ سلة المهملات.' : 'Could not empty trash.');
    }
  }

  function isAllowedImageUrl(raw: string): boolean {
    const trimmed = raw.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/src/assets/images/') ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('data:image/')
    );
  }

  async function compressImageElement(img: HTMLImageElement, maxChars: number): Promise<string> {
    const attempts =
      maxChars <= MAX_MULTI_IMAGE_LENGTH
        ? [
            {maxDim: 800, quality: 0.72},
            {maxDim: 680, quality: 0.64},
            {maxDim: 560, quality: 0.55},
            {maxDim: 460, quality: 0.46},
            {maxDim: 380, quality: 0.4},
          ]
        : [
            {maxDim: 960, quality: 0.78},
            {maxDim: 760, quality: 0.7},
            {maxDim: 600, quality: 0.62},
            {maxDim: 480, quality: 0.52},
          ];

    let output = '';
    for (const {maxDim, quality} of attempts) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas_failed');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      output = canvas.toDataURL('image/jpeg', quality);
      if (output.length <= maxChars - 8000) break;
    }
    return output;
  }

  async function compressAndUploadImage(
    file: File,
    maxChars = MAX_MULTI_IMAGE_LENGTH
  ): Promise<string | null> {
    if (!auth.token) return null;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read_failed'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('decode_failed'));
        img.onload = () => {
          compressImageElement(img, maxChars).then(resolve).catch(reject);
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });

    if (dataUrl.length > maxChars) {
      setFeedback(
        isAr
          ? 'حجم إحدى الصور كبير جداً بعد الضغط — اختر صورة أصغر أو الصق رابط صورة.'
          : 'A photo is too large even after compression. Choose a smaller photo or paste a URL.'
      );
      return null;
    }

    return dataUrl;
  }

  async function shrinkDataUrlIfNeeded(src: string): Promise<string | null> {
    if (!src.startsWith('data:image/') || src.length <= MAX_MULTI_IMAGE_LENGTH) {
      return src.length <= MAX_MULTI_IMAGE_LENGTH ? src : null;
    }
    return new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        compressImageElement(img, MAX_MULTI_IMAGE_LENGTH)
          .then((out) => resolve(out.length <= MAX_MULTI_IMAGE_LENGTH ? out : null))
          .catch(() => resolve(null));
      };
      img.src = src;
    });
  }

  function getUnitGallery(unit: TruckUnit): string[] {
    if (unit.images && unit.images.length > 0) return unit.images;
    return unit.image ? [unit.image] : [];
  }

  async function handleNewImageFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_UNIT_IMAGES - newImages.length;
    if (remaining <= 0) {
      setFeedback(
        isAr
          ? `الحد الأقصى ${MAX_UNIT_IMAGES} صور لكل عربية.`
          : `Maximum ${MAX_UNIT_IMAGES} photos per unit.`
      );
      return;
    }

    const batch = files.slice(0, remaining);
    setUploadingNewImage(true);
    setFeedback(null);
    try {
      const processed: string[] = [];
      for (const file of batch) {
        const url = await compressAndUploadImage(file, MAX_MULTI_IMAGE_LENGTH);
        if (url) processed.push(url);
      }
      if (processed.length > 0) {
        setNewImages((prev) => [...prev, ...processed].slice(0, MAX_UNIT_IMAGES));
        setFeedback(
          files.length > remaining
            ? isAr
              ? `تمت إضافة ${processed.length} صور (الحد الأقصى ${MAX_UNIT_IMAGES} صور لكل عربية).`
              : `Added ${processed.length} photos (max ${MAX_UNIT_IMAGES} per unit).`
            : isAr
              ? `تم تجهيز ${processed.length} صورة للحفظ.`
              : `${processed.length} photo(s) ready.`
        );
      }
    } catch {
      setFeedback(isAr ? 'تعذر قراءة ملفات الصور.' : 'Could not process image files.');
    } finally {
      setUploadingNewImage(false);
    }
  }

  function handleAddNewImageUrl() {
    const trimmed = newImageUrlDraft.trim();
    if (!trimmed) return;
    if (newImages.length >= MAX_UNIT_IMAGES) {
      setFeedback(
        isAr
          ? `الحد الأقصى ${MAX_UNIT_IMAGES} صور لكل عربية.`
          : `Maximum ${MAX_UNIT_IMAGES} photos per unit.`
      );
      return;
    }
    if (!isAllowedImageUrl(trimmed) || trimmed.length > MAX_MULTI_IMAGE_LENGTH) {
      setFeedback(
        isAr
          ? 'الصق رابط صورة صحيح يبدأ بـ https://'
          : 'Paste a valid image URL starting with https://'
      );
      return;
    }
    setNewImages((prev) => [...prev, trimmed].slice(0, MAX_UNIT_IMAGES));
    setNewImageUrlDraft('');
    setFeedback(null);
  }

  async function normalizeExistingGallery(unit: TruckUnit): Promise<string[]> {
    const raw = getUnitGallery(unit);
    const out: string[] = [];
    for (const item of raw) {
      const clean = await shrinkDataUrlIfNeeded(item);
      if (clean) out.push(clean);
    }
    return out;
  }

  async function handleExistingUnitImages(unit: TruckUnit, e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const current = getUnitGallery(unit);
    const remaining = MAX_UNIT_IMAGES - current.length;
    if (remaining <= 0) {
      setFeedback(
        isAr
          ? `الحد الأقصى ${MAX_UNIT_IMAGES} صور لكل عربية — احذف صورة لإضافة غيرها.`
          : `Maximum ${MAX_UNIT_IMAGES} photos per unit. Remove one first.`
      );
      return;
    }

    const ok = await ensureCloudVerified();
    if (!ok) return;

    setUploadingUnitId(unit.id);
    setExpandedPhotosUnitId(unit.id);
    setFeedback(null);
    try {
      const baseGallery = await normalizeExistingGallery(unit);
      const batch = files.slice(0, MAX_UNIT_IMAGES - baseGallery.length);
      const added: string[] = [];
      for (const file of batch) {
        const url = await compressAndUploadImage(file, MAX_MULTI_IMAGE_LENGTH);
        if (url) added.push(url);
      }
      if (added.length > 0) {
        const nextImages = [...baseGallery, ...added].slice(0, MAX_UNIT_IMAGES);
        await updateUnitOverride(unit.id, {images: nextImages});
      }
    } catch {
      setFeedback(isAr ? 'تعذر إضافة صور للوحدة.' : 'Could not add unit photos.');
    } finally {
      setUploadingUnitId(null);
    }
  }

  async function handleAddExistingUnitUrl(unit: TruckUnit) {
    const rawUrl = (unitUrlDrafts[unit.id] || '').trim();
    if (!rawUrl) return;
    if (!isAllowedImageUrl(rawUrl) || rawUrl.length > MAX_MULTI_IMAGE_LENGTH) {
      setFeedback(
        isAr
          ? 'الصق رابط صورة صحيح يبدأ بـ https://'
          : 'Paste a valid image URL starting with https://'
      );
      return;
    }
    const ok = await ensureCloudVerified();
    if (!ok) return;
    setUploadingUnitId(unit.id);
    try {
      const baseGallery = await normalizeExistingGallery(unit);
      if (baseGallery.length >= MAX_UNIT_IMAGES) {
        setFeedback(
          isAr
            ? `الحد الأقصى ${MAX_UNIT_IMAGES} صور لكل عربية.`
            : `Maximum ${MAX_UNIT_IMAGES} photos per unit.`
        );
        return;
      }
      await updateUnitOverride(unit.id, {images: [...baseGallery, rawUrl]});
      setUnitUrlDrafts((prev) => ({...prev, [unit.id]: ''}));
    } finally {
      setUploadingUnitId(null);
    }
  }

  async function handleSetExistingMainPhoto(unit: TruckUnit, idx: number) {
    if (idx <= 0) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;
    setUploadingUnitId(unit.id);
    try {
      const baseGallery = await normalizeExistingGallery(unit);
      if (idx >= baseGallery.length) return;
      const chosen = baseGallery[idx];
      const next = [chosen, ...baseGallery.filter((_, i) => i !== idx)];
      await updateUnitOverride(unit.id, {images: next});
    } finally {
      setUploadingUnitId(null);
    }
  }

  async function handleRemoveExistingPhoto(unit: TruckUnit, idx: number) {
    const ok = await ensureCloudVerified();
    if (!ok) return;
    setUploadingUnitId(unit.id);
    try {
      const baseGallery = await normalizeExistingGallery(unit);
      const next = baseGallery.filter((_, i) => i !== idx);
      await updateUnitOverride(unit.id, {images: next});
    } finally {
      setUploadingUnitId(null);
    }
  }

  async function handleDeleteUnit(unit: TruckUnit) {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;

    setDeletingUnitId(unit.id);
    setFeedback(null);
    try {
      await deleteFleetUnitInFirestore(unit.id, unit.isCustom);
      showFeedback(
        isAr
          ? 'تم حذف الوحدة نهائياً من قاعدة البيانات ولن تعود عند تحديث الصفحة.'
          : 'Unit permanently removed from cloud database.',
        false
      );
      await onRefreshFleet();
    } catch (err: unknown) {
      showFeedback(
        describeWriteError(
          err,
          'تعذر حذف الوحدة — تأكد من ربط حساب جوجل المالك.',
          'Could not delete unit.'
        ),
        true
      );
    } finally {
      setDeletingUnitId(null);
    }
  }

  async function updateUnitOverride(
    id: string,
    patch: {
      price?: number;
      status?: 'available' | 'reserved' | 'sold';
      image?: string;
      images?: string[];
      deleted?: boolean;
    }
  ) {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;

    if (patch.deleted) setDeletingUnitId(id);
    try {
      await updateFleetUnitInFirestore(id, patch);
      showFeedback(
        patch.deleted
          ? isAr
            ? 'تم حذف الوحدة نهائياً من قاعدة البيانات ولن تعود عند تحديث الصفحة.'
            : 'Unit permanently removed from cloud database.'
          : isAr
            ? 'تم حفظ تعديل الوحدة نهائياً.'
            : 'Unit saved permanently.',
        false
      );
      await onRefreshFleet();
    } catch (err: unknown) {
      showFeedback(
        describeWriteError(
          err,
          'تعذر حفظ التعديل — تأكد من ربط حساب جوجل المالك.',
          'Could not save update.'
        ),
        true
      );
    } finally {
      if (patch.deleted) setDeletingUnitId(null);
    }
  }

  async function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.token) return;
    if (!newNameAr.trim()) {
      showFeedback(isAr ? 'اكتب اسم الوحدة أولاً قبل الإضافة.' : 'Enter the unit name first.', true);
      return;
    }
    const ok = await ensureCloudVerified();
    if (!ok) return;

    const yearNum = Number(newYear);
    const priceNum = Number(newPrice);
    if (!Number.isFinite(yearNum) || yearNum < 1990 || yearNum > 2035 || !Number.isFinite(priceNum) || priceNum <= 0) {
      showFeedback(
        isAr ? 'تأكد من إدخال سنة الصنع (1990-2035) والسعر بشكل صحيح.' : 'Enter valid year and price.',
        true
      );
      return;
    }

    const pendingUrl = newImageUrlDraft.trim();
    const combinedImages = [...newImages];
    if (
      pendingUrl &&
      combinedImages.length < MAX_UNIT_IMAGES &&
      isAllowedImageUrl(pendingUrl) &&
      pendingUrl.length <= MAX_MULTI_IMAGE_LENGTH
    ) {
      combinedImages.push(pendingUrl);
    }

    setSavingUnit(true);
    setFeedback(null);
    try {
      await addFleetUnitInFirestore({
        nameAr: newNameAr.trim(),
        nameEn: newNameAr.trim(),
        category: newCategory,
        year: yearNum,
        price: priceNum,
        power: Number(newPower) || 0,
        payload: Number(newPayload) || 0,
        mileage: Number(newMileage) || 0,
        images: combinedImages.length > 0 ? combinedImages : undefined,
        stock: 1,
      });
      setNewNameAr('');
      setNewImages([]);
      setNewImageUrlDraft('');
      showFeedback(
        isAr ? 'تمت إضافة الوحدة وحفظها نهائياً في المعرض.' : 'Unit added and saved permanently.',
        false
      );
      await onRefreshFleet();
    } catch (err: unknown) {
      showFeedback(
        describeWriteError(
          err,
          'تعذر إضافة الوحدة — تأكد من ربط حساب جوجل المالك.',
          'Could not add unit.'
        ),
        true
      );
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleClearAllUnits() {
    if (!auth.token) return;
    const ok = await ensureCloudVerified();
    if (!ok) return;

    setFeedback(null);
    try {
      await clearAllFleetUnitsInFirestore(fleet.map((u) => ({id: u.id, isCustom: u.isCustom})));
      setConfirmClearAll(false);
      showFeedback(
        isAr ? 'تم حذف جميع الوحدات الحالية نهائياً ولن تعود مرة أخرى.' : 'All current units permanently cleared.',
        false
      );
      await onRefreshFleet();
    } catch (err: unknown) {
      showFeedback(
        describeWriteError(
          err,
          'تعذر حذف الوحدات — تأكد من ربط حساب جوجل المالك.',
          'Could not clear units.'
        ),
        true
      );
    }
  }

  async function handleChangeCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.token) return;
    setSecurityMsg(null);
    const res = await fetch('/api/auth/change-credentials', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        currentPassword,
        newPhone: newPhone.trim(),
        newPassword: newPassword || undefined,
      }),
    });
    if (res.status === 401) {
      onLogout();
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSecurityMsg(data.error || (isAr ? `تعذر التحديث (${res.status}).` : `Update failed (${res.status}).`));
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    onCredentialsUpdated(data.token, data.ownerPhone);
    setSecurityMsg(isAr ? 'تم تحديث بيانات دخول المالك بنجاح.' : 'Owner credentials updated.');
  }

  if (!open || !auth.authenticated) return null;

  const activeInquiries = inquiries.filter((inq) => inq.status !== 'rejected');
  const trashedInquiries = inquiries.filter((inq) => inq.status === 'rejected');

  const getStatusLabel = (status: InquiryItem['status']) => {
    switch (status) {
      case 'confirmed':
        return isAr ? 'مؤكد' : 'Confirmed';
      case 'rejected':
        return isAr ? 'مرفوض' : 'Rejected';
      case 'contacted':
        return isAr ? 'تم التواصل' : 'Contacted';
      case 'booked':
        return isAr ? 'محجوز للمعاينة' : 'Booked';
      case 'closed':
        return isAr ? 'مغلق' : 'Closed';
      default:
        return isAr ? 'جديد' : 'New';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/75 p-3 backdrop-blur-sm md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-background-300 bg-background-50 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-alabaster-50/15 bg-obsidian-950 px-5 py-4 text-alabaster-50">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold">
                {isAr ? 'لوحة تحكم المالك — الدنف جروب' : 'Owner Control Panel — Danf Group'}
              </h2>
              <p className="font-num text-xs text-alabaster-300" dir="ltr">
                {auth.ownerPhone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-alabaster-50/20 px-3 text-xs font-semibold text-alabaster-100 hover:bg-alabaster-50/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isAr ? 'خروج' : 'Sign Out'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-alabaster-50/20 text-alabaster-100 hover:bg-alabaster-50/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-background-200 bg-background-100 px-5 py-3">
          <button
            type="button"
            onClick={() => setTab('inquiries')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'inquiries'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>
              {isAr ? `طلبات العملاء (${activeInquiries.length})` : `Inquiries (${activeInquiries.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('trash')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'trash'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <Trash2 className="h-4 w-4" />
            <span>
              {isAr ? `سلة المهملات (${trashedInquiries.length})` : `Trash (${trashedInquiries.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('fleet')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'fleet'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <Truck className="h-4 w-4" />
            <span>{isAr ? `إدارة الأسطول (${fleet.length})` : `Fleet (${fleet.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'qr'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>{isAr ? 'كود QR للموقع' : 'Website QR'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'notifications'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <BellRing className="h-4 w-4 text-primary-500" />
            <span>{isAr ? 'إشعارات الموبايل' : 'Phone Alerts'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('security')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'security'
                ? 'bg-foreground-950 text-background-50'
                : 'bg-background-50 text-foreground-700 hover:text-foreground-950'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            <span>{isAr ? 'بيانات دخول المالك' : 'Owner Access'}</span>
          </button>
        </div>

        {/* Sticky always-visible feedback & unauthorized-domain bar (never scrolls out of sight) */}
        {(feedback || unauthorizedHost) && (
          <div className="border-b border-background-200 bg-background-50 px-5 py-2.5">
            {feedback && (
              <div
                role="alert"
                className={`flex items-start justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                  feedbackIsError
                    ? 'border-accent-600/40 bg-accent-50 text-accent-900'
                    : 'border-primary-500/40 bg-primary-50 text-foreground-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  {feedbackIsError ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-700" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                  )}
                  <div className="space-y-2">
                    <p className="leading-5">{feedback}</p>
                    {unauthorizedHost && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyDomain(unauthorizedHost)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-background-300 bg-background-50 px-2.5 text-[11px] font-bold text-foreground-900 hover:border-foreground-950"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>
                            {copiedDomain
                              ? isAr
                                ? 'تم النسخ!'
                                : 'Copied!'
                              : `${isAr ? 'نسخ الدومين' : 'Copy'}: ${unauthorizedHost}`}
                          </span>
                        </button>
                        <a
                          href="https://console.firebase.google.com/project/data-simplicity-kvg3r/authentication/settings"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground-950 px-2.5 text-[11px] font-bold text-background-50 hover:bg-foreground-800"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-primary-400" />
                          <span>{isAr ? 'فتح إعدادات Firebase' : 'Open Firebase Settings'}</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setFeedbackIsError(false);
                  }}
                  aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss'}
                  className="cursor-pointer text-foreground-500 hover:text-foreground-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {(tab === 'inquiries' || tab === 'trash' || tab === 'fleet') && (
            <div className="mb-4">
              {!cloudOwnerVerified ? (
                <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-foreground-900 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <p className="font-bold text-foreground-950">
                        {isAr
                          ? 'ربط حساب جوجل المالك لحفظ الحذف والتعديلات نهائياً'
                          : 'Connect Owner Google Account for Permanent Cloud Sync'}
                      </p>
                      <p className="leading-5 text-foreground-700">
                        {isAr
                          ? `لتثبيت إضافة وحذف العربيات نهائياً على Vercel، اضغط لربط حساب المالك (${OWNER_EMAIL}) مرة واحدة.`
                          : `Sign in once with (${OWNER_EMAIL}) so vehicle additions and deletions persist permanently on Vercel.`}
                      </p>
                      {cloudAuthError && (
                        <p className="font-semibold text-accent-700 dark:text-rose-400">{cloudAuthError}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectGoogleOwner}
                    disabled={connectingCloud}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-foreground-950 px-4 text-xs font-bold text-background-50 transition-colors hover:bg-foreground-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Cloud className="h-4 w-4 text-primary-400" />
                    <span>
                      {connectingCloud
                        ? isAr
                          ? 'جاري الربط...'
                          : 'Connecting...'
                        : isAr
                          ? 'ربط حساب جوجل المالك الآن'
                          : 'Connect Owner Google'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-950 dark:text-emerald-200">
                  <div className="flex items-center gap-2">
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span className="font-semibold">
                      {isAr
                        ? `الحفظ السحابي الدائم مفعّل (${firebaseUser?.email})`
                        : `Permanent Cloud Sync Active (${firebaseUser?.email})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void firebaseLogOut()}
                    className="cursor-pointer font-semibold text-emerald-800 underline hover:text-emerald-950 dark:text-emerald-300 dark:hover:text-emerald-100"
                  >
                    {isAr ? 'تبديل الحساب' : 'Switch Account'}
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'inquiries' && (
            <div className="space-y-3">
              {cloudOwnerVerified && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground-600">
                    {isAr ? `الطلبات الواردة (${activeInquiries.length})` : `Incoming Requests (${activeInquiries.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchInquiries()}
                    disabled={loadingInquiries}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-800 hover:border-foreground-950 disabled:opacity-60"
                  >
                    <RotateCcw className={`h-3.5 w-3.5 ${loadingInquiries ? 'animate-spin' : ''}`} />
                    <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                  </button>
                </div>
              )}
              {!cloudOwnerVerified ? (
                <div className="rounded-xl border border-background-200 bg-background-100 p-8 text-center">
                  <p className="text-sm font-bold text-foreground-800">
                    {isAr ? 'اربط حساب جوجل المالك لعرض الطلبات' : 'Connect Owner Google to view inquiries'}
                  </p>
                  <p className="mt-1 text-xs text-foreground-500">
                    {isAr
                      ? 'اضغط زر "ربط حساب جوجل المالك الآن" بالأعلى لعرض وإدارة جميع طلبات العملاء المحفوظة.'
                      : 'Click "Connect Owner Google" above to view and manage stored inquiries.'}
                  </p>
                </div>
              ) : loadingInquiries ? (
                <p className="py-10 text-center text-sm text-foreground-500">
                  {isAr ? 'جاري تحميل الطلبات...' : 'Loading inquiries...'}
                </p>
              ) : activeInquiries.length === 0 ? (
                <div className="rounded-xl border border-background-200 bg-background-100 p-8 text-center">
                  <p className="text-sm font-bold text-foreground-800">
                    {isAr ? 'لا توجد طلبات واردة حالياً' : 'No active inquiries'}
                  </p>
                  <p className="mt-1 text-xs text-foreground-500">
                    {isAr
                      ? 'أي عميل يملأ نموذج عرض السعر سيظهر طلبه هنا فوراً.'
                      : 'Customer quote and inspection submissions appear here automatically.'}
                  </p>
                </div>
              ) : (
                activeInquiries.map((inq) => {
                  const isConfirmed = inq.status === 'confirmed';
                  return (
                    <div
                      key={inq.id}
                      className="rounded-xl border border-background-200 bg-background-50 p-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-bold text-foreground-950">{inq.name}</div>
                          <span
                            className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                              isConfirmed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-background-200 text-foreground-800'
                            }`}
                          >
                            {getStatusLabel(inq.status)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2 rounded-lg border border-background-200 bg-background-100/70 p-3 text-xs sm:grid-cols-2">
                          <div className="flex items-start gap-2">
                            <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'الشركة / المؤسسة' : 'Company'}
                              </span>
                              <span className="font-semibold text-foreground-900 break-words">
                                {inq.company || (isAr ? 'غير محدد' : 'Not specified')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-600" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'رقم الموبايل' : 'Phone'}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <a
                                  href={`tel:${inq.phone.replace(/[^\d+]/g, '')}`}
                                  className="font-bold text-primary-700 hover:underline tabular-nums"
                                  dir="ltr"
                                >
                                  {inq.phone}
                                </a>
                                {(() => {
                                  const digits = inq.phone.replace(/[^\d]/g, '');
                                  const waDigits =
                                    digits.startsWith('01') && digits.length === 11
                                      ? `20${digits.slice(1)}`
                                      : digits;
                                  return waDigits ? (
                                    <a
                                      href={`https://wa.me/${waDigits}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded bg-emerald-600/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-600/20"
                                    >
                                      <MessageCircle className="h-3 w-3" />
                                      <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                                    </a>
                                  ) : null;
                                })()}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'البريد الإلكتروني' : 'Email'}
                              </span>
                              {inq.email ? (
                                <a
                                  href={`mailto:${inq.email}`}
                                  className="font-semibold text-foreground-900 hover:underline break-all"
                                  dir="ltr"
                                >
                                  {inq.email}
                                </a>
                              ) : (
                                <span className="text-foreground-500">
                                  {isAr ? 'غير محدد' : 'Not specified'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <ClipboardList className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'نوع الطلب' : 'Request Type'}
                              </span>
                              <span className="font-semibold text-foreground-900">
                                {inq.requestType === 'purchase'
                                  ? isAr
                                    ? 'حجز شراء'
                                    : 'Purchase / Reserve'
                                  : isAr
                                    ? 'طلب معاينة وعرض سعر'
                                    : 'Inspection & Quote'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2 sm:col-span-2">
                            <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'الوحدة المطلوبة' : 'Requested Unit'}
                              </span>
                              <span className="font-semibold text-foreground-900 break-words">
                                {inq.model || (isAr ? 'غير محدد' : 'Not specified')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'التاريخ المفضل' : 'Preferred Date'}
                              </span>
                              <span className="font-semibold text-foreground-900 tabular-nums" dir="ltr">
                                {inq.preferredDate || (isAr ? 'غير محدد' : 'Not specified')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-foreground-500">
                                {isAr ? 'وقت إرسال الطلب' : 'Submitted At'}
                              </span>
                              <span className="font-semibold text-foreground-900 tabular-nums">
                                {(() => {
                                  const dt = new Date(inq.createdAt);
                                  if (Number.isNaN(dt.getTime())) return inq.createdAt || '—';
                                  return dt.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  });
                                })()}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-lg border border-background-200 bg-background-50 p-3">
                          <span className="mb-1 block text-[10px] font-semibold text-foreground-500">
                            {isAr ? 'التفاصيل / رسالة العميل' : 'Customer Message / Notes'}
                          </span>
                          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground-800">
                            {inq.message || (isAr ? 'لا توجد ملاحظات إضافية.' : 'No additional notes.')}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-background-200 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateInquiryStatus(inq.id, 'confirmed')}
                            disabled={isConfirmed}
                            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                              isConfirmed
                                ? 'bg-emerald-600 text-white opacity-85 cursor-default'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {isConfirmed ? (isAr ? 'تم التأكيد' : 'Confirmed') : isAr ? 'تأكيد' : 'Confirm'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => updateInquiryStatus(inq.id, 'rejected')}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-accent-600/40 bg-background-50 px-4 text-xs font-bold text-accent-700 transition-colors hover:bg-accent-600/10"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>{isAr ? 'رفض' : 'Reject'}</span>
                          </button>
                        </div>

                        <select
                          value={inq.status}
                          onChange={(e) =>
                            updateInquiryStatus(inq.id, e.target.value as InquiryItem['status'])
                          }
                          aria-label={isAr ? 'حالة الطلب' : 'Inquiry Status'}
                          className="h-9 rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-900"
                        >
                          <option value="new">{isAr ? 'جديد' : 'New'}</option>
                          <option value="confirmed">{isAr ? 'تم التأكيد' : 'Confirmed'}</option>
                          <option value="contacted">{isAr ? 'تم التواصل' : 'Contacted'}</option>
                          <option value="booked">{isAr ? 'محجوز للمعاينة' : 'Booked'}</option>
                          <option value="closed">{isAr ? 'مغلق' : 'Closed'}</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'trash' && (
            <div className="space-y-3">
              {trashedInquiries.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-background-200 bg-background-100 px-4 py-2.5">
                  <span className="text-xs font-bold text-foreground-700">
                    {isAr
                      ? `الطلبات المرفوضة في سلة المهملات (${trashedInquiries.length})`
                      : `Rejected Inquiries (${trashedInquiries.length})`}
                  </span>
                  {!confirmEmptyTrash ? (
                    <button
                      type="button"
                      onClick={() => setConfirmEmptyTrash(true)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-accent-600/30 bg-background-50 px-3 text-xs font-bold text-accent-700 hover:bg-accent-600/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إفراغ سلة المهملات' : 'Empty Trash'}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleEmptyTrash}
                        className="h-8 cursor-pointer rounded-lg bg-accent-600 px-3 text-xs font-bold text-white"
                      >
                        {isAr ? 'تأكيد الإفراغ' : 'Confirm Empty'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmEmptyTrash(false)}
                        className="h-8 cursor-pointer rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-700"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {trashedInquiries.length === 0 ? (
                <div className="rounded-xl border border-background-200 bg-background-100 p-8 text-center">
                  <p className="text-sm font-bold text-foreground-800">
                    {isAr ? 'سلة المهملات فارغة' : 'Trash is empty'}
                  </p>
                  <p className="mt-1 text-xs text-foreground-500">
                    {isAr
                      ? 'أي طلب تقوم برفضه سينتقل إلى هنا تلقائياً ويمكنك استعادته أو حذفه نهائياً.'
                      : 'Rejected requests move here automatically so you can restore or delete them permanently.'}
                  </p>
                </div>
              ) : (
                trashedInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-xl border border-background-200 bg-background-50 p-4 opacity-90"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-foreground-950">{inq.name}</div>
                        <span className="rounded-md bg-accent-600/10 px-2.5 py-0.5 text-[11px] font-bold text-accent-700">
                          {isAr ? 'مرفوض' : 'Rejected'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 rounded-lg border border-background-200 bg-background-100/70 p-3 text-xs sm:grid-cols-2">
                        <div className="flex items-start gap-2">
                          <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'الشركة / المؤسسة' : 'Company'}
                            </span>
                            <span className="font-semibold text-foreground-900 break-words">
                              {inq.company || (isAr ? 'غير محدد' : 'Not specified')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-600" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'رقم الموبايل' : 'Phone'}
                            </span>
                            <a
                              href={`tel:${inq.phone.replace(/[^\d+]/g, '')}`}
                              className="font-bold text-primary-700 hover:underline tabular-nums"
                              dir="ltr"
                            >
                              {inq.phone}
                            </a>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'البريد الإلكتروني' : 'Email'}
                            </span>
                            <span className="font-semibold text-foreground-900 break-all" dir="ltr">
                              {inq.email || (isAr ? 'غير محدد' : 'Not specified')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <ClipboardList className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'نوع الطلب' : 'Request Type'}
                            </span>
                            <span className="font-semibold text-foreground-900">
                              {inq.requestType === 'purchase'
                                ? isAr
                                  ? 'حجز شراء'
                                  : 'Purchase / Reserve'
                                : isAr
                                  ? 'طلب معاينة وعرض سعر'
                                  : 'Inspection & Quote'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2 sm:col-span-2">
                          <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'الوحدة المطلوبة' : 'Requested Unit'}
                            </span>
                            <span className="font-semibold text-foreground-900 break-words">
                              {inq.model || (isAr ? 'غير محدد' : 'Not specified')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'التاريخ المفضل' : 'Preferred Date'}
                            </span>
                            <span className="font-semibold text-foreground-900 tabular-nums" dir="ltr">
                              {inq.preferredDate || (isAr ? 'غير محدد' : 'Not specified')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-500" />
                          <div className="min-w-0">
                            <span className="block text-[10px] font-semibold text-foreground-500">
                              {isAr ? 'وقت إرسال الطلب' : 'Submitted At'}
                            </span>
                            <span className="font-semibold text-foreground-900 tabular-nums">
                              {(() => {
                                const dt = new Date(inq.createdAt);
                                if (Number.isNaN(dt.getTime())) return inq.createdAt || '—';
                                return dt.toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                });
                              })()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border border-background-200 bg-background-50 p-3">
                        <span className="mb-1 block text-[10px] font-semibold text-foreground-500">
                          {isAr ? 'التفاصيل / رسالة العميل' : 'Customer Message / Notes'}
                        </span>
                        <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground-800">
                          {inq.message || (isAr ? 'لا توجد ملاحظات إضافية.' : 'No additional notes.')}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-background-200 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateInquiryStatus(
                            inq.id,
                            'new',
                            isAr ? 'تمت استعادة الطلب إلى قائمة الطلبات.' : 'Request restored to inquiries.'
                          )
                        }
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-foreground-950 px-4 text-xs font-bold text-background-50 hover:bg-foreground-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{isAr ? 'استعادة للطلبات' : 'Restore'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteInquiryPermanently(inq.id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-accent-600/40 bg-background-50 px-4 text-xs font-bold text-accent-700 hover:bg-accent-600/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isAr ? 'حذف نهائي' : 'Delete Forever'}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'fleet' && (
            <div className="space-y-6">
              {/* Quick add unit form */}
              <form
                onSubmit={handleAddUnit}
                className="rounded-xl border border-background-200 bg-background-100 p-4"
              >
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground-950">
                  <Plus className="h-4 w-4 text-primary-600" />
                  <span>{isAr ? 'إضافة وحدة جديدة للمعرض' : 'Add New Showroom Unit'}</span>
                </h3>

                {/* Vehicle Multi-Photo Upload / URL */}
                <div className="mb-4 rounded-xl border border-dashed border-background-300 bg-background-50 p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-foreground-800">
                      {isAr ? 'صور العربية / الوحدة' : 'Vehicle Photos'}
                    </label>
                    <span className="text-[11px] font-bold text-foreground-500 tabular-nums">
                      {newImages.length} / {MAX_UNIT_IMAGES} {isAr ? 'صور' : 'photos'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <label
                      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-foreground-950 px-4 text-xs font-bold text-background-50 transition-colors hover:bg-foreground-800 shrink-0 ${
                        uploadingNewImage || newImages.length >= MAX_UNIT_IMAGES
                          ? 'cursor-not-allowed opacity-60'
                          : 'cursor-pointer'
                      }`}
                    >
                      <ImagePlus className="h-4 w-4 text-primary-400" />
                      <span>
                        {uploadingNewImage
                          ? isAr
                            ? 'جاري تجهيز الصور...'
                            : 'Processing...'
                          : newImages.length >= MAX_UNIT_IMAGES
                            ? isAr
                              ? 'اكتمل الحد الأقصى (6)'
                              : 'Max 6 reached'
                            : isAr
                              ? 'اختر صور من الموبايل (حتى 6)'
                              : 'Choose Photos (up to 6)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/*"
                        multiple
                        onChange={handleNewImageFiles}
                        disabled={uploadingNewImage || newImages.length >= MAX_UNIT_IMAGES}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        inputMode="url"
                        dir="ltr"
                        value={newImageUrlDraft}
                        onChange={(e) => setNewImageUrlDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddNewImageUrl();
                          }
                        }}
                        placeholder={isAr ? 'أو الصق رابط صورة (https://...)' : 'Or paste image URL (https://...)'}
                        className="h-10 flex-1 rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 placeholder:text-foreground-400"
                      />
                      <button
                        type="button"
                        onClick={handleAddNewImageUrl}
                        disabled={!newImageUrlDraft.trim() || newImages.length >= MAX_UNIT_IMAGES}
                        className="h-10 cursor-pointer rounded-lg border border-background-300 bg-background-100 px-3 text-xs font-bold text-foreground-900 hover:border-foreground-950 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                      >
                        {isAr ? 'إضافة' : 'Add'}
                      </button>
                    </div>
                  </div>

                  {newImages.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {newImages.map((imgSrc, idx) => (
                        <div
                          key={`${idx}-${imgSrc.slice(-16)}`}
                          className={`group relative overflow-hidden rounded-lg border-2 ${
                            idx === 0 ? 'border-primary-600' : 'border-background-300'
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={isAr ? `صورة ${idx + 1}` : `Photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="aspect-[4/3] w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-foreground-950/75 px-1.5 py-1 text-[10px] font-bold text-white">
                            {idx === 0 ? (
                              <span className="text-primary-300">{isAr ? 'رئيسية' : 'Main'}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setNewImages((prev) => [prev[idx], ...prev.filter((_, i) => i !== idx)])
                                }
                                title={isAr ? 'تعيين كصورة رئيسية' : 'Set as main photo'}
                                className="inline-flex cursor-pointer items-center gap-0.5 text-white hover:text-primary-300"
                              >
                                <Star className="h-3 w-3" />
                                <span>{isAr ? 'رئيسية' : 'Main'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setNewImages((prev) => prev.filter((_, i) => i !== idx))}
                              aria-label={isAr ? 'حذف الصورة' : 'Remove photo'}
                              className="cursor-pointer text-white/90 hover:text-rose-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'اسم الوحدة' : 'Unit Name'}
                    </label>
                    <input
                      type="text"
                      value={newNameAr}
                      onChange={(e) => setNewNameAr(e.target.value)}
                      placeholder={isAr ? 'مثال: سناد خلفي 2644' : 'Unit title'}
                      required
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'النوع' : 'Category'}
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as CategoryId)}
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950"
                    >
                      <option value="rear">{isAr ? 'سناد خلفي' : 'Rear Tipper'}</option>
                      <option value="side">{isAr ? 'سناد جانبي' : 'Side Tipper'}</option>
                      <option value="lowbed">{isAr ? 'لوبد' : 'Lowbed'}</option>
                      <option value="curtain">{isAr ? 'مقطورة ستائر' : 'Curtain Trailer'}</option>
                      <option value="tractor">{isAr ? 'رأس تريلا' : 'Tractor Unit'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'سنة الصنع' : 'Model Year'}
                    </label>
                    <input
                      type="number"
                      value={newYear}
                      onChange={(e) => setNewYear(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'السعر (ج.م)' : 'Price (EGP)'}
                    </label>
                    <input
                      type="number"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'القدرة (حصان)' : 'Power (HP)'}
                    </label>
                    <input
                      type="number"
                      value={newPower}
                      onChange={(e) => setNewPower(e.target.value)}
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'الحمولة (طن)' : 'Payload (Ton)'}
                    </label>
                    <input
                      type="number"
                      value={newPayload}
                      onChange={(e) => setNewPayload(e.target.value)}
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                      {isAr ? 'العداد (كم)' : 'Mileage (km)'}
                    </label>
                    <input
                      type="number"
                      value={newMileage}
                      onChange={(e) => setNewMileage(e.target.value)}
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingUnit || uploadingNewImage}
                  className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-primary-600 px-5 text-xs font-bold text-white hover:bg-primary-700 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  <span>{savingUnit ? (isAr ? 'جاري الإضافة...' : 'Saving...') : isAr ? 'إضافة للمعرض' : 'Add Unit'}</span>
                </button>
              </form>

              {/* Existing fleet quick editor */}
              <div className="space-y-3">
                {fleet.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-background-200 bg-background-100 px-4 py-2.5">
                    <span className="text-xs font-bold text-foreground-700">
                      {isAr ? `الوحدات المعروضة حالياً (${fleet.length})` : `Listed Units (${fleet.length})`}
                    </span>
                    {!confirmClearAll ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(true)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-accent-600/30 bg-background-50 px-3 text-xs font-bold text-accent-700 hover:bg-accent-600/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isAr ? 'حذف كل العربيات الحالية' : 'Clear All Units'}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleClearAllUnits}
                          className="h-8 cursor-pointer rounded-lg bg-accent-600 px-3 text-xs font-bold text-background-50"
                        >
                          {isAr ? 'تأكيد الحذف' : 'Confirm Clear'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="h-8 cursor-pointer rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-semibold text-foreground-700"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {fleet.map((unit) => {
                  const editedPrice = priceEdits[unit.id] ?? String(unit.price);
                  const gallery = getUnitGallery(unit);
                  const photosOpen = expandedPhotosUnitId === unit.id;
                  const unitUrlDraft = unitUrlDrafts[unit.id] || '';
                  return (
                    <div
                      key={unit.id}
                      className="rounded-xl border border-background-200 bg-background-50 p-3.5"
                    >
                      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                        <div className="flex items-center gap-3">
                          <img
                            src={unit.image}
                            alt={isAr ? unit.nameAr : unit.nameEn}
                            referrerPolicy="no-referrer"
                            className="h-14 w-20 shrink-0 rounded-lg border border-background-200 object-cover"
                          />
                          <div>
                            <p className="text-sm font-bold text-foreground-950">
                              {isAr ? unit.nameAr : unit.nameEn}
                            </p>
                            <p className="text-xs text-foreground-500 tabular-nums">
                              {unit.year} · {unit.mileage.toLocaleString('en-US')} km · {gallery.length}{' '}
                              {isAr ? 'صور' : 'photos'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPhotosUnitId((prev) => (prev === unit.id ? null : unit.id))
                            }
                            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                              photosOpen
                                ? 'border-primary-600 bg-primary-50 text-primary-800'
                                : 'border-background-300 bg-background-100 text-foreground-800 hover:border-foreground-950'
                            }`}
                          >
                            <Camera className="h-3.5 w-3.5 text-primary-600" />
                            <span>
                              {uploadingUnitId === unit.id
                                ? isAr
                                  ? 'جاري الحفظ...'
                                  : 'Saving...'
                                : isAr
                                  ? `الصور (${gallery.length})`
                                  : `Photos (${gallery.length})`}
                            </span>
                          </button>

                          <input
                            type="number"
                            value={editedPrice}
                            onChange={(e) =>
                              setPriceEdits((prev) => ({...prev, [unit.id]: e.target.value}))
                            }
                            className="h-9 w-28 rounded-lg border border-background-300 bg-background-50 px-2.5 text-xs font-semibold text-foreground-950 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateUnitOverride(unit.id, {price: Number(editedPrice) || unit.price})
                            }
                            className="h-9 cursor-pointer rounded-lg bg-foreground-950 px-3 text-xs font-semibold text-background-50 hover:bg-foreground-800"
                          >
                            {isAr ? 'حفظ السعر' : 'Save Price'}
                          </button>
                          <select
                            value={unit.status}
                            onChange={(e) =>
                              updateUnitOverride(unit.id, {
                                status: e.target.value as 'available' | 'reserved' | 'sold',
                              })
                            }
                            className="h-9 rounded-lg border border-background-300 bg-background-50 px-2.5 text-xs font-semibold text-foreground-900"
                          >
                            <option value="available">{isAr ? 'متاح' : 'Available'}</option>
                            <option value="reserved">{isAr ? 'محجوز' : 'Reserved'}</option>
                            <option value="sold">{isAr ? 'تم البيع' : 'Sold'}</option>
                          </select>
                          <button
                            type="button"
                            disabled={deletingUnitId === unit.id}
                            onClick={() => void handleDeleteUnit(unit)}
                            title={isAr ? 'حذف الوحدة نهائياً' : 'Delete unit permanently'}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-background-300 text-accent-700 hover:bg-accent-600/10 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {photosOpen && (
                        <div className="mt-3.5 rounded-xl border border-dashed border-background-300 bg-background-100/70 p-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <label
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-foreground-950 px-3.5 text-xs font-bold text-background-50 hover:bg-foreground-800 shrink-0 ${
                                uploadingUnitId === unit.id || gallery.length >= MAX_UNIT_IMAGES
                                  ? 'cursor-not-allowed opacity-60'
                                  : 'cursor-pointer'
                              }`}
                            >
                              <ImagePlus className="h-3.5 w-3.5 text-primary-400" />
                              <span>
                                {gallery.length >= MAX_UNIT_IMAGES
                                  ? isAr
                                    ? 'اكتمل الحد الأقصى (6)'
                                    : 'Max 6 reached'
                                  : isAr
                                    ? `إضافة صور (${gallery.length}/${MAX_UNIT_IMAGES})`
                                    : `Add Photos (${gallery.length}/${MAX_UNIT_IMAGES})`}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/*"
                                multiple
                                onChange={(e) => handleExistingUnitImages(unit, e)}
                                disabled={uploadingUnitId === unit.id || gallery.length >= MAX_UNIT_IMAGES}
                                className="sr-only"
                              />
                            </label>

                            <div className="flex flex-1 items-center gap-2">
                              <input
                                type="text"
                                inputMode="url"
                                dir="ltr"
                                value={unitUrlDraft}
                                onChange={(e) =>
                                  setUnitUrlDrafts((prev) => ({...prev, [unit.id]: e.target.value}))
                                }
                                placeholder={isAr ? 'أو الصق رابط صورة (https://...)' : 'Or paste URL...'}
                                className="h-9 flex-1 rounded-lg border border-background-300 bg-background-50 px-2.5 text-xs text-foreground-950 placeholder:text-foreground-400"
                              />
                              <button
                                type="button"
                                onClick={() => void handleAddExistingUnitUrl(unit)}
                                disabled={
                                  !unitUrlDraft.trim() ||
                                  uploadingUnitId === unit.id ||
                                  gallery.length >= MAX_UNIT_IMAGES
                                }
                                className="h-9 cursor-pointer rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-bold text-foreground-900 hover:border-foreground-950 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isAr ? 'إضافة' : 'Add'}
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                            {gallery.map((imgSrc, idx) => (
                              <div
                                key={`${unit.id}-img-${idx}-${imgSrc.slice(-12)}`}
                                className={`relative overflow-hidden rounded-lg border-2 ${
                                  idx === 0 ? 'border-primary-600' : 'border-background-300'
                                }`}
                              >
                                <img
                                  src={imgSrc}
                                  alt={`${isAr ? unit.nameAr : unit.nameEn} ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="aspect-[4/3] w-full object-cover"
                                />
                                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-foreground-950/75 px-1.5 py-1 text-[10px] font-bold text-white">
                                  {idx === 0 ? (
                                    <span className="text-primary-300">{isAr ? 'رئيسية' : 'Main'}</span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={uploadingUnitId === unit.id}
                                      onClick={() => void handleSetExistingMainPhoto(unit, idx)}
                                      className="inline-flex cursor-pointer items-center gap-0.5 hover:text-primary-300 disabled:opacity-50"
                                    >
                                      <Star className="h-3 w-3" />
                                      <span>{isAr ? 'رئيسية' : 'Main'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={uploadingUnitId === unit.id}
                                    onClick={() => void handleRemoveExistingPhoto(unit, idx)}
                                    aria-label={isAr ? 'حذف الصورة' : 'Delete photo'}
                                    className="cursor-pointer hover:text-rose-400 disabled:opacity-50"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'qr' && (
            <div className="mx-auto max-w-lg">
              <QrCodePanel lang={lang} editable />
            </div>
          )}

          {tab === 'notifications' && (
            <div className="mx-auto max-w-2xl space-y-5">
              <div className="rounded-xl border border-background-200 bg-background-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-foreground-950">
                      {isAr ? 'تنبيهات فورية على الموبايل عند أي عرض سعر' : 'Instant Phone Quote Alerts'}
                    </h3>
                    <p className="mt-1 text-xs text-foreground-600">
                      {notifStatus.configured
                        ? isAr
                          ? `مفعّل حالياً${notifStatus.source === 'default' ? ' (ثابت ودائم على AI Studio و Vercel)' : ''} (${notifStatus.ntfyConfigured ? `ntfy: ${notifStatus.ntfyMasked}` : ''}${notifStatus.ntfyConfigured && notifStatus.telegramConfigured ? ' · ' : ''}${notifStatus.telegramConfigured ? `Telegram: ${notifStatus.telegramChatIdMasked}` : ''})`
                          : `Active${notifStatus.source === 'default' ? ' (permanent on AI Studio & Vercel)' : ''} (${notifStatus.ntfyConfigured ? `ntfy: ${notifStatus.ntfyMasked}` : ''}${notifStatus.telegramConfigured ? ` Telegram: ${notifStatus.telegramChatIdMasked}` : ''})`
                        : isAr
                          ? 'غير مفعّل بعد — اتبع الخطوات بالأسفل لتستلم إشعاراً على تليفونك فور طلب أي عميل.'
                          : 'Not configured yet — follow the steps below to receive push alerts on your phone.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestNotification}
                    disabled={
                      testingNotif || (!notifStatus.configured && !ntfyTopicInput.trim() && !(telegramTokenInput.trim() && telegramChatIdInput.trim()))
                    }
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-primary-600 px-4 text-xs font-bold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {testingNotif
                        ? isAr
                          ? 'جاري الإرسال...'
                          : 'Sending...'
                        : isAr
                          ? 'إرسال إشعار تجريبي للموبايل'
                          : 'Send Test Push'}
                    </span>
                  </button>
                </div>
              </div>

              {notifStatus.ephemeral && notifStatus.source === 'saved' && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-6 text-foreground-900">
                  <p className="flex items-center gap-2 font-bold text-foreground-950">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      {isAr
                        ? 'ملاحظة مهمة لنسخة Vercel (لماذا لا تصل الإشعارات دائماً؟)'
                        : 'Important Vercel Note'}
                    </span>
                  </p>
                  <p className="mt-1.5 text-foreground-800">
                    {isAr
                      ? 'على Vercel يتم مسح الملفات المؤقتة تلقائياً، لذا الحفظ من هذه الصفحة مؤقت فقط. لتصل إشعارات كل طلب جديد بشكل دائم، أضف المتغير NTFY_TOPIC (و/أو TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID) في Vercel → Settings → Environment Variables ثم اضغط Redeploy.'
                      : 'Vercel wipes temporary files on cold starts. Add NTFY_TOPIC (and/or Telegram variables) in Vercel → Settings → Environment Variables, then Redeploy.'}
                  </p>
                </div>
              )}

              {/* 3-step quick guide */}
              <div className="rounded-xl border border-primary-500/30 bg-primary-50/60 p-4 text-xs text-foreground-800">
                <p className="font-bold text-foreground-950">
                  {isAr ? 'أسرع طريقة مجانية في 30 ثانية (عبر تطبيق ntfy):' : 'Fastest Free Setup (via ntfy app):'}
                </p>
                <ol className="mt-2 list-inside list-decimal space-y-1.5 leading-6">
                  <li>
                    {isAr
                      ? 'حمّل تطبيق "ntfy" المجاني على موبايلك (Google Play أو App Store).'
                      : 'Install the free "ntfy" app on Android or iOS.'}
                  </li>
                  <li>
                    {isAr
                      ? 'اضغط "توليد كود قناة سري" بالأسفل وانسخه، ثم افتح التطبيق واضغط (+) والصق نفس الكود للاشتراك.'
                      : 'Generate & copy a private topic below, then tap (+) inside the ntfy app and subscribe to it.'}
                  </li>
                  <li>
                    {isAr
                      ? 'احفظ الكود هنا — ولو موقعك على Vercel، ضيف نفس الكود في Environment Variables باسم NTFY_TOPIC عشان يفضل شغال بشكل دائم.'
                      : 'Save here — and on Vercel, also add NTFY_TOPIC in Environment Variables for permanent delivery.'}
                  </li>
                </ol>
              </div>

              {notifStatus.source === 'env' ? (
                <div className="rounded-xl border border-background-200 bg-background-50 p-4 text-xs leading-6 text-foreground-700">
                  {isAr
                    ? 'تم ضبط الإشعارات بنجاح عبر متغيرات البيئة في الخادم (Vercel / Secrets). اضغط "إرسال إشعار تجريبي للموبايل" بالأعلى للتأكد من وصول التنبيه.'
                    : 'Notifications are configured securely via server Environment Variables. Click "Send Test Push" above to verify.'}
                </div>
              ) : (
                <form
                  onSubmit={handleSaveNotifications}
                  className="space-y-4 rounded-xl border border-background-200 bg-background-50 p-4"
                >
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-foreground-800">
                        {isAr ? 'كود قناة ntfy السري (NTFY_TOPIC)' : 'ntfy Secret Topic (NTFY_TOPIC)'}
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={generateRandomNtfyTopic}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-background-300 bg-background-100 px-2.5 text-[11px] font-bold text-foreground-900 hover:border-foreground-950"
                        >
                          <Sparkles className="h-3 w-3 text-primary-600" />
                          <span>{isAr ? 'توليد كود سري' : 'Generate Secret Topic'}</span>
                        </button>
                        {ntfyTopicInput.trim() && (
                          <button
                            type="button"
                            onClick={handleCopyNtfyTopic}
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-background-300 bg-background-100 px-2.5 text-[11px] font-bold text-foreground-900 hover:border-foreground-950"
                          >
                            <Copy className="h-3 w-3 text-primary-600" />
                            <span>{copiedTopic ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={ntfyTopicInput}
                      onChange={(e) => setNtfyTopicInput(e.target.value)}
                      placeholder="danaf-alerts-xxxxxxxxxxxx  أو  https://ntfy.sh/..."
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 placeholder:text-foreground-400"
                    />
                    <p className="mt-1 text-[11px] text-foreground-500">
                      {isAr
                        ? 'يمكنك كتابة اسم القناة أو لصق رابطها من تطبيق ntfy (سيتم تنظيفه تلقائياً).'
                        : 'Paste either the topic name or the full ntfy.sh link — it will be cleaned automatically.'}
                    </p>
                  </div>

                  <div className="border-t border-background-200 pt-3">
                    <p className="mb-2 text-xs font-bold text-foreground-800">
                      {isAr ? 'أو ربط بوت تليجرام (اختياري)' : 'Or Telegram Bot (Optional)'}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                          TELEGRAM_BOT_TOKEN
                        </label>
                        <input
                          type="password"
                          dir="ltr"
                          value={telegramTokenInput}
                          onChange={(e) => setTelegramTokenInput(e.target.value)}
                          placeholder="123456789:AAH..."
                          className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 placeholder:text-foreground-400"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
                          TELEGRAM_CHAT_ID
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={telegramChatIdInput}
                          onChange={(e) => setTelegramChatIdInput(e.target.value)}
                          placeholder="123456789"
                          className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs text-foreground-950 placeholder:text-foreground-400"
                        />
                      </div>
                    </div>
                  </div>

                  {notifMsg && (
                    <p className={`text-xs font-semibold ${notifIsError ? 'text-accent-700' : 'text-emerald-700'}`}>
                      {notifMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingNotif}
                    className="h-10 cursor-pointer rounded-lg bg-foreground-950 px-5 text-xs font-bold text-background-50 transition-colors hover:bg-foreground-800 disabled:opacity-60"
                  >
                    {savingNotif
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isAr
                        ? 'حفظ إعدادات الإشعارات'
                        : 'Save Alert Settings'}
                  </button>
                </form>
              )}

              {notifStatus.source === 'env' && notifMsg && (
                <p className={`text-xs font-semibold ${notifIsError ? 'text-accent-700' : 'text-emerald-700'}`}>
                  {notifMsg}
                </p>
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="max-w-lg space-y-4">
              <div className="rounded-xl border border-background-200 bg-background-100 p-4">
                <p className="text-xs font-semibold text-foreground-600">
                  {isAr ? 'طريقة الدخول الحالية' : 'Active Authentication'}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground-950">
                  {isAr ? 'رقم التليفون وكلمة المرور' : 'Phone Number & Password'}
                </p>
              </div>

              {auth.source === 'claimed' && (
                <form
                  onSubmit={handleChangeCredentials}
                  className="space-y-3 rounded-xl border border-background-200 bg-background-50 p-4"
                >
                  <h3 className="text-sm font-bold text-foreground-950">
                    {isAr ? 'تحديث رقم الموبايل أو كلمة المرور' : 'Update Owner Phone or Password'}
                  </h3>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground-700">
                      {isAr ? 'كلمة المرور الحالية' : 'Current Password'}
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground-700">
                      {isAr ? 'رقم الموبايل الجديد' : 'New Phone Number'}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground-700">
                      {isAr ? 'كلمة المرور الجديدة (اتركها فارغة للإبقاء عليها)' : 'New Password (optional)'}
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-sm"
                    />
                  </div>
                  {securityMsg && <p className="text-xs font-semibold text-primary-700">{securityMsg}</p>}
                  <button
                    type="submit"
                    className="h-10 cursor-pointer rounded-lg bg-foreground-950 px-5 text-xs font-bold text-background-50 hover:bg-foreground-800"
                  >
                    {isAr ? 'حفظ التعديلات' : 'Update Credentials'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
