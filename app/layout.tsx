import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Archival Intelligence Dashboard',
  description: 'Public, compliance-safe, security-grade intelligence instrument.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Strict Content Security Policy would go here in meta tags or headers configuration */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Roboto+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body suppressHydrationWarning>
        <div className="layout-shell">
          {children}
          <footer className="site-footer container">
            {/* Footer content removed for internal tool focus */}
          </footer>
        </div>
      </body>
    </html>
  );
}
