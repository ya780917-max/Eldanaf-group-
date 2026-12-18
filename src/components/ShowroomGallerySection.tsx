import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  MapPin,
  Navigation,
  Star,
  Truck,
  X,
} from 'lucide-react';
import {CATEGORY_IMAGES, HERO_IMAGE} from '../data/fleet';
import type {Lang} from '../data/i18n';

const FALLBACK_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=ALDANAF%20GROUP%20Mansoura%20Dakahlia%20Egypt';

export interface PhotoAttribution {
  displayName: string;
  uri: string | null;
}

export interface GalleryPhoto {
  id: string;
  widthPx: number;
  heightPx: number;
  googleMapsUri: string | null;
  thumbnailUrl: string;
  fullUrl: string;
  attributions: PhotoAttribution[];
  isFallback?: boolean;
}

export interface GalleryPlace {
  id: string;
  name: string;
  address: string;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsUri: string | null;
  photosUri: string | null;
  directionsUri: string | null;
}

export interface ShowroomGalleryResponse {
  place: GalleryPlace | null;
  photos: GalleryPhoto[];
  quotaExceeded?: boolean;
  errorCode?: string;
}

// Single-flight promise prevents React double-mount from burning extra Places API quota
let cachedGalleryRequest: Promise<ShowroomGalleryResponse> | null = null;

export async function fetchShowroomGalleryOnce(lang: Lang): Promise<ShowroomGalleryResponse> {
  if (!cachedGalleryRequest) {
    cachedGalleryRequest = (async () => {
      const res = await fetch(`/api/showroom-gallery?lang=${lang}`, {cache: 'no-store'});
      const data = (await res.json().catch(() => ({}))) as ShowroomGalleryResponse;

      if (res.status === 429 || data.quotaExceeded || data.errorCode === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        return {place: null, photos: [], quotaExceeded: true};
      }

      if (!res.ok) {
        return {place: null, photos: []};
      }

      return {
        place: data.place ?? null,
        photos: Array.isArray(data.photos) ? data.photos : [],
      };
    })();
  }
  return cachedGalleryRequest;
}

const CURATED_FALLBACK_PHOTOS: GalleryPhoto[] = [
  {
    id: 'fallback-yard-hero',
    widthPx: 1600,
    heightPx: 1000,
    googleMapsUri: FALLBACK_MAPS_URL,
    thumbnailUrl: HERO_IMAGE,
    fullUrl: HERO_IMAGE,
    attributions: [],
    isFallback: true,
  },
  {
    id: 'fallback-rear',
    widthPx: 1200,
    heightPx: 800,
    googleMapsUri: FALLBACK_MAPS_URL,
    thumbnailUrl: CATEGORY_IMAGES.rear,
    fullUrl: CATEGORY_IMAGES.rear,
    attributions: [],
    isFallback: true,
  },
  {
    id: 'fallback-tractor',
    widthPx: 1200,
    heightPx: 800,
    googleMapsUri: FALLBACK_MAPS_URL,
    thumbnailUrl: CATEGORY_IMAGES.tractor,
    fullUrl: CATEGORY_IMAGES.tractor,
    attributions: [],
    isFallback: true,
  },
  {
    id: 'fallback-lowbed',
    widthPx: 1200,
    heightPx: 800,
    googleMapsUri: FALLBACK_MAPS_URL,
    thumbnailUrl: CATEGORY_IMAGES.lowbed,
    fullUrl: CATEGORY_IMAGES.lowbed,
    attributions: [],
    isFallback: true,
  },
  {
    id: 'fallback-side',
    widthPx: 1200,
    heightPx: 800,
    googleMapsUri: FALLBACK_MAPS_URL,
    thumbnailUrl: CATEGORY_IMAGES.side,
    fullUrl: CATEGORY_IMAGES.side,
    attributions: [],
    isFallback: true,
  },
];

