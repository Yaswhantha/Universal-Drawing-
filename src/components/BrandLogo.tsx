import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 26,
  className = '',
  decorative = false,
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      shapeRendering="geometricPrecision"
      data-testid="uds-brand-logo"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Universal Drawing Studio logo'}
      aria-hidden={decorative ? true : undefined}
      className={`shrink-0 block aspect-square select-none ${className}`.trim()}
    >
      <rect width="512" height="512" rx="112" fill="#0F172A" />
      <rect
        x="44"
        y="44"
        width="424"
        height="424"
        rx="84"
        stroke="#1E293B"
        strokeWidth="6"
      />
      <path
        d="M128 340L212 164L296 286L384 148"
        stroke="#38BDF8"
        strokeWidth="24"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="128" cy="340" r="24" fill="#2563EB" stroke="#F8FAFC" strokeWidth="10" />
      <circle cx="212" cy="164" r="24" fill="#2563EB" stroke="#F8FAFC" strokeWidth="10" />
      <circle cx="296" cy="286" r="24" fill="#2563EB" stroke="#F8FAFC" strokeWidth="10" />
      <circle cx="384" cy="148" r="24" fill="#F59E0B" stroke="#F8FAFC" strokeWidth="10" />
      <path d="M140 388H372" stroke="#475569" strokeWidth="14" strokeLinecap="round" />
    </svg>
  );
};
