export function ZambStoreLogo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-label="ZambStore"
    >
      <defs>
        <linearGradient id="zs-ui-gold" x1="100" y1="36" x2="412" y2="476" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#e2b93b" />
          <stop offset="100%" stopColor="#a17218" />
        </linearGradient>
        <linearGradient id="zs-ui-gold-band" x1="160" y1="108" x2="352" y2="124" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b48622" />
          <stop offset="50%" stopColor="#e2b93b" />
          <stop offset="100%" stopColor="#8c6212" />
        </linearGradient>
        <clipPath id="zs-ui-shield-clip">
          <path d="M92 132 H420 V268 C420 380 256 468 256 468 C256 468 92 380 92 268 Z" />
        </clipPath>
      </defs>
      <path
        d="M168 112 L148 54 L210 88 L256 32 L302 88 L364 54 L344 112 Z"
        fill="url(#zs-ui-gold)"
        stroke="#fef9c3"
        strokeOpacity="0.55"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="166" y="108" width="180" height="14" rx="4" fill="url(#zs-ui-gold-band)" />
      <path
        d="M78 124 H434 V270 C434 390 256 482 256 482 C256 482 78 390 78 270 Z"
        fill="url(#zs-ui-gold)"
      />
      <g clipPath="url(#zs-ui-shield-clip)">
        <rect x="92" y="132" width="164" height="340" fill="#0b0d14" />
        <rect x="256" y="132" width="164" height="340" fill="#172047" />
        <line x1="256" y1="132" x2="256" y2="468" stroke="#e2b93b" strokeOpacity="0.24" strokeWidth="2" />
      </g>
      <path
        d="M156 184 H356 V224 L224 344 H356 V386 H156 V346 L288 226 H156 Z"
        fill="url(#zs-ui-gold)"
        stroke="#fef9c3"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
