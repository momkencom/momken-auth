'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError, type OidcLogoutContextResult } from '@/lib/api';

function OAuthLogoutContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();

  const idTokenHint =
    searchParams.get('id_token_hint') ??
    searchParams.get('idTokenHint') ??
    undefined;
  const clientId =
    searchParams.get('client_id') ?? searchParams.get('clientId') ?? undefined;
  const postLogoutRedirectUri =
    searchParams.get('post_logout_redirect_uri') ??
    searchParams.get('postLogoutRedirectUri') ??
    undefined;
  const state = searchParams.get('state') ?? undefined;
  const alreadyLoggedOut = searchParams.get('logged_out') === '1';

  const [loading, setLoading] = React.useState(!alreadyLoggedOut);
  const [contextError, setContextError] = React.useState<string | null>(null);
  const [context, setContext] = React.useState<OidcLogoutContextResult | null>(
    null,
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [completedRedirectUrl, setCompletedRedirectUrl] = React.useState<
    string | null
  >(null);
  const [completed, setCompleted] = React.useState(alreadyLoggedOut);

  React.useEffect(() => {
    if (alreadyLoggedOut) {
      setLoading(false);
      setCompleted(true);
      return;
    }

    let cancelled = false;
    async function loadContext() {
      setLoading(true);
      setContextError(null);
      try {
        const result = await api.getLogoutContext({
          idTokenHint,
          clientId,
          postLogoutRedirectUri,
          state,
        });
        if (!cancelled) {
          setContext(result);
        }
      } catch (error) {
        if (!cancelled) {
          setContextError(
            error instanceof ApiError
              ? error.message
              : t.pages.oidcLogout.invalidDesc,
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadContext();
    return () => {
      cancelled = true;
    };
  }, [
    alreadyLoggedOut,
    idTokenHint,
    clientId,
    postLogoutRedirectUri,
    state,
    t.pages.oidcLogout.invalidDesc,
  ]);

  async function handleConfirmLogout() {
    setSubmitting(true);
    try {
      const result = await api.confirmOidcLogout({
        idTokenHint,
        clientId,
        postLogoutRedirectUri,
        state,
      });
      if (result.redirectUrl) {
        setCompletedRedirectUrl(result.redirectUrl);
        window.location.assign(result.redirectUrl);
        return;
      }
      setCompleted(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.pages.oidcLogout.failedToast,
      );
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="w-full max-w-[400px] space-y-7"
    >
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="mx-auto size-10 rounded-full" />
          <Skeleton className="mx-auto h-7 w-48" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      ) : contextError ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-destructive/12 text-destructive">
              <ShieldAlert className="size-5" />
            </div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              {t.pages.oidcLogout.invalidTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {contextError}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            {t.pages.backToConsole}
          </Link>
        </>
      ) : completed ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <CheckCircle2 className="size-5" />
            </div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              {t.pages.oidcLogout.loggedOutTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.oidcLogout.loggedOutDesc}
            </p>
          </div>
          <div className="space-y-2">
            {completedRedirectUrl && (
              <a
                href={completedRedirectUrl}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>{t.pages.oidcLogout.continueReturnButton}</span>
                <ExternalLink className="size-3.5" />
              </a>
            )}
            <Link
              href="/account"
              className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              {t.pages.oidcLogout.accountPortalButton}
            </Link>
          </div>
        </>
      ) : context && !context.signedIn ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <CheckCircle2 className="size-5" />
            </div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              {t.pages.oidcLogout.noSessionTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.oidcLogout.noSessionDesc}
            </p>
          </div>
          <div className="space-y-2">
            {context.redirectUrl && (
              <a
                href={context.redirectUrl}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>{t.pages.oidcLogout.continueReturnButton}</span>
                <ExternalLink className="size-3.5" />
              </a>
            )}
            <Link
              href="/account"
              className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              {t.pages.oidcLogout.accountPortalButton}
            </Link>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <LogOut className="size-5" />
            </div>
            <h1 className="font-heading text-[26px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.oidcLogout.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {context?.clientName
                ? t.pages.oidcLogout.clientDescription(context.clientName)
                : t.pages.oidcLogout.description}
            </p>
            {context?.signedInEmail && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t.pages.oidcLogout.signedInAs}:{' '}
                <span dir="ltr" className="font-medium text-foreground">
                  {context.signedInEmail}
                </span>
              </p>
            )}
          </div>

          {context?.postLogoutRedirectUri && (
            <div className="rounded-xl border border-border px-3.5 py-2.5">
              <div className="text-[11px] text-muted-foreground">
                {t.pages.oidcLogout.returnTargetLabel}
              </div>
              <div
                dir="ltr"
                className="mt-0.5 flex items-center gap-1 truncate font-mono text-xs text-foreground"
              >
                <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                <span className="truncate">
                  {context.postLogoutRedirectUri}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link
              href="/account"
              className="inline-flex h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              {t.pages.oidcLogout.staySignedInButton}
            </Link>
            <Button
              type="button"
              className="h-11"
              disabled={submitting}
              onClick={() => {
                void handleConfirmLogout();
              }}
            >
              {submitting
                ? t.pages.oidcLogout.confirmingButton
                : t.pages.oidcLogout.confirmButton}
            </Button>
          </div>
        </>
      )}
    </motion.div>
  );
}

export default function OAuthLogoutPage() {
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
            <div className="w-full max-w-[400px] space-y-4">
              <Skeleton className="mx-auto size-10 rounded-full" />
              <Skeleton className="mx-auto h-7 w-48" />
              <Skeleton className="h-12 w-full rounded-2xl" />
            </div>
          }
        >
          <OAuthLogoutContent />
        </React.Suspense>
      </main>
    </div>
  );
}
