'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Fingerprint,
  GitBranch,
  Globe,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type FederationProviderKey,
  type StepUpStatus,
} from '@/lib/api';
import {
  getPasskeyAssertion,
  isWebAuthnSupported,
  PasskeyClientError,
} from '@/lib/webauthn';

export function isStepUpCurrentlyValid(
  stepUpValidUntil: string | null | undefined,
): boolean {
  if (!stepUpValidUntil) return false;
  const ms = Date.parse(stepUpValidUntil);
  return Number.isFinite(ms) && ms > Date.now();
}

export function useStepUpStatus(active: boolean) {
  const [status, setStatus] = React.useState<StepUpStatus | null>(null);
  const [loading, setLoading] = React.useState(false);

  const refresh = React.useCallback(async (): Promise<StepUpStatus | null> => {
    setLoading(true);
    try {
      const next = await api.getStepUpStatus();
      setStatus(next);
      return next;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!active) return;
    void refresh();
  }, [active, refresh]);

  const markVerified = React.useCallback((stepUpValidUntil: string) => {
    setStatus((prev) =>
      prev
        ? { ...prev, stepUpValidUntil }
        : {
            hasPassword: false,
            passkeyCount: 0,
            linkedProviders: [],
            stepUpValidUntil,
            stepUpTtlMs: 300_000,
          },
    );
  }, []);

  const isVerified = isStepUpCurrentlyValid(status?.stepUpValidUntil);

  return {
    status,
    loading,
    isVerified,
    refresh,
    markVerified,
  };
}

interface StepUpPanelProps {
  status: StepUpStatus | null;
  loading?: boolean;
  disabled?: boolean;
  onVerified: (stepUpValidUntil: string) => void;
  onRefreshStatus: () => Promise<StepUpStatus | null>;
}

function formatVerifiedUntilTime(iso: string, locale: 'en' | 'ar'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function StepUpPanel({
  status,
  loading = false,
  disabled = false,
  onVerified,
  onRefreshStatus,
}: StepUpPanelProps) {
  const { locale, t } = useI18n();
  const [busyProvider, setBusyProvider] = React.useState<
    FederationProviderKey | 'passkey' | null
  >(null);
  const [passkeySupported, setPasskeySupported] = React.useState(true);

  const popupRef = React.useRef<Window | null>(null);
  const pollTimerRef = React.useRef<number | null>(null);
  const onVerifiedRef = React.useRef(onVerified);
  onVerifiedRef.current = onVerified;
  const onRefreshStatusRef = React.useRef(onRefreshStatus);
  onRefreshStatusRef.current = onRefreshStatus;

  const stopPolling = React.useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    setPasskeySupported(isWebAuthnSupported());
  }, []);

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        intent?: string;
        stepUpValidUntil?: string;
        error?: string;
      } | null;

      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setBusyProvider(null);
        if (data.stepUpValidUntil) {
          onVerifiedRef.current(data.stepUpValidUntil);
        }
        toast.success(t.security.policyCard.stepUpSuccessToast);
        void onRefreshStatusRef.current();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setBusyProvider(null);
        toast.error(data.error || t.security.policyCard.stepUpFailedToast);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [stopPolling, t.security.policyCard.stepUpFailedToast, t.security.policyCard.stepUpSuccessToast]);

  async function handleSsoStepUp(provider: FederationProviderKey) {
    setBusyProvider(provider);
    try {
      const { url } = await api.beginSsoStepUp(provider);
      const popup = window.open(
        url,
        'momken_sso_step_up_popup',
        'width=600,height=700',
      );
      if (!popup) {
        setBusyProvider(null);
        toast.error(t.security.policyCard.stepUpPopupBlocked);
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setBusyProvider(null);
        void onRefreshStatusRef.current();
      }, 500);
    } catch (error) {
      setBusyProvider(null);
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.policyCard.stepUpFailedToast,
      );
    }
  }

  async function handlePasskeyStepUp() {
    if (!passkeySupported) {
      toast.error(t.auth.passkeyUnsupported);
      return;
    }
    setBusyProvider('passkey');
    try {
      const { options, challengeId } = await api.beginPasskeyStepUp();
      const response = await getPasskeyAssertion(options);
      const verified = await api.finishPasskeyStepUp({ challengeId, response });
      onVerified(verified.stepUpValidUntil);
      toast.success(t.security.policyCard.stepUpSuccessToast);
      await onRefreshStatus();
    } catch (error) {
      if (error instanceof PasskeyClientError) {
        if (error.code === 'cancelled') toast.error(t.auth.passkeyCancelled);
        else if (error.code === 'domain_mismatch')
          toast.error(t.auth.passkeyDomainMismatch);
        else if (error.code === 'unsupported')
          toast.error(t.auth.passkeyUnsupported);
        else toast.error(error.message || t.security.policyCard.stepUpFailedToast);
      } else {
        toast.error(
          error instanceof ApiError
            ? error.message
            : t.security.policyCard.stepUpFailedToast,
        );
      }
    } finally {
      setBusyProvider(null);
    }
  }

  if (loading && !status) {
    return null;
  }

  if (!status) {
    return null;
  }

  const verified = isStepUpCurrentlyValid(status.stepUpValidUntil);
  if (verified && status.stepUpValidUntil) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-subtle/60 px-3.5 py-2.5 text-xs text-foreground">
        <CheckCircle2 className="size-4 shrink-0 text-brand-accent" />
        <span className="font-medium tabular-nums">
          {t.security.policyCard.stepUpReadyBadge(
            formatVerifiedUntilTime(status.stepUpValidUntil, locale),
          )}
        </span>
      </div>
    );
  }

  const linkedSso = status.linkedProviders.filter(
    (p): p is FederationProviderKey => p === 'google' || p === 'github',
  );
  const canUsePasskey = status.passkeyCount > 0 && passkeySupported;
  const hasPasswordlessOptions = linkedSso.length > 0 || canUsePasskey;

  if (!hasPasswordlessOptions) {
    if (status.hasPassword) {
      return null;
    }
    return (
      <div className="rounded-xl border border-border bg-surface-subtle/60 px-3.5 py-2.5 text-xs text-muted-foreground">
        {t.security.policyCard.stepUpNoMethodHint}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-surface-subtle/60 p-3.5">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-foreground">
            {t.security.policyCard.stepUpTitle}
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {t.security.policyCard.stepUpDescription}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {linkedSso.map((provider) => {
          const isGoogle = provider === 'google';
          const label = isGoogle
            ? t.security.sso.googleLabel
            : t.security.sso.githubLabel;
          const isThisBusy = busyProvider === provider;
          return (
            <Button
              key={provider}
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[38px] bg-background whitespace-nowrap"
              disabled={disabled || busyProvider !== null}
              onClick={() => void handleSsoStepUp(provider)}
            >
              {isThisBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : isGoogle ? (
                <Globe className="size-3.5" />
              ) : (
                <GitBranch className="size-3.5" />
              )}
              <span>
                {isThisBusy
                  ? t.security.policyCard.stepUpVerifying
                  : t.security.policyCard.stepUpWithSsoButton(label)}
              </span>
            </Button>
          );
        })}

        {canUsePasskey && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[38px] bg-background whitespace-nowrap"
            disabled={disabled || busyProvider !== null}
            onClick={() => void handlePasskeyStepUp()}
          >
            {busyProvider === 'passkey' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Fingerprint className="size-3.5" />
            )}
            <span>
              {busyProvider === 'passkey'
                ? t.security.policyCard.stepUpVerifying
                : t.security.policyCard.stepUpWithPasskeyButton}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}
