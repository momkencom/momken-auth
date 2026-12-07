'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError } from '@/lib/api';

function VerifyEmailContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const queryToken = searchParams.get('token') ?? '';

  const [token, setToken] = React.useState(queryToken);
  const [resendEmail, setResendEmail] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [verified, setVerified] = React.useState(false);
  const autoAttemptedRef = React.useRef(false);

  const performVerify = React.useCallback(async (targetToken: string) => {
    const trimmed = targetToken.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await api.verifyEmail(trimmed);
      setVerified(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setBusy(false);
    }
  }, [t.common.loadingFailed]);

  React.useEffect(() => {
    if (queryToken && !autoAttemptedRef.current) {
      autoAttemptedRef.current = true;
      setToken(queryToken);
      void performVerify(queryToken);
    }
  }, [queryToken, performVerify]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    await performVerify(token);
  }

  async function handleResend(event: React.FormEvent) {
    event.preventDefault();
    if (!resendEmail.trim()) return;
    setResending(true);
    try {
      await api.resendVerificationEmail(resendEmail.trim());
      toast.success(t.pages.verifyEmail.resentToast);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="w-full max-w-md space-y-4"
    >
      <Card className="gap-4 py-6 shadow-none">
        {verified ? (
          <>
            <CardHeader className="px-6 pb-0">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
                <span>{t.pages.verifyEmail.successTitle}</span>
              </div>
              <CardTitle className="mt-1 font-heading text-xl font-semibold">
                {t.pages.verifyEmail.successTitle}
              </CardTitle>
              <CardDescription className="text-xs">
                {t.pages.verifyEmail.successDesc}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 pt-0">
              <Link
                href="/account"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                {t.pages.verifyEmail.goToAccount}
              </Link>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader className="px-6 pb-0">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <MailCheck className="size-3.5" />
                <span>{t.brand.shortName}</span>
              </div>
              <CardTitle className="mt-1 font-heading text-xl font-semibold">
                {t.pages.verifyEmail.title}
              </CardTitle>
              <CardDescription className="text-xs">
                {t.pages.verifyEmail.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pt-0">
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="verify-token">
                    {t.pages.verifyEmail.tokenLabel}
                  </Label>
                  <Input
                    id="verify-token"
                    dir="ltr"
                    required
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <Button
                  type="submit"
                  className="min-h-[44px] w-full"
                  disabled={busy}
                >
                  {busy
                    ? t.pages.verifyEmail.verifying
                    : t.pages.verifyEmail.submit}
                </Button>
              </form>

              <form
                onSubmit={handleResend}
                className="space-y-3 border-t border-border pt-4"
              >
                <div className="text-xs font-medium text-foreground">
                  {t.pages.verifyEmail.resendTitle}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="email"
                    dir="ltr"
                    required
                    value={resendEmail}
                    onChange={(event) => setResendEmail(event.target.value)}
                    placeholder="user@example.com"
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    className="min-h-[40px] shrink-0"
                    disabled={resending}
                  >
                    {resending
                      ? t.auth.sending
                      : t.pages.verifyEmail.resendButton}
                  </Button>
                </div>
              </form>
            </CardContent>
          </>
        )}
      </Card>

      <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/account" className="hover:text-foreground hover:underline">
          {t.auth.accountPortalLink}
        </Link>
        <span>·</span>
        <Link href="/" className="hover:text-foreground hover:underline">
          {t.pages.backToSignIn}
        </Link>
      </div>
    </motion.div>
  );
}

export default function VerifyEmailPage() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </div>
          <span className="font-heading text-sm font-semibold tracking-tight whitespace-nowrap">
            {t.brand.shortName}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <React.Suspense
          fallback={
            <Card className="w-full max-w-md py-6 shadow-none">
              <CardContent className="space-y-3 px-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          }
        >
          <VerifyEmailContent />
        </React.Suspense>
      </main>
    </div>
  );
}
