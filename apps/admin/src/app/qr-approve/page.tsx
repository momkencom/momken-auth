'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  QrCode,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { InlineSignInForm } from '@/components/console/inline-sign-in-card';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type PrincipalProfile,
  type QrInspectResult,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp } from '@/lib/format';

function QrApproveContent() {
  const { locale, t } = useI18n();
  const searchParams = useSearchParams();
  const queryCode = searchParams.get('code') ?? '';

  const [checkingAuth, setCheckingAuth] = React.useState(true);
  const [profile, setProfile] = React.useState<PrincipalProfile | null>(null);
  const [code, setCode] = React.useState(queryCode);
  const [inspecting, setInspecting] = React.useState(false);
  const [info, setInfo] = React.useState<QrInspectResult | null>(null);
  const [actionBusy, setActionBusy] = React.useState(false);
  const [outcome, setOutcome] = React.useState<'approved' | 'denied' | null>(
    null,
  );

  const inspectCode = React.useCallback(async (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (!trimmed) return;
    setInspecting(true);
    try {
      const result = await api.inspectQrLogin(trimmed);
      setInfo(result);
    } catch (error) {
      setInfo(null);
      toast.error(
        error instanceof ApiError ? error.message : 'Unable to inspect QR code',
      );
    } finally {
      setInspecting(false);
    }
  }, []);

  const checkAuthAndLoad = React.useCallback(async () => {
    setCheckingAuth(true);
    try {
      const me = await api.getMe();
      setProfile(me);
      if (queryCode) {
        setCode(queryCode);
        await inspectCode(queryCode);
      }
    } catch {
      setProfile(null);
    } finally {
      setCheckingAuth(false);
    }
  }, [queryCode, inspectCode]);

  React.useEffect(() => {
    void checkAuthAndLoad();
  }, [checkAuthAndLoad]);

  async function handleInspectSubmit(event: React.FormEvent) {
    event.preventDefault();
    await inspectCode(code);
  }

  async function handleApprove() {
    if (!code.trim()) return;
    setActionBusy(true);
    try {
      await api.approveQrLogin(code.trim());
      setOutcome('approved');
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeny() {
    if (!code.trim()) return;
    setActionBusy(true);
    try {
      await api.denyQrLogin(code.trim());
      setOutcome('denied');
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="w-full max-w-[380px] space-y-7"
    >
      {checkingAuth ? (
        <div className="space-y-4">
          <Skeleton className="mx-auto size-10 rounded-full" />
          <Skeleton className="mx-auto h-7 w-48" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      ) : outcome === 'approved' ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-brand-accent/12 text-brand-accent">
              <CheckCircle2 className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.qrApprove.approvedTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.qrApprove.approvedDesc}
            </p>
          </div>
          <Link
            href="/account"
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
          >
            {t.auth.accountPortalLink}
          </Link>
        </>
      ) : outcome === 'denied' ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-destructive/12 text-destructive">
              <XCircle className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.qrApprove.deniedTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.qrApprove.deniedDesc}
            </p>
          </div>
          <Link
            href="/account"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            {t.auth.accountPortalLink}
          </Link>
        </>
      ) : !profile ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <QrCode className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.qrApprove.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.qrApprove.signInPrompt}
            </p>
          </div>
          <InlineSignInForm onAuthenticated={checkAuthAndLoad} />
        </>
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <QrCode className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.qrApprove.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.qrApprove.description}
            </p>
            <p dir="ltr" className="mt-1 font-mono text-xs text-muted-foreground">
              {profile.email ?? profile.principalId}
            </p>
          </div>

          <div className="space-y-4">
            {!info && (
              <form onSubmit={handleInspectSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="qr-code-input" className="px-1 text-xs text-muted-foreground">
                    {t.pages.qrApprove.codeLabel}
                  </Label>
                  <Input
                    id="qr-code-input"
                    dir="ltr"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder={t.pages.qrApprove.codePlaceholder}
                    className="h-11 rounded-full px-4 font-mono text-xs"
                  />
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={inspecting}
                >
                  {t.pages.qrApprove.inspectButton}
                </Button>
              </form>
            )}

            {info && (
              <div className="space-y-4">
                <div className="divide-y divide-border rounded-2xl border border-border px-4 text-xs">
                  <div className="flex items-start justify-between gap-3 py-3">
                    <span className="text-muted-foreground">
                      {t.pages.qrApprove.deviceLabel}
                    </span>
                    <span
                      dir="ltr"
                      className="max-w-[200px] truncate text-end font-mono text-foreground"
                      title={info.userAgent ?? ''}
                    >
                      <Smartphone className="me-1 inline size-3" />
                      {info.userAgent || t.pages.qrApprove.unknownDevice}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <span className="text-muted-foreground">
                      {t.pages.qrApprove.expiresLabel}
                    </span>
                    <span className="text-foreground tabular-nums">
                      {formatRelativeTime(info.expiresAt, locale)} (
                      {formatTimestamp(info.expiresAt, locale)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <span className="text-muted-foreground">
                      {t.pages.qrApprove.statusLabel}
                    </span>
                    <span className="font-medium text-foreground">
                      {info.status}
                    </span>
                  </div>
                </div>

                {info.status === 'pending' && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 text-destructive hover:text-destructive"
                      disabled={actionBusy}
                      onClick={handleDeny}
                    >
                      {t.pages.qrApprove.denyButton}
                    </Button>
                    <Button
                      type="button"
                      className="h-11"
                      disabled={actionBusy}
                      onClick={handleApprove}
                    >
                      {t.pages.qrApprove.approveButton}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/account" className="hover:text-foreground hover:underline">
          {t.auth.accountPortalLink}
        </Link>
        <span>·</span>
        <Link href="/" className="hover:text-foreground hover:underline">
          {t.pages.backToConsole}
        </Link>
      </div>
    </motion.div>
  );
}

export default function QrApprovePage() {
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
          <QrApproveContent />
        </React.Suspense>
      </main>
    </div>
  );
}
