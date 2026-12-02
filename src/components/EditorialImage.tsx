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
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#E8E1D7] via-[#F5F2EC] to-[#DCD3C6] flex flex-col items-center justify-center p-6 text-center ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-editorial text-3xl tracking-[0.2em] text-[#34312E]/50">G</span>
        <span className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[#34312E]/60 max-w-[18ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#E8E1D7] ${aspectClassName} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover object-center transition-all duration-700 ease-out ${
          secondarySrc && hovered ? 'opacity-0 scale-[1.03]' : 'opacity-100'
        } ${imgClassName}`}
      />
      {secondarySrc && (
        <img
          src={secondarySrc}
          alt={`${alt} — alternate view`}
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out ${
            hovered ? 'opacity-100 scale-[1.03]' : 'opacity-0 scale-100'
          } ${imgClassName}`}
        />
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
