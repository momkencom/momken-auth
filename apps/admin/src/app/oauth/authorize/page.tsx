'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
  const rawPrompt = searchParams.get('prompt');
  const prompt: 'consent' | 'login' | 'none' | undefined =
    rawPrompt === 'consent' || rawPrompt === 'login' || rawPrompt === 'none'
      ? rawPrompt
      : undefined;

  const [loading, setLoading] = React.useState(true);
  const [contextError, setContextError] = React.useState<string | null>(null);
  const [context, setContext] = React.useState<OidcAuthorizeContext | null>(
    null,
  );
  const [profile, setProfile] = React.useState<PrincipalProfile | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [autoApproveFailed, setAutoApproveFailed] = React.useState(false);
  const autoApprovedKeyRef = React.useRef<string | null>(null);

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
          prompt,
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
    prompt,
    t.pages.oidcConsent.invalidDesc,
  ]);

  React.useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleApprove = React.useCallback(async () => {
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
        prompt,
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
      setAutoApproveFailed(true);
      setSubmitting(false);
    }
  }, [context, codeChallenge, state, nonce, prompt, t.common.loadingFailed]);

  const shouldAutoApprove =
    !loading &&
    !contextError &&
    !autoApproveFailed &&
    Boolean(profile) &&
    Boolean(context) &&
    context?.consentRequired === false &&
    prompt !== 'consent';

  const autoApproveKey = shouldAutoApprove && context && profile
    ? `${profile.principalId}:${context.clientId}:${context.redirectUri}:${context.scopes.join(' ')}:${codeChallenge}:${state ?? ''}`
    : null;

  React.useEffect(() => {
    if (!autoApproveKey || autoApprovedKeyRef.current === autoApproveKey) {
      return;
    }
    autoApprovedKeyRef.current = autoApproveKey;
    void handleApprove();
  }, [autoApproveKey, handleApprove]);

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

  const newScopesSet = React.useMemo(
    () => new Set(context?.newlyRequestedScopes ?? []),
    [context?.newlyRequestedScopes],
  );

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
      ) : contextError || !context ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-destructive/12 text-destructive">
              <ShieldAlert className="size-5" />
            </div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              {t.pages.oidcConsent.invalidTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {contextError ?? t.pages.oidcConsent.invalidDesc}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            {t.pages.backToConsole}
          </Link>
        </>
      ) : !profile ? (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <ShieldCheck className="size-5" />
            </div>
            <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {context.clientName}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.oidcConsent.signInToAuthorize}
            </p>
          </div>
          <InlineSignInForm onAuthenticated={loadState} />
        </>
      ) : shouldAutoApprove ? (
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
            <Loader2 className="size-5 animate-spin" />
          </div>
          <h1 className="font-heading text-[24px] leading-tight font-semibold tracking-tight text-foreground">
            {t.pages.oidcConsent.continuingTitle(context.clientName)}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t.pages.oidcConsent.continuingDesc}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
              <ShieldCheck className="size-5" />
            </div>
            <h1 className="font-heading text-[26px] leading-tight font-semibold tracking-tight text-foreground">
              {t.pages.oidcConsent.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t.pages.oidcConsent.clientRequestsAccess(context.clientName)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.pages.oidcConsent.signedInAs}:{' '}
              <span dir="ltr" className="font-medium text-foreground">
                {profile.email ?? profile.principalId}
              </span>
            </p>
          </div>

          <div className="space-y-4 text-xs">
            {context.hasExistingConsent &&
              context.newlyRequestedScopes.length > 0 && (
                <div className="rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-muted-foreground">
                  {t.pages.oidcConsent.expandedAccessNote}
                </div>
              )}

            <div className="space-y-2 rounded-2xl border border-border bg-surface-subtle p-4">
              <div className="font-medium text-foreground">
                {t.pages.oidcConsent.requestedScopes}
              </div>
              <div className="divide-y divide-border">
                {context.scopes.map((scopeItem) => {
                  const isNew =
                    context.hasExistingConsent && newScopesSet.has(scopeItem);
                  return (
                    <div
                      key={scopeItem}
                      className="flex items-start gap-2.5 py-2.5 first:pt-1 last:pb-0"
                    >
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-brand-accent" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            dir="ltr"
                            className="font-mono font-medium text-foreground"
                          >
                            {scopeItem}
                          </span>
                          {isNew && (
                            <span className="text-[11px] font-medium text-brand-accent">
                              {t.pages.oidcConsent.newScopeTag}
                            </span>
                          )}
                        </div>
                        <div className="text-muted-foreground">
                          {describeScope(scopeItem)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {context.consentPolicy === 'remember' && (
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                {t.pages.oidcConsent.rememberNote}
              </p>
            )}

            <div className="rounded-xl border border-border px-3.5 py-2.5">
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
                className="h-11"
                disabled={submitting}
                onClick={handleDeny}
              >
                {t.pages.oidcConsent.denyButton}
              </Button>
              <Button
                type="button"
                className="h-11"
                disabled={submitting}
                onClick={() => {
                  void handleApprove();
                }}
              >
                {submitting
                  ? t.pages.oidcConsent.approving
                  : t.pages.oidcConsent.approveButton}
              </Button>
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}

export default function OAuthAuthorizePage() {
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
          <OAuthAuthorizeContent />
        </React.Suspense>
      </main>
    </div>
  );
}
