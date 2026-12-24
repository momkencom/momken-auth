'use client';

import * as React from 'react';
import Link from 'next/link';
import { MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError, type PasswordPolicy } from '@/lib/api';
import {
  DEFAULT_PASSWORD_POLICY,
  describePasswordPolicy,
  getPasswordPolicyErrorMessage,
} from '@/lib/password-policy';

export default function RegisterPage() {
  const { t } = useI18n();

  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [passwordPolicy, setPasswordPolicy] = React.useState<PasswordPolicy>(
    DEFAULT_PASSWORD_POLICY,
  );
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(
    null,
  );

  React.useEffect(() => {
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
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const policyError = getPasswordPolicyErrorMessage(
      password,
      passwordPolicy,
      t.security.policyCard,
      { email: email.trim() || undefined, displayName: displayName.trim() || undefined },
    );
    if (policyError) {
      toast.error(policyError);
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t.auth.passwordMismatchError);
      return;
    }

    setBusy(true);
    try {
      const normalized = email.trim();
      await api.registerAccount({
        email: normalized,
        password,
        displayName: displayName.trim() || undefined,
      });
      setPassword('');
      setConfirmPassword('');
      setSubmittedEmail(normalized);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!submittedEmail) return;
    setResending(true);
    try {
      await api.resendVerificationEmail(submittedEmail);
      toast.success(t.pages.register.resentToast);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setResending(false);
    }
  }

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
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="w-full max-w-[380px] space-y-7"
        >
          {submittedEmail ? (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-brand-accent/12 text-brand-accent">
                  <MailCheck className="size-5" />
                </div>
                <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                  {t.pages.register.acceptedTitle}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t.pages.register.acceptedDesc(submittedEmail)}
                </p>
              </div>
              <div className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  disabled={resending}
                  onClick={handleResend}
                >
                  {resending
                    ? t.auth.sending
                    : t.pages.register.resendButton}
                </Button>
                <Link
                  href="/verify-email"
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
                >
                  {t.pages.verifyEmail.title}
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
                  <UserPlus className="size-5" />
                </div>
                <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                  {t.pages.register.title}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t.pages.register.description}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name" className="px-1 text-xs text-muted-foreground">
                    {t.pages.register.displayNameLabel}
                  </Label>
                  <Input
                    id="reg-name"
                    maxLength={120}
                    className="h-11 rounded-full px-4"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email" className="px-1 text-xs text-muted-foreground">
                    {t.pages.register.emailLabel}
                  </Label>
                  <Input
                    id="reg-email"
                    type="email"
                    dir="ltr"
                    required
                    autoComplete="email"
                    className="h-11 rounded-full px-4"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password" className="px-1 text-xs text-muted-foreground">
                    {t.auth.passwordLabel}
                  </Label>
                  <Input
                    id="reg-password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={passwordPolicy.passwordMinLength}
                    maxLength={128}
                    autoComplete="new-password"
                    className="h-11 rounded-full px-4"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <p className="px-1 text-[11px] text-muted-foreground">
                    {describePasswordPolicy(
                      passwordPolicy,
                      t.security.policyCard,
                    )}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm" className="px-1 text-xs text-muted-foreground">
                    {t.pages.register.confirmLabel}
                  </Label>
                  <Input
                    id="reg-confirm"
                    type="password"
                    dir="ltr"
                    required
                    minLength={passwordPolicy.passwordMinLength}
                    maxLength={128}
                    autoComplete="new-password"
                    className="h-11 rounded-full px-4"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                  />
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={busy}
                >
                  {busy
                    ? t.pages.register.submitting
                    : t.pages.register.submit}
                </Button>
              </form>
            </>
          )}

          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <Link href="/account" className="hover:text-foreground hover:underline">
              {t.pages.register.alreadyHaveAccount}
            </Link>
            <span>·</span>
            <Link href="/" className="hover:text-foreground hover:underline">
              {t.pages.backToSignIn}
            </Link>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
