// "Classic Christmas" site theme (site_config site_theme = christmas):
// a string of twinkling lights across the top, a red holiday-shipping bar,
// a red hero with falling snow, ornaments, and gift-ribbon product cards.
// Pure markup + CSS animation (see globals.css), so it renders on the server.

import { FREE_SHIPPING_THRESHOLD } from '../lib/shipping'

const BULB_COLORS = ['#ff3b3b', '#ffd23f', '#3ddc84', '#4fc3f7']

export function ChristmasLights() {
  const bulbs = Array.from({ length: 28 }, (_, i) => ({
    color: BULB_COLORS[i % 4],
    delay: [0.2, 0.6, 1, 1.3][(i * 3) % 4],
  }))
  return (
    <div className="relative h-[40px] sm:h-[46px] bg-[#0f2e1d] overflow-hidden" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 46" preserveAspectRatio="none">
        <path
          d="M0 8 Q 20.8 26 41.7 8 T 83.3 8 T 125 8 T 166.7 8 T 208.3 8 T 250 8 T 291.7 8 T 333.3 8 T 375 8 T 416.7 8 T 458.3 8 T 500 8 T 541.7 8 T 583.3 8 T 625 8 T 666.7 8 T 708.3 8 T 750 8 T 791.7 8 T 833.3 8 T 875 8 T 916.7 8 T 958.3 8 T 1000 8"
          fill="none" stroke="#3a2a1a" strokeWidth="2" vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative flex justify-around px-2">
        {bulbs.map((b, i) => (
          <div key={i} className={`flex-col items-center mt-[12px] sm:mt-[14px] ${i % 2 ? 'hidden sm:flex' : 'flex'}`}>
            <div className="w-[6px] h-[5px] bg-[#6b5a3a] rounded-[1px]" />
            <div
              className="xmas-bulb w-[11px] h-[17px]"
              style={{ background: b.color, boxShadow: `0 0 10px 3px ${b.color}`, animationDelay: `${b.delay}s`, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%' }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ChristmasShippingBar() {
  return (
    <div className="bg-[#b3121f] text-white text-center px-4 py-2 sm:py-2.5 text-[12px] sm:text-sm font-semibold tracking-wide">
      Holiday shipping: free FedEx 2-Day on orders ${FREE_SHIPPING_THRESHOLD}+
    </div>
  )
}

export function Snowfall({ count = 34 }) {
  const flakes = Array.from({ length: count }, (_, j) => ({
    left: (j * 37) % 100,
    size: 3 + (j % 4) * 2,
    op: 0.5 + (j % 3) * 0.2,
    dur: 7 + (j % 5) * 2,
    delay: -((j * 1.7) % 9),
  }))
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {flakes.map((f, j) => (
        <span
          key={j}
          className="xmas-flake"
          style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.op, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}
        />
      ))}
    </div>
  )
}

// Three hanging ornaments for the right side of the hero (desktop only).
export function Ornaments({ className = '' }) {
  return (
    <svg viewBox="0 0 300 320" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="ornGold" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#fff3c4" /><stop offset=".45" stopColor="#d4a73c" /><stop offset="1" stopColor="#8a6418" /></radialGradient>
        <radialGradient id="ornGreen" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#7fd3a0" /><stop offset=".45" stopColor="#1f5e3a" /><stop offset="1" stopColor="#0b2516" /></radialGradient>
        <radialGradient id="ornWhite" cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#f3ead9" /><stop offset="1" stopColor="#c9b89a" /></radialGradient>
      </defs>
      <g className="xmas-swing" style={{ transformOrigin: '70px 0' }}>
        <line x1="70" y1="0" x2="70" y2="120" stroke="#f6e7c1" strokeWidth="2" />
        <rect x="61" y="116" width="18" height="12" rx="2" fill="#d4a73c" />
        <circle cx="70" cy="170" r="44" fill="url(#ornGold)" />
        <path d="M30 160 Q70 175 110 160" stroke="#b3121f" strokeWidth="6" fill="none" />
      </g>
      <g className="xmas-swing" style={{ transformOrigin: '170px 0', animationDelay: '-1.2s' }}>
        <line x1="170" y1="0" x2="170" y2="60" stroke="#f6e7c1" strokeWidth="2" />
        <rect x="161" y="56" width="18" height="12" rx="2" fill="#d4a73c" />
        <circle cx="170" cy="118" r="52" fill="url(#ornGreen)" />
        <path d="M122 104 Q170 124 218 104" stroke="#d4a73c" strokeWidth="4" fill="none" />
        <path d="M120 132 Q170 150 220 132" stroke="#d4a73c" strokeWidth="4" fill="none" />
      </g>
      <g className="xmas-swing" style={{ transformOrigin: '250px 0', animationDelay: '-2.4s' }}>
        <line x1="250" y1="0" x2="250" y2="170" stroke="#f6e7c1" strokeWidth="2" />
        <rect x="242" y="166" width="16" height="11" rx="2" fill="#d4a73c" />
        <circle cx="250" cy="212" r="36" fill="url(#ornWhite)" />
        <path d="M250 190 l5 12 13 1-10 8 4 13-12-7-12 7 4-13-10-8 13-1z" fill="#b3121f" />
      </g>
    </svg>
  )
}

// Ribbon + bow laid over the top of a product card's image.
export function GiftRibbon() {
  return (
    <div className="absolute top-0 left-4 sm:left-6 z-10 pointer-events-none" aria-hidden="true">
      <div className="w-2.5 sm:w-3 h-[160px] sm:h-[220px] md:h-[280px] bg-[#b3121f]/90" />
      <svg viewBox="0 0 44 26" className="absolute -top-1 -left-[15px] sm:-left-[14px] w-10 sm:w-11">
        <ellipse cx="12" cy="11" rx="11" ry="8" fill="none" stroke="#b3121f" strokeWidth="5" />
        <ellipse cx="32" cy="11" rx="11" ry="8" fill="none" stroke="#b3121f" strokeWidth="5" />
        <circle cx="22" cy="12" r="5" fill="#8c0d18" />
      </svg>
    </div>
  )
}
