'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AppWindow,
  KeyRound,
  LayoutDashboard,
  Link2Off,
  LogOut,
  QrCode,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConnectedAccountsCard } from '@/components/console/connected-accounts-card';
import { CopyButton } from '@/components/console/copy-button';
import { InlineSignInForm } from '@/components/console/inline-sign-in-card';
import { LocaleToggle } from '@/components/console/locale-toggle';
import {
  PasskeyEnrollDialog,
  PasskeyQuickAction,
} from '@/components/console/passkey-enroll-dialog';
import { PasskeysCard } from '@/components/console/passkeys-card';
import { QrCodeDisplay } from '@/components/console/qr-code-display';
import { ThemeToggle } from '@/components/console/theme-toggle';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type LinkedIdentityItem,
  type PasskeyCredential,
  type PasswordPolicy,
  type PrincipalProfile,
  type SessionItem,
  type TotpEnrollResult,
  type TotpStatus,
  type UserOAuthGrant,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp, truncateId } from '@/lib/format';
import {
  DEFAULT_PASSWORD_POLICY,
  describePasswordPolicy,
  getPasswordPolicyErrorMessage,
} from '@/lib/password-policy';

type AccountTab = 'profile' | 'security' | 'sessions' | 'apps';

export default function AccountPortalPage() {
  const { locale, t } = useI18n();
  const tRef = React.useRef(t);
  tRef.current = t;

  const [checking, setChecking] = React.useState(true);
  const [profile, setProfile] = React.useState<PrincipalProfile | null>(null);
  const [activeTab, setActiveTab] = React.useState<AccountTab>('profile');

  const [sessions, setSessions] = React.useState<SessionItem[]>([]);
  const [totpStatus, setTotpStatus] = React.useState<TotpStatus | null>(null);
  const [passkeys, setPasskeys] = React.useState<PasskeyCredential[]>([]);
  const [linkedIdentities, setLinkedIdentities] = React.useState<
    LinkedIdentityItem[]
  >([]);
  const [grants, setGrants] = React.useState<UserOAuthGrant[]>([]);
  const [passwordPolicy, setPasswordPolicy] = React.useState<PasswordPolicy>(
    DEFAULT_PASSWORD_POLICY,
  );
  const [refreshing, setRefreshing] = React.useState(false);

  // Profile & password forms
  const [displayName, setDisplayName] = React.useState('');
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [changingPassword, setChangingPassword] = React.useState(false);

  // Session & Grant actions
  const [revokingSessionId, setRevokingSessionId] = React.useState<
    string | null
  >(null);
  const [revokeAllOpen, setRevokeAllOpen] = React.useState(false);
  const [revokingAll, setRevokingAll] = React.useState(false);
  const [revokingGrantId, setRevokingGrantId] = React.useState<string | null>(
    null,
  );

  // TOTP & Passkey flows
  const [passkeyEnrollOpen, setPasskeyEnrollOpen] = React.useState(false);
  const [enrollOpen, setEnrollOpen] = React.useState(false);
  const [enrollPassword, setEnrollPassword] = React.useState('');
  const [enrollData, setEnrollData] = React.useState<TotpEnrollResult | null>(
    null,
  );
  const [confirmCode, setConfirmCode] = React.useState('');
  const [enrollBusy, setEnrollBusy] = React.useState(false);
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(
    null,
  );

  const [regenOpen, setRegenOpen] = React.useState(false);
  const [regenPassword, setRegenPassword] = React.useState('');
  const [regenBusy, setRegenBusy] = React.useState(false);

  const [disableOpen, setDisableOpen] = React.useState(false);
  const [disablePassword, setDisablePassword] = React.useState('');
  const [disableMethod, setDisableMethod] = React.useState<'code' | 'recovery'>(
    'code',
  );
  const [disableCode, setDisableCode] = React.useState('');
  const [disableBusy, setDisableBusy] = React.useState(false);

  const loadAccount = React.useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
    } else {
      setChecking(true);
    }

    try {
      const me = await api.getMe();
      setProfile(me);
      setDisplayName(me.displayName ?? '');

      const [
        sessionsRes,
        totpRes,
        passkeysRes,
        grantsRes,
        identitiesRes,
        policyRes,
      ] = await Promise.all([
        api.listSessions(),
        api.getTotpStatus(),
        api.listPasskeys(),
        api.listMyGrants(),
        api.listLinkedIdentities().catch(() => ({ identities: [] })),
        api.getPasswordPolicy().catch(() => DEFAULT_PASSWORD_POLICY),
      ]);
      setSessions(sessionsRes.sessions);
      setTotpStatus(totpRes);
      setPasskeys(passkeysRes);
      setGrants(grantsRes.grants);
      setLinkedIdentities(identitiesRes.identities);
      setPasswordPolicy(policyRes);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setProfile(null);
      } else {
        toast.error(
          error instanceof ApiError
            ? error.message
            : tRef.current.common.loadingFailed,
        );
      }
    } finally {
      setChecking(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAccount(false);
  }, [loadAccount]);

  async function handleSignOut() {
    try {
      await api.logout();
      setProfile(null);
      toast.success(t.common.signedOut);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.signOutFailed,
      );
    }
  }

  async function handleUpdateProfile(event: React.FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile(displayName.trim());
      setProfile(updated);
      setDisplayName(updated.displayName ?? '');
      toast.success(t.pages.account.profileUpdatedToast);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    const policyError = getPasswordPolicyErrorMessage(
      newPassword,
      passwordPolicy,
      t.security.policyCard,
      { email: profile?.email, displayName: profile?.displayName },
    );
    if (policyError) {
      toast.error(policyError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error(t.auth.passwordMismatchError);
      return;
    }
    setChangingPassword(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success(t.pages.account.passwordChangedToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.common.loadingFailed,
      );
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingSessionId(sessionId);
    try {
      await api.revokeSession(sessionId);
      toast.success(t.security.sessionRevokedToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.sessionRevokeFailed,
      );
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleRevokeAllSessions() {
    setRevokingAll(true);
    try {
      const result = await api.revokeAllSessions();
      setRevokeAllOpen(false);
      setProfile(null);
      setSessions([]);
      toast.success(
        t.security.signOutAllDialog.successToast(result.revokedCount),
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.signOutAllDialog.failedToast,
      );
    } finally {
      setRevokingAll(false);
    }
  }

  async function handleRevokeGrant(familyId: string) {
    setRevokingGrantId(familyId);
    try {
      await api.revokeMyGrant(familyId);
      toast.success(t.pages.account.appRevokedToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t.grants.revokeFailedToast,
      );
    } finally {
      setRevokingGrantId(null);
    }
  }

  async function handleStartEnrollment(event: React.FormEvent) {
    event.preventDefault();
    setEnrollBusy(true);
    try {
      const result = await api.beginTotpEnrollment(enrollPassword);
      setEnrollData(result);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.enrollDialog.startFailed,
      );
    } finally {
      setEnrollBusy(false);
    }
  }

  async function handleConfirmEnrollment(event: React.FormEvent) {
    event.preventDefault();
    setEnrollBusy(true);
    try {
      const result = await api.confirmTotpEnrollment(confirmCode.trim());
      setEnrollOpen(false);
      setRecoveryCodes(result.recoveryCodes);
      toast.success(t.security.enrollDialog.enabledToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.enrollDialog.confirmFailed,
      );
    } finally {
      setEnrollBusy(false);
    }
  }

  async function handleRegenerateCodes(event: React.FormEvent) {
    event.preventDefault();
    setRegenBusy(true);
    try {
      const result = await api.regenerateRecoveryCodes(regenPassword);
      setRegenOpen(false);
      setRegenPassword('');
      setRecoveryCodes(result.recoveryCodes);
      toast.success(t.security.regenDialog.successToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.regenDialog.failedToast,
      );
    } finally {
      setRegenBusy(false);
    }
  }

  async function handleDisableTotp(event: React.FormEvent) {
    event.preventDefault();
    setDisableBusy(true);
    try {
      await api.disableTotp({
        currentPassword: disablePassword,
        ...(disableMethod === 'code'
          ? { code: disableCode.trim() }
          : { recoveryCode: disableCode.trim() }),
      });
      setDisableOpen(false);
      setDisablePassword('');
      setDisableCode('');
      toast.success(t.security.disableDialog.successToast);
      await loadAccount(true);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.disableDialog.failedToast,
      );
    } finally {
      setDisableBusy(false);
    }
  }

  const navTabs: Array<{
    id: AccountTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'profile', label: t.pages.account.tabs.profile, icon: User },
    { id: 'security', label: t.pages.account.tabs.security, icon: Shield },
    { id: 'sessions', label: t.pages.account.tabs.sessions, icon: Smartphone },
    { id: 'apps', label: t.pages.account.tabs.apps, icon: AppWindow },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border/50 bg-background/90 px-4 backdrop-blur-xs sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
            <ShieldCheck className="size-4" />
          </div>
          <span className="font-heading text-[15px] font-semibold tracking-tight whitespace-nowrap">
            {t.pages.account.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {profile && (
            <>
              <Link
                href="/qr-approve"
                className="hidden h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex whitespace-nowrap"
              >
                <QrCode className="size-3.5" />
                <span>{t.pages.account.qrApproveLink}</span>
              </Link>
              {profile.role === 'admin' && (
                <Link
                  href="/"
                  className="hidden h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex whitespace-nowrap"
                >
                  <LayoutDashboard className="size-3.5" />
                  <span>{t.pages.account.adminConsoleLink}</span>
                </Link>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground"
                disabled={refreshing}
                onClick={() => void loadAccount(true)}
              >
                <RefreshCw
                  className={refreshing ? 'size-3.5 animate-spin' : 'size-3.5'}
                />
                <span>{t.common.refresh}</span>
              </Button>
            </>
          )}
          <LocaleToggle />
          <ThemeToggle />
          {profile && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground"
              aria-label={t.common.signOut}
              onClick={handleSignOut}
            >
              <LogOut className="size-4" />
            </Button>
          )}
        </div>
      </header>

      {checking ? (
        <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-10">
          <div className="w-full max-w-[380px] space-y-4">
            <Skeleton className="mx-auto size-10 rounded-full" />
            <Skeleton className="mx-auto h-7 w-48" />
            <Skeleton className="h-11 w-full rounded-full" />
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        </main>
      ) : !profile ? (
        <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-10">
          <div className="w-full max-w-[380px] space-y-7">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-foreground text-background">
                <ShieldCheck className="size-5" />
              </div>
              <h1 className="font-heading text-[28px] leading-tight font-semibold tracking-tight text-foreground">
                {t.pages.account.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t.pages.account.subtitle}
              </p>
            </div>
            <InlineSignInForm onAuthenticated={() => loadAccount(false)} />
          </div>
        </main>
      ) : (
        <>
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:pb-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                  {profile.displayName || profile.email || t.pages.account.title}
                </h1>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {t.pages.account.subtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:hidden">
                <Link
                  href="/qr-approve"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <QrCode className="size-3.5" />
                  <span>{t.pages.account.qrApproveLink}</span>
                </Link>
                {profile.role === 'admin' && (
                  <Link
                    href="/"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-medium text-foreground hover:bg-secondary"
                  >
                    <LayoutDashboard className="size-3.5" />
                    <span>{t.pages.account.adminConsoleLink}</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Desktop Underline Tab Switcher */}
            <div className="mb-8 hidden gap-6 border-b border-border/70 lg:flex">
              {navTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-2 border-b-2 border-foreground pb-3 text-sm font-medium whitespace-nowrap shrink-0 text-foreground transition-colors -mb-px'
                        : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-3 text-sm font-normal whitespace-nowrap shrink-0 text-muted-foreground transition-colors hover:text-foreground -mb-px'
                    }
                  >
                    <Icon className="size-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {activeTab === 'profile' && (
                  <div className="space-y-6">
                    {profile.passwordExpired && (
                      <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3.5 text-sm text-foreground">
                        <div className="font-heading font-semibold text-destructive">
                          {t.pages.account.passwordExpiredBannerTitle}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {t.pages.account.passwordExpiredBannerDesc}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <Card className="gap-4 py-5 shadow-none">
                        <CardHeader className="px-5 pb-0">
                          <CardTitle className="font-heading text-base font-semibold">
                            {t.pages.account.profileCardTitle}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            {t.pages.account.profileCardDesc}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="px-5 pt-0">
                          <form
                            onSubmit={handleUpdateProfile}
                            className="space-y-4 border-t border-border/70 pt-4"
                          >
                            <div className="space-y-1.5">
                              <Label>{t.security.emailLabel}</Label>
                              <Input
                                dir="ltr"
                                disabled
                                value={profile.email ?? ''}
                                className="font-mono text-xs"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="acct-display-name">
                                {t.pages.account.displayNameLabel}
                              </Label>
                              <Input
                                id="acct-display-name"
                                required
                                minLength={1}
                                maxLength={120}
                                value={displayName}
                                onChange={(event) =>
                                  setDisplayName(event.target.value)
                                }
                              />
                            </div>
                            <Button
                              type="submit"
                              className="min-h-[44px] w-full sm:w-auto"
                              disabled={savingProfile}
                            >
                              {savingProfile
                                ? t.common.saving
                                : t.pages.account.updateProfileButton}
                            </Button>
                          </form>
                        </CardContent>
                      </Card>

                      <Card className="gap-4 py-5 shadow-none">
                        <CardHeader className="px-5 pb-0">
                          <CardTitle className="font-heading text-base font-semibold">
                            {t.pages.account.passwordCardTitle}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            {t.pages.account.passwordCardDesc}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="px-5 pt-0">
                          <form
                            onSubmit={handleChangePassword}
                            className="space-y-3 border-t border-border/70 pt-4"
                          >
                            <div className="grid gap-2 rounded-xl border border-border/70 bg-surface-subtle/60 px-3 py-2.5 text-xs sm:grid-cols-2">
                              <div>
                                <span className="text-muted-foreground">
                                  {t.pages.account.passwordLastChangedLabel}:{' '}
                                </span>
                                <span className="font-medium text-foreground tabular-nums">
                                  {profile.passwordChangedAt
                                    ? formatTimestamp(
                                        profile.passwordChangedAt,
                                        locale,
                                      )
                                    : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">
                                  {t.pages.account.passwordExpiresAtLabel}:{' '}
                                </span>
                                <span
                                  className={
                                    profile.passwordExpired
                                      ? 'font-medium text-destructive tabular-nums'
                                      : 'font-medium text-foreground tabular-nums'
                                  }
                                >
                                  {profile.passwordExpiresAt
                                    ? formatTimestamp(
                                        profile.passwordExpiresAt,
                                        locale,
                                      )
                                    : t.pages.account.passwordNeverExpires}
                                </span>
                              </div>
                            </div>

                            {(passwordPolicy.passwordHistoryCount > 0 ||
                              passwordPolicy.passwordMinAgeHours > 0) && (
                              <div className="space-y-1 text-[11px] text-muted-foreground">
                                {passwordPolicy.passwordHistoryCount > 0 && (
                                  <p>
                                    {t.pages.account.passwordHistoryNotice(
                                      passwordPolicy.passwordHistoryCount,
                                    )}
                                  </p>
                                )}
                                {passwordPolicy.passwordMinAgeHours > 0 &&
                                  !profile.passwordExpired && (
                                    <p>
                                      {t.pages.account.passwordMinAgeNotice(
                                        passwordPolicy.passwordMinAgeHours,
                                      )}
                                    </p>
                                  )}
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <Label htmlFor="acct-cur-pw">
                                {t.pages.account.currentPasswordLabel}
                              </Label>
                              <Input
                                id="acct-cur-pw"
                                type="password"
                                dir="ltr"
                                required
                                value={currentPassword}
                                onChange={(event) =>
                                  setCurrentPassword(event.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="acct-new-pw">
                                {t.pages.account.newPasswordLabel}
                              </Label>
                              <Input
                                id="acct-new-pw"
                                type="password"
                                dir="ltr"
                                required
                                minLength={passwordPolicy.passwordMinLength}
                                maxLength={128}
                                value={newPassword}
                                onChange={(event) =>
                                  setNewPassword(event.target.value)
                                }
                              />
                              <p className="text-[11px] text-muted-foreground">
                                {describePasswordPolicy(
                                  passwordPolicy,
                                  t.security.policyCard,
                                )}
                              </p>
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="acct-confirm-pw">
                                {t.pages.account.confirmPasswordLabel}
                              </Label>
                              <Input
                                id="acct-confirm-pw"
                                type="password"
                                dir="ltr"
                                required
                                minLength={passwordPolicy.passwordMinLength}
                                maxLength={128}
                                value={confirmNewPassword}
                                onChange={(event) =>
                                  setConfirmNewPassword(event.target.value)
                                }
                              />
                            </div>
                            <Button
                              type="submit"
                              className="min-h-[44px] w-full sm:w-auto"
                              disabled={changingPassword}
                            >
                              {changingPassword
                                ? t.common.saving
                                : t.pages.account.changePasswordButton}
                            </Button>
                          </form>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}

                {activeTab === 'security' && (
                  <div className="space-y-6">
                    <PasskeyQuickAction
                      passkeyCount={passkeys.length}
                      onEnroll={() => setPasskeyEnrollOpen(true)}
                    />
                    <Card className="gap-4 py-5 shadow-none">
                      <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <CardTitle className="font-heading text-base font-semibold">
                            {t.security.totpTitle}
                          </CardTitle>
                          <CardDescription className="mt-0.5 text-xs">
                            {t.security.totpDescription}
                          </CardDescription>
                        </div>
                        {totpStatus?.enabled ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-[40px]"
                              onClick={() => {
                                setRegenPassword('');
                                setRegenOpen(true);
                              }}
                            >
                              <RefreshCw className="size-3.5" />
                              <span>{t.security.newRecoveryCodes}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-[40px] text-destructive hover:text-destructive"
                              onClick={() => {
                                setDisablePassword('');
                                setDisableCode('');
                                setDisableMethod('code');
                                setDisableOpen(true);
                              }}
                            >
                              <ShieldOff className="size-3.5" />
                              <span>{t.security.disableTotp}</span>
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            className="min-h-[44px]"
                            onClick={() => {
                              setEnrollPassword('');
                              setEnrollData(null);
                              setConfirmCode('');
                              setEnrollOpen(true);
                            }}
                          >
                            <Smartphone className="size-3.5" />
                            <span>{t.security.enableTotp}</span>
                          </Button>
                        )}
                      </CardHeader>
                      <CardContent className="px-5 pt-0">
                        <div className="divide-y divide-border/70 border-t border-border/70 text-xs">
                          <div className="flex items-center justify-between gap-4 py-3">
                            <span className="text-muted-foreground">
                              {t.security.factorStatusLabel}
                            </span>
                            <span className="font-medium text-foreground">
                              {totpStatus?.enabled
                                ? t.security.totpEnabled
                                : t.security.totpNotEnrolled}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 py-3">
                            <span className="text-muted-foreground">
                              {t.security.remainingRecoveryCodes}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono font-medium text-foreground tabular-nums"
                            >
                              {totpStatus?.enabled
                                ? `${totpStatus.recoveryCodesRemaining} / 10`
                                : '0 / 10'}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <PasskeysCard
                      loading={refreshing}
                      passkeys={passkeys}
                      onRefresh={() => loadAccount(true)}
                    />

                    <PasskeyEnrollDialog
                      open={passkeyEnrollOpen}
                      onOpenChange={setPasskeyEnrollOpen}
                      onEnrolled={() => loadAccount(true)}
                    />

                    <ConnectedAccountsCard
                      identities={linkedIdentities}
                      onRefresh={() => loadAccount(true)}
                    />
                  </div>
                )}

                {activeTab === 'sessions' && (
                  <Card className="gap-4 py-5 shadow-none">
                    <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <CardTitle className="font-heading text-base font-semibold">
                          {t.security.sessionsTitle}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {t.security.sessionsDescription}
                        </CardDescription>
                      </div>
                      {sessions.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                          onClick={() => setRevokeAllOpen(true)}
                        >
                          <LogOut className="size-3.5" />
                          <span>{t.security.signOutAllButton}</span>
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="px-5 pt-0">
                      {sessions.length === 0 ? (
                        <p className="border-t border-border/70 py-8 text-center text-sm text-muted-foreground">
                          {t.security.noSessions}
                        </p>
                      ) : (
                        <div className="border-t border-border/70 pt-2">
                          <div className="divide-y divide-border/70 md:hidden">
                            {sessions.map((session) => (
                              <div key={session.id} className="space-y-2 py-3.5">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span
                                    dir="ltr"
                                    className="font-mono font-medium text-foreground tabular-nums"
                                  >
                                    {truncateId(session.id)}
                                  </span>
                                  <span>
                                    {session.current
                                      ? t.security.currentSession
                                      : t.security.secondarySession}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                                  <span>
                                    {formatTimestamp(session.createdAt, locale)}
                                  </span>
                                  <span>
                                    {formatRelativeTime(
                                      session.expiresAt,
                                      locale,
                                    )}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                                  <span>
                                    {t.security.sessionColumns.lastActive}
                                  </span>
                                  <span>
                                    {formatRelativeTime(
                                      session.lastActivityAt,
                                      locale,
                                    )}
                                  </span>
                                </div>
                                {!session.current && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="min-h-[40px] w-full text-destructive hover:text-destructive"
                                    disabled={revokingSessionId === session.id}
                                    onClick={() =>
                                      handleRevokeSession(session.id)
                                    }
                                  >
                                    <LogOut className="size-3.5" />
                                    <span>{t.security.revokeSession}</span>
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                          <div className="hidden md:block">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>
                                    {t.security.sessionColumns.sessionId}
                                  </TableHead>
                                  <TableHead>
                                    {t.security.sessionColumns.created}
                                  </TableHead>
                                  <TableHead>
                                    {t.security.sessionColumns.lastActive}
                                  </TableHead>
                                  <TableHead>
                                    {t.security.sessionColumns.expires}
                                  </TableHead>
                                  <TableHead>
                                    {t.security.sessionColumns.context}
                                  </TableHead>
                                  <TableHead className="text-end">
                                    {t.security.sessionColumns.action}
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {sessions.map((session) => (
                                  <TableRow key={session.id}>
                                    <TableCell
                                      dir="ltr"
                                      className="font-mono text-xs tabular-nums"
                                    >
                                      {truncateId(session.id)}
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                                      {formatTimestamp(
                                        session.createdAt,
                                        locale,
                                      )}
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                                      {formatRelativeTime(
                                        session.lastActivityAt,
                                        locale,
                                      )}
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                                      {formatRelativeTime(
                                        session.expiresAt,
                                        locale,
                                      )}
                                    </TableCell>
                                    <TableCell className="text-xs">
                                      {session.current
                                        ? t.security.currentSession
                                        : t.security.secondarySession}
                                    </TableCell>
                                    <TableCell className="text-end">
                                      {session.current ? (
                                        <span className="text-xs text-muted-foreground">
                                          {t.security.useSignOut}
                                        </span>
                                      ) : (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="xs"
                                          disabled={
                                            revokingSessionId === session.id
                                          }
                                          className="text-destructive hover:text-destructive"
                                          onClick={() =>
                                            handleRevokeSession(session.id)
                                          }
                                        >
                                          {t.security.revokeSession}
                                        </Button>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {activeTab === 'apps' && (
                  <Card className="gap-4 py-5 shadow-none">
                    <CardHeader className="px-5 pb-0">
                      <CardTitle className="font-heading text-base font-semibold">
                        {t.pages.account.appsCardTitle}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {t.pages.account.appsCardDesc}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-5 pt-0">
                      {grants.length === 0 ? (
                        <p className="border-t border-border/70 py-8 text-center text-sm text-muted-foreground">
                          {t.pages.account.noAppsConnected}
                        </p>
                      ) : (
                        <div className="divide-y divide-border/70 border-t border-border/70">
                          {grants.map((grant) => (
                            <div
                              key={grant.id}
                              className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="font-medium text-foreground">
                                  {grant.clientName}
                                </div>
                                <div
                                  dir="ltr"
                                  className="font-mono text-xs text-muted-foreground"
                                >
                                  {grant.scope}
                                </div>
                                <div className="text-xs text-muted-foreground tabular-nums">
                                  {formatTimestamp(grant.createdAt, locale)}
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-[40px] shrink-0 text-destructive hover:text-destructive"
                                disabled={revokingGrantId === grant.id}
                                onClick={() => handleRevokeGrant(grant.id)}
                              >
                                <Link2Off className="size-3.5" />
                                <span>{t.pages.account.revokeAppButton}</span>
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Sticky Mobile Bottom Tab Bar */}
          <nav
            aria-label={t.brand.navigationTitle}
            className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center border-t border-border bg-background/95 backdrop-blur-md lg:hidden"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={
                    active
                      ? 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold whitespace-nowrap shrink-0 text-foreground'
                      : 'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium whitespace-nowrap shrink-0 text-muted-foreground hover:text-foreground'
                  }
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="max-w-full truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Enroll TOTP Dialog */}
          <Dialog open={enrollOpen} onOpenChange={setEnrollOpen}>
            <DialogContent className="sm:max-w-md">
              {!enrollData ? (
                <form onSubmit={handleStartEnrollment} className="space-y-4">
                  <DialogHeader>
                    <DialogTitle>
                      {t.security.enrollDialog.step1Title}
                    </DialogTitle>
                    <DialogDescription>
                      {t.security.enrollDialog.step1Desc}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-1.5">
                    <Label htmlFor="acct-enroll-pw">
                      {t.security.enrollDialog.currentPasswordLabel}
                    </Label>
                    <Input
                      id="acct-enroll-pw"
                      type="password"
                      dir="ltr"
                      required
                      value={enrollPassword}
                      onChange={(event) =>
                        setEnrollPassword(event.target.value)
                      }
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={enrollBusy}
                      onClick={() => setEnrollOpen(false)}
                    >
                      {t.common.cancel}
                    </Button>
                    <Button type="submit" disabled={enrollBusy}>
                      {enrollBusy
                        ? t.security.enrollDialog.generating
                        : t.common.continue}
                    </Button>
                  </DialogFooter>
                </form>
              ) : (
                <form onSubmit={handleConfirmEnrollment} className="space-y-4">
                  <DialogHeader>
                    <DialogTitle>
                      {t.security.enrollDialog.step2Title}
                    </DialogTitle>
                    <DialogDescription>
                      {t.security.enrollDialog.step2Desc}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-subtle p-3">
                    <QrCodeDisplay
                      value={enrollData.otpauthUrl}
                      size={168}
                      downloadName="momken-totp-qr.png"
                    />
                    <a
                      href={enrollData.otpauthUrl}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                    >
                      {t.common.openInAuthenticator}
                    </a>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2">
                    <code
                      dir="ltr"
                      className="truncate font-mono text-xs text-foreground"
                    >
                      {enrollData.secret}
                    </code>
                    <CopyButton
                      value={enrollData.secret}
                      label={t.security.enrollDialog.secretCopyLabel}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acct-confirm-code">
                      {t.security.enrollDialog.codeLabel}
                    </Label>
                    <Input
                      id="acct-confirm-code"
                      dir="ltr"
                      inputMode="numeric"
                      required
                      minLength={6}
                      maxLength={8}
                      value={confirmCode}
                      onChange={(event) => setConfirmCode(event.target.value)}
                      placeholder={t.auth.totpCodePlaceholder}
                      className="font-mono tracking-widest"
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={enrollBusy}
                      onClick={() => setEnrollOpen(false)}
                    >
                      {t.common.cancel}
                    </Button>
                    <Button type="submit" disabled={enrollBusy}>
                      {enrollBusy
                        ? t.security.enrollDialog.verifying
                        : t.security.enrollDialog.verifyEnable}
                    </Button>
                  </DialogFooter>
                </form>
              )}
            </DialogContent>
          </Dialog>

          {/* Regenerate Recovery Codes Dialog */}
          <Dialog open={regenOpen} onOpenChange={setRegenOpen}>
            <DialogContent className="sm:max-w-md">
              <form onSubmit={handleRegenerateCodes} className="space-y-4">
                <DialogHeader>
                  <DialogTitle>{t.security.regenDialog.title}</DialogTitle>
                  <DialogDescription>
                    {t.security.regenDialog.description}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-1.5">
                  <Label htmlFor="acct-regen-pw">
                    {t.security.enrollDialog.currentPasswordLabel}
                  </Label>
                  <Input
                    id="acct-regen-pw"
                    type="password"
                    dir="ltr"
                    required
                    value={regenPassword}
                    onChange={(event) => setRegenPassword(event.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={regenBusy}
                    onClick={() => setRegenOpen(false)}
                  >
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={regenBusy}>
                    {regenBusy
                      ? t.security.regenDialog.submitting
                      : t.security.regenDialog.submit}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Disable TOTP Dialog */}
          <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
            <DialogContent className="sm:max-w-md">
              <form onSubmit={handleDisableTotp} className="space-y-4">
                <DialogHeader>
                  <DialogTitle>{t.security.disableDialog.title}</DialogTitle>
                  <DialogDescription>
                    {t.security.disableDialog.description}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="acct-disable-pw">
                      {t.security.enrollDialog.currentPasswordLabel}
                    </Label>
                    <Input
                      id="acct-disable-pw"
                      type="password"
                      dir="ltr"
                      required
                      value={disablePassword}
                      onChange={(event) =>
                        setDisablePassword(event.target.value)
                      }
                    />
                  </div>
                  <Tabs
                    value={disableMethod}
                    onValueChange={(value) => {
                      setDisableMethod(
                        value === 'recovery' ? 'recovery' : 'code',
                      );
                      setDisableCode('');
                    }}
                  >
                    <TabsList className="w-full rounded-full bg-surface-subtle p-1">
                      <TabsTrigger value="code" className="rounded-full">
                        {t.auth.authenticatorTab}
                      </TabsTrigger>
                      <TabsTrigger value="recovery" className="rounded-full">
                        {t.auth.recoveryCodeTab}
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="code" className="pt-2">
                      <Input
                        dir="ltr"
                        inputMode="numeric"
                        required
                        minLength={6}
                        maxLength={8}
                        value={disableCode}
                        onChange={(event) => setDisableCode(event.target.value)}
                        placeholder={t.auth.totpCodePlaceholder}
                        className="font-mono"
                      />
                    </TabsContent>
                    <TabsContent value="recovery" className="pt-2">
                      <Input
                        dir="ltr"
                        required
                        minLength={8}
                        maxLength={32}
                        value={disableCode}
                        onChange={(event) => setDisableCode(event.target.value)}
                        placeholder={t.auth.recoveryCodePlaceholder}
                        className="font-mono uppercase"
                      />
                    </TabsContent>
                  </Tabs>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={disableBusy}
                    onClick={() => setDisableOpen(false)}
                  >
                    {t.common.cancel}
                  </Button>
                  <Button
                    type="submit"
                    variant="destructive"
                    disabled={disableBusy}
                  >
                    {disableBusy
                      ? t.security.disableDialog.submitting
                      : t.security.disableDialog.submit}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Recovery Codes Reveal */}
          <Dialog
            open={recoveryCodes !== null}
            onOpenChange={(open) => {
              if (!open) setRecoveryCodes(null);
            }}
          >
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <ShieldCheck className="size-4" />
                  <span>{t.security.recoveryRevealDialog.title}</span>
                </DialogTitle>
                <DialogDescription>
                  {t.security.recoveryRevealDialog.description}
                </DialogDescription>
              </DialogHeader>
              {recoveryCodes && (
                <div className="space-y-3">
                  <div
                    dir="ltr"
                    className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-subtle p-3 font-mono text-xs tabular-nums"
                  >
                    {recoveryCodes.map((code) => (
                      <div
                        key={code}
                        className="rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-center"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <CopyButton
                      value={recoveryCodes.join('\n')}
                      label={t.security.recoveryRevealDialog.copyLabel}
                      size="sm"
                    />
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button type="button" onClick={() => setRecoveryCodes(null)}>
                  <KeyRound className="size-3.5" />
                  <span>{t.security.recoveryRevealDialog.savedButton}</span>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Sign Out of All Devices Dialog */}
          <Dialog
            open={revokeAllOpen}
            onOpenChange={(open) => {
              if (!open && !revokingAll) setRevokeAllOpen(false);
            }}
          >
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t.security.signOutAllDialog.title}</DialogTitle>
                <DialogDescription>
                  {t.security.signOutAllDialog.description}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={revokingAll}
                  onClick={() => setRevokeAllOpen(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={revokingAll}
                  onClick={() => void handleRevokeAllSessions()}
                >
                  {revokingAll
                    ? t.security.signOutAllDialog.submitting
                    : t.security.signOutAllDialog.confirm}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
