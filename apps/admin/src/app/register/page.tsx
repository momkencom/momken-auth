'use client';

import * as React from 'react';
import Link from 'next/link';
import { MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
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
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError } from '@/lib/api';

export default function RegisterPage() {
  const { t } = useI18n();

  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(
    null,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 12) {
      toast.error(t.auth.passwordMinError);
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
      <header className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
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
          className="w-full max-w-md"
        >
          <Card className="gap-4 py-6 shadow-none">
            {submittedEmail ? (
              <>
                <CardHeader className="px-6 pb-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <MailCheck className="size-4" />
                    <span>{t.pages.register.acceptedTitle}</span>
                  </div>
                  <CardTitle className="mt-1 font-heading text-xl font-semibold">
                    {t.pages.register.acceptedTitle}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t.pages.register.acceptedDesc(submittedEmail)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 px-6 pt-0">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] w-full"
                    disabled={resending}
                    onClick={handleResend}
                  >
                    {resending
                      ? t.auth.sending
                      : t.pages.register.resendButton}
                  </Button>
                  <Link
                    href="/verify-email"
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {t.pages.verifyEmail.title}
                  </Link>
                </CardContent>
              </>
            ) : (
              <>
                <CardHeader className="px-6 pb-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <UserPlus className="size-3.5" />
                    <span>{t.brand.shortName}</span>
                  </div>
                  <CardTitle className="mt-1 font-heading text-xl font-semibold">
                    {t.pages.register.title}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t.pages.register.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="px-6 pt-0">
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-name">
                        {t.pages.register.displayNameLabel}
                      </Label>
                      <Input
                        id="reg-name"
                        maxLength={120}
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-email">
                        {t.pages.register.emailLabel}
                      </Label>
                      <Input
                        id="reg-email"
                        type="email"
                        dir="ltr"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-password">
                        {t.pages.register.passwordLabel}
                      </Label>
                      <Input
                        id="reg-password"
                        type="password"
                        dir="ltr"
                        required
                        minLength={12}
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-confirm">
                        {t.pages.register.confirmLabel}
                      </Label>
                      <Input
                        id="reg-confirm"
                        type="password"
                        dir="ltr"
                        required
                        minLength={12}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                      />
                    </div>
                    <Button
                      type="submit"
                      className="min-h-[44px] w-full"
                      disabled={busy}
                    >
                      {busy
                        ? t.pages.register.submitting
                        : t.pages.register.submit}
                    </Button>
                  </form>
                </CardContent>
              </>
            )}
          </Card>

          <div className="mt-4 flex items-center justify-center gap-4 text-xs text-muted-foreground">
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
