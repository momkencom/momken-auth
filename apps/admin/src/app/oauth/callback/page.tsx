'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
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
import { CopyButton } from '@/components/console/copy-button';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError, type OidcTokenResult } from '@/lib/api';

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = decodeURIComponent(
      Array.from(atob(padded))
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function OAuthCallbackContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const code = searchParams.get('code') ?? '';
  const state = searchParams.get('state') ?? '';
  const oauthError = searchParams.get('error') ?? '';
  const oauthErrorDesc = searchParams.get('error_description') ?? '';

  const [loading, setLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [tokens, setTokens] = React.useState<OidcTokenResult | null>(null);
  const [userInfo, setUserInfo] = React.useState<Record<string, unknown> | null>(
    null,
  );
  const [revoking, setRevoking] = React.useState(false);
  const exchangedRef = React.useRef(false);

  React.useEffect(() => {
    if (oauthError) {
      setErrorMessage(
        oauthErrorDesc ? `${oauthError}: ${oauthErrorDesc}` : oauthError,
      );
      setLoading(false);
      return;
    }

    if (!code || !state) {
      setErrorMessage('Missing code or state parameter in OAuth callback.');
      setLoading(false);
      return;
    }

    if (exchangedRef.current) return;
    exchangedRef.current = true;

    async function exchange() {
      try {
        const storedRaw = sessionStorage.getItem(`momken_pkce_tx_${state}`);
        if (!storedRaw) {
          throw new Error(
            'PKCE verifier transaction not found in sessionStorage for this state.',
          );
        }
        const tx = JSON.parse(storedRaw) as {
          verifier: string;
          clientId: string;
          redirectUri: string;
          state: string;
        };
        sessionStorage.removeItem(`momken_pkce_tx_${state}`);

        const tokenRes = await api.exchangeOAuthCode({
          grantType: 'authorization_code',
          clientId: tx.clientId,
          code,
          redirectUri: tx.redirectUri,
          codeVerifier: tx.verifier,
        });
        setTokens(tokenRes);

        const info = await api.getOidcUserInfo(tokenRes.access_token);
        setUserInfo(info);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Token exchange failed',
        );
      } finally {
        setLoading(false);
      }
    }

    void exchange();
  }, [code, state, oauthError, oauthErrorDesc]);

  async function handleRevokeTest() {
    if (!tokens) return;
    setRevoking(true);
    try {
      await api.revokeOAuthToken(tokens.refresh_token ?? tokens.access_token);
      toast.success(t.pages.oidcCallback.revokedToast);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setRevoking(false);
    }
  }

  const idClaims = tokens ? decodeJwtPayload(tokens.id_token) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="w-full max-w-2xl space-y-4"
    >
      <Card className="gap-6 rounded-2xl py-8 shadow-none">
        <CardHeader className="px-6 pb-0">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <KeyRound className="size-3.5" />
            <span>{t.brand.shortName}</span>
          </div>
          <CardTitle className="mt-1 font-heading text-xl font-semibold">
            {t.pages.oidcCallback.title}
          </CardTitle>
          <CardDescription className="text-xs">
            {t.pages.oidcCallback.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 px-6 pt-0">
          {loading ? (
            <div className="space-y-3 pt-2">
              <p className="text-xs text-muted-foreground">
                {t.pages.oidcCallback.exchanging}
              </p>
              <Skeleton className="h-24 w-full" />
            </div>
          ) : errorMessage ? (
            <div className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-4 text-xs">
              <div className="flex items-center gap-2 font-medium text-destructive">
                <ShieldAlert className="size-4" />
                <span>{t.pages.oidcCallback.errorTitle}</span>
              </div>
              <p className="text-muted-foreground" dir="ltr">
                {errorMessage}
              </p>
            </div>
          ) : tokens ? (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-accent/30 bg-brand-accent/8 px-3.5 py-2.5 text-brand-accent">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="size-4" />
                  <span>{t.pages.oidcCallback.tokenSummary}</span>
                </div>
                <span dir="ltr" className="font-mono">
                  {tokens.scope} · {tokens.expires_in}s
                </span>
              </div>

              {idClaims && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">
                      {t.pages.oidcCallback.idTokenClaims}
                    </span>
                    <CopyButton
                      value={JSON.stringify(idClaims, null, 2)}
                      label={t.pages.oidcCallback.idTokenClaims}
                    />
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-56 overflow-auto rounded-xl border border-border bg-surface-subtle p-3.5 font-mono text-[11px] text-foreground"
                  >
                    {JSON.stringify(idClaims, null, 2)}
                  </pre>
                </div>
              )}

              {userInfo && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">
                      {t.pages.oidcCallback.userInfoResponse}
                    </span>
                    <CopyButton
                      value={JSON.stringify(userInfo, null, 2)}
                      label={t.pages.oidcCallback.userInfoResponse}
                    />
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-56 overflow-auto rounded-xl border border-border bg-surface-subtle p-3.5 font-mono text-[11px] text-foreground"
                  >
                    {JSON.stringify(userInfo, null, 2)}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  disabled={revoking}
                  onClick={handleRevokeTest}
                >
                  {t.pages.oidcCallback.revokeTestButton}
                </Button>
                <Link
                  href="/"
                  className="inline-flex h-8 items-center rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/85"
                >
                  {t.pages.backToConsole}
                </Link>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function OAuthCallbackPage() {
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
            <Card className="w-full max-w-2xl py-6 shadow-none">
              <CardContent className="space-y-3 px-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          }
        >
          <OAuthCallbackContent />
        </React.Suspense>
      </main>
    </div>
  );
}
