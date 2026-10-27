import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FoodVision — Visual Food Recognition & Reliability',
  description:
    'End-to-end deep learning food classification and nutritional energy estimation intelligence system powered by ConvNeXt-Tiny (Food-101).',
  keywords: [
    'FoodVision',
    'Computer Vision',
    'ConvNeXt',
    'Food-101',
    'Nutritional Intelligence',
    'Calorie Estimation',
    'Neural Network',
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
      <body className="antialiased selection:bg-[#00F0FF]/20 selection:text-[#00F0FF]">
        {children}
      </body>
    </html>
  );
}
