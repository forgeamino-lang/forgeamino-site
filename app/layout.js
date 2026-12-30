import './globals.css'
import { CartProvider } from '../components/CartContext'
import Header from '../components/Header'
import Link from 'next/link'
import { Toaster } from 'react-hot-toast'
import { ClerkProvider } from '@clerk/nextjs'
import AgeGate from '../components/AgeGate'
import { Analytics } from '@vercel/analytics/next'
import AffiliateTracker from '../components/AffiliateTracker'
import HolidayBanner from '../components/HolidayBanner'
import NewsletterPopup from '../components/NewsletterPopup'
import NewsletterSignup from '../components/NewsletterSignup'
import { ChristmasLights, ChristmasShippingBar } from '../components/ChristmasArt'
import { FirstLightShippingBar, FirstLightFooterStrip } from '../components/FirstLightArt'
import { getSiteThemeRaw } from '../lib/siteConfig'
import { parseSiteTheme } from '../lib/siteTheme'
import Script from 'next/script'

const BASE_URL = 'https://www.forgeamino.com'
const INSTAGRAM_URL = 'https://www.instagram.com/forgeamino/'

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Forge Amino | Research Peptides',
    template: '%s | Forge Amino',
  },
  description: 'High-quality research peptides from Forge Amino. Every compound is independently third-party tested in a US laboratory with verified 99%+ purity. For research purposes only.',
  keywords: ['research peptides', 'BPC-157', 'TB-500', 'CJC-1295', 'Ipamorelin', 'peptide supplier', 'third party tested peptides'],
  authors: [{ name: 'Forge Amino' }],
  creator: 'Forge Amino',
  publisher: 'Forge Amino',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // PWA — installable from /admin/fulfillment via Add to Home Screen
  manifest: '/manifest.json',
  themeColor: '#0d1b2a',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'FA Fulfillment',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: BASE_URL,
    siteName: 'Forge Amino',
    title: 'Forge Amino | Research Peptides',
    description: 'High-quality research peptides independently third-party tested in a US laboratory with verified 99%+ purity.',
    images: [
      {
        url: '/hero-bg.jpg',
        width: 1200,
        height: 630,
        alt: 'Forge Amino Research Peptides',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Forge Amino | Research Peptides',
    description: 'High-quality research peptides independently third-party tested in a US laboratory with verified 99%+ purity.',
    images: ['/hero-bg.jpg'],
  },
  verification: {
    // Multiple GSC properties — Next.js renders one meta tag per entry.
    // [0] pre-existing token; [1] forgeamino@gmail.com URL-prefix property.
    google: [
      'ioubpKHqA0XrTNasJSx8SqbF3sJ40Tgs1ObpSop0gzc',
      'NsgubQ-uQCTWziJ0L-PAYJree_aHjjgtZrcIDVubamk',
    ],
  },
}

// Organization + WebSite structured data: tells Google that "Forge Amino" is
// a distinct brand that owns forgeamino.com (helps the brand-name query).
const ORG_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'Forge Amino',
      url: BASE_URL,
      logo: `${BASE_URL}/forge-amino-logo.png`,
      sameAs: [INSTAGRAM_URL],
      description: 'US-based supplier of research peptides, each batch independently third-party tested in a US laboratory with a published Certificate of Analysis.',
    },
    {
      '@type': 'WebSite',
      '@id': `${BASE_URL}/#website`,
      name: 'Forge Amino',
      url: BASE_URL,
      publisher: { '@id': `${BASE_URL}/#organization` },
    },
  ],
}

const TRYBE_PIXEL_SNIPPET = `
(function(w,d,p,s,u,pl,at) {
  w._trybe = w._trybe || { pixelCode: p, storeId: s, platform: pl, autoTracking: at, customDomain: 'track.forgeamino.com', serviceUrl: 'https://prod-trybe-platform-6mi3j.ondigitalocean.app/attribution' };
  var script = d.createElement('script');
  script.src = u + '/pixel.js';
  script.async = true;
  script.setAttribute('data-pixel-code', p);
  script.setAttribute('data-store-id', s);
  script.setAttribute('data-platform', pl);
  script.setAttribute('data-auto-tracking', at);
  d.head.appendChild(script);
})(window, document, 'px_cef586bf1865', 'f75dc740-f16b-44f8-adf5-9afa6866c60b', 'https://track.forgeamino.com', 'CUSTOM', 'false');
`

// Re-render at most every 60 seconds so the seasonal theme (site_config
// site_theme) goes up and comes down on schedule without a deploy.
export const revalidate = 60

