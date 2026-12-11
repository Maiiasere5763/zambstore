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
        <linearGradient id="zs-ui-bg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#090d1f" />
        </linearGradient>
        <linearGradient id="zs-ui-accent" x1="112" y1="112" x2="400" y2="400" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="zs-ui-spark" x1="330" y1="96" x2="416" y2="182" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#zs-ui-bg)" />
      <rect x="18" y="18" width="476" height="476" rx="110" stroke="#6366f1" strokeOpacity="0.35" strokeWidth="4" />
      <path d="M128 148 H372 L202 332 H384 V384 H128 L298 200 H128 Z" fill="url(#zs-ui-accent)" />
      <path d="M368 104 L408 104 L408 144 L388 124 L350 162 L334 146 L372 108 Z" fill="url(#zs-ui-spark)" />
    </svg>
  );
}
