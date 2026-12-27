import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';
import { isDirectImageUrl, enhanceImageUrl } from '../utils/imageUtils';
import { useLanguage } from '../contexts/LanguageContext';
import { homeCopy } from '../lib/homeCopy';

interface ListingCarouselProps {
  id: string;
  images?: string[];
  sourceUrl?: string;
  photoCount?: number;
  aspectRatio?: string;
  className?: string;
}

const SWIPE_THRESHOLD = 50;

const PLACEHOLDER_ICONS = [
  // House/Home icon
  'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  // Building icon
  'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  // Key icon
  'M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z',
];

const ListingCarousel: React.FC<ListingCarouselProps> = ({ 
  id, 
  images: customImages,
  sourceUrl,
  photoCount = 0,
  aspectRatio = "aspect-[4/3]",
  className = "" 
}) => {
  const { language } = useLanguage();
  const copy = homeCopy(language);
  const [index, setIndex] = useState(0);
  const [touchDelta, setTouchDelta] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<number>>(new Set());
  const [fallbackImages, setFallbackImages] = useState<Set<number>>(new Set());
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);
  const touchDeltaRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const { images, originalImages } = useMemo(() => {
    if (customImages && customImages.length > 0) {
      const direct = customImages.filter(isDirectImageUrl);
      if (direct.length > 0) {
        return {
          images: direct.map(enhanceImageUrl),
          originalImages: direct,
        };
      }
    }
    return { images: [] as string[], originalImages: [] as string[] };
  }, [id, customImages]);

  const hasImages = images.length > 0;
  // All images definitively failed (both enhanced and original URLs tried and rejected)
  const allImagesFailed = hasImages && failedImages.size >= images.length;

  const next = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!hasImages) return;
    setIndex((prev) => (prev + 1) % images.length);
  };

  const prev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!hasImages) return;
    setIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleTouchStart = useCallback((e: TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isSwiping.current = false;
    setTouchDelta(0);
  }, []);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;
    const dx = x - touchStartX.current;
    const dy = y - touchStartY.current;

    if (!isSwiping.current) {
      const isHorizontal = Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10;
      if (isHorizontal) isSwiping.current = true;
    }
    if (isSwiping.current) {
      e.preventDefault();
      const width = containerRef.current?.offsetWidth ?? 300;
      const maxDrag = width * 0.4;
      const capped = Math.max(-maxDrag, Math.min(maxDrag, dx));
      touchDeltaRef.current = capped;
      setTouchDelta(capped);
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    const delta = touchDeltaRef.current;
    if (isSwiping.current && Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta < 0) {
        setIndex((prev) => (prev + 1) % images.length);
      } else {
        setIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    }
    touchDeltaRef.current = 0;
    setTouchDelta(0);
    isSwiping.current = false;
  }, [images.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);
    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

  const handleImageError = useCallback((imgIndex: number) => {
    // If the enhanced URL failed and it differs from the original, try the original first
    if (!fallbackImages.has(imgIndex) && originalImages[imgIndex] !== images[imgIndex]) {
      setFallbackImages(prev => new Set(prev).add(imgIndex));
    } else {
      setFailedImages(prev => new Set(prev).add(imgIndex));
    }
  }, [fallbackImages, originalImages, images]);

  // Placeholder for when no valid images are available, or when all failed to load
  if (!hasImages || allImagesFailed) {
    const iconPath = PLACEHOLDER_ICONS[Math.abs(id.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % PLACEHOLDER_ICONS.length];

    const handleViewPhotos = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (sourceUrl) {
        window.open(sourceUrl, '_blank', 'noopener');
      }
    };

    return (
      <div
        ref={containerRef}
        className={`relative overflow-hidden bg-brand-50 ${aspectRatio} ${className}`}
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-brand-700">
          <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d={iconPath} />
          </svg>
          {sourceUrl ? (
            <button
              type="button"
              onClick={handleViewPhotos}
              className="relative z-10 flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 text-[13px] font-semibold text-ink transition-colors hover:border-brand-600"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              {photoCount > 0 ? copy.photosOnFacebook(photoCount) : copy.viewOnFacebook}
            </button>
          ) : (
            <span className="text-[13px] font-medium text-ink-soft">{copy.noPhotos}</span>
          )}
        </div>
      </div>
    );
  }

  const trackStyle = {
    transform: `translateX(calc(-${index * 100}% + ${touchDelta}px))`,
    transition: touchDelta !== 0 ? 'none' : 'transform 0.3s ease-out',
  };

  return (
    <div
      ref={containerRef}
      className={`relative group overflow-hidden touch-pan-y ${aspectRatio} ${className}`}
      style={{ touchAction: 'pan-y' }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* Image Slider */}
      <div 
        className="flex w-full h-full select-none"
        style={trackStyle}
      >
        {images.map((src, i) => (
          failedImages.has(i) ? (
            <div
              key={i}
              className="w-full h-full shrink-0 flex items-center justify-center bg-brand-50"
            >
              <svg className="w-10 h-10 text-brand-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          ) : (
            <img
              key={i}
              src={fallbackImages.has(i) ? originalImages[i] : src}
              className="w-full h-full object-cover shrink-0 select-none"
              alt={copy.photoAlt(i + 1)}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => handleImageError(i)}
            />
          )
        ))}
      </div>

      {/* Navigation Controls */}
      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            onDoubleClick={(e) => e.stopPropagation()}
            aria-label={copy.previousPhoto}
            className="absolute start-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink shadow-[0_1px_4px_rgba(13,42,69,0.2)]">
              <ChevronLeftIcon className="h-4 w-4 rtl:rotate-180" />
            </span>
          </button>
          <button
            type="button"
            onClick={next}
            onDoubleClick={(e) => e.stopPropagation()}
            aria-label={copy.nextPhoto}
            className="absolute end-1 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink shadow-[0_1px_4px_rgba(13,42,69,0.2)]">
              <ChevronRightIcon className="h-4 w-4 rtl:rotate-180" />
            </span>
          </button>

          {/* Progress Dots */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10" aria-hidden="true">
            {images.map((_, i) => (
              <div 
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 shadow-sm
                  ${index === i ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}
                `}
              />
            ))}
          </div>
        </>
      )}

      {/* Badge */}
      {images.length > 1 && (
        <div className="pointer-events-none absolute bottom-2.5 end-2.5 z-10 rounded-md bg-white px-1.5 text-xs font-semibold tabular-nums text-ink">
          {copy.photoPosition(index + 1, images.length)}
        </div>
      )}
    </div>
  );
};

export default ListingCarousel;
