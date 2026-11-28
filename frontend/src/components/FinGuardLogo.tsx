import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  light?: boolean;
}

export const FinGuardLogo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showSubtitle = true,
  light = false,
}) => {
  const iconDimensions = {
    sm: 28,
    md: 36,
    lg: 48,
    xl: 64,
  }[size];

  const titleSizes = {
    sm: 'text-base font-bold tracking-tight',
    md: 'text-xl font-bold tracking-tight',
    lg: 'text-2xl font-extrabold tracking-tight',
    xl: 'text-4xl font-extrabold tracking-tight',
  }[size];

  const subtitleSizes = {
    sm: 'text-[9px] tracking-wider',
    md: 'text-[11px] tracking-wider',
    lg: 'text-xs tracking-wider',
    xl: 'text-sm tracking-wide',
  }[size];

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Custom Vector Emblem */}
      <svg
        width={iconDimensions}
        height={iconDimensions}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform hover:scale-105 duration-200"
      >
        <defs>
          <linearGradient id="fg-shield-grad" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e3a8a" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="fg-path-grad" x1="16" y1="18" x2="48" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <filter id="fg-subtle-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0284c7" floodOpacity="0.3" />
          </filter>
        </defs>

        {/* Outer Hex-Shield Perimeter */}
        <path
          d="M32 4L54 14V32C54 45.2 44.6 57.2 32 60C19.4 57.2 10 45.2 10 32V14L32 4Z"
          fill="url(#fg-shield-grad)"
          stroke="#38bdf8"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Inner Stylized 'F' Vector Circuit / Transaction Path */}
        {/* Vertical Spine */}
        <path
          d="M23 18V46"
          stroke="url(#fg-path-grad)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Top Horizontal Bar */}
        <path
          d="M23 18H44"
          stroke="url(#fg-path-grad)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Middle Cross Bar with Flow Arrow */}
        <path
          d="M23 31H38"
          stroke="url(#fg-path-grad)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Forward Directed Hop */}
        <path
          d="M38 31L43 38"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="2 3"
        />

        {/* Interconnected Network Nodes */}
        {/* Node 1: Origin */}
        <circle cx="23" cy="18" r="3" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
        {/* Node 2: Top Edge */}
        <circle cx="44" cy="18" r="3.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
        {/* Node 3: Center Junction */}
        <circle cx="23" cy="31" r="2.5" fill="#ffffff" />
        {/* Node 4: Intermediate Transfer Node */}
        <circle cx="38" cy="31" r="3" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
        {/* Node 5: Destination Target */}
        <circle cx="43" cy="38" r="3.5" fill="#22c55e" stroke="#ffffff" strokeWidth="1.5" />
        {/* Node 6: Base Sentry */}
        <circle cx="23" cy="46" r="3" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />

        {/* Pulse Ring on Destination */}
        <circle cx="43" cy="38" r="6" stroke="#22c55e" strokeWidth="0.75" strokeOpacity="0.6" fill="none" />
      </svg>

      {/* Brand Text */}
      <div className="flex flex-col leading-none">
        <div className={`flex items-baseline gap-1 ${titleSizes}`}>
          <span className={light ? 'text-white' : 'text-slate-900 font-extrabold'}>Fin</span>
          <span className="text-blue-600 font-extrabold">Guard</span>
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-500 mb-0.5 ml-0.5" />
        </div>
        {showSubtitle && (
          <span
            className={`font-medium uppercase tracking-wider ${subtitleSizes} ${
              light ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Financial Intelligence & Investigation
          </span>
        )}
      </div>
    </div>
  );
};
