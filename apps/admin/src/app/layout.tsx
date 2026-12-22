import type { Metadata } from 'next';
import { cn } from 'cn';
import { I18nProvider } from '@/components/console/i18n-provider';
import { ThemeProvider } from '@/components/console/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Momken Auth Console',
  description:
    'Identity, session governance, MFA, signing key, and OAuth/OIDC administration console.',
  openGraph: {
    title: 'Momken Auth Console',
    description:
      'Identity, session governance, MFA, signing key, and OAuth/OIDC administration console.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={cn('font-sans antialiased')}
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-background text-foreground selection:bg-brand-accent/20 selection:text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <I18nProvider>
            {children}
            <Toaster position="bottom-right" />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
