import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AdminShell } from './admin-shell';
import './globals.css';

// Same type as the web app (D-176), self-hosted at build time so the CSP's font-src 'self' holds.
const display = Fraunces({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f6f3ec' };

export const metadata: Metadata = {
  title: 'ParkBro Admin',
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection(); // per-request rendering for the CSP nonce
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="admin-header">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            aria-hidden="true"
            focusable="false"
            className="logo"
          >
            <rect width="32" height="32" rx="9" className="logo-tile" />
            <path
              d="M11.5 23.5v-15h6.2a4.8 4.8 0 0 1 0 9.6h-6.2"
              fill="none"
              className="logo-p"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="brand">
            ParkBro <span className="brand-sub">Admin</span>
          </span>
          <span className="env">Operations console</span>
        </header>
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
