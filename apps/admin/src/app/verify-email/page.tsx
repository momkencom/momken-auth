'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
      className="w-full max-w-[380px] space-y-7"
    >
      {verified ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-brand-accent/12 text-brand-accent">
              <CheckCircle2 className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.verifyEmail.successTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.verifyEmail.successDesc}
            </p>
          </div>
          <Link
            href="/account"
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
          >
            {t.pages.verifyEmail.goToAccount}
          </Link>
        </>
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <MailCheck className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.verifyEmail.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.verifyEmail.description}
            </p>
          </div>
          <div className="space-y-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="verify-token" className="px-1 text-xs text-muted-foreground">
                  {t.pages.verifyEmail.tokenLabel}
                </Label>
                <Input
                  id="verify-token"
                  dir="ltr"
                  required
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  className="h-11 rounded-full px-4 font-mono text-xs"
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={busy}
              >
                {busy
                  ? t.pages.verifyEmail.verifying
                  : t.pages.verifyEmail.submit}
              </Button>
            </form>

            <form
              onSubmit={handleResend}
              className="space-y-3 border-t border-border pt-5"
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
                  className="h-10 flex-1 rounded-full px-4"
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="h-10 shrink-0"
                  disabled={resending}
                >
                  {resending
                    ? t.auth.sending
                    : t.pages.verifyEmail.resendButton}
                </Button>
              </div>
            </form>
          </div>
        </>
      )}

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
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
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
            <div className="w-full max-w-[380px] space-y-4">
              <Skeleton className="mx-auto size-10 rounded-full" />
              <Skeleton className="mx-auto h-7 w-48" />
              <Skeleton className="h-11 w-full rounded-full" />
            </div>
          }
        >
          <VerifyEmailContent />
        </React.Suspense>
      </main>
    </div>
  );
}
