import React from 'react';

interface WasteIllustrationProps {
  icon: string;
  className?: string;
}

// Crisp offline-safe inline SVG icons for all 13 categories & seed items
export const WasteIllustration: React.FC<WasteIllustrationProps> = ({
  icon,
  className = 'w-12 h-12',
}) => {
  switch (icon) {
    case 'banana':
    case 'apple':
    case 'tea':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(57, 255, 136, 0.12)" stroke="rgba(57, 255, 136, 0.25)" />
          <path
            d="M44 14C44 14 47 22 42 32C37 42 26 49 16 47C14 46.5 14 44 16 42.5C24 37.5 34 31 38 18C39 14.5 42 13 44 14Z"
            fill="#fbbf24"
            stroke="#39FF88"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M43 13L46 10" stroke="#39FF88" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'food':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(57, 255, 136, 0.12)" stroke="rgba(57, 255, 136, 0.25)" />
          <path
            d="M14 34H50C50 43 42 50 32 50C22 50 14 43 14 34Z"
            fill="#171D26"
            stroke="#39FF88"
            strokeWidth="2"
          />
          <path d="M22 29C22 24 26 21 32 21C38 21 42 24 42 29" fill="rgba(57, 255, 136, 0.35)" stroke="#39FF88" strokeWidth="1.8" />
          <path d="M26 15V18M32 13V17M38 15V18" stroke="#39FF88" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bottle':
    case 'container':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(0, 217, 255, 0.12)" stroke="rgba(0, 217, 255, 0.25)" />
          <rect x="27" y="10" width="10" height="6" rx="1.5" fill="#00D9FF" />
          <path
            d="M27 16L22 24V49C22 51.2 23.8 53 26 53H38C40.2 53 42 51.2 42 49V24L37 16H27Z"
            fill="#171D26"
            stroke="#00D9FF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="23" y="30" width="18" height="10" fill="rgba(0, 217, 255, 0.28)" />
        </svg>
      );
    case 'wrapper':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(0, 217, 255, 0.12)" stroke="rgba(0, 217, 255, 0.25)" />
          <path
            d="M16 18L22 14L28 18H36L42 14L48 18V46L42 50L36 46H28L22 50L16 46V18Z"
            fill="#171D26"
            stroke="#00D9FF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M24 27L40 37M40 27L24 37" stroke="#00D9FF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'paper':
    case 'cup':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(56, 189, 248, 0.12)" stroke="rgba(56, 189, 248, 0.25)" />
          <path d="M20 13H37L46 22V51H20V13Z" fill="#171D26" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" />
          <path d="M37 13V22H46" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" />
          <path d="M25 29H40M25 36H40M25 43H34" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cardboard':
    case 'pizza-box':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(45, 212, 191, 0.12)" stroke="rgba(45, 212, 191, 0.25)" />
          <path d="M13 24L32 14L51 24V42L32 52L13 42V24Z" fill="#171D26" stroke="#2dd4bf" strokeWidth="2" strokeLinejoin="round" />
          <path d="M13 24L32 34L51 24M32 34V52" stroke="#2dd4bf" strokeWidth="2" />
        </svg>
      );
    case 'glass':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(0, 217, 255, 0.12)" stroke="rgba(0, 217, 255, 0.25)" />
          <path d="M22 14H42L38 40L32 45L26 40L22 14Z" fill="#171D26" stroke="#22d3ee" strokeWidth="2" strokeLinejoin="round" />
          <path d="M32 45V52M24 52H40" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'can':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(129, 140, 248, 0.14)" stroke="rgba(129, 140, 248, 0.3)" />
          <rect x="21" y="14" width="22" height="36" rx="4" fill="#171D26" stroke="#818cf8" strokeWidth="2" />
          <path d="M21 21H43M21 43H43" stroke="#818cf8" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="5" fill="rgba(129, 140, 248, 0.45)" />
        </svg>
      );
    case 'cable':
    case 'electronic':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(251, 191, 36, 0.12)" stroke="rgba(251, 191, 36, 0.3)" />
          <rect x="16" y="16" width="12" height="14" rx="2" fill="#171D26" stroke="#fbbf24" strokeWidth="2" />
          <path d="M22 30V38C22 44 27 48 33 48C39 48 44 43 44 37V22" stroke="#fbbf24" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="39" y="14" width="10" height="8" rx="1.5" fill="#fbbf24" />
        </svg>
      );
    case 'battery':
    case 'hazardous':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(251, 113, 133, 0.12)" stroke="rgba(251, 113, 133, 0.3)" />
          <rect x="27" y="11" width="10" height="5" rx="1" fill="#fb7185" />
          <rect x="21" y="16" width="22" height="36" rx="4" fill="#171D26" stroke="#fb7185" strokeWidth="2" />
          <path d="M32 25L28 33H33L29 43" stroke="#fb7185" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'sanitary':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(232, 121, 249, 0.12)" stroke="rgba(232, 121, 249, 0.3)" />
          <rect x="18" y="18" width="28" height="28" rx="8" fill="#171D26" stroke="#e879f9" strokeWidth="2" />
          <path d="M32 25V39M25 32H39" stroke="#e879f9" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'textile':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(167, 139, 250, 0.12)" stroke="rgba(167, 139, 250, 0.3)" />
          <path
            d="M22 15L12 23L17 31L22 28V49H42V28L47 31L52 23L42 15C39 18 35 19 32 19C29 19 25 18 22 15Z"
            fill="#171D26"
            stroke="#a78bfa"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'garden':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(163, 230, 53, 0.12)" stroke="rgba(163, 230, 53, 0.3)" />
          <path
            d="M17 47C17 28 30 16 48 16C48 34 36 47 17 47Z"
            fill="#171D26"
            stroke="#a3e635"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M17 47L42 22" stroke="#a3e635" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'construction':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(251, 146, 60, 0.12)" stroke="rgba(251, 146, 60, 0.3)" />
          <rect x="14" y="28" width="18" height="10" rx="1.5" fill="#171D26" stroke="#fb923c" strokeWidth="2" />
          <rect x="32" y="28" width="18" height="10" rx="1.5" fill="#171D26" stroke="#fb923c" strokeWidth="2" />
          <rect x="23" y="18" width="18" height="10" rx="1.5" fill="#171D26" stroke="#fb923c" strokeWidth="2" />
          <rect x="23" y="38" width="18" height="10" rx="1.5" fill="#171D26" stroke="#fb923c" strokeWidth="2" />
        </svg>
      );
    case 'medical':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="rgba(248, 113, 113, 0.14)" stroke="rgba(248, 113, 113, 0.32)" />
          <rect x="15" y="15" width="34" height="34" rx="8" fill="#171D26" stroke="#f87171" strokeWidth="2" />
          <path d="M32 23V41M23 32H41" stroke="#f87171" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
};