function ResilientGalleryImg({
  src,
  fallbackSrc,
  alt,
  className,
  loading,
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [completelyFailed, setCompletelyFailed] = useState(false);

  const effectiveSrc = failedSrc === src ? fallbackSrc : src;

  if (completelyFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-background-100 to-background-200 text-foreground-600 ${className || ''}`}
      >
        <Truck className="h-9 w-9 text-primary-600" />
        <span className="mt-2 px-4 text-center text-xs font-semibold">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => {
        if (effectiveSrc !== fallbackSrc) {
          setFailedSrc(src);
        } else {
          setCompletelyFailed(true);
        }
      }}
      className={className}
    />
  );
}

export function ShowroomGallerySection({lang, t}: {lang: Lang; t: (k: string) => string}) {
  const isAr = lang === 'ar';
  const [loading, setLoading] = useState(true);
  const [place, setPlace] = useState<GalleryPlace | null>(null);
  const [livePhotos, setLivePhotos] = useState<GalleryPhoto[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchShowroomGalleryOnce(lang)
      .then((data) => {
        if (!active) return;
        setPlace(data.place);
        setLivePhotos(data.photos);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lang]);

  const isLiveGoogleMaps = livePhotos.length > 0;
  const photos = isLiveGoogleMaps ? livePhotos : CURATED_FALLBACK_PHOTOS;
  const visiblePhotos = showAll ? photos : photos.slice(0, 5);
  const hiddenCount = Math.max(0, photos.length - 5);

  const primaryMapsLink = place?.photosUri || place?.googleMapsUri || FALLBACK_MAPS_URL;
  const directionsLink = place?.directionsUri || FALLBACK_MAPS_URL;
  const placeName = place?.name || t('brand.name');
  const placeAddress = place?.address || t('quote.address');

  const handleNext = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      return (prev + 1) % photos.length;
    });
  }, [photos.length]);

  const handlePrev = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      return (prev - 1 + photos.length) % photos.length;
    });
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        if (isAr) handlePrev();
        else handleNext();
      } else if (e.key === 'ArrowLeft') {
        if (isAr) handleNext();
        else handlePrev();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, handleNext, handlePrev, isAr]);

  const activePhoto = useMemo(
    () => (lightboxIndex !== null ? photos[lightboxIndex] ?? null : null),
    [lightboxIndex, photos]
  );

  return (
    <section
      id="gallery"
      className="w-full scroll-mt-20 border-b border-background-200 bg-background-50 py-16 md:py-24"
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 md:px-8">
        {/* Section Editorial Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-primary-600">
              <Camera className="h-4 w-4 shrink-0" />
              <span>{t('gallery.eyebrow')}</span>
            </div>
            <h2 className="mt-2 font-heading text-3xl font-bold leading-tight text-foreground-950 [text-wrap:balance] md:text-4xl">
              {t('gallery.title')}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-foreground-600">{t('gallery.desc')}</p>
          </div>

          {/* Action Links to Google Maps */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={primaryMapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-foreground-950 px-5 text-xs font-bold text-background-50 transition-colors hover:bg-primary-600 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span>{t('gallery.openMaps')}</span>
            </a>
            <a
              href={directionsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-background-300 bg-background-50 px-4 text-xs font-semibold text-foreground-800 transition-colors hover:border-foreground-950 whitespace-nowrap shrink-0"
            >
              <Navigation className="h-3.5 w-3.5 text-primary-600 shrink-0" />
              <span>{t('gallery.directions')}</span>
            </a>
          </div>
        </div>

        {/* Architectural Google Maps Verified Place Strip */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-background-200 bg-background-100/75 px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="font-heading text-sm font-bold text-foreground-950">{placeName}</p>
                <p className="text-xs text-foreground-600">{placeAddress}</p>
              </div>
            </div>

            {place?.rating !== null && place?.rating !== undefined && (
              <div className="flex items-center gap-2 border-s border-background-300 ps-4">
                <Star className="h-4 w-4 fill-primary-600 text-primary-600 shrink-0" />
                <span className="font-heading text-sm font-extrabold text-foreground-950 tabular-nums">
                  {place.rating.toFixed(1)}
                </span>
                {place.userRatingCount !== null && (
                  <span className="text-xs text-foreground-500 tabular-nums">
                    ({place.userRatingCount.toLocaleString('en-US')} {t('gallery.reviews')})
                  </span>
                )}
              </div>
            )}
          </div>

          <p className="text-[11px] font-medium text-foreground-500">
            {loading
              ? t('gallery.loading')
              : isLiveGoogleMaps
                ? t('gallery.googleAttribution')
                : t('gallery.fallbackNotice')}
          </p>
        </div>

        {/* Asymmetric 12-Column Luxury Bento Showcase Grid */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            <div className="min-h-[320px] animate-pulse rounded-2xl border border-background-200 bg-background-200/70 lg:col-span-6 lg:row-span-2 lg:min-h-[464px]" />
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="h-[222px] animate-pulse rounded-2xl border border-background-200 bg-background-200/70 lg:col-span-3"
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {visiblePhotos.map((photo, index) => {
              const isHero = index === 0;
              const fallbackImg =
                CURATED_FALLBACK_PHOTOS[index % CURATED_FALLBACK_PHOTOS.length].thumbnailUrl;
              const firstAuthor = photo.attributions[0];
              const frameLabel = `${String(index + 1).padStart(2, '0')} / ${String(
                photos.length
              ).padStart(2, '0')}`;

              return (
                <div
                  key={photo.id}
                  className={`group relative overflow-hidden rounded-2xl border border-background-200 bg-foreground-950 ${
                    isHero
                      ? 'min-h-[320px] md:col-span-2 lg:col-span-6 lg:row-span-2 lg:min-h-[464px]'
                      : 'h-[222px] lg:col-span-3'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`${placeName} — ${frameLabel}`}
                    className="relative block h-full w-full cursor-pointer text-start focus:outline-none"
                  >
                    <ResilientGalleryImg
                      src={photo.thumbnailUrl}
                      fallbackSrc={fallbackImg}
                      alt={`${placeName} — ${index + 1}`}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground-950/75 via-transparent to-transparent opacity-85 transition-opacity duration-300 group-hover:opacity-100" />

                    <span className="pointer-events-none absolute end-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-lg bg-foreground-950/70 text-background-50 opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100">
                      <Maximize2 className="h-4 w-4" />
                    </span>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <span className="block font-heading text-xs font-bold tracking-wider text-primary-300 tabular-nums">
                          {frameLabel}
                        </span>
                        {firstAuthor ? (
                          <p className="mt-0.5 truncate text-[11px] font-medium text-background-200">
                            {t('gallery.photoCredit')}: {firstAuthor.displayName}
                          </p>
                        ) : (
                          <p className="mt-0.5 truncate text-[11px] font-medium text-background-200">
                            {placeName}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Clickable Author Attribution Link per Google Places Photo Terms */}
                  {firstAuthor?.uri && (
                    <a
                      href={firstAuthor.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-3.5 end-3.5 z-10 rounded-md bg-foreground-950/75 px-2.5 py-1 text-[10px] font-semibold text-background-100 underline decoration-primary-400/50 underline-offset-2 backdrop-blur-sm transition-colors hover:bg-primary-600 hover:text-white"
                    >
                      {firstAuthor.displayName}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Expand / Collapse Remaining Google Maps Photos on Demand */}
        {!loading && hiddenCount > 0 && (
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-background-300 bg-background-50 px-6 text-xs font-bold text-foreground-900 transition-colors hover:border-foreground-950 whitespace-nowrap shrink-0"
            >
              <Camera className="h-4 w-4 text-primary-600" />
              <span>
                {showAll
                  ? t('gallery.showLess')
                  : `${t('gallery.morePhotos')} (+${hiddenCount})`}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Luxury Fullscreen Photo Lightbox Modal */}
      {activePhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-foreground-950/95 p-4 text-background-50 backdrop-blur-md md:p-8"
          role="dialog"
          aria-modal="true"
        >
          {/* Top Bar */}
          <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-bold text-white">{placeName}</p>
              <p className="text-xs text-background-300 tabular-nums">
                {String(lightboxIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href={activePhoto.googleMapsUri || primaryMapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-background-50/20 bg-background-50/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-600 whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t('gallery.openMaps')}</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-background-50/20 bg-background-50/10 text-white transition-colors hover:bg-background-50/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Center Stage Photo + Prev / Next */}
          <div className="relative mx-auto my-4 flex w-full max-w-[1200px] flex-1 items-center justify-center overflow-hidden">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous photo"
              className="absolute start-2 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-background-50/20 bg-foreground-950/75 text-white backdrop-blur-sm transition-colors hover:bg-primary-600 md:start-4"
            >
              {isAr ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
            </button>

            <ResilientGalleryImg
              src={activePhoto.fullUrl}
              fallbackSrc={
                CURATED_FALLBACK_PHOTOS[lightboxIndex % CURATED_FALLBACK_PHOTOS.length].fullUrl
              }
              alt={`${placeName} — ${lightboxIndex + 1}`}
              className="max-h-[72vh] w-auto max-w-full rounded-xl border border-background-50/15 object-contain shadow-2xl"
            />

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next photo"
              className="absolute end-2 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-background-50/20 bg-foreground-950/75 text-white backdrop-blur-sm transition-colors hover:bg-primary-600 md:end-4"
            >
              {isAr ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
            </button>
          </div>

          {/* Bottom Attributions & Google Maps Credit */}
          <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t border-background-50/15 pt-4 text-xs text-background-300">
            <div className="flex flex-wrap items-center gap-3">
              {activePhoto.attributions.length > 0 ? (
                <span>
                  {t('gallery.photoCredit')}:{' '}
                  {activePhoto.attributions.map((attr, idx) => (
                    <span key={`${attr.displayName}-${idx}`}>
                      {idx > 0 && ', '}
                      {attr.uri ? (
                        <a
                          href={attr.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-primary-300 underline underline-offset-4 hover:text-white"
                        >
                          {attr.displayName}
                        </a>
                      ) : (
                        <span className="font-semibold text-white">{attr.displayName}</span>
                      )}
                    </span>
                  ))}
                </span>
              ) : (
                <span>{placeAddress}</span>
              )}
            </div>
            <span className="text-[11px] text-background-400">
              {t('gallery.googleAttribution')}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
