import { useState } from 'react';

interface EditorialImageProps {
  src?: string;
  secondarySrc?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  aspectClassName?: string;
  hovered?: boolean;
  priority?: boolean;
  focalPoint?: string;
}

function derivePictureVariants(src: string): { avif?: string; webp?: string } {
  if (!src) return {};
  const isLocalUpload = src.startsWith('/uploads/') || src.startsWith('/api/uploads/');
  if (!isLocalUpload) return {};
  if (src.endsWith('.webp')) {
    return {
      avif: src.replace(/\.webp$/i, '.avif'),
      webp: src,
    };
  }
  return {};
}

export function EditorialImage({
  src,
  secondarySrc,
  alt,
  className = '',
  imgClassName = '',
  aspectClassName = 'aspect-[3/4]',
  hovered = false,
  priority = false,
  focalPoint = 'center',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[var(--g-surface)] via-[var(--g-canvas)] to-[var(--g-surface-alt)] flex flex-col items-center justify-center p-6 text-center border border-[var(--g-border)] ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-editorial text-3xl tracking-[0.2em] text-[var(--g-text-muted)]">G</span>
        <span className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[var(--g-text-muted)] max-w-[18ch]">
          {alt}
        </span>
      </div>
    );
  }

  const primaryVariants = derivePictureVariants(src);
  const secondaryVariants = secondarySrc ? derivePictureVariants(secondarySrc) : {};

  return (
    <div className={`relative overflow-hidden bg-[var(--g-surface)] ${aspectClassName} ${className}`}>
      <picture className="block w-full h-full">
        {primaryVariants.avif && <source srcSet={primaryVariants.avif} type="image/avif" />}
        {primaryVariants.webp && <source srcSet={primaryVariants.webp} type="image/webp" />}
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
          style={{ objectPosition: focalPoint || 'center' }}
          className={`w-full h-full object-cover transition-all duration-700 ease-out ${
            secondarySrc && hovered ? 'opacity-0 scale-[1.03]' : 'opacity-100'
          } ${imgClassName}`}
        />
      </picture>
      {secondarySrc && (
        <picture className="block">
          {secondaryVariants.avif && <source srcSet={secondaryVariants.avif} type="image/avif" />}
          {secondaryVariants.webp && <source srcSet={secondaryVariants.webp} type="image/webp" />}
          <img
            src={secondarySrc}
            alt={`${alt} — alternate view`}
            referrerPolicy="no-referrer"
            loading="lazy"
            style={{ objectPosition: focalPoint || 'center' }}
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
              hovered ? 'opacity-100 scale-[1.03]' : 'opacity-0 scale-100'
            } ${imgClassName}`}
          />
        </picture>
      )}
    </div>
  );
}

export function formatUSD(amount: number): string {
  const hasCents = Math.abs(amount % 1) > 0.001;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
