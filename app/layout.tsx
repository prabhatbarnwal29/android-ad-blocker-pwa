import type { Metadata, Viewport } from 'next';
import { Manrope, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0F172A',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'NullGate — Android Ad & Tracker Defense Hub',
  description:
    'Configure Android Private DNS, stack aggressive blocklists, author custom filter rules, test ad requests live, and export ready-to-deploy configs.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'NullGate',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'NullGate — Android Ad & Tracker Defense Hub',
    description:
      'Configure Android Private DNS, stack aggressive blocklists, author custom filter rules, test ad requests live, and export ready-to-deploy configs.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NullGate — Android Ad & Tracker Defense Hub',
    description:
      'Configure Android Private DNS, stack aggressive blocklists, author custom filter rules, test ad requests live, and export ready-to-deploy configs.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${ibmPlexMono.variable} dark`}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-[#0F172A] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200 overflow-x-hidden"
      >
        {children}
      </body>
    </html>
  );
}
