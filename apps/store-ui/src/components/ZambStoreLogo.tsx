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
        <linearGradient id="zs-ui-gold" x1="120" y1="40" x2="392" y2="470" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#926614" />
        </linearGradient>
        <linearGradient id="zs-ui-gold-dark" x1="256" y1="128" x2="256" y2="462" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b48622" />
          <stop offset="100%" stopColor="#6b4b0d" />
        </linearGradient>
        <clipPath id="zs-ui-shield-clip">
          <path d="M96 132 H416 V266 C416 372 256 462 256 462 C256 462 96 372 96 266 Z" />
        </clipPath>
      </defs>
      <path
        d="M174 114 L156 62 L212 92 L256 38 L300 92 L356 62 L338 114 Z"
        fill="url(#zs-ui-gold)"
        stroke="#fef9c3"
        strokeOpacity="0.5"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="172" y="110" width="168" height="14" rx="4" fill="url(#zs-ui-gold-dark)" />
      <path
        d="M88 126 H424 V268 C424 380 256 472 256 472 C256 472 88 380 88 268 Z"
        fill="url(#zs-ui-gold)"
      />
      <g clipPath="url(#zs-ui-shield-clip)">
        <rect x="96" y="132" width="160" height="340" fill="#0b0d14" />
        <rect x="256" y="132" width="160" height="340" fill="#171f42" />
        <line x1="256" y1="132" x2="256" y2="462" stroke="#d4af37" strokeOpacity="0.28" strokeWidth="2" />
      </g>
      <path
        d="M110 144 H402 V264 C402 358 256 442 256 442 C256 442 110 358 110 264 Z"
        stroke="url(#zs-ui-gold)"
        strokeOpacity="0.45"
        strokeWidth="3"
      />
      <path d="M148 172 L156 184 L148 196 L140 184 Z" fill="#e2e8f0" fillOpacity="0.85" />
      <path d="M364 172 L372 184 L364 196 L356 184 Z" fill="#fef08a" fillOpacity="0.9" />
      <path
        d="M172 198 H340 L214 334 H340 V372 H172 L298 236 H172 Z"
        fill="url(#zs-ui-gold)"
        stroke="#fef9c3"
        strokeOpacity="0.4"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
