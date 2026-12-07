'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError } from '@/lib/api';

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

  const [mfaChallengeToken, setMfaChallengeToken] = React.useState<
    string | null
  >(null);
  const [mfaTab, setMfaTab] = React.useState<'code' | 'recovery'>('code');
  const [mfaInput, setMfaInput] = React.useState('');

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
          <TabsList className="w-full">
            <TabsTrigger value="code">{t.auth.authenticatorTab}</TabsTrigger>
            <TabsTrigger value="recovery">{t.auth.recoveryCodeTab}</TabsTrigger>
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
                className="font-mono tracking-widest"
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
                className="font-mono uppercase"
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
        <Label htmlFor="inline-login-email">{t.auth.emailLabel}</Label>
        <Input
          id="inline-login-email"
          type="email"
          dir="ltr"
          required
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="inline-login-password">{t.auth.passwordLabel}</Label>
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
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <Button type="submit" className="min-h-[44px] w-full" disabled={busy}>
        <Lock className="size-3.5" />
        <span>{busy ? t.auth.signingIn : t.auth.signIn}</span>
      </Button>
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
