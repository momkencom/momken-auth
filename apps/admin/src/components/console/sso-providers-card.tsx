'use client';

import * as React from 'react';
import { GitBranch, Globe, KeyRound } from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type AdminFederationProvider,
  type AdminFederationProvidersResponse,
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

  React.useEffect(() => {
    if (!federationConfig) return;
    const next: Partial<Record<FederationProviderKey, ProviderDraft>> = {};
    for (const provider of federationConfig.providers) {
      next[provider.provider] = toDraft(provider);
    }
    setDrafts(next);
  }, [federationConfig]);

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

                  <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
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
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
