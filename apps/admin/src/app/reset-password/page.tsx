'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LocaleToggle } from '@/components/console/locale-toggle';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError } from '@/lib/api';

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
    if (newPassword.length < 12) {
      toast.error(t.auth.passwordMinError);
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
      className="w-full max-w-md space-y-4"
    >
      <Card className="gap-4 py-6 shadow-none">
        <CardHeader className="px-6 pb-0">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <KeyRound className="size-3.5" />
            <span>{t.brand.shortName}</span>
          </div>
          <CardTitle className="mt-1 font-heading text-xl font-semibold">
            {t.pages.resetPassword.title}
          </CardTitle>
          <CardDescription className="text-xs">
            {t.pages.resetPassword.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6 pt-0">
          <Tabs
            value={tab}
            onValueChange={(value) =>
              setTab(value === 'confirm' ? 'confirm' : 'request')
            }
          >
            <TabsList className="w-full">
              <TabsTrigger value="request">
                {t.auth.requestTokenTab}
              </TabsTrigger>
              <TabsTrigger value="confirm">{t.auth.applyTokenTab}</TabsTrigger>
            </TabsList>

            <TabsContent value="request" className="pt-3">
              <form onSubmit={handleRequest} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="page-reset-email">
                    {t.auth.accountEmailLabel}
                  </Label>
                  <Input
                    id="page-reset-email"
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="min-h-[44px] w-full"
                  disabled={busy}
                >
                  {busy ? t.auth.sending : t.auth.sendResetEmail}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="confirm" className="pt-3">
              <form onSubmit={handleConfirm} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="page-reset-token">
                    {t.auth.resetTokenLabel}
                  </Label>
                  <Input
                    id="page-reset-token"
                    dir="ltr"
                    required
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="page-reset-password">
                    {t.auth.newPasswordMinLabel}
                  </Label>
                  <Input
                    id="page-reset-password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={12}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="min-h-[44px] w-full"
                  disabled={busy}
                >
                  {busy ? t.auth.updating : t.auth.resetPasswordSubmit}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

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
        <React.Suspense
          fallback={
            <Card className="w-full max-w-md py-6 shadow-none">
              <CardContent className="space-y-3 px-6">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          }
        >
          <ResetPasswordContent />
        </React.Suspense>
      </main>
    </div>
  );
}
