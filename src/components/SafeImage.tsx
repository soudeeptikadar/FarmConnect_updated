import React, { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}

const resolveImageSource = (src: string, alt: string): string => {
  if (!src.startsWith('https://lh3.googleusercontent.com/aida/')) return src;

  const label = alt.toLowerCase();
  if (label.includes('produce crates')) return '/images/farm-hero.jpg';
  if (label.includes('potato')) return '/images/potatoes.jpg';
  if (label.includes('onion')) return '/images/onions.jpg';
  if (label.includes('wheat')) return '/images/wheat.jpg';
  if (label.includes('rice')) return '/images/farm-hero.jpg';
  if (label.includes('tomato')) return '/images/tomatoes.jpg';
  if (label.includes('mustard')) return '/images/mustard.jpg';
  if (label.includes('maize') || label.includes('corn')) return '/images/corn.jpg';
  if (label.includes('soybean')) return '/images/soybean.jpg';
  if (label.includes('farmer') || label.includes('profile')) return '/images/farmer-profile.jpg';
  return '/images/vegetables.jpg';
};

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackIcon = 'eco',
  loading = 'lazy',
  fetchPriority = 'auto',
}) => {
  const [hasError, setHasError] = useState(false);
  const imageSrc = resolveImageSource(src, alt);

  if (hasError || !imageSrc) {
    return (
      <div
        className={`bg-gradient-to-br from-light-secondary-container via-light-surface-container-low to-light-surface-variant flex flex-col items-center justify-center gap-1.5 text-light-primary select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <MaterialIcon name={fallbackIcon} className="text-[28px] opacity-80" />
        {fallbackLabel && (
          <span className="text-label-sm text-light-on-secondary-container px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={imageSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
    />
  );
};
