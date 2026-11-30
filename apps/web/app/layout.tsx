import type { Metadata } from 'next';
import localFont from 'next/font/local';
import React from 'react';
import { SmoothScroll } from '@/components/SmoothScroll';
import './globals.css';

// Self-hosted Hanken Grotesk variable font (latin subset) so Docker/CI builds never depend on Google Fonts CSS URLs.
const sans = localFont({
  src: './fonts/hanken-grotesk-latin.woff2',
  weight: '300 600',
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PRAMAAN — Skills you can prove',
  description: 'Evidence-based placement intelligence: verified skills, gap-bridging and explainable campus drives.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body
        className="min-h-screen font-sans antialiased"
        style={{
          ['--font-text' as string]: 'var(--font-sans), system-ui, sans-serif',
          ['--font-display' as string]: 'var(--font-sans), system-ui, sans-serif',
        }}
      >
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
