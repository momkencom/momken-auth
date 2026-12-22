'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Fingerprint, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/components/console/i18n-provider';
import { SsoButtons } from '@/components/console/sso-buttons';
import { api, ApiError } from '@/lib/api';
import {
  getPasskeyAssertion,
  isWebAuthnSupported,
  PasskeyClientError,
} from '@/lib/webauthn';

interface InlineSignInFormProps {
  onAuthenticated: () => Promise<void> | void;
  showRegisterLink?: boolean;
}

export function InlineSignInForm({
  onAuthenticated,
  showRegisterLink = true,
}: InlineSignInFormProps) {
  const { t } = useI18n();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [passkeyBusy, setPasskeyBusy] = React.useState(false);
  const [passkeySupported, setPasskeySupported] = React.useState(true);

  const [mfaChallengeToken, setMfaChallengeToken] = React.useState<
    string | null
  >(null);
  const [mfaTab, setMfaTab] = React.useState<'code' | 'recovery'>('code');
  const [mfaInput, setMfaInput] = React.useState('');

  React.useEffect(() => {
    setPasskeySupported(isWebAuthnSupported());
  }, []);

  async function handlePasswordLogin(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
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
        toast.success(t.auth.signInSuccess);
        await onAuthenticated();
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.signInFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleMfaSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!mfaChallengeToken) return;
    setBusy(true);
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
      toast.success(t.auth.signInSuccess);
      await onAuthenticated();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.verificationFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePasskeyLogin() {
    if (!passkeySupported) {
      toast.error(t.auth.passkeyUnsupported);
      return;
    }
    setPasskeyBusy(true);
    try {
      const { options, challengeId } = await api.beginPasskeyAuthentication();
      const response = await getPasskeyAssertion(options);
      await api.finishPasskeyAuthentication({ challengeId, response });
      setPassword('');
      toast.success(t.auth.signInSuccess);
      await onAuthenticated();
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

  if (mfaChallengeToken) {
    return (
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
          <TabsContent value="code" className="pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="inline-mfa-code">{t.auth.totpCodeLabel}</Label>
              <Input
                id="inline-mfa-code"
                dir="ltr"
                inputMode="numeric"
                required
                minLength={6}
                maxLength={8}
                value={mfaInput}
                onChange={(event) => setMfaInput(event.target.value)}
                placeholder={t.auth.totpCodePlaceholder}
                className="h-11 rounded-full px-4 font-mono tracking-widest"
              />
            </div>
          </TabsContent>
          <TabsContent value="recovery" className="pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="inline-mfa-recovery">
                {t.auth.recoveryCodeLabel}
              </Label>
              <Input
                id="inline-mfa-recovery"
                dir="ltr"
                required
                minLength={8}
                maxLength={32}
                value={mfaInput}
                onChange={(event) => setMfaInput(event.target.value)}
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
            className="min-h-[44px]"
            disabled={busy}
            onClick={() => {
              setMfaChallengeToken(null);
              setMfaInput('');
            }}
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </Button>
          <Button type="submit" className="min-h-[44px] flex-1" disabled={busy}>
            {busy ? t.auth.verifying : t.auth.verifyAndContinue}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handlePasswordLogin} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="inline-login-email" className="px-1 text-xs text-muted-foreground">
          {t.auth.emailLabel}
        </Label>
        <Input
          id="inline-login-email"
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
          <Label htmlFor="inline-login-password" className="text-xs text-muted-foreground">
            {t.auth.passwordLabel}
          </Label>
          <Link
            href="/reset-password"
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t.auth.forgotPassword}
          </Link>
        </div>
        <Input
          id="inline-login-password"
          type="password"
          dir="ltr"
          required
          autoComplete="current-password"
          className="h-11 rounded-full px-4"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <Button
        type="submit"
        className="h-11 w-full"
        disabled={busy || passkeyBusy}
      >
        <Lock className="size-3.5" />
        <span>{busy ? t.auth.signingIn : t.auth.signIn}</span>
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
        disabled={busy || passkeyBusy || !passkeySupported}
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
        disabled={busy || passkeyBusy}
        onAuthenticated={onAuthenticated}
      />
      {showRegisterLink && (
        <div className="flex items-center justify-center gap-3 pt-1 text-xs text-muted-foreground">
          <Link href="/register" className="hover:text-foreground hover:underline">
            {t.auth.createAccountLink}
          </Link>
          <span>·</span>
          <Link href="/verify-email" className="hover:text-foreground hover:underline">
            {t.pages.verifyEmail.title}
          </Link>
        </div>
      )}
    </form>
  );
}
