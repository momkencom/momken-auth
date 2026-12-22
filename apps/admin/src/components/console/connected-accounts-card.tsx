'use client';

import * as React from 'react';
import { GitBranch, Globe, Link2, Loader2, ShieldAlert, Unlink } from 'lucide-react';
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
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type FederationProviderKey,
  type LinkedIdentityItem,
  type PublicFederationProvider,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp } from '@/lib/format';

interface ConnectedAccountsCardProps {
  identities: LinkedIdentityItem[];
  onRefresh: () => Promise<void>;
}

const PROVIDERS: FederationProviderKey[] = ['google', 'github'];

export function ConnectedAccountsCard({
  identities,
  onRefresh,
}: ConnectedAccountsCardProps) {
  const { locale, t } = useI18n();
  const [enabledProviders, setEnabledProviders] = React.useState<
    Set<FederationProviderKey>
  >(new Set());
  const [connectingProvider, setConnectingProvider] =
    React.useState<FederationProviderKey | null>(null);
  const [disconnectTarget, setDisconnectTarget] =
    React.useState<FederationProviderKey | null>(null);
  const [disconnectBusy, setDisconnectBusy] = React.useState(false);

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
    let cancelled = false;
    api
      .listPublicSsoProviders()
      .then((res: { providers: PublicFederationProvider[] }) => {
        if (!cancelled) {
          setEnabledProviders(
            new Set(res.providers.filter((p) => p.enabled).map((p) => p.provider)),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setEnabledProviders(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as { type?: string; error?: string } | null;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        const linked = connectingProvider;
        popupRef.current = null;
        setConnectingProvider(null);
        if (linked) {
          const label =
            linked === 'google'
              ? t.security.sso.googleLabel
              : t.security.sso.githubLabel;
          toast.success(t.security.sso.connectedToast(label));
        }
        void onRefreshRef.current();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        toast.error(data.error || t.security.sso.authFailed);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [connectingProvider, stopPolling, t.security.sso]);

  async function handleConnect(provider: FederationProviderKey) {
    setConnectingProvider(provider);
    try {
      const { url } = await api.beginSsoLink(provider);
      const popup = window.open(url, 'momken_sso_link_popup', 'width=600,height=700');
      if (!popup) {
        setConnectingProvider(null);
        toast.error(t.security.sso.popupBlocked);
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        void onRefreshRef.current();
      }, 500);
    } catch (error) {
      setConnectingProvider(null);
      toast.error(
        error instanceof ApiError ? error.message : t.security.sso.authFailed,
      );
    }
  }

  async function handleConfirmDisconnect() {
    if (!disconnectTarget) return;
    setDisconnectBusy(true);
    try {
      await api.unlinkIdentity(disconnectTarget);
      const label =
        disconnectTarget === 'google'
          ? t.security.sso.googleLabel
          : t.security.sso.githubLabel;
      toast.success(t.security.sso.disconnectedToast(label));
      setDisconnectTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.sso.disconnectFailedToast,
      );
    } finally {
      setDisconnectBusy(false);
    }
  }

  const visibleProviders = PROVIDERS.filter(
    (provider) =>
      enabledProviders.has(provider) ||
      identities.some((identity) => identity.provider === provider),
  );

  if (visibleProviders.length === 0) {
    return null;
  }

  return (
    <>
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="px-5 pb-0">
          <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
            <Link2 className="size-4 text-muted-foreground" />
            <span>{t.security.sso.connectedTitle}</span>
          </CardTitle>
          <CardDescription className="mt-0.5 text-xs">
            {t.security.sso.connectedDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5 pt-0">
          <div className="divide-y divide-border/70 border-t border-border/70">
            {visibleProviders.map((provider) => {
              const linked = identities.find((item) => item.provider === provider);
              const isGoogle = provider === 'google';
              const label = isGoogle
                ? t.security.sso.googleLabel
                : t.security.sso.githubLabel;
              const isConnecting = connectingProvider === provider;

              return (
                <div
                  key={provider}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground">
                      {isGoogle ? (
                        <Globe className="size-4" />
                      ) : (
                        <GitBranch className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <span>{label}</span>
                        {linked && (
                          <span className="size-1.5 rounded-full bg-brand-accent" />
                        )}
                      </div>
                      {linked ? (
                        <div className="mt-0.5 space-y-0.5 text-xs text-muted-foreground">
                          <div dir="ltr" className="truncate">
                            {linked.email || linked.displayName || linked.providerUserId}
                          </div>
                          <div className="tabular-nums">
                            {t.security.sso.linkedSincePrefix}{' '}
                            {formatTimestamp(linked.linkedAt, locale)}
                            {linked.lastUsedAt
                              ? ` · ${t.security.sso.lastUsedPrefix} ${formatRelativeTime(linked.lastUsedAt, locale)}`
                              : ''}
                          </div>
                        </div>
                      ) : (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t.security.sso.notConnected}
                        </p>
                      )}
                    </div>
                  </div>

                  {linked ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[38px] shrink-0 whitespace-nowrap text-destructive hover:text-destructive"
                      onClick={() => setDisconnectTarget(provider)}
                    >
                      <Unlink className="size-3.5" />
                      <span>{t.security.sso.disconnectButton}</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[38px] shrink-0 whitespace-nowrap"
                      disabled={connectingProvider !== null}
                      onClick={() => void handleConnect(provider)}
                    >
                      {isConnecting ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Link2 className="size-3.5" />
                      )}
                      <span>
                        {isConnecting
                          ? t.security.sso.connecting
                          : t.security.sso.connectButton}
                      </span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => {
          if (!open && !disconnectBusy) setDisconnectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              <span>
                {t.security.sso.disconnectTitle(
                  disconnectTarget === 'google'
                    ? t.security.sso.googleLabel
                    : t.security.sso.githubLabel,
                )}
              </span>
            </DialogTitle>
            <DialogDescription>
              {t.security.sso.disconnectDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={disconnectBusy}
              onClick={() => setDisconnectTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={disconnectBusy}
              onClick={() => void handleConfirmDisconnect()}
            >
              {t.security.sso.confirmDisconnect}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
