'use client';

import * as React from 'react';
import {
  Eye,
  Fingerprint,
  GitBranch,
  Globe,
  KeyRound,
  Link2,
  LogOut,
  MailCheck,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type AdminPrincipal,
  type LinkedIdentityItem,
  type PasskeyCredential,
  type PasswordPolicy,
  type PrincipalDetail,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp, truncateId } from '@/lib/format';
import {
  DEFAULT_PASSWORD_POLICY,
  describePasswordPolicy,
  getPasswordPolicyErrorMessage,
} from '@/lib/password-policy';

interface PrincipalsViewProps {
  loading: boolean;
  principals: AdminPrincipal[];
  currentPrincipalId: string;
  onRefresh: () => Promise<void>;
}

export function PrincipalsView({
  loading,
  principals,
  currentPrincipalId,
  onRefresh,
}: PrincipalsViewProps) {
  const { locale, t } = useI18n();

  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');

  // Create principal dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newEmail, setNewEmail] = React.useState('');
  const [newDisplayName, setNewDisplayName] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [newRole, setNewRole] = React.useState<'user' | 'admin'>('user');
  const [newVerified, setNewVerified] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [passwordPolicy, setPasswordPolicy] = React.useState<PasswordPolicy>(
    DEFAULT_PASSWORD_POLICY,
  );

  // Status confirmation dialog
  const [confirmTarget, setConfirmTarget] = React.useState<{
    principal: AdminPrincipal;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [submittingStatus, setSubmittingStatus] = React.useState(false);

  // Role confirmation dialog
  const [roleTarget, setRoleTarget] = React.useState<{
    principal: AdminPrincipal;
    nextRole: 'user' | 'admin';
  } | null>(null);
  const [submittingRole, setSubmittingRole] = React.useState(false);

  // Principal inspector dialog
  const [inspectPrincipal, setInspectPrincipal] =
    React.useState<AdminPrincipal | null>(null);
  const [inspectDetail, setInspectDetail] =
    React.useState<PrincipalDetail | null>(null);
  const [inspectLoading, setInspectLoading] = React.useState(false);
  const [inspectActionBusy, setInspectActionBusy] = React.useState(false);
  const [confirmResetMfa, setConfirmResetMfa] = React.useState(false);
  const [revokePasskeyTarget, setRevokePasskeyTarget] =
    React.useState<PasskeyCredential | null>(null);
  const [unlinkSsoTarget, setUnlinkSsoTarget] =
    React.useState<LinkedIdentityItem | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return principals.filter((principal) => {
      if (statusFilter !== 'all' && principal.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (principal.email?.toLowerCase().includes(q) ?? false) ||
        (principal.displayName?.toLowerCase().includes(q) ?? false) ||
        principal.subject.toLowerCase().includes(q) ||
        principal.id.toLowerCase().includes(q)
      );
    });
  }, [principals, query, statusFilter]);

  function openCreateDialog() {
    setNewEmail('');
    setNewDisplayName('');
    setNewPassword('');
    setNewRole('user');
    setNewVerified(true);
    setCreateOpen(true);
    void api
      .getPasswordPolicy()
      .then((policy) => setPasswordPolicy(policy))
      .catch(() => undefined);
  }

  async function handleCreatePrincipal(event: React.FormEvent) {
    event.preventDefault();
    const policyError = getPasswordPolicyErrorMessage(
      newPassword,
      passwordPolicy,
      t.security.policyCard,
      {
        email: newEmail.trim() || undefined,
        displayName: newDisplayName.trim() || undefined,
      },
    );
    if (policyError) {
      toast.error(policyError);
      return;
    }
    setCreating(true);
    try {
      const created = await api.createPrincipal({
        email: newEmail.trim(),
        password: newPassword,
        displayName: newDisplayName.trim() || undefined,
        role: newRole,
        verified: newVerified,
      });
      toast.success(
        t.principals.createDialog.createdToast(created.email ?? newEmail.trim()),
      );
      setCreateOpen(false);
      setNewPassword('');
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.createDialog.failedToast,
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmStatusChange() {
    if (!confirmTarget) return;
    setSubmittingStatus(true);
    try {
      await api.updatePrincipalStatus(
        confirmTarget.principal.id,
        confirmTarget.nextStatus,
      );
      toast.success(
        confirmTarget.nextStatus === 'suspended'
          ? t.principals.statusDialog.suspendedToast
          : t.principals.statusDialog.activatedToast,
      );
      setConfirmTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.statusDialog.failedToast,
      );
    } finally {
      setSubmittingStatus(false);
    }
  }

  async function handleConfirmRoleChange() {
    if (!roleTarget) return;
    setSubmittingRole(true);
    try {
      await api.updatePrincipalRole(roleTarget.principal.id, roleTarget.nextRole);
      toast.success(
        t.principals.roleDialog.updatedToast(
          roleTarget.nextRole === 'admin' ? t.common.admin : t.common.user,
        ),
      );
      setRoleTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.roleDialog.failedToast,
      );
    } finally {
      setSubmittingRole(false);
    }
  }

  async function openInspectDialog(principal: AdminPrincipal) {
    setInspectPrincipal(principal);
    setInspectDetail(null);
    setConfirmResetMfa(false);
    setInspectLoading(true);
    try {
      const detail = await api.getPrincipalDetail(principal.id);
      setInspectDetail(detail);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
      setInspectPrincipal(null);
    } finally {
      setInspectLoading(false);
    }
  }

  async function refreshInspector(principalId: string) {
    const [detail] = await Promise.all([
      api.getPrincipalDetail(principalId),
      onRefresh(),
    ]);
    setInspectDetail(detail);
  }

  async function handleInspectVerifyEmail() {
    if (!inspectPrincipal) return;
    setInspectActionBusy(true);
    try {
      await api.verifyPrincipalEmail(inspectPrincipal.id);
      toast.success(t.principals.verifiedEmailToast);
      await refreshInspector(inspectPrincipal.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
    } finally {
      setInspectActionBusy(false);
    }
  }

  async function handleInspectRevokeSessions() {
    if (!inspectPrincipal) return;
    setInspectActionBusy(true);
    try {
      const res = await api.revokePrincipalSessions(inspectPrincipal.id);
      toast.success(t.principals.revokedSessionsToast(res.revokedCount));
      await refreshInspector(inspectPrincipal.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
    } finally {
      setInspectActionBusy(false);
    }
  }

  async function handleInspectResetMfa() {
    if (!inspectPrincipal) return;
    if (!confirmResetMfa) {
      setConfirmResetMfa(true);
      return;
    }
    setInspectActionBusy(true);
    try {
      await api.resetPrincipalMfa(inspectPrincipal.id);
      toast.success(t.principals.resetMfaToast);
      setConfirmResetMfa(false);
      await refreshInspector(inspectPrincipal.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
    } finally {
      setInspectActionBusy(false);
    }
  }

  async function handleConfirmRevokePrincipalPasskey() {
    if (!inspectPrincipal || !revokePasskeyTarget) return;
    setInspectActionBusy(true);
    try {
      await api.revokePrincipalPasskey(
        inspectPrincipal.id,
        revokePasskeyTarget.credentialId,
      );
      toast.success(t.principals.revokedPasskeyToast);
      setRevokePasskeyTarget(null);
      await refreshInspector(inspectPrincipal.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
    } finally {
      setInspectActionBusy(false);
    }
  }

  async function handleConfirmUnlinkPrincipalSso() {
    if (!inspectPrincipal || !unlinkSsoTarget) return;
    setInspectActionBusy(true);
    try {
      await api.adminUnlinkPrincipalIdentity(
        inspectPrincipal.id,
        unlinkSsoTarget.provider,
      );
      const label =
        unlinkSsoTarget.provider === 'google'
          ? t.security.sso.googleLabel
          : unlinkSsoTarget.provider === 'github'
            ? t.security.sso.githubLabel
            : unlinkSsoTarget.provider;
      toast.success(t.principals.unlinkedSsoToast(label));
      setUnlinkSsoTarget(null);
      await refreshInspector(inspectPrincipal.id);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.principals.actionFailedToast,
      );
    } finally {
      setInspectActionBusy(false);
    }
  }

  const filterLabels: Record<string, string> = {
    all: t.principals.filterLabels.all,
    active: t.principals.filterLabels.active,
    suspended: t.principals.filterLabels.suspended,
  };

  return (
    <div className="space-y-6">
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-4 px-5 pb-0 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.principals.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.principals.description}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 start-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.principals.searchPlaceholder}
                className="rounded-full bg-surface-subtle ps-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value ?? 'all')}
            >
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue>
                  {filterLabels[statusFilter] ?? t.principals.filterLabels.all}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t.principals.filterLabels.all}
                </SelectItem>
                <SelectItem value="active">
                  {t.principals.filterLabels.active}
                </SelectItem>
                <SelectItem value="suspended">
                  {t.principals.filterLabels.suspended}
                </SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={openCreateDialog}
            >
              <UserPlus className="size-3.5" />
              <span>{t.principals.addPrincipal}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="px-5 pt-0">
          {loading && principals.length === 0 ? (
            <div className="space-y-2 border-t border-border/70 pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-border/70 py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                {t.principals.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.principals.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {filtered.map((principal) => {
                  const isSelf = principal.id === currentPrincipalId;
                  const isActive = principal.status === 'active';
                  const isAdmin = principal.role === 'admin';
                  return (
                    <div key={principal.id} className="space-y-2.5 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div
                            dir="ltr"
                            className="truncate text-start text-sm font-medium text-foreground"
                          >
                            {principal.email ?? t.principals.noEmail}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {principal.displayName ||
                              t.principals.unnamedPrincipal}
                            {isSelf ? ` · ${t.principals.currentAdminTag}` : ''}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
                          <span
                            className={
                              isActive
                                ? 'size-1.5 rounded-full bg-brand-accent'
                                : 'size-1.5 rounded-full bg-destructive'
                            }
                          />
                          <span
                            className={
                              isActive ? 'text-foreground' : 'text-destructive'
                            }
                          >
                            {isActive ? t.common.active : t.common.suspended}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          <span className="font-medium text-foreground">
                            {isAdmin ? t.common.admin : t.common.user}
                          </span>
                          {' · '}
                          {principal.verifiedAt
                            ? t.common.verified
                            : t.common.unverified}
                        </span>
                        <span className="tabular-nums">
                          {formatTimestamp(principal.createdAt, locale)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] flex-1 whitespace-nowrap"
                          onClick={() => openInspectDialog(principal)}
                        >
                          <Eye className="size-3.5" />
                          <span>{t.principals.inspectButton}</span>
                        </Button>
                        {!isSelf && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-[40px] flex-1 whitespace-nowrap"
                              onClick={() =>
                                setRoleTarget({
                                  principal,
                                  nextRole: isAdmin ? 'user' : 'admin',
                                })
                              }
                            >
                              <UserCog className="size-3.5" />
                              <span>
                                {isAdmin
                                  ? t.principals.demoteButton
                                  : t.principals.promoteButton}
                              </span>
                            </Button>
                            {isActive ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-[40px] flex-1 whitespace-nowrap text-destructive hover:text-destructive"
                                onClick={() =>
                                  setConfirmTarget({
                                    principal,
                                    nextStatus: 'suspended',
                                  })
                                }
                              >
                                <UserX className="size-3.5" />
                                <span>{t.principals.suspendButton}</span>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-[40px] flex-1 whitespace-nowrap"
                                onClick={() =>
                                  setConfirmTarget({
                                    principal,
                                    nextStatus: 'active',
                                  })
                                }
                              >
                                <UserCheck className="size-3.5" />
                                <span>{t.principals.activateButton}</span>
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.principals.columns.principal}</TableHead>
                      <TableHead>{t.principals.columns.subject}</TableHead>
                      <TableHead>
                        {t.principals.columns.roleVerification}
                      </TableHead>
                      <TableHead>{t.principals.columns.status}</TableHead>
                      <TableHead>{t.principals.columns.created}</TableHead>
                      <TableHead className="text-end">
                        {t.principals.columns.actions}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((principal) => {
                      const isSelf = principal.id === currentPrincipalId;
                      const isActive = principal.status === 'active';
                      const isAdmin = principal.role === 'admin';
                      return (
                        <TableRow key={principal.id}>
                          <TableCell>
                            <div
                              dir="ltr"
                              className="w-fit font-medium text-foreground"
                            >
                              {principal.email ?? t.principals.noEmail}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {principal.displayName ||
                                t.principals.unnamedPrincipal}
                              {isSelf
                                ? ` · ${t.principals.currentAdminTag}`
                                : ''}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <span
                                dir="ltr"
                                className="font-mono text-xs text-muted-foreground tabular-nums"
                              >
                                {truncateId(principal.subject)}
                              </span>
                              <CopyButton
                                value={principal.subject}
                                label={t.principals.subjectCopyLabel}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {isAdmin ? t.common.admin : t.common.user}
                            </span>
                            {' · '}
                            <span>
                              {principal.verifiedAt
                                ? t.common.verified
                                : t.common.unverified}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-xs font-medium">
                              <span
                                className={
                                  isActive
                                    ? 'size-1.5 rounded-full bg-brand-accent'
                                    : 'size-1.5 rounded-full bg-destructive'
                                }
                              />
                              <span
                                className={
                                  isActive
                                    ? 'text-foreground'
                                    : 'text-destructive'
                                }
                              >
                                {isActive
                                  ? t.common.active
                                  : t.common.suspended}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatTimestamp(principal.createdAt, locale)}
                          </TableCell>
                          <TableCell className="text-end">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0"
                                onClick={() => openInspectDialog(principal)}
                              >
                                <Eye className="size-3.5" />
                                <span>{t.principals.inspectButton}</span>
                              </Button>
                              {!isSelf && (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    className="whitespace-nowrap shrink-0"
                                    onClick={() =>
                                      setRoleTarget({
                                        principal,
                                        nextRole: isAdmin ? 'user' : 'admin',
                                      })
                                    }
                                  >
                                    <UserCog className="size-3.5" />
                                    <span>
                                      {isAdmin
                                        ? t.principals.demoteButton
                                        : t.principals.promoteButton}
                                    </span>
                                  </Button>
                                  {isActive ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="xs"
                                      className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                                      onClick={() =>
                                        setConfirmTarget({
                                          principal,
                                          nextStatus: 'suspended',
                                        })
                                      }
                                    >
                                      <UserX className="size-3.5" />
                                      <span>{t.principals.suspendButton}</span>
                                    </Button>
                                  ) : (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="xs"
                                      className="whitespace-nowrap shrink-0"
                                      onClick={() =>
                                        setConfirmTarget({
                                          principal,
                                          nextStatus: 'active',
                                        })
                                      }
                                    >
                                      <UserCheck className="size-3.5" />
                                      <span>{t.principals.activateButton}</span>
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Principal Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreatePrincipal} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t.principals.createDialog.title}</DialogTitle>
              <DialogDescription>
                {t.principals.createDialog.description}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-principal-email">
                  {t.principals.createDialog.emailLabel}
                </Label>
                <Input
                  id="new-principal-email"
                  type="email"
                  dir="ltr"
                  required
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  placeholder="user@momken.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-principal-name">
                  {t.principals.createDialog.displayNameLabel}
                </Label>
                <Input
                  id="new-principal-name"
                  maxLength={120}
                  value={newDisplayName}
                  onChange={(event) => setNewDisplayName(event.target.value)}
                  placeholder={t.principals.createDialog.displayNamePlaceholder}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-principal-password">
                  {t.auth.passwordLabel}
                </Label>
                <Input
                  id="new-principal-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={passwordPolicy.passwordMinLength}
                  maxLength={128}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  {describePasswordPolicy(passwordPolicy, t.security.policyCard)}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>{t.principals.createDialog.roleLabel}</Label>
                <Select
                  value={newRole}
                  onValueChange={(value) =>
                    setNewRole(value === 'admin' ? 'admin' : 'user')
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {newRole === 'admin' ? t.common.admin : t.common.user}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">{t.common.user}</SelectItem>
                    <SelectItem value="admin">{t.common.admin}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-surface-subtle/60 px-3.5 py-2.5 text-xs">
                <span>{t.principals.createDialog.verifiedLabel}</span>
                <Switch
                  size="sm"
                  checked={newVerified}
                  onCheckedChange={setNewVerified}
                />
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={creating}
                onClick={() => setCreateOpen(false)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={creating}>
                {creating
                  ? t.principals.createDialog.submitting
                  : t.principals.createDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Status Confirmation Dialog */}
      <Dialog
        open={confirmTarget !== null}
        onOpenChange={(open) => {
          if (!open && !submittingStatus) setConfirmTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              <span>
                {confirmTarget?.nextStatus === 'suspended'
                  ? t.principals.statusDialog.suspendTitle
                  : t.principals.statusDialog.activateTitle}
              </span>
            </DialogTitle>
            <DialogDescription>
              {confirmTarget
                ? confirmTarget.nextStatus === 'suspended'
                  ? t.principals.statusDialog.suspendDescription(
                      confirmTarget.principal.email ??
                        confirmTarget.principal.subject,
                    )
                  : t.principals.statusDialog.activateDescription(
                      confirmTarget.principal.email ??
                        confirmTarget.principal.subject,
                    )
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingStatus}
              onClick={() => setConfirmTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant={
                confirmTarget?.nextStatus === 'suspended'
                  ? 'destructive'
                  : 'default'
              }
              disabled={submittingStatus}
              onClick={handleConfirmStatusChange}
            >
              {submittingStatus
                ? t.principals.statusDialog.applying
                : confirmTarget?.nextStatus === 'suspended'
                  ? t.principals.statusDialog.confirmSuspend
                  : t.principals.statusDialog.confirmActivate}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Role Confirmation Dialog */}
      <Dialog
        open={roleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !submittingRole) setRoleTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4" />
              <span>
                {roleTarget?.nextRole === 'admin'
                  ? t.principals.roleDialog.promoteTitle
                  : t.principals.roleDialog.demoteTitle}
              </span>
            </DialogTitle>
            <DialogDescription>
              {roleTarget
                ? roleTarget.nextRole === 'admin'
                  ? t.principals.roleDialog.promoteDescription(
                      roleTarget.principal.email ??
                        roleTarget.principal.subject,
                    )
                  : t.principals.roleDialog.demoteDescription(
                      roleTarget.principal.email ??
                        roleTarget.principal.subject,
                    )
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingRole}
              onClick={() => setRoleTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              disabled={submittingRole}
              onClick={handleConfirmRoleChange}
            >
              {submittingRole
                ? t.principals.statusDialog.applying
                : roleTarget?.nextRole === 'admin'
                  ? t.principals.roleDialog.confirmPromote
                  : t.principals.roleDialog.confirmDemote}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Principal Inspector Dialog */}
      <Dialog
        open={inspectPrincipal !== null}
        onOpenChange={(open) => {
          if (!open && !inspectActionBusy) {
            setInspectPrincipal(null);
            setInspectDetail(null);
            setConfirmResetMfa(false);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.principals.inspectorTitle}</DialogTitle>
            <DialogDescription>{t.principals.inspectorDesc}</DialogDescription>
          </DialogHeader>

          {inspectLoading || !inspectDetail ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.auth.emailLabel}
                  </span>
                  <span dir="ltr" className="font-medium text-foreground">
                    {inspectDetail.email ?? t.principals.noEmail}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.columns.subject}
                  </span>
                  <div className="flex items-center gap-1">
                    <span dir="ltr" className="font-mono text-foreground">
                      {truncateId(inspectDetail.subject)}
                    </span>
                    <CopyButton
                      value={inspectDetail.subject}
                      label={t.principals.subjectCopyLabel}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.columns.roleVerification}
                  </span>
                  <span className="font-medium text-foreground">
                    {inspectDetail.role === 'admin'
                      ? t.common.admin
                      : t.common.user}
                    {' · '}
                    {inspectDetail.verifiedAt
                      ? t.common.verified
                      : t.common.unverified}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.mfaLabel}
                  </span>
                  <span className="font-medium text-foreground">
                    {inspectDetail.mfaEnabled
                      ? `${t.common.enabled} (${inspectDetail.recoveryCodesRemaining}/10)`
                      : t.common.disabled}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.passkeysCountLabel}
                  </span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {inspectDetail.passkeysCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.sessionsCountLabel}
                  </span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {inspectDetail.activeSessionsCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted-foreground">
                    {t.principals.grantsCountLabel}
                  </span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {inspectDetail.activeGrantsCount}
                  </span>
                </div>
              </div>

              {/* Administrative Recovery Actions */}
              <div className="flex flex-wrap items-center gap-2">
                {!inspectDetail.verifiedAt && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={inspectActionBusy}
                    onClick={handleInspectVerifyEmail}
                  >
                    <MailCheck className="size-3.5" />
                    <span>{t.principals.verifyEmailButton}</span>
                  </Button>
                )}
                {inspectDetail.id !== currentPrincipalId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={inspectActionBusy}
                    onClick={handleInspectRevokeSessions}
                  >
                    <LogOut className="size-3.5" />
                    <span>{t.principals.revokeSessionsButton}</span>
                  </Button>
                )}
                {inspectDetail.mfaEnabled &&
                  inspectDetail.id !== currentPrincipalId && (
                    <Button
                      type="button"
                      variant={confirmResetMfa ? 'destructive' : 'outline'}
                      size="sm"
                      disabled={inspectActionBusy}
                      onClick={handleInspectResetMfa}
                    >
                      <KeyRound className="size-3.5" />
                      <span>
                        {confirmResetMfa
                          ? t.principals.resetMfaConfirm
                          : t.principals.resetMfaButton}
                      </span>
                    </Button>
                  )}
              </div>

              {/* Registered Passkeys */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Fingerprint className="size-3.5 text-muted-foreground" />
                  <span>{t.principals.passkeysSectionLabel}</span>
                </div>
                {inspectDetail.passkeys.length === 0 ? (
                  <p className="text-muted-foreground">
                    {t.principals.noPasskeysForPrincipal}
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                    {inspectDetail.passkeys.map((passkey) => (
                      <div
                        key={passkey.credentialId}
                        className="flex items-center justify-between gap-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">
                            {passkey.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            <span dir="ltr" className="font-mono">
                              {truncateId(passkey.credentialId)}
                            </span>
                            {' · '}
                            {passkey.lastUsedAt
                              ? formatRelativeTime(passkey.lastUsedAt, locale)
                              : t.security.passkeys.neverUsed}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={inspectActionBusy}
                          className="shrink-0 whitespace-nowrap text-destructive hover:text-destructive"
                          onClick={() => setRevokePasskeyTarget(passkey)}
                        >
                          <Trash2 className="size-3.5" />
                          <span>{t.principals.revokePasskeyButton}</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Connected SSO Identities */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Link2 className="size-3.5 text-muted-foreground" />
                  <span>{t.principals.ssoSectionLabel}</span>
                </div>
                {(inspectDetail.externalIdentities ?? []).length === 0 ? (
                  <p className="text-muted-foreground">
                    {t.principals.noSsoForPrincipal}
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                    {(inspectDetail.externalIdentities ?? []).map((identity) => {
                      const isGoogle = identity.provider === 'google';
                      const providerLabel = isGoogle
                        ? t.security.sso.googleLabel
                        : identity.provider === 'github'
                          ? t.security.sso.githubLabel
                          : identity.provider;
                      return (
                        <div
                          key={identity.id}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {isGoogle ? (
                              <Globe className="size-3.5 shrink-0 text-muted-foreground" />
                            ) : (
                              <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-medium text-foreground">
                                {providerLabel}
                                {identity.email ? ` · ${identity.email}` : ''}
                              </div>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {t.security.sso.linkedSincePrefix}{' '}
                                {formatTimestamp(identity.linkedAt, locale)}
                                {identity.lastUsedAt
                                  ? ` · ${t.security.sso.lastUsedPrefix} ${formatRelativeTime(identity.lastUsedAt, locale)}`
                                  : ''}
                              </div>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={inspectActionBusy}
                            className="shrink-0 whitespace-nowrap text-destructive hover:text-destructive"
                            onClick={() => setUnlinkSsoTarget(identity)}
                          >
                            <Unlink className="size-3.5" />
                            <span>{t.principals.unlinkSsoButton}</span>
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-medium text-foreground">
                  {t.principals.recentActivityLabel}
                </div>
                {inspectDetail.recentEvents.length === 0 ? (
                  <p className="text-muted-foreground">
                    {t.principals.noRecentActivity}
                  </p>
                ) : (
                  <div className="max-h-48 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border bg-surface-subtle/50 px-3.5">
                    {inspectDetail.recentEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <div className="min-w-0">
                          <div dir="ltr" className="truncate font-mono text-foreground">
                            {evt.eventType}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            {formatTimestamp(evt.occurredAt, locale)}
                          </div>
                        </div>
                        <span
                          className={
                            evt.outcome === 'failure'
                              ? 'shrink-0 font-medium text-destructive'
                              : 'shrink-0 font-medium text-foreground'
                          }
                        >
                          {evt.outcome}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={inspectActionBusy}
              onClick={() => {
                setInspectPrincipal(null);
                setInspectDetail(null);
              }}
            >
              {t.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Revoke Passkey Confirmation Dialog */}
      <Dialog
        open={revokePasskeyTarget !== null}
        onOpenChange={(open) => {
          if (!open && !inspectActionBusy) setRevokePasskeyTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              <span>{t.principals.revokePasskeyConfirmTitle}</span>
            </DialogTitle>
            <DialogDescription>
              {t.principals.revokePasskeyConfirmDesc(
                revokePasskeyTarget?.name ?? '',
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={inspectActionBusy}
              onClick={() => setRevokePasskeyTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={inspectActionBusy}
              onClick={() => void handleConfirmRevokePrincipalPasskey()}
            >
              {inspectActionBusy
                ? t.principals.statusDialog.applying
                : t.principals.revokePasskeyConfirmButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Disconnect SSO Identity Confirmation Dialog */}
      <Dialog
        open={unlinkSsoTarget !== null}
        onOpenChange={(open) => {
          if (!open && !inspectActionBusy) setUnlinkSsoTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              <span>
                {t.principals.unlinkSsoTitle(
                  unlinkSsoTarget?.provider === 'google'
                    ? t.security.sso.googleLabel
                    : unlinkSsoTarget?.provider === 'github'
                      ? t.security.sso.githubLabel
                      : (unlinkSsoTarget?.provider ?? 'SSO'),
                )}
              </span>
            </DialogTitle>
            <DialogDescription>
              {t.principals.unlinkSsoDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={inspectActionBusy}
              onClick={() => setUnlinkSsoTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={inspectActionBusy}
              onClick={() => void handleConfirmUnlinkPrincipalSso()}
            >
              {inspectActionBusy
                ? t.principals.statusDialog.applying
                : t.principals.unlinkSsoConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
