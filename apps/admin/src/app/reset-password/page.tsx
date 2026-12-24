'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError, type PasswordPolicy } from '@/lib/api';
import {
  DEFAULT_PASSWORD_POLICY,
  describePasswordPolicy,
  getPasswordPolicyErrorMessage,
} from '@/lib/password-policy';

function ResetPasswordContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const queryToken = searchParams.get('token') ?? '';

  const [tab, setTab] = React.useState<'request' | 'confirm'>(
    queryToken ? 'confirm' : 'request',
  );
  const [email, setEmail] = React.useState('');
  const [token, setToken] = React.useState(queryToken);
  const [newPassword, setNewPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [passwordPolicy, setPasswordPolicy] = React.useState<PasswordPolicy>(
    DEFAULT_PASSWORD_POLICY,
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

  React.useEffect(() => {
    if (queryToken) {
      setToken(queryToken);
      setTab('confirm');
    }
  }, [queryToken]);

  async function handleRequest(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.requestPasswordReset(email.trim());
      toast.success(t.auth.resetQueuedToast);
      setTab('confirm');
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.resetRequestFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    const policyError = getPasswordPolicyErrorMessage(
      newPassword,
      passwordPolicy,
      t.security.policyCard,
      { email: email.trim() || undefined },
    );
    if (policyError) {
      toast.error(policyError);
      return;
    }
    setBusy(true);
    try {
      await api.confirmPasswordReset({
        token: token.trim(),
        newPassword,
      });
      toast.success(t.auth.passwordUpdatedToast);
      setToken('');
      setNewPassword('');
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.auth.resetFailed,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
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
          {t.pages.resetPassword.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t.pages.resetPassword.description}
        </p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setTab(value === 'confirm' ? 'confirm' : 'request')
        }
      >
        <TabsList className="w-full rounded-full p-1">
          <TabsTrigger value="request" className="rounded-full">
            {t.auth.requestTokenTab}
          </TabsTrigger>
          <TabsTrigger value="confirm" className="rounded-full">
            {t.auth.applyTokenTab}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="request" className="pt-5">
          <form onSubmit={handleRequest} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="page-reset-email" className="px-1 text-xs text-muted-foreground">
                {t.auth.accountEmailLabel}
              </Label>
              <Input
                id="page-reset-email"
                type="email"
                dir="ltr"
                required
                className="h-11 rounded-full px-4"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="h-11 w-full"
              disabled={busy}
            >
              {busy ? t.auth.sending : t.auth.sendResetEmail}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="confirm" className="pt-5">
          <form onSubmit={handleConfirm} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="page-reset-token" className="px-1 text-xs text-muted-foreground">
                {t.auth.resetTokenLabel}
              </Label>
              <Input
                id="page-reset-token"
                dir="ltr"
                required
                value={token}
                onChange={(event) => setToken(event.target.value)}
                className="h-11 rounded-full px-4 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="page-reset-password" className="px-1 text-xs text-muted-foreground">
                {t.pages.account.newPasswordLabel}
              </Label>
              <Input
                id="page-reset-password"
                type="password"
                dir="ltr"
                required
                minLength={passwordPolicy.passwordMinLength}
                maxLength={128}
                className="h-11 rounded-full px-4"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <p className="px-1 text-[11px] text-muted-foreground">
                {describePasswordPolicy(passwordPolicy, t.security.policyCard)}
              </p>
            </div>
            <Button
              type="submit"
              className="h-11 w-full"
              disabled={busy}
            >
              {busy ? t.auth.updating : t.auth.resetPasswordSubmit}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <Link href="/account" className="hover:text-foreground hover:underline">
          {t.auth.accountPortalLink}
        </Link>
        <span>·</span>
        <Link href="/" className="hover:text-foreground hover:underline">
          {t.pages.backToSignIn}
        </Link>
      </div>
    </motion.div>
  );
}

export default function ResetPasswordPage() {
  const { t } = useI18n();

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
        <React.Suspense
          fallback={
            <div className="w-full max-w-[380px] space-y-4">
              <Skeleton className="mx-auto size-10 rounded-full" />
              <Skeleton className="mx-auto h-7 w-48" />
              <Skeleton className="h-11 w-full rounded-full" />
            </div>
          }
        >
          <ResetPasswordContent />
        </React.Suspense>
      </main>
    </div>
  );
}
