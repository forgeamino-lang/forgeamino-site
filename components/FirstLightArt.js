// "First light" New Year site theme (site_config site_theme = first-light):
// an orange shipping bar, a sunrise hero with vials on the horizon, a navy
// offers band, sunrise product tiles and a "Happy New Year" strip above the
// footer. Pure markup + CSS animation (see globals.css), server rendered.

import Image from 'next/image'
import Link from 'next/link'
import { FREE_SHIPPING_THRESHOLD } from '../lib/shipping'

const DIR = '/theme/first-light'

// Products with a transparent-background vial image in public/theme/first-light.
// Anything not listed falls back to its normal product image.
const CUTOUTS = {
  'wolverine-blend': 'wolverine-blend',
  'klow-blend': 'klow-blend',
  'cjc1295nodac-ipamorelin': 'cjc1295',
  'mots-c': 'mots-c',
  'glow-blend': 'glow-blend',
  'nad-plus-1000mg': 'nad-plus-1000mg',
  'glutathione-1500mg': 'glutathione-1500mg',
  'ghk-cu': 'ghk-cu',
  'bpc-157': 'bpc-157',
}
export const firstLightImage = slug => (CUTOUTS[slug] ? `${DIR}/${CUTOUTS[slug]}.webp` : null)

export function FirstLightShippingBar() {
  return (
    <div className="bg-[#ff9d4d] text-[#0d1b2a] text-center px-4 py-2 sm:py-2.5 text-[13px] sm:text-[15px] font-semibold">
      New year shipping: free FedEx 2-Day on orders ${FREE_SHIPPING_THRESHOLD}+
    </div>
  )
}

const RINGS = ['#cfeafb', '#e6eee6', '#ffe3ae', '#ffc05c', '#ff9a4a']

function Sunrise({ className, w, h, horizon, radii, glints }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax slice" className={`absolute inset-0 w-full h-full ${className}`}>
      <g className="fl-rise">
        {radii.map((r, i) => <circle key={r} cx={w / 2} cy={horizon} r={r} fill={RINGS[i]} />)}
      </g>
      <rect x={-w} y={horizon} width={w * 3} height={h - horizon + 4} fill="#0d3f78" />
      <g fill="#ffb45c">
        {glints.map((g, i) => <rect key={g} x={(w - g) / 2} y={horizon + (h - horizon) * (0.2 + i * 0.2)} width={g} height={w > 600 ? 5 : 3} rx="2.5" />)}
      </g>
    </svg>
  )
}

export function FirstLightHero({ saleChip }) {
  return (
    <section className="relative overflow-hidden bg-[#b9e0f8] text-[#0d1b2a]">
      <Sunrise className="hidden sm:block" w={1440} h={760} horizon={640} radii={[740, 620, 505, 395, 295]} glints={[860, 740, 620]} />
      <Sunrise className="sm:hidden" w={390} h={620} horizon={545} radii={[430, 350, 280, 215, 155]} glints={[330, 280, 230]} />
      <div className="relative max-w-[1100px] mx-auto px-5 sm:px-6 pt-10 sm:pt-14 pb-7 sm:pb-12 text-center">
        {saleChip && (
          <span className="inline-block mb-4 bg-[#0d1b2a] text-white text-xs font-bold px-3 py-1.5 rounded-full">{saleChip}</span>
        )}
        <h1 className="font-semibold text-[50px] sm:text-[clamp(56px,6.6vw,92px)] leading-none tracking-[-0.035em] [text-wrap:balance]">
          A clear start to 2027
        </h1>
        <p className="mt-4 sm:mt-5 mx-auto max-w-[600px] text-[17px] sm:text-[19px] leading-normal [text-wrap:pretty]">
          Research peptides with 99%+ purity, verified by independent US lab testing, with a <span className="whitespace-nowrap">QR-linked</span> COA on every vial.
        </p>
        <div className="mt-6 sm:mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="bg-[#0d1b2a] hover:bg-[#1a2e45] text-white font-semibold text-base sm:text-[17px] px-7 sm:px-8 py-3.5 sm:py-4 rounded-full transition-colors">
            Shop now
          </Link>
          <Link href="/lab-results" className="bg-white hover:bg-[#eef7fd] text-[#0d1b2a] font-semibold text-base sm:text-[17px] px-6 sm:px-8 py-3.5 sm:py-4 rounded-full transition-colors">
            See lab results
          </Link>
        </div>
        <div className="mt-8 sm:mt-9 flex justify-center items-end gap-[3%] sm:gap-[2%]">
          <Image src={`${DIR}/mots-c.webp`} alt="MOTS-C vial" width={312} height={640} priority sizes="(max-width: 640px) 24vw, 150px" className="w-[23%] max-w-[140px] h-auto" />
          <Image src={`${DIR}/wolverine-blend.webp`} alt="Wolverine Blend vial" width={331} height={640} priority sizes="(max-width: 640px) 31vw, 190px" className="w-[30%] max-w-[180px] h-auto" />
          <Image src={`${DIR}/cjc1295.webp`} alt="CJC1295 and Ipamorelin vial" width={322} height={640} priority sizes="(max-width: 640px) 24vw, 150px" className="w-[23%] max-w-[140px] h-auto" />
        </div>
      </div>
    </section>
  )
}

export function FirstLightFooterStrip() {
  return (
    <div className="bg-[#ffc05c] text-[#0d1b2a] text-center px-6 py-9 sm:py-12">
      <p className="font-semibold text-[26px] sm:text-[34px] leading-tight tracking-[-0.02em] [text-wrap:balance]">Happy New Year from Forge Amino</p>
    </div>
  )
}
