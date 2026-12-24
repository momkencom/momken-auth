'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  ExternalLink,
  Fingerprint,
  KeyRound,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { SsoButtons } from '@/components/console/sso-buttons';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type BootstrapStatus,
  type PasswordPolicy,
  type PrincipalProfile,
  type QrCreateResult,
} from '@/lib/api';
import {
  DEFAULT_PASSWORD_POLICY,
  describePasswordPolicy,
  getPasswordPolicyErrorMessage,
} from '@/lib/password-policy';
import {
  getPasskeyAssertion,
  isWebAuthnSupported,
  PasskeyClientError,
} from '@/lib/webauthn';

const ConsoleShell = dynamic(
  () =>
    import('@/components/console/console-shell').then((m) => m.ConsoleShell),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen items-center justify-center bg-background p-8">
        <div className="w-full max-w-4xl space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
          <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        </div>
      </div>
    ),
  },
);

const QrCodeDisplay = dynamic(
  () =>
    import('@/components/console/qr-code-display').then((m) => m.QrCodeDisplay),
  {
    ssr: false,
    loading: () => <Skeleton className="size-48 rounded-2xl" />,
  },
);

type GateState =
  | { status: 'checking' }
  | { status: 'bootstrap'; bootstrap: BootstrapStatus }
  | { status: 'unauthenticated'; adminEmail: string }
  | { status: 'forbidden'; profile: PrincipalProfile }
  | { status: 'strong_auth_required'; profile: PrincipalProfile }
  | { status: 'password_expired'; profile: PrincipalProfile }
  | { status: 'authenticated'; profile: PrincipalProfile };

