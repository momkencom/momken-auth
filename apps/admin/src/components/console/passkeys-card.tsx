'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Cloud,
  Fingerprint,
  Laptop,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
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
import { api, ApiError, type PasskeyCredential } from '@/lib/api';
import { formatRelativeTime, formatTimestamp, truncateId } from '@/lib/format';
import {
  createPasskeyCredential,
  getPasskeyAssertion,
  isWebAuthnSupported,
  PasskeyClientError,
} from '@/lib/webauthn';

interface PasskeysCardProps {
  loading: boolean;
  passkeys: PasskeyCredential[];
  onRefresh: () => Promise<void>;
}

export function PasskeysCard({
  loading,
  passkeys,
  onRefresh,
}: PasskeysCardProps) {
  const { locale, t } = useI18n();

  const [supported, setSupported] = React.useState(true);

  const [registerOpen, setRegisterOpen] = React.useState(false);
  const [passkeyName, setPasskeyName] = React.useState('');
  const [registerPassword, setRegisterPassword] = React.useState('');
  const [registerBusy, setRegisterBusy] = React.useState(false);

  const [removeTarget, setRemoveTarget] =
    React.useState<PasskeyCredential | null>(null);
  const [removePassword, setRemovePassword] = React.useState('');
  const [removeBusy, setRemoveBusy] = React.useState(false);

  const [renameTarget, setRenameTarget] =
    React.useState<PasskeyCredential | null>(null);
  const [renameValue, setRenameValue] = React.useState('');
  const [renameBusy, setRenameBusy] = React.useState(false);

  const [verifyBusy, setVerifyBusy] = React.useState(false);

  React.useEffect(() => {
    setSupported(isWebAuthnSupported());
  }, []);

  function describePasskeyError(error: unknown, fallback: string): string {
    if (error instanceof PasskeyClientError) {
      switch (error.code) {
        case 'unsupported':
          return t.auth.passkeyUnsupported;
        case 'cancelled':
          return t.auth.passkeyCancelled;
        case 'already_registered':
          return t.auth.passkeyAlreadyRegistered;
        case 'domain_mismatch':
          return t.auth.passkeyDomainMismatch;
        default:
          return error.message || fallback;
      }
    }
    if (error instanceof ApiError) {
      return error.message;
    }
    return fallback;
  }

  function openRegisterDialog() {
    setPasskeyName('');
    setRegisterPassword('');
    setRegisterOpen(true);
  }

  function closeRegisterDialog() {
    setRegisterOpen(false);
    setRegisterPassword('');
  }

  function openRemoveDialog(credential: PasskeyCredential) {
    setRemoveTarget(credential);
    setRemovePassword('');
  }

  function closeRemoveDialog() {
    setRemoveTarget(null);
    setRemovePassword('');
  }

  function openRenameDialog(credential: PasskeyCredential) {
    setRenameTarget(credential);
    setRenameValue(credential.name);
  }

  function closeRenameDialog() {
    setRenameTarget(null);
    setRenameValue('');
  }

  async function handleRename(event: React.FormEvent) {
    event.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setRenameBusy(true);
    try {
      await api.renamePasskey(renameTarget.credentialId, trimmed);
      closeRenameDialog();
      toast.success(t.security.passkeys.renameDialog.successToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.passkeys.renameDialog.failedToast,
      );
    } finally {
      setRenameBusy(false);
    }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = passkeyName.trim();
    if (!trimmedName) {
      return;
    }
    if (!supported) {
      toast.error(t.auth.passkeyUnsupported);
      return;
    }
    setRegisterBusy(true);
    try {
      const { options, challengeId } =
        await api.beginPasskeyRegistration(registerPassword);
      const assertion = await createPasskeyCredential(options);
      await api.finishPasskeyRegistration({
        challengeId,
        response: assertion,
        name: trimmedName,
      });
      closeRegisterDialog();
      toast.success(t.security.passkeys.registerDialog.successToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        describePasskeyError(
          error,
          t.security.passkeys.registerDialog.failedToast,
        ),
      );
    } finally {
      setRegisterBusy(false);
    }
  }

  async function handleVerifyPasskey() {
    if (!supported) {
      toast.error(t.auth.passkeyUnsupported);
      return;
    }
    setVerifyBusy(true);
    try {
      const { options, challengeId } = await api.beginPasskeyAuthentication();
      const response = await getPasskeyAssertion(options);
      await api.finishPasskeyAuthentication({ challengeId, response });
      toast.success(t.security.passkeys.verifySuccessToast);
      await onRefresh();
    } catch (error) {
      toast.error(describePasskeyError(error, t.auth.passkeyAuthFailed));
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleRemove(event: React.FormEvent) {
    event.preventDefault();
    if (!removeTarget) return;
    setRemoveBusy(true);
    try {
      await api.revokePasskey(removeTarget.credentialId, removePassword);
      closeRemoveDialog();
      toast.success(t.security.passkeys.removeDialog.successToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.security.passkeys.removeDialog.failedToast,
      );
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <>
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
              <Fingerprint className="size-4 text-muted-foreground" />
              <span>{t.security.passkeys.title}</span>
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.security.passkeys.description}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {passkeys.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px] whitespace-nowrap shrink-0"
                disabled={verifyBusy || !supported}
                onClick={() => void handleVerifyPasskey()}
              >
                <ShieldCheck className="size-3.5" />
                <span>
                  {verifyBusy
                    ? t.security.passkeys.verifyingButton
                    : t.security.passkeys.verifyButton}
                </span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              className="min-h-[40px] whitespace-nowrap shrink-0"
              disabled={!supported}
              onClick={openRegisterDialog}
            >
              <Plus className="size-3.5" />
              <span>{t.security.passkeys.addButton}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 px-5 pt-0">
          {!supported && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle px-3.5 py-3 text-xs text-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span>{t.security.passkeys.unsupportedNotice}</span>
            </div>
          )}

          {loading && passkeys.length === 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : passkeys.length === 0 ? (
            <div className="border-t border-border py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                {t.security.passkeys.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.security.passkeys.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {passkeys.map((passkey) => (
                  <div key={passkey.credentialId} className="space-y-2 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">
                          {passkey.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span dir="ltr" className="font-mono tabular-nums">
                            {truncateId(passkey.credentialId)}
                          </span>
                          <CopyButton
                            value={passkey.credentialId}
                            label={t.security.passkeys.columns.credentialId}
                          />
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        {passkey.deviceType === 'multiDevice' ? (
                          <Cloud className="size-3.5" />
                        ) : (
                          <Laptop className="size-3.5" />
                        )}
                        <span>
                          {passkey.deviceType === 'multiDevice'
                            ? t.security.passkeys.deviceMulti
                            : t.security.passkeys.deviceSingle}
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                      <span>{formatTimestamp(passkey.createdAt, locale)}</span>
                      <span>
                        {passkey.lastUsedAt
                          ? formatRelativeTime(passkey.lastUsedAt, locale)
                          : t.security.passkeys.neverUsed}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[40px] flex-1"
                        onClick={() => openRenameDialog(passkey)}
                      >
                        <Pencil className="size-3.5" />
                        <span>{t.security.passkeys.renameButton}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[40px] flex-1 text-destructive hover:text-destructive"
                        onClick={() => openRemoveDialog(passkey)}
                      >
                        <Trash2 className="size-3.5" />
                        <span>{t.security.passkeys.removeButton}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.security.passkeys.columns.name}</TableHead>
                      <TableHead>
                        {t.security.passkeys.columns.credentialId}
                      </TableHead>
                      <TableHead>{t.security.passkeys.columns.type}</TableHead>
                      <TableHead>
                        {t.security.passkeys.columns.created}
                      </TableHead>
                      <TableHead>
                        {t.security.passkeys.columns.lastUsed}
                      </TableHead>
                      <TableHead className="text-end">
                        {t.security.passkeys.columns.action}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {passkeys.map((passkey) => (
                      <TableRow key={passkey.credentialId}>
                        <TableCell className="font-medium text-foreground">
                          {passkey.name}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <span
                              dir="ltr"
                              className="font-mono text-xs text-muted-foreground tabular-nums"
                            >
                              {truncateId(passkey.credentialId)}
                            </span>
                            <CopyButton
                              value={passkey.credentialId}
                              label={t.security.passkeys.columns.credentialId}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            {passkey.deviceType === 'multiDevice' ? (
                              <Cloud className="size-3.5" />
                            ) : (
                              <Laptop className="size-3.5" />
                            )}
                            <span>
                              {passkey.deviceType === 'multiDevice'
                                ? t.security.passkeys.deviceMulti
                                : t.security.passkeys.deviceSingle}
                            </span>
                            <span>·</span>
                            <span>
                              {passkey.backedUp
                                ? t.security.passkeys.syncedLabel
                                : t.security.passkeys.notSyncedLabel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatTimestamp(passkey.createdAt, locale)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {passkey.lastUsedAt
                            ? formatRelativeTime(passkey.lastUsedAt, locale)
                            : t.security.passkeys.neverUsed}
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              className="whitespace-nowrap shrink-0"
                              onClick={() => openRenameDialog(passkey)}
                            >
                              <Pencil className="size-3.5" />
                              <span>{t.security.passkeys.renameButton}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                              onClick={() => openRemoveDialog(passkey)}
                            >
                              <Trash2 className="size-3.5" />
                              <span>{t.security.passkeys.removeButton}</span>
                            </Button>
                          </div>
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

      {/* Register Passkey Dialog */}
      <Dialog
        open={registerOpen}
        onOpenChange={(open) => {
          if (!open) closeRegisterDialog();
          else setRegisterOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleRegister} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t.security.passkeys.registerDialog.title}
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.registerDialog.description}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="passkey-label">
                  {t.security.passkeys.registerDialog.nameLabel}
                </Label>
                <Input
                  id="passkey-label"
                  required
                  minLength={1}
                  maxLength={80}
                  value={passkeyName}
                  onChange={(event) => setPasskeyName(event.target.value)}
                  placeholder={
                    t.security.passkeys.registerDialog.namePlaceholder
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="passkey-register-password">
                  {t.security.passkeys.registerDialog.currentPasswordLabel}
                </Label>
                <Input
                  id="passkey-register-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="current-password"
                  value={registerPassword}
                  onChange={(event) => setRegisterPassword(event.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  {t.security.passkeys.registerDialog.passwordMinHint}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={registerBusy}
                onClick={closeRegisterDialog}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={registerBusy}>
                <Fingerprint className="size-3.5" />
                <span>
                  {registerBusy
                    ? t.security.passkeys.registerDialog.registering
                    : t.security.passkeys.registerDialog.submit}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Passkey Dialog */}
      <Dialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeRemoveDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleRemove} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t.security.passkeys.removeDialog.title}
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.removeDialog.description(
                  removeTarget?.name ?? '',
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="passkey-remove-password">
                {t.security.passkeys.removeDialog.currentPasswordLabel}
              </Label>
              <Input
                id="passkey-remove-password"
                type="password"
                dir="ltr"
                required
                minLength={12}
                maxLength={128}
                autoComplete="current-password"
                value={removePassword}
                onChange={(event) => setRemovePassword(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={removeBusy}
                onClick={closeRemoveDialog}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" variant="destructive" disabled={removeBusy}>
                {removeBusy
                  ? t.security.passkeys.removeDialog.removing
                  : t.security.passkeys.removeDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Rename Passkey Dialog */}
      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open && !renameBusy) closeRenameDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleRename} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t.security.passkeys.renameDialog.title}
              </DialogTitle>
              <DialogDescription>
                {t.security.passkeys.renameDialog.description}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="passkey-rename-label">
                {t.security.passkeys.renameDialog.nameLabel}
              </Label>
              <Input
                id="passkey-rename-label"
                required
                minLength={1}
                maxLength={80}
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={renameBusy}
                onClick={closeRenameDialog}
              >
                {t.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={renameBusy || renameValue.trim().length === 0}
              >
                {renameBusy
                  ? t.security.passkeys.renameDialog.saving
                  : t.security.passkeys.renameDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
