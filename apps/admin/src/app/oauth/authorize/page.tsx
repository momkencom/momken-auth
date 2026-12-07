'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { InlineSignInForm } from '@/components/console/inline-sign-in-card';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type OidcAuthorizeContext,
  type PrincipalProfile,
} from '@/lib/api';

function OAuthAuthorizeContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();

  const clientId =
    searchParams.get('client_id') ?? searchParams.get('clientId') ?? '';
  const redirectUri =
    searchParams.get('redirect_uri') ?? searchParams.get('redirectUri') ?? '';
  const scope = searchParams.get('scope') ?? 'openid';
  const codeChallenge =
    searchParams.get('code_challenge') ??
    searchParams.get('codeChallenge') ??
    '';
  const codeChallengeMethod =
    searchParams.get('code_challenge_method') ??
    searchParams.get('codeChallengeMethod') ??
    'S256';
  const state = searchParams.get('state') ?? undefined;
  const nonce = searchParams.get('nonce') ?? undefined;

  const [loading, setLoading] = React.useState(true);
  const [contextError, setContextError] = React.useState<string | null>(null);
  const [context, setContext] = React.useState<OidcAuthorizeContext | null>(
    null,
  );
  const [profile, setProfile] = React.useState<PrincipalProfile | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadState = React.useCallback(async () => {
    setLoading(true);
    setContextError(null);

    if (
      !clientId ||
      !redirectUri ||
      !codeChallenge ||
      codeChallengeMethod !== 'S256'
    ) {
      setContextError(t.pages.oidcConsent.invalidDesc);
      setLoading(false);
      return;
    }

    try {
      const [ctx, me] = await Promise.all([
        api.getAuthorizeContext({
          clientId,
          redirectUri,
          scope,
          codeChallenge,
          codeChallengeMethod: 'S256',
          state,
          nonce,
        }),
        api.getMe().catch(() => null),
      ]);
      setContext(ctx);
      setProfile(me);
    } catch (error) {
      setContextError(
        error instanceof ApiError
          ? error.message
          : t.pages.oidcConsent.invalidDesc,
      );
    } finally {
      setLoading(false);
    }
  }, [
    clientId,
    redirectUri,
    scope,
    codeChallenge,
    codeChallengeMethod,
    state,
    nonce,
    t.pages.oidcConsent.invalidDesc,
  ]);

  React.useEffect(() => {
    void loadState();
  }, [loadState]);

  async function handleApprove() {
    if (!context) return;
    setSubmitting(true);
    try {
      const res = await api.authorizeConsent({
        clientId: context.clientId,
        redirectUri: context.redirectUri,
        scope: context.scopes.join(' '),
        codeChallenge,
        codeChallengeMethod: 'S256',
        state,
        nonce,
      });
      const target = new URL(res.redirectUri);
      target.searchParams.set('code', res.code);
      if (res.state) {
        target.searchParams.set('state', res.state);
      }
      window.location.assign(target.toString());
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
      setSubmitting(false);
    }
  }

  function handleDeny() {
    if (!context) return;
    const target = new URL(context.redirectUri);
    target.searchParams.set('error', 'access_denied');
    if (state) {
      target.searchParams.set('state', state);
    }
    window.location.assign(target.toString());
  }

  function describeScope(scopeName: string): string {
    switch (scopeName) {
      case 'openid':
        return t.pages.oidcConsent.scopeDescriptions.openid;
      case 'profile':
        return t.pages.oidcConsent.scopeDescriptions.profile;
      case 'email':
        return t.pages.oidcConsent.scopeDescriptions.email;
      case 'offline_access':
        return t.pages.oidcConsent.scopeDescriptions.offline_access;
      default:
        return scopeName;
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
        {loading ? (
          <CardContent className="space-y-3 px-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        ) : contextError || !context ? (
          <>
            <CardHeader className="px-6 pb-0">
              <div className="flex items-center gap-2 text-xs font-medium text-destructive">
                <ShieldAlert className="size-4" />
                <span>{t.pages.oidcConsent.invalidTitle}</span>
              </div>
              <CardTitle className="mt-1 font-heading text-xl font-semibold">
                {t.pages.oidcConsent.invalidTitle}
              </CardTitle>
              <CardDescription className="text-xs">
                {contextError ?? t.pages.oidcConsent.invalidDesc}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 pt-0">
              <Link
                href="/"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted"
              >
                {t.pages.backToConsole}
              </Link>
            </CardContent>
          </>
        ) : !profile ? (
          <>
            <CardHeader className="px-6 pb-0">
              <CardTitle className="font-heading text-xl font-semibold">
                {context.clientName}
              </CardTitle>
              <CardDescription className="text-xs">
                {t.pages.oidcConsent.signInToAuthorize}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 pt-0">
              <InlineSignInForm onAuthenticated={loadState} />
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader className="px-6 pb-0">
              <div className="text-xs text-muted-foreground">
                {t.pages.oidcConsent.signedInAs}:{' '}
                <span dir="ltr" className="font-medium text-foreground">
                  {profile.email ?? profile.principalId}
                </span>
              </div>
              <CardTitle className="mt-1 font-heading text-xl font-semibold">
                {t.pages.oidcConsent.title}
              </CardTitle>
              <CardDescription className="text-xs">
                {t.pages.oidcConsent.clientRequestsAccess(context.clientName)}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 px-6 pt-0 text-xs">
              <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
                <div className="font-medium text-foreground">
                  {t.pages.oidcConsent.requestedScopes}
                </div>
                <div className="divide-y divide-border">
                  {context.scopes.map((scopeItem) => (
                    <div
                      key={scopeItem}
                      className="flex items-start gap-2.5 py-2 first:pt-1 last:pb-0"
                    >
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div dir="ltr" className="font-mono font-medium">
                          {scopeItem}
                        </div>
                        <div className="text-muted-foreground">
                          {describeScope(scopeItem)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-border px-3 py-2">
                <div className="text-[11px] text-muted-foreground">
                  {t.pages.oidcConsent.redirectTarget}
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 flex items-center gap-1 truncate font-mono text-xs text-foreground"
                >
                  <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                  <span className="truncate">{context.redirectUri}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[46px]"
                  disabled={submitting}
                  onClick={handleDeny}
                >
                  {t.pages.oidcConsent.denyButton}
                </Button>
                <Button
                  type="button"
                  className="min-h-[46px]"
                  disabled={submitting}
                  onClick={handleApprove}
                >
                  {submitting
                    ? t.pages.oidcConsent.approving
                    : t.pages.oidcConsent.approveButton}
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </motion.div>
  );
}

export default function OAuthAuthorizePage() {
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
                <Skeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          }
        >
          <OAuthAuthorizeContent />
        </React.Suspense>
      </main>
    </div>
  );
}
