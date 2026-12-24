'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
import {
  StepUpPanel,
  useStepUpStatus,
} from '@/components/console/step-up-panel';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError } from '@/lib/api';
import { truncateId } from '@/lib/format';
import {
  createPasskeyCredential,
  isPlatformAuthenticatorAvailable,
  isWebAuthnSupported,
  PasskeyClientError,
} from '@/lib/webauthn';

export type AuthenticatorPreference = 'platform' | 'cross-platform' | 'any';
type CeremonyPhase = 'form' | 'password' | 'biometric' | 'saving' | 'success';

const SUGGESTED_LABELS = [
  'MacBook Touch ID',
  'iPhone Face ID',
  'Windows Hello',
  'YubiKey 5',
] as const;

interface PasskeyEnrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnrolled: () => Promise<void>;
}

export function PasskeyEnrollDialog({
  open,
  onOpenChange,
  onEnrolled,
}: PasskeyEnrollDialogProps) {
  const { t } = useI18n();

  const [supported, setSupported] = React.useState(true);
  const [platformReady, setPlatformReady] = React.useState<boolean | null>(
    null,
  );
  const [preference, setPreference] =
    React.useState<AuthenticatorPreference>('any');
  const [passkeyName, setPasskeyName] = React.useState('');
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [phase, setPhase] = React.useState<CeremonyPhase>('form');
  const [usedStepUpCeremony, setUsedStepUpCeremony] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [enrolledResult, setEnrolledResult] = React.useState<{
    name: string;
    credentialId: string;
  } | null>(null);

  const {
    status: stepUpStatus,
    loading: stepUpLoading,
    isVerified: stepUpVerified,
    refresh: refreshStepUp,
    markVerified: markStepUpVerified,
  } = useStepUpStatus(open);

  const hasPassword = stepUpStatus?.hasPassword ?? true;

  React.useEffect(() => {
    let active = true;
    const webAuthnOk = isWebAuthnSupported();
    setSupported(webAuthnOk);
    if (!webAuthnOk) {
      setPlatformReady(false);
      return;
    }
    void isPlatformAuthenticatorAvailable().then((available) => {
      if (!active) return;
      setPlatformReady(available);
      setPreference((prev) => (prev === 'any' && available ? 'platform' : prev));
    });
    return () => {
      active = false;
    };
  }, []);

  const resetDialog = React.useCallback(() => {
    setPasskeyName('');
    setCurrentPassword('');
    setPhase('form');
    setUsedStepUpCeremony(false);
    setErrorMessage(null);
    setEnrolledResult(null);
    setPreference(platformReady ? 'platform' : 'any');
  }, [platformReady]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (phase === 'password' || phase === 'biometric' || phase === 'saving')) {
      return;
    }
    if (!nextOpen) {
      resetDialog();
    }
    onOpenChange(nextOpen);
  }

  function describePasskeyError(error: unknown): string {
    if (error instanceof PasskeyClientError) {
      switch (error.code) {
        case 'unsupported':
          return t.auth.passkeyUnsupported;
        case 'cancelled':
          return t.auth.passkeyCancelled;
        case 'already_registered':
          return t.auth.passkeyAlreadyRegistered;
        case 'domain_mismatch':
          return t.auth.passkeyDomainMismatch;
        default:
          return (
            error.message || t.security.passkeys.registerDialog.failedToast
          );
      }
    }
    if (error instanceof ApiError) {
      return error.message;
    }
    return t.security.passkeys.registerDialog.failedToast;
  }

  const canSubmit =
    supported &&
    passkeyName.trim().length > 0 &&
    (stepUpVerified || (hasPassword && currentPassword.length >= 1));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = passkeyName.trim();
    if (!trimmedName) return;
    if (!stepUpVerified && (!hasPassword || currentPassword.length < 1)) return;
    if (!supported) {
      setErrorMessage(t.auth.passkeyUnsupported);
      return;
    }

    setErrorMessage(null);
    setUsedStepUpCeremony(stepUpVerified);
    setPhase('password');
    const attachment = preference === 'any' ? undefined : preference;

    try {
      const { options, challengeId } = await api.beginPasskeyRegistration(
        stepUpVerified ? undefined : currentPassword,
        attachment,
      );
      setCurrentPassword('');
      setPhase('biometric');
      const assertion = await createPasskeyCredential(options);
      setPhase('saving');
      const result = await api.finishPasskeyRegistration({
        challengeId,
        response: assertion,
        name: trimmedName,
      });
      setEnrolledResult({
        name: trimmedName,
        credentialId: result.credentialId,
      });
      setPhase('success');
      toast.success(t.security.passkeys.registerDialog.successToast);
      await onEnrolled();
    } catch (error) {
      const message = describePasskeyError(error);
      setErrorMessage(message);
      setPhase('form');
      void refreshStepUp();
    }
  }

  const isBusy =
    phase === 'password' || phase === 'biometric' || phase === 'saving';

  const authenticatorOptions: Array<{
    id: AuthenticatorPreference;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'platform',
      title: t.security.passkeys.registerDialog.authenticatorPlatformTitle,
      description: t.security.passkeys.registerDialog.authenticatorPlatformDesc,
      icon: Fingerprint,
    },
    {
      id: 'cross-platform',
      title: t.security.passkeys.registerDialog.authenticatorCrossTitle,
      description: t.security.passkeys.registerDialog.authenticatorCrossDesc,
      icon: KeyRound,
    },
    {
      id: 'any',
      title: t.security.passkeys.registerDialog.authenticatorAnyTitle,
      description: t.security.passkeys.registerDialog.authenticatorAnyDesc,
      icon: ShieldCheck,
    },
  ];

  const steps: Array<{
    id: 'password' | 'biometric' | 'saving';
    label: string;
  }> = [
    {
      id: 'password',
      label: usedStepUpCeremony
        ? t.security.passkeys.registerDialog.stepVerifyIdentity
        : t.security.passkeys.registerDialog.stepVerifyPassword,
    },
    {
      id: 'biometric',
      label: t.security.passkeys.registerDialog.stepBiometricPrompt,
    },
    {
      id: 'saving',
      label: t.security.passkeys.registerDialog.stepSaveCredential,
    },
  ];

  const currentStepIndex =
    phase === 'password'
      ? 0
      : phase === 'biometric'
        ? 1
        : phase === 'saving'
          ? 2
          : -1;

  const hasPasswordlessMethod =
    (stepUpStatus?.passkeyCount ?? 0) > 0 ||
    (stepUpStatus?.linkedProviders.length ?? 0) > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        {phase === 'success' && enrolledResult ? (
          <div className="space-y-5">
            <DialogHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground">
                <CheckCircle2 className="size-5 text-brand-accent" />
              </div>
              <DialogTitle>
                {t.security.passkeys.registerDialog.successTitle}
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.registerDialog.successDescription(
                  enrolledResult.name,
                )}
              </DialogDescription>
            </DialogHeader>

            <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/60 px-3.5 text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.passkeys.columns.name}
                </span>
                <span className="font-medium text-foreground">
                  {enrolledResult.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.passkeys.columns.credentialId}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-foreground tabular-nums"
                >
                  {truncateId(enrolledResult.credentialId)}
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  resetDialog();
                  void refreshStepUp();
                }}
              >
                {t.security.passkeys.registerDialog.addAnotherButton}
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                {t.security.passkeys.registerDialog.doneButton}
              </Button>
            </DialogFooter>
          </div>
        ) : isBusy ? (
          <div className="space-y-5 py-1">
            <DialogHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground">
                <Fingerprint className="size-5 animate-pulse" />
              </div>
              <DialogTitle>
                {t.security.passkeys.registerDialog.ceremonyTitle}
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.registerDialog.ceremonyHint}
              </DialogDescription>
            </DialogHeader>

            <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/60 px-3.5 text-xs">
              {steps.map((step, index) => {
                const done = index < currentStepIndex;
                const active = index === currentStepIndex;
                return (
                  <div
                    key={step.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span
                      className={
                        active
                          ? 'font-medium text-foreground'
                          : done
                            ? 'text-foreground'
                            : 'text-muted-foreground'
                      }
                    >
                      {step.label}
                    </span>
                    {done ? (
                      <CheckCircle2 className="size-4 shrink-0 text-brand-accent" />
                    ) : active ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-foreground" />
                    ) : (
                      <span className="size-2 shrink-0 rounded-full bg-border" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Fingerprint className="size-4 text-muted-foreground" />
                <span>{t.security.passkeys.registerDialog.title}</span>
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.registerDialog.description}
              </DialogDescription>
            </DialogHeader>

            {!supported && (
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-xs text-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span>{t.security.passkeys.unsupportedNotice}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">
                    {t.security.passkeys.registerDialog.authenticatorLabel}
                  </Label>
                  {platformReady !== null && (
                    <span className="text-[11px] text-muted-foreground">
                      {platformReady
                        ? t.security.passkeys.registerDialog.quickBiometricReady
                        : t.security.passkeys.registerDialog
                            .quickBiometricUnavailable}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {authenticatorOptions.map((option) => {
                    const Icon = option.icon;
                    const selected = preference === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPreference(option.id)}
                        className={
                          selected
                            ? 'flex flex-col items-start gap-1 rounded-xl border border-foreground bg-surface-subtle px-3 py-2.5 text-start transition-colors'
                            : 'flex flex-col items-start gap-1 rounded-xl border border-border bg-background px-3 py-2.5 text-start transition-colors hover:bg-surface-subtle/60'
                        }
                      >
                        <Icon
                          className={
                            selected
                              ? 'size-4 text-foreground'
                              : 'size-4 text-muted-foreground'
                          }
                        />
                        <span className="text-xs font-medium text-foreground">
                          {option.title}
                        </span>
                        <span className="text-[11px] leading-snug text-muted-foreground">
                          {option.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="passkey-enroll-label" className="text-xs">
                  {t.security.passkeys.registerDialog.nameLabel}
                </Label>
                <Input
                  id="passkey-enroll-label"
                  required
                  minLength={1}
                  maxLength={80}
                  value={passkeyName}
                  onChange={(event) => setPasskeyName(event.target.value)}
                  placeholder={
                    t.security.passkeys.registerDialog.namePlaceholder
                  }
                />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                  <span className="text-[11px] text-muted-foreground">
                    {t.security.passkeys.registerDialog.suggestedLabels}:
                  </span>
                  {SUGGESTED_LABELS.map((label, index) => (
                    <React.Fragment key={label}>
                      {index > 0 && (
                        <span
                          aria-hidden="true"
                          className="text-[11px] text-border"
                        >
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPasskeyName(label)}
                        className="text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
                      >
                        {label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <StepUpPanel
                status={stepUpStatus}
                loading={stepUpLoading}
                onVerified={markStepUpVerified}
                onRefreshStatus={refreshStepUp}
              />

              {hasPassword && !stepUpVerified && (
                <div className="space-y-1.5">
                  {hasPasswordlessMethod && (
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {t.security.policyCard.stepUpOrUsePassword}
                    </div>
                  )}
                  <Label htmlFor="passkey-enroll-password" className="text-xs">
                    {t.security.passkeys.registerDialog.currentPasswordLabel}
                  </Label>
                  <Input
                    id="passkey-enroll-password"
                    type="password"
                    dir="ltr"
                    required={!hasPasswordlessMethod}
                    minLength={1}
                    maxLength={128}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t.security.policyCard.currentPasswordHint}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={!canSubmit}>
                <Fingerprint className="size-3.5" />
                <span>{t.security.passkeys.registerDialog.submit}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface PasskeyQuickActionProps {
  passkeyCount: number;
  onEnroll: () => void;
}

export function PasskeyQuickAction({
  passkeyCount,
  onEnroll,
}: PasskeyQuickActionProps) {
  const { t } = useI18n();
  const [supported, setSupported] = React.useState(true);
  const [platformReady, setPlatformReady] = React.useState<boolean | null>(
    null,
  );

  React.useEffect(() => {
    let active = true;
    const webAuthnOk = isWebAuthnSupported();
    setSupported(webAuthnOk);
    if (!webAuthnOk) {
      setPlatformReady(false);
      return;
    }
    void isPlatformAuthenticatorAvailable().then((available) => {
      if (active) setPlatformReady(available);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground">
          <Fingerprint className="size-4" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="font-heading text-sm font-semibold text-foreground">
              {t.security.passkeys.registerDialog.quickStatusTitle}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span
                className={
                  passkeyCount > 0 || platformReady
                    ? 'size-1.5 rounded-full bg-brand-accent'
                    : 'size-1.5 rounded-full bg-muted-foreground/45'
                }
              />
              <span>
                {platformReady
                  ? t.security.passkeys.registerDialog.quickBiometricReady
                  : t.security.passkeys.registerDialog
                      .quickBiometricUnavailable}
              </span>
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {passkeyCount > 0
              ? t.security.passkeys.registerDialog.quickStatusCount(
                  passkeyCount,
                )
              : t.security.passkeys.registerDialog.quickStatusEmpty}
          </p>
        </div>
      </div>

      <Button
        type="button"
        size="sm"
        className="min-h-[40px] shrink-0 whitespace-nowrap"
        disabled={!supported}
        onClick={onEnroll}
      >
        <Fingerprint className="size-3.5" />
        <span>{t.security.passkeys.registerDialog.quickEnrollButton}</span>
      </Button>
    </div>
  );
}
