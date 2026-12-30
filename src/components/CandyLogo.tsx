interface LogoProps {
  size?: number;
  className?: string;
}

/** Custom geometric Candy currency symbol (faceted wrapped sweet token in warm amber & gold). */
export function CandySymbol({ size = 20, className = '' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left wrapper twist */}
      <path
        d="M8.5 16L2.5 11.2C1.9 10.7 2 9.7 2.8 9.4L7.4 12.1L2.8 22.6C2 22.3 1.9 21.3 2.5 20.8L8.5 16Z"
        fill="#F59E0B"
      />
      <path d="M2.6 10.2L8.4 14.5L8.4 17.5L2.6 21.8L4.3 16L2.6 10.2Z" fill="#D97706" />
      {/* Right wrapper twist */}
      <path d="M29.4 10.2L23.6 14.5L23.6 17.5L29.4 21.8L27.7 16L29.4 10.2Z" fill="#D97706" />
      {/* Center faceted Candy gem */}
      <circle cx="16" cy="16" r="9.2" fill="url(#candyCoreGrad)" />
      <circle cx="16" cy="16" r="9.2" stroke="#92400E" strokeWidth="1.2" strokeOpacity="0.35" />
      {/* Diagonal gloss stripes */}
      <path
        d="M11.6 8.4L19.8 23.2M15.4 7L23 20.6M8.9 11.8L16.3 24.8"
        stroke="#FFFBEB"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
      {/* Top specular highlight */}
      <ellipse cx="13.2" cy="11.8" rx="3" ry="1.4" transform="rotate(-24 13.2 11.8)" fill="#FFFFFF" fillOpacity="0.72" />
      <defs>
        <linearGradient id="candyCoreGrad" x1="8" y1="7" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE066" />
          <stop offset="52%" stopColor="#FF9900" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Framed coin medallion featuring the custom Candy symbol. */
export function CandyCoinBadge({
  size = 44,
  variant = 'dark',
  className = '',
}: LogoProps & { variant?: 'dark' | 'light' | 'amber' }) {
  const bg =
    variant === 'light'
      ? 'bg-white border border-neutral-200 shadow-sm'
      : variant === 'amber'
        ? 'bg-[#FFF3D6] border border-[#F59E0B]/40'
        : 'bg-[#131921] border border-white/15';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-2xl shrink-0 ${bg} ${className}`}
      style={{ width: size, height: size }}
    >
      <CandySymbol size={Math.round(size * 0.68)} />
    </span>
  );
}

/** Crisp H7SKER Market wordmark emblem (inspired by clean dark retail headers). */
export function H7MarketBrandMark({ size = 34, className = '' }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="9" fill="#FF9900" />
      <path d="M11 11.5H16V17.5H24V11.5H29V24.5H24V21.5H16V24.5H11V11.5Z" fill="#131921" />
      <path
        d="M11.5 28.5C16.2 31.8 23.8 31.8 28.5 28.5"
        stroke="#131921"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M26.5 27.6L29.6 28.1L28.6 31.1" fill="#131921" />
    </svg>
  );
}
