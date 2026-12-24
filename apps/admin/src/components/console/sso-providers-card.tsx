'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type AdminFederationProvider,
  type AdminFederationProvidersResponse,
  type FederationProviderDiagnostics,
  type FederationProviderKey,
} from '@/lib/api';

interface SsoProvidersCardProps {
  loading: boolean;
  federationConfig: AdminFederationProvidersResponse | null;
  onRefresh: () => Promise<void>;
}

interface ProviderDraft {
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  allowedDomainsText: string;
}

function toDraft(provider: AdminFederationProvider): ProviderDraft {
  return {
    enabled: provider.enabled,
    clientId: provider.clientId,
    clientSecret: '',
    allowedDomainsText: provider.allowedDomains.join(', '),
  };
}

export function SsoProvidersCard({
  loading,
  federationConfig,
  onRefresh,
}: SsoProvidersCardProps) {
  const { t } = useI18n();
  const [drafts, setDrafts] = React.useState<
    Partial<Record<FederationProviderKey, ProviderDraft>>
  >({});
  const [savingProvider, setSavingProvider] =
    React.useState<FederationProviderKey | null>(null);
  const [diagProvider, setDiagProvider] =
    React.useState<FederationProviderKey | null>(null);
  const [diagLoading, setDiagLoading] = React.useState(false);
  const [diagnostics, setDiagnostics] =
    React.useState<FederationProviderDiagnostics | null>(null);
  const [testingProvider, setTestingProvider] =
    React.useState<FederationProviderKey | null>(null);
  const popupRef = React.useRef<Window | null>(null);
  const pollTimerRef = React.useRef<number | null>(null);
  const onRefreshRef = React.useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const stopPolling = React.useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (!federationConfig) return;
    const next: Partial<Record<FederationProviderKey, ProviderDraft>> = {};
    for (const provider of federationConfig.providers) {
      next[provider.provider] = toDraft(provider);
    }
    setDrafts(next);
  }, [federationConfig]);

  const loadDiagnostics = React.useCallback(
    async (provider: FederationProviderKey) => {
      setDiagLoading(true);
      try {
        const result = await api.getAdminFederationDiagnostics(provider);
        setDiagnostics(result);
      } catch (error) {
        toast.error(
          error instanceof ApiError
            ? error.message
            : t.security.sso.diagnosticsFailed,
        );
        setDiagnostics(null);
      } finally {
        setDiagLoading(false);
      }
    },
    [t.security.sso.diagnosticsFailed],
  );

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      const data = event.data as { type?: string; error?: string } | null;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        const tested = testingProvider;
        popupRef.current = null;
        setTestingProvider(null);
        if (tested) {
          const label =
            tested === 'google'
              ? t.security.sso.googleLabel
              : t.security.sso.githubLabel;
          toast.success(t.security.sso.testSuccessToast(label));
          void loadDiagnostics(tested);
        }
        void onRefreshRef.current();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setTestingProvider(null);
        toast.error(data.error || t.security.sso.authFailed);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [loadDiagnostics, stopPolling, t.security.sso, testingProvider]);

  function openDiagnostics(provider: FederationProviderKey) {
    setDiagProvider(provider);
    setDiagnostics(null);
    void loadDiagnostics(provider);
  }

  async function handleLaunchTestLink(provider: FederationProviderKey) {
    setTestingProvider(provider);
    try {
      const { url } = await api.beginAdminFederationTestLink(provider);
      const popup = window.open(
        url,
        'momken_sso_diag_popup',
        'width=600,height=700',
      );
      if (!popup) {
        setTestingProvider(null);
        toast.error(t.security.sso.popupBlocked);
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setTestingProvider(null);
        void loadDiagnostics(provider);
        void onRefreshRef.current();
      }, 500);
    } catch (error) {
      setTestingProvider(null);
      toast.error(
        error instanceof ApiError ? error.message : t.security.sso.authFailed,
      );
    }
  }

  function updateDraft(
    provider: FederationProviderKey,
    patch: Partial<ProviderDraft>,
  ) {
    setDrafts((prev) => {
      const base =
        prev[provider] ??
        ({
          enabled: false,
          clientId: '',
          clientSecret: '',
          allowedDomainsText: '',
        } satisfies ProviderDraft);
      return {
        ...prev,
        [provider]: { ...base, ...patch },
      };
    });
  }

  async function handleSave(provider: FederationProviderKey) {
    const draft = drafts[provider];
    if (!draft) return;
    setSavingProvider(provider);
    try {
      const allowedDomains = draft.allowedDomainsText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      await api.updateAdminFederationProvider(provider, {
        enabled: draft.enabled,
        clientId: draft.clientId.trim(),
        ...(draft.clientSecret.trim().length > 0
          ? { clientSecret: draft.clientSecret.trim() }
          : {}),
        allowedDomains,
      });

      const label =
        provider === 'google'
          ? t.security.sso.googleLabel
          : t.security.sso.githubLabel;
      toast.success(t.security.sso.savedToast(label));
      updateDraft(provider, { clientSecret: '' });
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.sso.saveFailedToast,
      );
    } finally {
      setSavingProvider(null);
    }
  }

  async function handleClearSecret(provider: FederationProviderKey) {
    setSavingProvider(provider);
    try {
      await api.updateAdminFederationProvider(provider, { clearSecret: true });
      const label =
        provider === 'google'
          ? t.security.sso.googleLabel
          : t.security.sso.githubLabel;
      toast.success(t.security.sso.savedToast(label));
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.sso.saveFailedToast,
      );
    } finally {
      setSavingProvider(null);
    }
  }

  const displayCallbackUrl =
    typeof window !== 'undefined' &&
    (!federationConfig?.callbackUrl ||
      federationConfig.callbackUrl.startsWith('http://localhost'))
      ? `${window.location.origin}/auth/callback`
      : (federationConfig?.callbackUrl ?? '');

  return (
    <Card className="gap-4 py-5 shadow-none">
      <CardHeader className="px-5 pb-0">
        <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
          <KeyRound className="size-4 text-muted-foreground" />
          <span>{t.security.sso.adminCardTitle}</span>
        </CardTitle>
        <CardDescription className="mt-0.5 text-xs">
          {t.security.sso.adminCardDescription}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 px-5 pt-0">
        {displayCallbackUrl && (
          <div className="space-y-1.5 border-t border-border/70 pt-4">
            <div className="text-xs font-medium text-muted-foreground">
              {t.security.sso.callbackUrlLabel}
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2">
              <code
                dir="ltr"
                className="truncate font-mono text-xs text-foreground"
              >
                {displayCallbackUrl}
              </code>
              <CopyButton
                value={displayCallbackUrl}
                label={t.security.sso.callbackUrlCopyLabel}
              />
            </div>
          </div>
        )}

        {loading && !federationConfig ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(federationConfig?.providers ?? []).map((providerConfig) => {
              const key = providerConfig.provider;
              const isGoogle = key === 'google';
              const label = isGoogle
                ? t.security.sso.googleLabel
                : t.security.sso.githubLabel;
              const draft = drafts[key] ?? toDraft(providerConfig);
              const isSaving = savingProvider === key;
              const secretSourceText =
                providerConfig.secretSource === 'database'
                  ? t.security.sso.secretSourceDb
                  : providerConfig.secretSource === 'env'
                    ? t.security.sso.secretSourceEnv
                    : t.security.sso.secretSourceNone;

              return (
                <div
                  key={key}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-surface-subtle/60 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-full border border-border bg-background text-foreground">
                        {isGoogle ? (
                          <Globe className="size-4" />
                        ) : (
                          <GitBranch className="size-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          {label}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span
                            className={
                              providerConfig.configured
                                ? 'size-1.5 rounded-full bg-brand-accent'
                                : 'size-1.5 rounded-full bg-muted-foreground/45'
                            }
                          />
                          <span>
                            {providerConfig.configured
                              ? t.security.sso.configuredLabel
                              : t.security.sso.notConfiguredLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {t.security.sso.enabledLabel}
                      </span>
                      <Switch
                        checked={draft.enabled}
                        disabled={isSaving}
                        onCheckedChange={(checked) =>
                          updateDraft(key, { enabled: checked })
                        }
                        aria-label={`${label} ${t.security.sso.enabledLabel}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`sso-${key}-client-id`} className="text-xs">
                        {t.security.sso.clientIdLabel}
                      </Label>
                      <Input
                        id={`sso-${key}-client-id`}
                        dir="ltr"
                        className="rounded-xl bg-background font-mono text-xs"
                        value={draft.clientId}
                        onChange={(event) =>
                          updateDraft(key, { clientId: event.target.value })
                        }
                        placeholder={
                          isGoogle
                            ? '000000000000-xxxx.apps.googleusercontent.com'
                            : 'Ov23liXXXXXXXXXXXXXX'
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor={`sso-${key}-secret`} className="text-xs">
                          {t.security.sso.clientSecretLabel}
                        </Label>
                        <span className="text-[11px] text-muted-foreground">
                          {secretSourceText}
                        </span>
                      </div>
                      <Input
                        id={`sso-${key}-secret`}
                        type="password"
                        dir="ltr"
                        autoComplete="new-password"
                        className="rounded-xl bg-background font-mono text-xs"
                        value={draft.clientSecret}
                        onChange={(event) =>
                          updateDraft(key, { clientSecret: event.target.value })
                        }
                        placeholder={
                          providerConfig.hasSecret
                            ? t.security.sso.secretConfiguredPlaceholder
                            : t.security.sso.secretUnsetPlaceholder
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`sso-${key}-domains`} className="text-xs">
                        {t.security.sso.allowedDomainsLabel}
                      </Label>
                      <Input
                        id={`sso-${key}-domains`}
                        dir="ltr"
                        className="rounded-xl bg-background font-mono text-xs"
                        value={draft.allowedDomainsText}
                        onChange={(event) =>
                          updateDraft(key, {
                            allowedDomainsText: event.target.value,
                          })
                        }
                        placeholder={t.security.sso.allowedDomainsPlaceholder}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        {t.security.sso.allowedDomainsHint}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSaving}
                      onClick={() => openDiagnostics(key)}
                    >
                      <Stethoscope className="size-3.5" />
                      <span>{t.security.sso.diagnosticsButton}</span>
                    </Button>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {providerConfig.secretSource === 'database' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSaving}
                          className="text-xs text-muted-foreground hover:text-destructive"
                          onClick={() => void handleClearSecret(key)}
                        >
                          {t.security.sso.clearSecretButton}
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => void handleSave(key)}
                      >
                        {isSaving
                          ? t.security.sso.savingButton
                          : t.security.sso.saveButton}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <Dialog
        open={diagProvider !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDiagProvider(null);
            setDiagnostics(null);
          }
        }}
      >
        <DialogContent className="flex max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="min-w-0 shrink-0 border-b border-border/70 px-6 py-4 pe-12">
            <DialogTitle className="flex min-w-0 items-center gap-2">
              <Stethoscope className="size-4 shrink-0" />
              <span className="truncate">
                {diagProvider
                  ? t.security.sso.diagnosticsTitle(
                      diagProvider === 'google'
                        ? t.security.sso.googleLabel
                        : t.security.sso.githubLabel,
                    )
                  : ''}
              </span>
            </DialogTitle>
            <DialogDescription>
              {t.security.sso.diagnosticsDescription}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-6 py-4">
            {diagLoading && !diagnostics ? (
              <div className="space-y-3 py-2">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-32 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <p className="text-center text-xs text-muted-foreground">
                  {t.security.sso.diagnosticsLoading}
                </p>
              </div>
            ) : diagnostics ? (
              <div className="min-w-0 space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
                  <div className="bg-background px-3.5 py-2.5">
                    <div className="text-[11px] text-muted-foreground">
                      {t.security.sso.diagnosticsMetricsLinked}
                    </div>
                    <div className="mt-0.5 font-heading text-xl font-semibold tabular-nums text-foreground">
                      {diagnostics.linkedPrincipalCount}
                    </div>
                  </div>
                  <div className="bg-background px-3.5 py-2.5">
                    <div className="text-[11px] text-muted-foreground">
                      {t.security.sso.diagnosticsMetricsLogins}
                    </div>
                    <div className="mt-0.5 font-heading text-xl font-semibold tabular-nums text-foreground">
                      {diagnostics.recentLogins24h}
                    </div>
                  </div>
                  <div className="bg-background px-3.5 py-2.5">
                    <div className="text-[11px] text-muted-foreground">
                      {t.security.sso.diagnosticsMetricsDenied}
                    </div>
                    <div className="mt-0.5 font-heading text-xl font-semibold tabular-nums text-foreground">
                      {diagnostics.recentDenied24h}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-medium text-foreground">
                    {t.security.sso.diagnosticsChecksTitle}
                  </div>
                  <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                    {diagnostics.checks.map((check) => (
                      <div
                        key={check.id}
                        className="flex items-start justify-between gap-3 py-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-medium text-foreground">
                            {check.label}
                          </div>
                          <div className="break-words text-[11px] text-muted-foreground">
                            {check.detail}
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-foreground">
                          {check.status === 'pass' ? (
                            <CheckCircle2 className="size-3.5 text-brand-accent" />
                          ) : check.status === 'warn' ? (
                            <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <XCircle className="size-3.5 text-destructive" />
                          )}
                          <span className="capitalize">{check.status}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-medium text-foreground">
                    {t.security.sso.diagnosticsProtocolTitle}
                  </div>
                  <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="shrink-0 text-muted-foreground">
                        {t.security.sso.diagnosticsAuthorizeEndpoint}
                      </span>
                      <span
                        dir="ltr"
                        className="min-w-0 truncate font-mono text-[11px] text-foreground"
                      >
                        {diagnostics.authorizeEndpoint}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="shrink-0 text-muted-foreground">
                        {t.security.sso.diagnosticsTokenEndpoint}
                      </span>
                      <span
                        dir="ltr"
                        className="min-w-0 truncate font-mono text-[11px] text-foreground"
                      >
                        {diagnostics.tokenEndpoint}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="shrink-0 text-muted-foreground">
                        {t.security.sso.diagnosticsScopesLabel}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono text-[11px] text-foreground"
                      >
                        {diagnostics.scopes.join(' · ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="shrink-0 text-muted-foreground">
                        {t.security.sso.diagnosticsPkceLabel}
                      </span>
                      <span className="font-medium text-foreground">
                        {diagnostics.pkceRequired
                          ? t.security.sso.diagnosticsPkceEnabled
                          : t.security.sso.diagnosticsPkceOptional}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="font-medium text-foreground">
                    {t.security.sso.diagnosticsPreviewTitle}
                  </div>
                  {diagnostics.previewAuthorizeUrl ? (
                    <>
                      <div className="flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-surface-subtle px-3 py-2">
                        <code
                          dir="ltr"
                          className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground"
                        >
                          {diagnostics.previewAuthorizeUrl}
                        </code>
                        <CopyButton
                          value={diagnostics.previewAuthorizeUrl}
                          label={t.security.sso.diagnosticsPreviewCopyLabel}
                          size="xs"
                        />
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-medium text-muted-foreground">
                          {t.security.sso.diagnosticsParamsTitle}
                        </div>
                        <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                          {diagnostics.previewParams.map((param) => (
                            <div
                              key={param.key}
                              className="flex items-start justify-between gap-3 py-1.5"
                            >
                              <span
                                dir="ltr"
                                className="shrink-0 font-mono text-[11px] font-medium text-muted-foreground"
                              >
                                {param.key}
                              </span>
                              <span
                                dir="ltr"
                                className="min-w-0 break-all text-end font-mono text-[11px] text-foreground"
                              >
                                {param.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="rounded-xl border border-border bg-surface-subtle/50 px-3.5 py-2.5 text-[11px] text-muted-foreground">
                      {t.security.sso.diagnosticsNoClientId}
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
            {diagnostics ? (
              <p className="min-w-0 truncate text-[11px] text-muted-foreground">
                {diagnostics.enabled && diagnostics.configured
                  ? t.security.sso.callbackUrlLabel + ': ' + diagnostics.callbackUrl
                  : t.security.sso.testDisabledHint}
              </p>
            ) : (
              <span />
            )}
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {diagnostics && (
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    !diagnostics.enabled ||
                    !diagnostics.configured ||
                    testingProvider !== null
                  }
                  onClick={() => void handleLaunchTestLink(diagnostics.provider)}
                >
                  {testingProvider === diagnostics.provider ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="size-3.5" />
                  )}
                  <span>
                    {testingProvider === diagnostics.provider
                      ? t.security.sso.testingButton
                      : t.security.sso.launchTestButton}
                  </span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDiagProvider(null);
                  setDiagnostics(null);
                }}
              >
                {t.common.close}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