export default async function RootLayout({ children }) {
  const theme = parseSiteTheme(await getSiteThemeRaw())
  const christmas = theme === 'christmas'
  const firstLight = theme === 'first-light'
  return (
    <ClerkProvider>
      <html lang="en">
        <head>
          {/* Google tag (gtag.js) — Google Ads (AW-18415687827) */}
          <Script
            async
            src="https://www.googletagmanager.com/gtag/js?id=AW-18415687827"
            strategy="afterInteractive"
          />
          <Script id="google-tag-gtag" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'AW-18415687827');
            `}
          </Script>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD) }} />
          {/* Trybe Attribution Pixel (Custom Domain) */}
          <script dangerouslySetInnerHTML={{ __html: TRYBE_PIXEL_SNIPPET }} />
          {(christmas || firstLight) && (
            <>
              <link rel="preconnect" href="https://fonts.googleapis.com" />
              <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
              <link rel="stylesheet" href={christmas
                ? 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap'
                : 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap'} />
            </>
          )}
        </head>
        <body className={theme ? `theme-${theme}` : undefined}>
          <AgeGate />
          <AffiliateTracker />
<CartProvider>
            {christmas && <ChristmasLights />}
            {christmas && <ChristmasShippingBar />}
            {firstLight && <FirstLightShippingBar />}
            <HolidayBanner />
            <Header />
            <main className="min-h-screen">
              {children}
            </main>
            {firstLight && <FirstLightFooterStrip />}
            <footer className={`${christmas ? 'bg-[#0f2e1d]' : 'bg-[#0d1b2a]'} text-white py-12`}>
              <div className="max-w-4xl mx-auto px-6 text-center">
                {christmas && (
                  <p className="font-holiday text-[#f6e7c1] text-xl mb-6">Happy Holidays from Forge Amino</p>
                )}
                <div className="max-w-xl mx-auto mb-10 pb-10 border-b border-white/10 text-left sm:text-center">
                  <p className="text-[11px] font-bold tracking-[0.25em] uppercase text-[#4fc3f7]">The Research Brief</p>
                  <p className="text-lg font-bold mt-1">Free weekly peptide research, plus 15% off one order</p>
                  <div className="mt-4"><NewsletterSignup source="footer" variant="dark" /></div>
                  <Link href="/newsletter" className="inline-block mt-3 text-xs text-gray-400 hover:text-[#4fc3f7] underline underline-offset-2">Read past issues</Link>
                </div>
                <p className="font-bold tracking-widest text-lg mb-1">FORGE AMINO</p>
                <p className="text-[#4fc3f7] text-xs tracking-widest mb-8">RESEARCH PEPTIDES</p>
                <div className="space-y-4 mb-8">
                  <p className="text-gray-400 text-xs leading-relaxed">
                    All products made available on this website are intended exclusively for research and development purposes and are strictly not for human consumption or therapeutic use. These products are not approved by the U.S. Food and Drug Administration (FDA), and no statements on this website have been evaluated by the FDA. The products and any information provided are not intended to diagnose, treat, cure, or prevent any disease or medical condition.
                  </p>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    By purchasing from Forge Amino, the buyer acknowledges and agrees that all products are supplied solely for lawful research use and are not intended for human or animal consumption, or for use in any diagnostic or therapeutic procedures.
                  </p>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    The purchaser assumes full responsibility and liability for the use, handling, storage, and distribution of all materials, and agrees to indemnify, defend, and hold harmless Forge Amino from any and all claims, damages, losses, or liabilities arising from misuse, unauthorized use, or failure to comply with applicable laws and regulations.
                  </p>
                </div>
                <div className="flex justify-center gap-6 flex-wrap mb-6">
                  <Link href="/lab-results" className="text-gray-400 hover:text-[#4fc3f7] text-xs tracking-wide transition-colors">
                    Lab Results
                  </Link>
                  <Link href="/newsletter" className="text-gray-400 hover:text-[#4fc3f7] text-xs tracking-wide transition-colors">
                    Newsletter
                  </Link>
                  <Link href="/disclaimers" className="text-gray-400 hover:text-[#4fc3f7] text-xs tracking-wide transition-colors">
                    Disclaimers
                  </Link>
                  <Link href="/privacy-policy" className="text-gray-400 hover:text-[#4fc3f7] text-xs tracking-wide transition-colors">
                    Privacy Policy
                  </Link>
                  <Link href="/terms-of-use" className="text-gray-400 hover:text-[#4fc3f7] text-xs tracking-wide transition-colors">
                    Terms of Use
                  </Link>
                </div>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Forge Amino on Instagram"
                  className="inline-flex items-center gap-2 mb-6 text-gray-300 hover:text-[#4fc3f7] text-xs font-semibold tracking-widest uppercase transition-colors"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                  @forgeamino
                </a>
                <p className="text-gray-600 text-xs">© {new Date().getFullYear()} Forge Amino. All rights reserved.</p>
              </div>
            </footer>
            <NewsletterPopup />
            <Toaster position="bottom-right" />
          </CartProvider>
          <Analytics />
        </body>
      </html>
    </ClerkProvider>
  )
}
