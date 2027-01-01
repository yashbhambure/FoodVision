import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { DynamicGrid } from '@/components/common/DynamicGrid';

export const metadata: Metadata = {
  title: 'FoodVision — Visual Food Recognition & Reliability',
  description:
    'End-to-end deep learning food classification and nutritional energy estimation system powered by ConvNeXt-Tiny (Food-101).',
  keywords: [
    'FoodVision',
    'Computer Vision',
    'ConvNeXt',
    'Food-101',
    'Nutritional Estimation',
    'Calorie Estimation',
    'Deep Learning',
  ],
  authors: [{ name: 'FoodVision Research & Engineering' }],
  icons: {
    icon: { url: '/neural-leaf-icon.png', type: 'image/png', sizes: '48x48' },
    shortcut: '/neural-leaf-icon.png',
    apple: { url: '/neural-leaf.png', sizes: '180x180' },
  },
  openGraph: {
    title: 'FoodVision — Visual Food Recognition & Reliability',
    description:
      'High-precision 101-dish food classification and calorie estimation with measured reliability.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#090e13',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/GoogleSans-VariableFont_GRAD,opsz,wght.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('foodvision_theme');
                  if (theme === 'light') {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.classList.add('light');
                  } else {
                    document.documentElement.classList.remove('light');
                    document.documentElement.classList.add('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased selection:bg-[var(--color-accent)] selection:text-[var(--color-on-accent)] min-h-screen flex flex-col bg-[var(--color-bg,#080B12)] text-[var(--color-text,#E0E7FF)]">
        {/* WCAG 2.2 AA: Skip to main content bypass mechanism */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[var(--accent-purple,#9285FF)] focus:text-white focus:font-medium focus:shadow-xl focus:ring-2 focus:ring-white focus:outline-hidden"
        >
          Skip to main content
        </a>
        <DynamicGrid />
        <Navbar />
        <main id="main-content" tabIndex={-1} className="site-container flex-1 py-6 sm:py-8 relative focus:outline-hidden">
          {children}
        </main>
        <footer className="relative border-t border-[var(--color-line)] bg-[var(--color-bg)] text-xs text-[var(--color-text-3)]">
          <div className="site-container flex flex-wrap items-center justify-between gap-3 py-5">
            <span className="inline-flex items-center gap-2 font-medium"><img src="/neural-leaf.png" width={24} height={24} className="rounded-full" alt="" /> FoodVision</span>
            <span className="flex flex-wrap gap-x-4 gap-y-2">
              <a href="/insights/">Model insights</a>
              <a href="/settings/privacy/">Privacy</a>
              <a href="/settings/">Settings</a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
