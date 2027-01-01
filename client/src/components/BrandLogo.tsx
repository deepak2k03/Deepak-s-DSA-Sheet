import React, { useState } from 'react';
import bundledLogo from '../assets/logo.png';

export interface BrandLogoProps {
  alt?: string;
  className?: string;
}

/**
 * Renders the CareerQuant DSA Sheet brand mark using the Vite-bundled asset first
 * (hashed under /assets/), falling back to /logo.png and an inline SVG mark if
 * network or proxy caching interferes with external image delivery.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  alt = 'DSA Sheet',
  className = 'h-full w-full object-contain',
}) => {
  const [sourceStage, setSourceStage] = useState<'bundled' | 'public' | 'svg'>('bundled');

  if (sourceStage === 'svg') {
    return (
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={alt}
        className={className}
        fill="none"
      >
        <rect width="100" height="100" rx="18" fill="#191919" />
        <polygon
          points="41,20 62,32 62,68 41,80 20,68 20,32"
          fill="#FFFFFF"
          stroke="#E59518"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <polygon
          points="59,20 82,33 82,67 59,80 36,67 36,33"
          fill="#E59518"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <line
          x1="60"
          y1="56"
          x2="83"
          y2="69"
          stroke="#FFFFFF"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={sourceStage === 'bundled' ? bundledLogo : '/logo.png'}
      alt={alt}
      loading="eager"
      decoding="async"
      onError={() => {
        setSourceStage((prev) => (prev === 'bundled' ? 'public' : 'svg'));
      }}
      className={className}
    />
  );
};
