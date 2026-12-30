import type { Metadata, Viewport } from 'next';
import { Newsreader, Manrope } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { GoogleAnalytics } from '@next/third-parties/google';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import PageTransition from '@/components/PageTransition';
import ChatBot from '@/components/ChatBot';
import SmoothScroll from '@/components/shell/SmoothScroll';
import ScrollProgress from '@/components/shell/ScrollProgress';
import Preloader from '@/components/shell/Preloader';
import EasterEggs from '@/components/shell/EasterEggs';
import LinkTracking from '@/components/shell/LinkTracking';

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
  style: ['normal', 'italic'],
  weight: ['300', '400', '500', '600', '700'],
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
  weight: ['200', '300', '400', '500', '600', '700', '800'],
});

// Only the icons the site uses (9 KB; the full set is 4 MB). New icon: see scripts/fetch-icons.mjs.
// Must be `block`: its fallback glyphs are ligature text, so `swap` would flash words.
const icons = localFont({
  src: './fonts/material-symbols-subset.woff2',
  variable: '--font-icons',
  display: 'block',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://jettiverson.com'),
  title: {
    default: 'Jett Iverson',
    template: '%s — Jett Iverson',
  },
  description:
    'Jett Iverson — Marketer, husband, and AI strategist based in Utah. Performance marketing, SEO, GEO, and AI systems.',
  openGraph: {
    title: 'Jett Iverson',
    description: 'Performance marketing, technical SEO, and AI systems. Based in Utah.',
    type: 'website',
    images: [{ url: '/og/default.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jett Iverson',
    description: 'Performance marketing, technical SEO, and AI systems. Based in Utah.',
    images: ['/og/default.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#141c14',
  colorScheme: 'dark',
};

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': 'https://jettiverson.com/#jett',
  name: 'Jett Iverson',
  url: 'https://jettiverson.com',
  jobTitle: 'Director of Marketing',
  worksFor: { '@type': 'Organization', name: 'The Insurance Center' },
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: 'Utah State University — Jon M. Huntsman School of Business',
  },
  knowsAbout: [
    'Performance Marketing',
    'Search Engine Optimization',
    'Generative Engine Optimization',
    'Google Ads',
    'AI systems',
  ],
  sameAs: [
    'https://www.linkedin.com/in/jettiverson',
    'https://www.instagram.com/jett_iverson/',
    'https://github.com/AirplaneMode2955',
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" type="image/png" href="/favicon-64.png" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {/* Scroll-reveal content starts at opacity 0; without JS it must stay visible. */}
        <noscript>
          <style>{`[style*="opacity:0"],[style*="opacity: 0"],[style*="clip-path"],[style*="translateY"]{opacity:1!important;transform:none!important;filter:none!important;clip-path:none!important}.preloader{display:none!important}.phone-more{display:block!important}`}</style>
        </noscript>
      </head>
      <body
        className={`${newsreader.variable} ${manrope.variable} ${icons.variable} bg-background text-on-surface antialiased overflow-x-clip selection:bg-primary selection:text-on-primary`}
      >
        <Preloader />
        <SmoothScroll>
          <ScrollProgress />
          <Nav />
          <main className="pt-24">
            <PageTransition>{children}</PageTransition>
          </main>
          <Footer />
        </SmoothScroll>
        <ChatBot />
        <EasterEggs />
        <LinkTracking />
        <Analytics />
        <GoogleAnalytics gaId="G-K3YWDXK69Y" />
      </body>
    </html>
  );
}
