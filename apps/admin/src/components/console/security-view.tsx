'use client';

import * as React from 'react';
import {
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react';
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
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CopyButton } from '@/components/console/copy-button';
import { PasskeysCard } from '@/components/console/passkeys-card';
import { QrCodeDisplay } from '@/components/console/qr-code-display';
import { SsoProvidersCard } from '@/components/console/sso-providers-card';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type AdminFederationProvidersResponse,
  type PasskeyCredential,
  type PrincipalProfile,
  type SecurityPolicy,
  type SessionItem,
  type TotpEnrollResult,
  type TotpStatus,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp, truncateId } from '@/lib/format';

interface SecurityViewProps {
  profile: PrincipalProfile;
  loading: boolean;
  sessions: SessionItem[];
  totpStatus: TotpStatus | null;
  passkeys: PasskeyCredential[];
  securityPolicy: SecurityPolicy | null;
  federationConfig: AdminFederationProvidersResponse | null;
  onRefresh: () => Promise<void>;
  onSignedOut: () => Promise<void>;
}

export function SecurityView({
  profile,
  loading,
  sessions,
  totpStatus,
  passkeys,
  securityPolicy,
  federationConfig,
  onRefresh,
  onSignedOut,
}: SecurityViewProps) {
  const { locale, t } = useI18n();

  const [revokingId, setRevokingId] = React.useState<string | null>(null);
  const [revokeAllOpen, setRevokeAllOpen] = React.useState(false);
  const [revokingAll, setRevokingAll] = React.useState(false);
  const [policyBusy, setPolicyBusy] = React.useState(false);

  // Enroll TOTP flow
  const [enrollOpen, setEnrollOpen] = React.useState(false);
  const [enrollPassword, setEnrollPassword] = React.useState('');
  const [enrollData, setEnrollData] = React.useState<TotpEnrollResult | null>(
    null,
  );
  const [confirmCode, setConfirmCode] = React.useState('');
  const [enrollBusy, setEnrollBusy] = React.useState(false);

  // One-time recovery codes reveal
  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(
    null,
  );

  // Regenerate recovery codes
  const [regenOpen, setRegenOpen] = React.useState(false);
  const [regenPassword, setRegenPassword] = React.useState('');
  const [regenBusy, setRegenBusy] = React.useState(false);

  // Disable TOTP flow
  const [disableOpen, setDisableOpen] = React.useState(false);
  const [disablePassword, setDisablePassword] = React.useState('');
  const [disableMethod, setDisableMethod] = React.useState<'code' | 'recovery'>(
    'code',
  );
  const [disableCode, setDisableCode] = React.useState('');
  const [disableBusy, setDisableBusy] = React.useState(false);

  async function handleRevokeSession(sessionId: string) {
    setRevokingId(sessionId);
    try {
      await api.revokeSession(sessionId);
      toast.success(t.security.sessionRevokedToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.sessionRevokeFailed,
      );
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRevokeAllSessions() {
    setRevokingAll(true);
    try {
      const result = await api.revokeAllSessions();
      setRevokeAllOpen(false);
      toast.success(
        t.security.signOutAllDialog.successToast(result.revokedCount),
      );
      await onSignedOut();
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

  async function handleToggleStrongAuthPolicy(checked: boolean) {
    setPolicyBusy(true);
    try {
      await api.updateSecurityPolicy({ requireAdminStrongAuth: checked });
      toast.success(
        checked
          ? t.security.policyCard.enabledToast
          : t.security.policyCard.disabledToast,
      );
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.policyCard.updateFailedToast,
      );
    } finally {
      setPolicyBusy(false);
    }
  }

  const hasOwnStrongAuth =
    Boolean(totpStatus?.enabled) || passkeys.length > 0;

  function openEnrollDialog() {
    setEnrollPassword('');
    setEnrollData(null);
    setConfirmCode('');
    setEnrollOpen(true);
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
      await onRefresh();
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
      await onRefresh();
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
      await onRefresh();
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-4 py-5 shadow-none lg:col-span-5">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.security.profileTitle}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.security.profileDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 px-5 pt-0">
            <div className="divide-y divide-border/70 border-t border-border/70 text-xs">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.emailLabel}
                </span>
                <span dir="ltr" className="font-medium text-foreground">
                  {profile.email ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.displayNameLabel}
                </span>
                <span className="font-medium text-foreground">
                  {profile.displayName || t.brand.administratorFallback}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.roleLabel}
                </span>
                <span className="font-medium text-foreground">
                  {profile.role === 'admin' ? t.common.admin : t.common.user}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-muted-foreground">
                  {t.security.principalIdLabel}
                </span>
                <div className="flex items-center gap-1">
                  <span
                    dir="ltr"
                    className="font-mono text-foreground tabular-nums"
                  >
                    {truncateId(profile.principalId)}
                  </span>
                  <CopyButton
                    value={profile.principalId}
                    label={t.security.principalIdLabel}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 shadow-none lg:col-span-7">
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
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="whitespace-nowrap shrink-0"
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
                  className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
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
                className="whitespace-nowrap shrink-0"
                onClick={openEnrollDialog}
              >
                <Smartphone className="size-3.5" />
                <span>{t.security.enableTotp}</span>
              </Button>
            )}
          </CardHeader>

          <CardContent className="px-5 pt-0">
            {loading && !totpStatus ? (
              <Skeleton className="h-20 w-full" />
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/70 text-xs">
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-muted-foreground">
                    {t.security.factorStatusLabel}
                  </span>
                  <div className="flex items-center gap-2 font-medium">
                    <span
                      className={
                        totpStatus?.enabled
                          ? 'size-1.5 rounded-full bg-brand-accent'
                          : 'size-1.5 rounded-full bg-muted-foreground/50'
                      }
                    />
                    <span>
                      {totpStatus?.enabled
                        ? t.security.totpEnabled
                        : t.security.totpNotEnrolled}
                    </span>
                  </div>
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
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="px-5 pb-0">
          <CardTitle className="font-heading text-base font-semibold">
            {t.security.policyCard.title}
          </CardTitle>
          <CardDescription className="mt-0.5 text-xs">
            {t.security.policyCard.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5 pt-0">
          <div className="space-y-3 border-t border-border/70 pt-4 text-xs">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-medium text-foreground">
                  {t.security.policyCard.requireAdminStrongAuthLabel}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.security.policyCard.requireAdminStrongAuthHint}
                </p>
                {!securityPolicy?.requireAdminStrongAuth &&
                  !hasOwnStrongAuth && (
                    <p className="text-xs text-muted-foreground">
                      {t.security.policyCard.selfLockoutHint}
                    </p>
                  )}
              </div>
              <Switch
                checked={Boolean(securityPolicy?.requireAdminStrongAuth)}
                disabled={
                  policyBusy ||
                  (!securityPolicy?.requireAdminStrongAuth && !hasOwnStrongAuth)
                }
                onCheckedChange={(checked) =>
                  void handleToggleStrongAuthPolicy(checked)
                }
              />
            </label>
            <div className="text-[11px] text-muted-foreground tabular-nums">
              {securityPolicy?.updatedAt
                ? `${t.security.policyCard.lastUpdatedPrefix}: ${formatTimestamp(securityPolicy.updatedAt, locale)}`
                : t.security.policyCard.neverUpdated}
            </div>
          </div>
        </CardContent>
      </Card>

      <SsoProvidersCard
        loading={loading}
        federationConfig={federationConfig}
        onRefresh={onRefresh}
      />

      <PasskeysCard
        loading={loading}
        passkeys={passkeys}
        onRefresh={onRefresh}
      />

      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.security.sessionsTitle}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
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
          {loading && sessions.length === 0 ? (
            <div className="space-y-2 border-t border-border/70 pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="border-t border-border/70 py-8 text-center text-sm text-muted-foreground">
              {t.security.noSessions}
            </p>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {sessions.map((session) => (
                  <div key={session.id} className="space-y-2 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        dir="ltr"
                        className="font-mono text-xs font-medium text-foreground tabular-nums"
                      >
                        {truncateId(session.id)}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span
                          className={
                            session.current
                              ? 'size-1.5 rounded-full bg-brand-accent'
                              : 'size-1.5 rounded-full bg-muted-foreground/50'
                          }
                        />
                        <span>
                          {session.current
                            ? t.security.currentSession
                            : t.security.secondarySession}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground tabular-nums">
                      <span>{formatTimestamp(session.createdAt, locale)}</span>
                      <span>{formatRelativeTime(session.expiresAt, locale)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground tabular-nums">
                      <span>{t.security.sessionColumns.lastActive}</span>
                      <span>
                        {formatRelativeTime(session.lastActivityAt, locale)}
                      </span>
                    </div>
                    {!session.current && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={revokingId === session.id}
                        className="min-h-[40px] w-full text-destructive hover:text-destructive"
                        onClick={() => handleRevokeSession(session.id)}
                      >
                        <LogOut className="size-3.5" />
                        <span>
                          {revokingId === session.id
                            ? t.security.revokingSession
                            : t.security.revokeSession}
                        </span>
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        {t.security.sessionColumns.sessionId}
                      </TableHead>
                      <TableHead>{t.security.sessionColumns.created}</TableHead>
                      <TableHead>
                        {t.security.sessionColumns.lastActive}
                      </TableHead>
                      <TableHead>{t.security.sessionColumns.expires}</TableHead>
                      <TableHead>{t.security.sessionColumns.context}</TableHead>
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
                          className="font-mono text-xs text-foreground tabular-nums"
                        >
                          {truncateId(session.id)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatTimestamp(session.createdAt, locale)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatRelativeTime(session.lastActivityAt, locale)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatRelativeTime(session.expiresAt, locale)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={
                                session.current
                                  ? 'size-1.5 rounded-full bg-brand-accent'
                                  : 'size-1.5 rounded-full bg-muted-foreground/50'
                              }
                            />
                            <span
                              className={
                                session.current
                                  ? 'font-medium text-foreground'
                                  : 'text-muted-foreground'
                              }
                            >
                              {session.current
                                ? t.security.currentSession
                                : t.security.secondarySession}
                            </span>
                          </div>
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
                              disabled={revokingId === session.id}
                              className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                              onClick={() => handleRevokeSession(session.id)}
                            >
                              <LogOut className="size-3.5" />
                              <span>
                                {revokingId === session.id
                                  ? t.security.revokingSession
                                  : t.security.revokeSession}
                              </span>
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

      {/* Enroll TOTP Dialog */}
      <Dialog open={enrollOpen} onOpenChange={setEnrollOpen}>
        <DialogContent className="sm:max-w-md">
          {!enrollData ? (
            <form onSubmit={handleStartEnrollment} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t.security.enrollDialog.step1Title}</DialogTitle>
                <DialogDescription>
                  {t.security.enrollDialog.step1Desc}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="enroll-password">
                  {t.security.enrollDialog.currentPasswordLabel}
                </Label>
                <Input
                  id="enroll-password"
                  type="password"
                  dir="ltr"
                  required
                  value={enrollPassword}
                  onChange={(event) => setEnrollPassword(event.target.value)}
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
                <DialogTitle>{t.security.enrollDialog.step2Title}</DialogTitle>
                <DialogDescription>
                  {t.security.enrollDialog.step2Desc}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-subtle p-3">
                  <QrCodeDisplay
                    value={enrollData.otpauthUrl}
                    size={168}
                    downloadName="momken-totp-qr.png"
                    copyLabel={t.security.enrollDialog.uriCopyLabel}
                  />
                  <a
                    href={enrollData.otpauthUrl}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    {t.common.openInAuthenticator}
                  </a>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.security.enrollDialog.secretLabel}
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
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.security.enrollDialog.uriLabel}
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2">
                    <code
                      dir="ltr"
                      className="truncate font-mono text-xs text-muted-foreground"
                    >
                      {enrollData.otpauthUrl}
                    </code>
                    <CopyButton
                      value={enrollData.otpauthUrl}
                      label={t.security.enrollDialog.uriCopyLabel}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="totp-confirm-code">
                    {t.security.enrollDialog.codeLabel}
                  </Label>
                  <Input
                    id="totp-confirm-code"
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
              <Label htmlFor="regen-password">
                {t.security.enrollDialog.currentPasswordLabel}
              </Label>
              <Input
                id="regen-password"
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
                <Label htmlFor="disable-password">
                  {t.security.enrollDialog.currentPasswordLabel}
                </Label>
                <Input
                  id="disable-password"
                  type="password"
                  dir="ltr"
                  required
                  value={disablePassword}
                  onChange={(event) => setDisablePassword(event.target.value)}
                />
              </div>

              <Tabs
                value={disableMethod}
                onValueChange={(value) => {
                  setDisableMethod(value === 'recovery' ? 'recovery' : 'code');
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

      {/* One-Time Recovery Codes Reveal Dialog */}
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
                    className="rounded-lg border border-border/70 bg-background px-2.5 py-1.5 text-center text-foreground"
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
    </div>
  );
}
