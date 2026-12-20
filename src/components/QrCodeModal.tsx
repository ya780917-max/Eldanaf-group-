import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Download, QrCode, X} from 'lucide-react';
import type {Lang} from '../data/i18n';

export const DEFAULT_QR_URL = 'https://eldanaf-group.vercel.app';

export function QrCodePanel({
  lang,
  editable = true,
}: {
  lang: Lang;
  editable?: boolean;
}) {
  const isAr = lang === 'ar';
  const [url, setUrl] = useState(DEFAULT_QR_URL);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = url.trim() || DEFAULT_QR_URL;
    let cancelled = false;
    void QRCode.toDataURL(trimmed, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#14100a',
        light: '#ffffff',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(isAr ? 'تعذر إنشاء كود QR لهذا الرابط.' : 'Could not generate QR code.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url, isAr]);

  return (
    <div className="flex flex-col items-center rounded-xl border border-background-200 bg-background-50 p-5 text-center">
      <div className="mb-3 flex items-center gap-2">
        <QrCode className="h-5 w-5 text-primary-600" />
        <h3 className="text-sm font-bold text-foreground-950">
          {isAr ? 'كود QR لموقع الدنف جروب' : 'Al-Danaf Group Website QR Code'}
        </h3>
      </div>

      {editable && (
        <div className="mb-4 w-full max-w-md text-start">
          <label className="mb-1 block text-[11px] font-semibold text-foreground-600">
            {isAr ? 'الرابط المراد تحويله إلى QR' : 'Target Website URL'}
          </label>
          <input
            type="url"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={DEFAULT_QR_URL}
            className="h-10 w-full rounded-lg border border-background-300 bg-background-50 px-3 text-xs font-medium text-foreground-950"
          />
        </div>
      )}

      {error ? (
        <p className="py-6 text-xs font-semibold text-accent-700">{error}</p>
      ) : qrDataUrl ? (
        <div className="rounded-xl border border-background-200 bg-white p-3 shadow-sm">
          <img
            src={qrDataUrl}
            alt="QR Code"
            className="h-56 w-56 object-contain sm:h-64 sm:w-64"
          />
        </div>
      ) : (
        <div className="flex h-56 w-56 items-center justify-center rounded-xl border border-background-200 bg-background-100 text-xs text-foreground-500">
          {isAr ? 'جاري التجهيز...' : 'Generating...'}
        </div>
      )}

      <p className="mt-3 max-w-full break-all text-xs font-semibold text-foreground-700" dir="ltr">
        {url.trim() || DEFAULT_QR_URL}
      </p>

      {qrDataUrl && (
        <a
          href={qrDataUrl}
          download="eldanafgroup-qr.png"
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-5 text-xs font-bold text-white transition-colors hover:bg-primary-700"
        >
          <Download className="h-4 w-4" />
          <span>{isAr ? 'تحميل صورة QR (PNG)' : 'Download QR Image (PNG)'}</span>
        </a>
      )}
    </div>
  );
}

export function QrCodeModal({
  open,
  onClose,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground-950/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-xl border border-background-300 bg-background-50 p-3 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute end-4 top-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-foreground-500 hover:bg-background-200 hover:text-foreground-950"
        >
          <X className="h-4 w-4" />
        </button>
        <QrCodePanel lang={lang} editable />
      </div>
    </div>
  );
}