export function AuthGate() {
  const { t } = useI18n();
  const tRef = React.useRef(t);
  tRef.current = t;

  const [gate, setGate] = React.useState<GateState>({ status: 'checking' });

  // Bootstrap form
  const [bootstrapPassword, setBootstrapPassword] = React.useState('');
  const [bootstrapConfirm, setBootstrapConfirm] = React.useState('');
  const [bootstrapName, setBootstrapName] = React.useState('');
  const [bootstrapBusy, setBootstrapBusy] = React.useState(false);

  // Login + MFA state
  const [email, setEmail] = React.useState('admin@momken.com');
  const [password, setPassword] = React.useState('');
  const [loginBusy, setLoginBusy] = React.useState(false);
  const [passkeyBusy, setPasskeyBusy] = React.useState(false);
  const [passkeySupported, setPasskeySupported] = React.useState(true);
  const [cookieBlockedNotice, setCookieBlockedNotice] = React.useState(false);
  const [mfaChallengeToken, setMfaChallengeToken] = React.useState<
    string | null
  >(null);
  const [mfaTab, setMfaTab] = React.useState<'code' | 'recovery'>('code');
  const [mfaInput, setMfaInput] = React.useState('');

  // Password reset modal
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetTab, setResetTab] = React.useState<'request' | 'confirm'>(
    'request',
  );
  const [resetEmail, setResetEmail] = React.useState('');
  const [resetToken, setResetToken] = React.useState('');
  const [resetNewPassword, setResetNewPassword] = React.useState('');
  const [resetBusy, setResetBusy] = React.useState(false);
  const [passwordPolicy, setPasswordPolicy] = React.useState<PasswordPolicy>(
    DEFAULT_PASSWORD_POLICY,
  );

  // QR Sign-in state
  const [loginMethod, setLoginMethod] = React.useState<'password' | 'qr'>(
    'password',
  );
  const [qrSession, setQrSession] = React.useState<QrCreateResult | null>(null);
  const [qrLoading, setQrLoading] = React.useState(false);
  const [qrTerminalState, setQrTerminalState] = React.useState<
    'expired' | 'denied' | null
  >(null);
  const [qrSecondsLeft, setQrSecondsLeft] = React.useState(0);

  const checkAuthState = React.useCallback(async (afterLogin = false) => {
    setGate({ status: 'checking' });
    try {
      const profile = await api.getMe();
      setCookieBlockedNotice(false);
      if (profile.role !== 'admin') {
        setGate({ status: 'forbidden', profile });
      } else if (profile.strongAuthRequired && !profile.hasStrongAuth) {
        setGate({ status: 'strong_auth_required', profile });
      } else if (profile.passwordExpired) {
        setGate({ status: 'password_expired', profile });
      } else {
        if (afterLogin) {
          toast.success(tRef.current.auth.signInSuccess);
        }
        setGate({ status: 'authenticated', profile });
      }
      return;
    } catch (error) {
      if (afterLogin) {
        setCookieBlockedNotice(true);
        toast.error(tRef.current.auth.cookieBlockedToast);
      } else if (!(error instanceof ApiError) || error.status !== 401) {
        // Continue to check bootstrap status even if /me returned another error
      }
    }

    try {
      const bootstrap = await api.getBootstrapStatus();
      setEmail(bootstrap.adminEmail);
      setResetEmail(bootstrap.adminEmail);
      if (bootstrap.bootstrapRequired) {
        setGate({ status: 'bootstrap', bootstrap });
      } else {
        setGate({
          status: 'unauthenticated',
          adminEmail: bootstrap.adminEmail,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : tRef.current.auth.apiUnreachable,
      );
      setGate({
        status: 'unauthenticated',
        adminEmail: 'admin@momken.com',
      });
    }
  }, []);

  React.useEffect(() => {
    void checkAuthState();
  }, [checkAuthState]);

  React.useEffect(() => {
    setPasskeySupported(isWebAuthnSupported());
  }, []);

  React.useEffect(() => {
    if (!resetOpen) return;
    let active = true;
    void api
      .getPasswordPolicy()
      .then((policy) => {
        if (active) setPasswordPolicy(policy);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [resetOpen]);

  const startQrSession = React.useCallback(async () => {
    setQrLoading(true);
    setQrTerminalState(null);
    try {
      const created = await api.createQrLogin();
      setQrSession(created);
      const diff = Math.max(
        0,
        Math.floor((new Date(created.expiresAt).getTime() - Date.now()) / 1000),
      );
      setQrSecondsLeft(diff);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : tRef.current.auth.apiUnreachable,
      );
    } finally {
      setQrLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (
      gate.status === 'unauthenticated' &&
      !mfaChallengeToken &&
      loginMethod === 'qr' &&
      !qrSession &&
      !qrTerminalState &&
      !qrLoading
    ) {
      void startQrSession();
    }
  }, [
    gate.status,
    mfaChallengeToken,
    loginMethod,
    qrSession,
    qrTerminalState,
    qrLoading,
    startQrSession,
  ]);

  React.useEffect(() => {
    if (
      gate.status !== 'unauthenticated' ||
      mfaChallengeToken ||
      loginMethod !== 'qr' ||
      !qrSession ||
      qrTerminalState
    ) {
      return;
    }

    const countdownId = window.setInterval(() => {
      const left = Math.max(
        0,
        Math.floor(
          (new Date(qrSession.expiresAt).getTime() - Date.now()) / 1000,
        ),
      );
      setQrSecondsLeft(left);
      if (left <= 0) {
        setQrTerminalState('expired');
      }
    }, 1000);

    const pollId = window.setInterval(async () => {
      try {
        const res = await api.pollQrLogin({
          qrSessionId: qrSession.qrSessionId,
          pollSecret: qrSession.pollSecret,
        });
        if (res.status === 'authenticated') {
          window.clearInterval(pollId);
          window.clearInterval(countdownId);
          setQrSession(null);
          await checkAuthState(true);
        } else if (res.status === 'denied' || res.status === 'expired') {
          window.clearInterval(pollId);
          window.clearInterval(countdownId);
          setQrTerminalState(res.status);
        }
      } catch {
        // Ignore transient network errors while polling
      }
    }, 2000);

    return () => {
      window.clearInterval(countdownId);
      window.clearInterval(pollId);
    };
  }, [
    gate.status,
    mfaChallengeToken,
    loginMethod,
    qrSession,
    qrTerminalState,
    checkAuthState,
  ]);

  async function handleBootstrapSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (bootstrapPassword.length < 12) {
      toast.error(t.auth.passwordMinError);
      return;
    }
    if (bootstrapPassword !== bootstrapConfirm) {
      toast.error(t.auth.passwordMismatchError);
      return;
    }

    setBootstrapBusy(true);
    try {
      const result = await api.bootstrapAdmin({
        password: bootstrapPassword,
        displayName:
          bootstrapName.trim() || t.brand.administratorFallback,
      });
      const loginResult = await api.login({
        email: result.email,
        password: bootstrapPassword,
      });
      setBootstrapPassword('');
      setBootstrapConfirm('');
      if ('authenticated' in loginResult && loginResult.authenticated) {
        await checkAuthState(true);
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.claimFailed,
      );
    } finally {
      setBootstrapBusy(false);
    }
  }

  async function handleLoginSubmit(event: React.FormEvent) {
    event.preventDefault();
    setCookieBlockedNotice(false);
    setLoginBusy(true);
    try {
      const result = await api.login({
        email: email.trim(),
        password,
      });
      if ('mfaRequired' in result && result.mfaRequired) {
        setMfaChallengeToken(result.challengeToken);
        setMfaInput('');
        setMfaTab('code');
        toast.info(t.auth.enterTotpInfo);
      } else {
        setPassword('');
        await checkAuthState(true);
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.signInFailed,
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function handlePasskeyLogin() {
    if (!passkeySupported) {
      toast.error(t.auth.passkeyUnsupported);
      return;
    }
    setCookieBlockedNotice(false);
    setPasskeyBusy(true);
    try {
      const { options, challengeId } = await api.beginPasskeyAuthentication();
      const response = await getPasskeyAssertion(options);
      await api.finishPasskeyAuthentication({ challengeId, response });
      setPassword('');
      await checkAuthState(true);
    } catch (error) {
      if (error instanceof PasskeyClientError) {
        if (error.code === 'cancelled') toast.error(t.auth.passkeyCancelled);
        else if (error.code === 'domain_mismatch')
          toast.error(t.auth.passkeyDomainMismatch);
        else if (error.code === 'unsupported')
          toast.error(t.auth.passkeyUnsupported);
        else toast.error(error.message || t.auth.passkeyAuthFailed);
      } else {
        toast.error(
          error instanceof ApiError ? error.message : t.auth.passkeyAuthFailed,
        );
      }
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleMfaSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!mfaChallengeToken) return;
    setCookieBlockedNotice(false);
    setLoginBusy(true);
    try {
      await api.completeMfaChallenge({
        challengeToken: mfaChallengeToken,
        ...(mfaTab === 'code'
          ? { code: mfaInput.trim() }
          : { recoveryCode: mfaInput.trim() }),
      });
      setPassword('');
      setMfaInput('');
      setMfaChallengeToken(null);
      await checkAuthState(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.verificationFailed,
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleRequestReset(event: React.FormEvent) {
    event.preventDefault();
    setResetBusy(true);
    try {
      await api.requestPasswordReset(resetEmail.trim());
      toast.success(t.auth.resetQueuedToast);
      setResetTab('confirm');
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.auth.resetRequestFailed,
      );
    } finally {
      setResetBusy(false);
    }
  }

  async function handleConfirmReset(event: React.FormEvent) {
    event.preventDefault();
    const policyError = getPasswordPolicyErrorMessage(
      resetNewPassword,
      passwordPolicy,
      t.security.policyCard,
      { email: resetEmail.trim() || undefined },
    );
    if (policyError) {
      toast.error(policyError);
      return;
    }
    setResetBusy(true);
    try {
      await api.confirmPasswordReset({
        token: resetToken.trim(),
        newPassword: resetNewPassword,
      });
      toast.success(t.auth.passwordUpdatedToast);
      setResetOpen(false);
      setResetToken('');
      setResetNewPassword('');
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.resetFailed,
      );
    } finally {
      setResetBusy(false);
    }
  }

  async function handleForbiddenSignOut() {
    await api.logout().catch(() => undefined);
    await checkAuthState();
  }

  if (gate.status === 'authenticated') {
    return (
      <ConsoleShell profile={gate.profile} onSignedOut={checkAuthState} />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
            <ShieldCheck className="size-4" />
          </div>
          <span className="font-heading text-[15px] font-semibold tracking-tight whitespace-nowrap">
            {t.brand.consoleName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {gate.status === 'checking' && (
          <div className="w-full max-w-[380px] space-y-4">
            <Skeleton className="mx-auto size-10 rounded-full" />
            <Skeleton className="mx-auto h-7 w-48" />
            <Skeleton className="h-11 w-full rounded-full" />
            <Skeleton className="h-11 w-full rounded-full" />
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        )}

        {gate.status === 'bootstrap' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-[380px] space-y-7"
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
                <KeyRound className="size-5" />
              </div>
              <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                {t.auth.claimTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t.auth.claimDescriptionPrefix}{' '}
                <span
                  dir="ltr"
                  className="inline-block font-mono text-[13px] font-medium text-foreground"
                >
                  {gate.bootstrap.adminEmail}
                </span>{' '}
                {t.auth.claimDescriptionSuffix}
              </p>
            </div>

            <form onSubmit={handleBootstrapSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="bootstrap-email" className="px-1 text-xs text-muted-foreground">
                  {t.auth.adminEmailLabel}
                </Label>
                <Input
                  id="bootstrap-email"
                  dir="ltr"
                  value={gate.bootstrap.adminEmail}
                  disabled
                  className="h-11 rounded-full px-4 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bootstrap-name" className="px-1 text-xs text-muted-foreground">
                  {t.auth.displayNameLabel}
                </Label>
                <Input
                  id="bootstrap-name"
                  className="h-11 rounded-full px-4"
                  value={bootstrapName}
                  onChange={(event) => setBootstrapName(event.target.value)}
                  placeholder={t.auth.displayNamePlaceholder}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bootstrap-password" className="px-1 text-xs text-muted-foreground">
                  {t.auth.passwordMinLabel}
                </Label>
                <Input
                  id="bootstrap-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={12}
                  className="h-11 rounded-full px-4"
                  value={bootstrapPassword}
                  onChange={(event) =>
                    setBootstrapPassword(event.target.value)
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bootstrap-confirm" className="px-1 text-xs text-muted-foreground">
                  {t.auth.confirmPasswordLabel}
                </Label>
                <Input
                  id="bootstrap-confirm"
                  type="password"
                  dir="ltr"
                  required
                  minLength={12}
                  className="h-11 rounded-full px-4"
                  value={bootstrapConfirm}
                  onChange={(event) =>
                    setBootstrapConfirm(event.target.value)
                  }
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={bootstrapBusy}
              >
                {bootstrapBusy
                  ? t.auth.initializing
                  : t.auth.createAdminSubmit}
              </Button>
            </form>
          </motion.div>
        )}

        {gate.status === 'unauthenticated' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-[380px] space-y-7"
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
                <ShieldCheck className="size-5" />
              </div>
              <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                {mfaChallengeToken ? t.auth.mfaTitle : t.auth.signInTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {mfaChallengeToken
                  ? t.auth.mfaDescription
                  : t.auth.signInDescription(gate.adminEmail)}
              </p>
            </div>

            <div>
              {cookieBlockedNotice && (
                <div className="mb-4 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-xs text-foreground">
                  {t.auth.cookieBlockedBanner}
                </div>
              )}
              {!mfaChallengeToken ? (
                <Tabs
                  value={loginMethod}
                  onValueChange={(value) =>
                    setLoginMethod(value === 'qr' ? 'qr' : 'password')
                  }
                >
                  <TabsList className="w-full rounded-full p-1">
                    <TabsTrigger value="password" className="rounded-full">
                      <Lock className="size-3.5" />
                      <span>{t.auth.passwordTab}</span>
                    </TabsTrigger>
                    <TabsTrigger value="qr" className="rounded-full">
                      <QrCode className="size-3.5" />
                      <span>{t.auth.qrTab}</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="password" className="pt-5">
                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="login-email" className="px-1 text-xs text-muted-foreground">
                          {t.auth.emailLabel}
                        </Label>
                        <Input
                          id="login-email"
                          type="email"
                          dir="ltr"
                          required
                          autoComplete="username"
                          className="h-11 rounded-full px-4"
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <Label htmlFor="login-password" className="text-xs text-muted-foreground">
                            {t.auth.passwordLabel}
                          </Label>
                          <button
                            type="button"
                            onClick={() => setResetOpen(true)}
                            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                          >
                            {t.auth.forgotPassword}
                          </button>
                        </div>
                        <Input
                          id="login-password"
                          type="password"
                          dir="ltr"
                          required
                          autoComplete="current-password"
                          className="h-11 rounded-full px-4"
                          value={password}
                          onChange={(event) =>
                            setPassword(event.target.value)
                          }
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-11 w-full"
                        disabled={loginBusy || passkeyBusy}
                      >
                        {loginBusy ? t.auth.signingIn : t.auth.signIn}
                      </Button>
                      <div className="flex items-center gap-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        <span>{t.auth.orDivider}</span>
                        <span className="h-px flex-1 bg-border" />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full"
                        disabled={loginBusy || passkeyBusy || !passkeySupported}
                        onClick={() => void handlePasskeyLogin()}
                      >
                        <Fingerprint className="size-4" />
                        <span>
                          {passkeyBusy
                            ? t.auth.passkeyAuthenticating
                            : t.auth.signInWithPasskey}
                        </span>
                      </Button>
                      <SsoButtons
                        disabled={loginBusy || passkeyBusy}
                        onAuthenticated={() => checkAuthState(true)}
                      />
                    </form>
                  </TabsContent>

                  <TabsContent value="qr" className="pt-5">
                    <div className="flex flex-col items-center gap-3 text-center">
                      <div className="text-xs font-medium text-foreground">
                        {t.auth.qrTitle}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t.auth.qrScanHint}
                      </p>

                      {qrLoading && !qrSession ? (
                        <Skeleton className="size-48 rounded-2xl" />
                      ) : qrTerminalState ? (
                        <div className="w-full space-y-3 rounded-2xl border border-border bg-surface-subtle p-5">
                          <p className="text-xs text-muted-foreground">
                            {qrTerminalState === 'denied'
                              ? t.auth.qrDenied
                              : t.auth.qrExpired}
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            className="min-h-[40px]"
                            onClick={() => void startQrSession()}
                          >
                            <RefreshCw className="size-3.5" />
                            <span>{t.auth.qrRegenerate}</span>
                          </Button>
                        </div>
                      ) : qrSession ? (
                        <>
                          {(() => {
                            const qrDisplayUrl =
                              typeof window !== 'undefined'
                                ? `${window.location.origin}/qr-approve?code=${encodeURIComponent(qrSession.code)}`
                                : qrSession.approveUrl;
                            const qrLocalLink = `/qr-approve?code=${encodeURIComponent(qrSession.code)}`;
                            return (
                              <>
                                <QrCodeDisplay
                                  value={qrDisplayUrl}
                                  size={184}
                                  downloadName="momken-qr-login.png"
                                  showCopy
                                  copyLabel={t.auth.qrOpenApprovePage}
                                />
                                <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                                  <span className="tabular-nums">
                                    {t.auth.qrExpiresIn(qrSecondsLeft)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void startQrSession()}
                                    className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
                                  >
                                    <RefreshCw className="size-3" />
                                    <span>{t.auth.qrRegenerate}</span>
                                  </button>
                                </div>
                                <Link
                                  href={qrLocalLink}
                                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-secondary dark:bg-transparent"
                                >
                                  <ExternalLink className="size-3.5" />
                                  <span>{t.auth.qrOpenApprovePage}</span>
                                </Link>
                              </>
                            );
                          })()}
                        </>
                      ) : null}
                    </div>
                  </TabsContent>
                </Tabs>
              ) : (
                <form onSubmit={handleMfaSubmit} className="space-y-4">
                  <Tabs
                    value={mfaTab}
                    onValueChange={(value) => {
                      setMfaTab(value === 'recovery' ? 'recovery' : 'code');
                      setMfaInput('');
                    }}
                  >
                    <TabsList className="w-full rounded-full p-1">
                      <TabsTrigger value="code" className="rounded-full">
                        {t.auth.authenticatorTab}
                      </TabsTrigger>
                      <TabsTrigger value="recovery" className="rounded-full">
                        {t.auth.recoveryCodeTab}
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="code" className="pt-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="mfa-totp-code" className="px-1 text-xs text-muted-foreground">
                          {t.auth.totpCodeLabel}
                        </Label>
                        <Input
                          id="mfa-totp-code"
                          dir="ltr"
                          inputMode="numeric"
                          required
                          minLength={6}
                          maxLength={8}
                          value={mfaInput}
                          onChange={(event) =>
                            setMfaInput(event.target.value)
                          }
                          placeholder={t.auth.totpCodePlaceholder}
                          className="h-11 rounded-full px-4 font-mono tracking-widest"
                        />
                      </div>
                    </TabsContent>
                    <TabsContent value="recovery" className="pt-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="mfa-recovery-code" className="px-1 text-xs text-muted-foreground">
                          {t.auth.recoveryCodeLabel}
                        </Label>
                        <Input
                          id="mfa-recovery-code"
                          dir="ltr"
                          required
                          minLength={8}
                          maxLength={32}
                          value={mfaInput}
                          onChange={(event) =>
                            setMfaInput(event.target.value)
                          }
                          placeholder={t.auth.recoveryCodePlaceholder}
                          className="h-11 rounded-full px-4 font-mono uppercase"
                        />
                      </div>
                    </TabsContent>
                  </Tabs>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      disabled={loginBusy}
                      onClick={() => {
                        setMfaChallengeToken(null);
                        setMfaInput('');
                      }}
                    >
                      <ArrowLeft className="size-3.5 rtl:rotate-180" />
                      <span>{t.common.back}</span>
                    </Button>
                    <Button
                      type="submit"
                      className="h-11 flex-1"
                      disabled={loginBusy}
                    >
                      {loginBusy
                        ? t.auth.verifying
                        : t.auth.verifyAndContinue}
                    </Button>
                  </div>
                </form>
              )}
            </div>

            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <Link href="/register" className="hover:text-foreground hover:underline">
                {t.auth.createAccountLink}
              </Link>
              <span>·</span>
              <Link href="/account" className="hover:text-foreground hover:underline">
                {t.auth.accountPortalLink}
              </Link>
            </div>
          </motion.div>
        )}

        {gate.status === 'strong_auth_required' && (
          <div className="w-full max-w-[380px] space-y-6 text-center">
            <div className="flex flex-col items-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground">
                <ShieldAlert className="size-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {t.auth.strongAuthRequiredTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t.auth.strongAuthRequiredBody}
              </p>
            </div>
            <div className="space-y-2.5">
              <Link
                href="/account"
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
              >
                {t.auth.openAccountSecurityButton}
              </Link>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={handleForbiddenSignOut}
              >
                {t.auth.signOutAndSwitch}
              </Button>
            </div>
          </div>
        )}

        {gate.status === 'password_expired' && (
          <div className="w-full max-w-[380px] space-y-6 text-center">
            <div className="flex flex-col items-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground">
                <KeyRound className="size-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {t.auth.passwordExpiredTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t.auth.passwordExpiredBody}
              </p>
            </div>
            <div className="space-y-2.5">
              <Link
                href="/account"
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
              >
                {t.auth.openAccountPasswordButton}
              </Link>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={handleForbiddenSignOut}
              >
                {t.auth.signOutAndSwitch}
              </Button>
            </div>
          </div>
        )}

        {gate.status === 'forbidden' && (
          <div className="w-full max-w-[380px] space-y-6 text-center">
            <div className="flex flex-col items-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-destructive/12 text-destructive">
                <ShieldAlert className="size-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {t.auth.adminRoleRequiredTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t.auth.adminRoleRequiredBody(
                  gate.profile.email ?? gate.profile.principalId,
                  gate.profile.role === 'admin'
                    ? t.common.admin
                    : t.common.user,
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={handleForbiddenSignOut}
            >
              {t.auth.signOutAndSwitch}
            </Button>
          </div>
        )}
      </main>

      {/* Password Reset Dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.auth.resetPasswordTitle}</DialogTitle>
            <DialogDescription>
              {t.auth.resetPasswordDescription}
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={resetTab}
            onValueChange={(value) =>
              setResetTab(value === 'confirm' ? 'confirm' : 'request')
            }
          >
            <TabsList className="w-full">
              <TabsTrigger value="request">
                {t.auth.requestTokenTab}
              </TabsTrigger>
              <TabsTrigger value="confirm">{t.auth.applyTokenTab}</TabsTrigger>
            </TabsList>

            <TabsContent value="request" className="pt-3">
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">
                    {t.auth.accountEmailLabel}
                  </Label>
                  <Input
                    id="reset-email"
                    type="email"
                    dir="ltr"
                    required
                    value={resetEmail}
                    onChange={(event) => setResetEmail(event.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={resetBusy}
                    onClick={() => setResetOpen(false)}
                  >
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={resetBusy}>
                    {resetBusy ? t.auth.sending : t.auth.sendResetEmail}
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="confirm" className="pt-3">
              <form onSubmit={handleConfirmReset} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-token">{t.auth.resetTokenLabel}</Label>
                  <Input
                    id="reset-token"
                    dir="ltr"
                    required
                    value={resetToken}
                    onChange={(event) => setResetToken(event.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reset-new-password">
                    {t.pages.account.newPasswordLabel}
                  </Label>
                  <Input
                    id="reset-new-password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={passwordPolicy.passwordMinLength}
                    maxLength={128}
                    value={resetNewPassword}
                    onChange={(event) =>
                      setResetNewPassword(event.target.value)
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {describePasswordPolicy(
                      passwordPolicy,
                      t.security.policyCard,
                    )}
                  </p>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={resetBusy}
                    onClick={() => setResetOpen(false)}
                  >
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={resetBusy}>
                    {resetBusy ? t.auth.updating : t.auth.resetPasswordSubmit}
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
