import type { Metadata } from 'next';
import {
  DM_Sans,
  IBM_Plex_Sans_Arabic,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { cn } from 'cn';
import { I18nProvider } from '@/components/console/i18n-provider';
import { ThemeProvider } from '@/components/console/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-heading',
  weight: ['500', '600', '700'],
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '600'],
});

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  variable: '--font-arabic',
  weight: ['400', '500', '600', '700'],
});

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
      className={cn(
        'font-sans antialiased',
        plusJakartaSans.variable,
        dmSans.variable,
        jetbrainsMono.variable,
        ibmPlexSansArabic.variable,
      )}
    >
      <body className="min-h-screen bg-background text-foreground selection:bg-primary/15 selection:text-foreground">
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
