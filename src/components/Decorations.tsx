import type { CSSProperties, ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

const stroke = '#c98b97'

export function Balloon({ size = 60, color = '#f6d6dc', shine = '#fff', ...p }: IconProps & { color?: string; shine?: string }) {
  return (
    <svg viewBox="0 0 60 110" width={size} height={(size * 110) / 60} aria-hidden {...p}>
      <path d="M30 70 C 26 82, 36 90, 29 102" fill="none" stroke="#d6b877" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="30" cy="34" rx="24" ry="30" fill={color} />
      <path d="M26 64 L30 70 L34 64 Z" fill={color} />
      <ellipse cx="21" cy="22" rx="5" ry="9" fill={shine} opacity="0.55" transform="rotate(-20 21 22)" />
    </svg>
  )
}

export function Teddy({ size = 90, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 100 110" width={size} height={(size * 110) / 100} aria-hidden {...p}>
      <g stroke="#b99a76" strokeWidth="1.5">
        <circle cx="25" cy="22" r="12" fill="#e5d2ba" />
        <circle cx="75" cy="22" r="12" fill="#e5d2ba" />
        <circle cx="25" cy="22" r="6" fill="#f6d6dc" stroke="none" />
        <circle cx="75" cy="22" r="6" fill="#f6d6dc" stroke="none" />
        <ellipse cx="50" cy="84" rx="30" ry="24" fill="#e5d2ba" />
        <circle cx="22" cy="78" r="9" fill="#e5d2ba" />
        <circle cx="78" cy="78" r="9" fill="#e5d2ba" />
        <circle cx="34" cy="102" r="10" fill="#e5d2ba" />
        <circle cx="66" cy="102" r="10" fill="#e5d2ba" />
        <circle cx="50" cy="42" r="28" fill="#eadbc6" />
        <ellipse cx="50" cy="52" rx="12" ry="9" fill="#fff9f3" />
      </g>
      <ellipse cx="50" cy="88" rx="14" ry="11" fill="#f8efe4" />
      <circle cx="40" cy="38" r="3" fill="#5b4148" />
      <circle cx="60" cy="38" r="3" fill="#5b4148" />
      <ellipse cx="50" cy="49" rx="4" ry="3" fill="#5b4148" />
      <path d="M46 55 Q50 59 54 55" fill="none" stroke="#5b4148" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="34" cy="48" r="4" fill="#f6d6dc" opacity="0.9" />
      <circle cx="66" cy="48" r="4" fill="#f6d6dc" opacity="0.9" />
      <Bow x={50} y={68} scale={0.6} />
    </svg>
  )
}

function Bow({ x, y, scale = 1, color = '#e8b4bc' }: { x: number; y: number; scale?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0 C -14 -14, -26 -4, -22 6 C -18 14, -6 8, 0 0 Z" fill={color} stroke={stroke} strokeWidth="1.5" />
      <path d="M0 0 C 14 -14, 26 -4, 22 6 C 18 14, 6 8, 0 0 Z" fill={color} stroke={stroke} strokeWidth="1.5" />
      <path d="M-3 3 L -10 18 M3 3 L 10 18" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="0" cy="1" r="4.5" fill={stroke} />
    </g>
  )
}

export function BowIcon({ size = 40, color = '#e8b4bc', ...p }: IconProps & { color?: string }) {
  return (
    <svg viewBox="-30 -20 60 42" width={size} height={(size * 42) / 60} aria-hidden {...p}>
      <Bow x={0} y={0} color={color} />
    </svg>
  )
}

export function Duck({ size = 70, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 100 80" width={size} height={(size * 80) / 100} aria-hidden {...p}>
      <path d="M10 48 C 10 70, 80 76, 88 50 C 92 38, 78 40, 70 44 L 56 46 C 50 30, 30 30, 30 46 Z" fill="#f7e3a1" stroke="#d6b877" strokeWidth="1.5" />
      <circle cx="40" cy="30" r="17" fill="#f7e3a1" stroke="#d6b877" strokeWidth="1.5" />
      <path d="M22 32 C 12 30, 10 38, 22 38 Z" fill="#f0b48a" stroke="#d69a6e" strokeWidth="1.2" />
      <circle cx="36" cy="26" r="2.6" fill="#5b4148" />
      <circle cx="44" cy="34" r="3.5" fill="#f6d6dc" opacity="0.9" />
      <path d="M50 54 C 58 60, 70 58, 74 50" fill="none" stroke="#d6b877" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function Bottle({ size = 46, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 50 110" width={size} height={(size * 110) / 50} aria-hidden {...p}>
      <path d="M19 14 C 19 4, 31 4, 31 14 L 33 22 L 17 22 Z" fill="#f0b48a" opacity="0.65" />
      <rect x="12" y="22" width="26" height="10" rx="3" fill="#e8b4bc" stroke={stroke} strokeWidth="1.4" />
      <rect x="9" y="32" width="32" height="70" rx="12" fill="#fff" stroke="#b5d7ea" strokeWidth="2" />
      <rect x="11" y="62" width="28" height="38" rx="10" fill="#fdeaee" />
      {[44, 54, 64, 74, 84].map((y) => (
        <line key={y} x1="13" x2="20" y1={y} y2={y} stroke="#b5d7ea" strokeWidth="1.5" strokeLinecap="round" />
      ))}
      <path d="M30 80 c -3 -4 -9 -1 -5 4 l 5 4 5 -4 c 4 -5 -2 -8 -5 -4 z" fill="#e8b4bc" />
    </svg>
  )
}

export function Pacifier({ size = 54, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} aria-hidden {...p}>
      <circle cx="40" cy="18" r="12" fill="none" stroke="#d6b877" strokeWidth="4" />
      <path d="M12 38 C 12 28, 68 28, 68 38 C 68 50, 52 52, 40 52 C 28 52, 12 50, 12 38 Z" fill="#cfe6f2" stroke="#8fbfd8" strokeWidth="1.6" />
      <circle cx="40" cy="40" r="7" fill="#fff" stroke="#8fbfd8" strokeWidth="1.4" />
      <path d="M34 52 C 30 70, 50 70, 46 52 Z" fill="#f0e0b8" opacity="0.85" />
    </svg>
  )
}

export function Cloud({ size = 110, ...p }: IconProps) {
  return (
    <svg viewBox="0 0 120 60" width={size} height={size / 2} aria-hidden {...p}>
      <path
        d="M24 52 C 8 52, 6 32, 22 30 C 22 14, 44 8, 52 22 C 60 6, 90 10, 88 30 C 106 28, 112 52, 94 52 Z"
        fill="#ffffff"
        opacity="0.95"
      />
    </svg>
  )
}

export function Star({ size = 22, color = '#e6cf9a', ...p }: IconProps & { color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden {...p}>
      <path d="M12 1.5 L14.8 8.6 L22.5 9.2 L16.6 14.1 L18.5 21.6 L12 17.5 L5.5 21.6 L7.4 14.1 L1.5 9.2 L9.2 8.6 Z" fill={color} />
    </svg>
  )
}

export function Heart({ size = 18, color = '#e8b4bc', ...p }: IconProps & { color?: string }) {
  return (
    <svg viewBox="0 0 24 22" width={size} height={(size * 22) / 24} aria-hidden {...p}>
      <path d="M12 21 C 4 15, 0 11, 0 6.5 C 0 3, 2.8 0.5 6 0.5 C 8.4 0.5 10.6 1.9 12 4 C 13.4 1.9 15.6 0.5 18 0.5 C 21.2 0.5 24 3 24 6.5 C 24 11 20 15 12 21 Z" fill={color} />
    </svg>
  )
}

type Floater = { el: ReactNode; style: CSSProperties; className?: string }

/** Fondo decorativo discreto: se queda en los bordes para no estorbar el juego. */
export function DecorBackground({ density = 'normal' }: { density?: 'normal' | 'light' }) {
  const items: Floater[] = [
    { el: <Cloud size={150} />, style: { top: '4%', left: '-30px' }, className: 'animate-float-slow opacity-80' },
    { el: <Cloud size={120} />, style: { top: '18%', right: '-24px' }, className: 'animate-float opacity-70' },
    { el: <Balloon size={46} color="#f6d6dc" />, style: { top: '9%', right: '7%' }, className: 'animate-float' },
    { el: <Balloon size={36} color="#cfe6f2" />, style: { top: '16%', right: '15%', animationDelay: '-3s' }, className: 'animate-float-slow' },
    { el: <Balloon size={40} color="#f0e0b8" />, style: { top: '55%', left: '2%', animationDelay: '-2s' }, className: 'animate-float' },
    { el: <Star size={16} />, style: { top: '7%', left: '30%' }, className: 'animate-pulse-soft' },
    { el: <Star size={12} color="#cfe6f2" />, style: { top: '32%', left: '8%', animationDelay: '-1s' }, className: 'animate-pulse-soft' },
    { el: <Star size={14} />, style: { bottom: '18%', right: '6%', animationDelay: '-1.6s' }, className: 'animate-pulse-soft' },
    { el: <Heart size={14} />, style: { bottom: '30%', right: '3%' }, className: 'animate-float-slow' },
    { el: <Heart size={12} color="#f6d6dc" />, style: { top: '42%', right: '10%', animationDelay: '-4s' }, className: 'animate-float' },
  ]
  const shown = density === 'light' ? items.filter((_, i) => i % 2 === 0) : items
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {shown.map((it, i) => (
        <div key={i} className={`absolute ${it.className ?? ''}`} style={it.style}>
          {it.el}
        </div>
      ))}
    </div>
  )
}
