'use client';

import * as React from 'react';
import { GitBranch, Globe, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type FederationProviderKey,
  type PublicFederationProvider,
} from '@/lib/api';

interface SsoButtonsProps {
  onAuthenticated: () => Promise<void> | void;
  disabled?: boolean;
}

export function SsoButtons({
  onAuthenticated,
  disabled = false,
}: SsoButtonsProps) {
  const { t } = useI18n();
  const [providers, setProviders] = React.useState<PublicFederationProvider[]>(
    [],
  );
  const [activeProvider, setActiveProvider] =
    React.useState<FederationProviderKey | null>(null);
  const popupRef = React.useRef<Window | null>(null);
  const pollTimerRef = React.useRef<number | null>(null);
  const onAuthenticatedRef = React.useRef(onAuthenticated);
  onAuthenticatedRef.current = onAuthenticated;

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
      .then((res) => {
        if (!cancelled) {
          setProviders(res.providers.filter((p) => p.enabled));
        }
      })
      .catch(() => {
        if (!cancelled) setProviders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        error?: string;
        provider?: string;
        autoLinked?: boolean;
      } | null;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setActiveProvider(null);
        if (data.autoLinked) {
          const providerLabel =
            data.provider === 'google'
              ? t.security.sso.googleLabel
              : data.provider === 'github'
                ? t.security.sso.githubLabel
                : (data.provider ?? 'SSO');
          toast.info(t.security.sso.autoLinkedToast(providerLabel));
        }
        void onAuthenticatedRef.current();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setActiveProvider(null);
        toast.error(data.error || t.security.sso.authFailed);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [stopPolling, t.security.sso]);

  async function handleStartSso(provider: FederationProviderKey) {
    setActiveProvider(provider);
    try {
      const { url } = await api.beginSsoLogin(provider);
      const popup = window.open(url, 'momken_sso_popup', 'width=600,height=700');
      if (!popup) {
        setActiveProvider(null);
        toast.error(t.security.sso.popupBlocked);
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setActiveProvider(null);
        try {
          await api.getMe();
          await onAuthenticatedRef.current();
        } catch {
          // User closed popup before completing authentication
        }
      }, 500);
    } catch (error) {
      setActiveProvider(null);
      toast.error(
        error instanceof ApiError ? error.message : t.security.sso.authFailed,
      );
    }
  }

  if (providers.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {providers.map(({ provider }) => {
        const isGoogle = provider === 'google';
        const isBusy = activeProvider === provider;
        const label = isGoogle
          ? t.security.sso.continueWithGoogle
          : t.security.sso.continueWithGitHub;

        return (
          <Button
            key={provider}
            type="button"
            variant="outline"
            className="h-11 w-full"
            disabled={disabled || activeProvider !== null}
            onClick={() => void handleStartSso(provider)}
          >
            {isBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isGoogle ? (
              <Globe className="size-4" />
            ) : (
              <GitBranch className="size-4" />
            )}
            <span>{isBusy ? t.security.sso.connecting : label}</span>
          </Button>
        );
      })}
    </div>
  );
}
