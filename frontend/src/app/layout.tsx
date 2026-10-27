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
    'Nutritional Intelligence',
    'Calorie Estimation',
    'Deep Learning',
  ],
  authors: [{ name: 'FoodVision Research & Engineering' }],
  icons: {
    icon: '/foodvision-logo.png',
    shortcut: '/foodvision-logo.png',
    apple: '/foodvision-logo.png',
  },
  openGraph: {
    title: 'FoodVision — Visual Food Recognition & Reliability',
    description:
      'High-precision 101-dish food classification and calorie estimation with measured reliability.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#080B12',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link
          rel="preload"
          href="/fonts/GoogleSans-VariableFont_GRAD,opsz,wght.ttf"
          as="font"
          type="font/ttf"
          crossOrigin="anonymous"
        />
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
      <body className="antialiased selection:bg-[#00F0FF]/20 selection:text-[#00F0FF] min-h-screen flex flex-col bg-[var(--color-bg,#080B12)] text-[var(--color-text,#E0E7FF)]">
        <DynamicGrid />
        <Navbar />
        <main className="flex-1 max-w-[1920px] w-full mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 relative z-10">
          {children}
        </main>
        <footer className="border-t border-[var(--cyber-card-border)] bg-[var(--color-surface-1)]/60 py-6 px-4 text-center text-xs text-[var(--color-text-3)] font-mono relative z-10">
          <div className="max-w-[1920px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--color-text-2)]">FoodVision</span>
              <span>·</span>
              <span>ConvNeXt-Tiny (27.9M params)</span>
              <span>·</span>
              <span>Food-101 Benchmark</span>
            </div>
            <div className="flex items-center gap-4">
              <span>Local CPU Execution</span>
              <span>·</span>
              <span>No Cloud Uploads</span>
              <span>·</span>
              <span className="text-[var(--cyber-cyan)]">Reliability &amp; Accuracy Verified</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
