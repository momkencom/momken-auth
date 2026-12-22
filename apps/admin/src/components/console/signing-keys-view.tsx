'use client';

import * as React from 'react';
import { AlertTriangle, KeyRound, RefreshCw, Trash2 } from 'lucide-react';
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
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type JwksDocument,
  type OidcDiscoveryMetadata,
  type SigningKey,
} from '@/lib/api';
import { formatTimestamp } from '@/lib/format';

interface SigningKeysViewProps {
  loading: boolean;
  signingKeys: SigningKey[];
  discovery: OidcDiscoveryMetadata | null;
  jwks: JwksDocument | null;
  jwksError: string | null;
  onRefresh: () => Promise<void>;
}

export function SigningKeysView({
  loading,
  signingKeys,
  discovery,
  jwks,
  jwksError,
  onRefresh,
}: SigningKeysViewProps) {
  const { locale, t } = useI18n();

  const [rotateOpen, setRotateOpen] = React.useState(false);
  const [rotating, setRotating] = React.useState(false);
  const [revokeTarget, setRevokeTarget] = React.useState<SigningKey | null>(
    null,
  );
  const [revoking, setRevoking] = React.useState(false);
  const [activeDocTab, setActiveDocTab] = React.useState('jwks');

  async function handleRotateKey() {
    setRotating(true);
    try {
      const result = await api.rotateSigningKey();
      toast.success(t.signingKeys.rotateDialog.successToast(result.kid));
      setRotateOpen(false);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.signingKeys.rotateDialog.failedToast,
      );
    } finally {
      setRotating(false);
    }
  }

  async function handleRevokeKey() {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const result = await api.revokeSigningKey(revokeTarget.kid);
      toast.success(t.signingKeys.revokeDialog.successToast(result.kid));
      setRevokeTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.signingKeys.revokeDialog.failedToast,
      );
    } finally {
      setRevoking(false);
    }
  }

  const encryptionKeyMissing =
    jwksError?.includes('AUTH_ENCRYPTION_KEY') ?? false;

  return (
    <div className="space-y-6">
      {jwksError && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              {encryptionKeyMissing
                ? t.signingKeys.encryptionMissingTitle
                : t.signingKeys.jwksErrorTitle}
            </p>
            <p className="text-xs text-muted-foreground">
              {encryptionKeyMissing
                ? t.signingKeys.encryptionMissingBody
                : jwksError}
            </p>
          </div>
        </div>
      )}

      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-4 px-5 pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.signingKeys.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.signingKeys.description}
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            className="whitespace-nowrap shrink-0"
            onClick={() => setRotateOpen(true)}
          >
            <RefreshCw className="size-3.5" />
            <span>{t.signingKeys.rotateButton}</span>
          </Button>
        </CardHeader>

        <CardContent className="px-5 pt-0">
          {loading && signingKeys.length === 0 ? (
            <div className="space-y-2 border-t border-border/70 pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : signingKeys.length === 0 ? (
            <div className="border-t border-border/70 py-10 text-center">
              <KeyRound className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">
                {t.signingKeys.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.signingKeys.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {signingKeys.map((key) => {
                  const isActive = key.status === 'active';
                  const isRetiring = key.status === 'retiring';
                  const statusText =
                    key.status === 'active'
                      ? t.signingKeys.statusLabels.active
                      : key.status === 'retiring'
                        ? t.signingKeys.statusLabels.retiring
                        : t.signingKeys.statusLabels.revoked;
                  return (
                    <div key={key.id} className="space-y-2.5 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            dir="ltr"
                            className="truncate font-mono text-xs font-medium text-foreground"
                          >
                            {key.kid}
                          </span>
                          <CopyButton
                            value={key.kid}
                            label={t.signingKeys.kidCopyLabel}
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
                          <span
                            className={
                              isActive
                                ? 'size-1.5 rounded-full bg-brand-accent'
                                : isRetiring
                                  ? 'size-1.5 rounded-full bg-muted-foreground/60'
                                  : 'size-1.5 rounded-full bg-destructive'
                            }
                          />
                          <span>{statusText}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>{formatTimestamp(key.createdAt, locale)}</span>
                        {key.retiredAt && (
                          <span>{formatTimestamp(key.retiredAt, locale)}</span>
                        )}
                      </div>
                      {isRetiring && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] w-full text-destructive hover:text-destructive"
                          onClick={() => setRevokeTarget(key)}
                        >
                          <Trash2 className="size-3.5" />
                          <span>{t.signingKeys.revokeButton}</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.signingKeys.columns.kid}</TableHead>
                      <TableHead>{t.signingKeys.columns.status}</TableHead>
                      <TableHead>{t.signingKeys.columns.created}</TableHead>
                      <TableHead>{t.signingKeys.columns.activated}</TableHead>
                      <TableHead>{t.signingKeys.columns.retired}</TableHead>
                      <TableHead className="text-end">
                        {t.signingKeys.columns.action}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {signingKeys.map((key) => {
                      const isActive = key.status === 'active';
                      const isRetiring = key.status === 'retiring';
                      const statusText =
                        key.status === 'active'
                          ? t.signingKeys.statusLabels.active
                          : key.status === 'retiring'
                            ? t.signingKeys.statusLabels.retiring
                            : t.signingKeys.statusLabels.revoked;
                      return (
                        <TableRow key={key.id}>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="font-mono text-xs text-foreground"
                              >
                                {key.kid}
                              </span>
                              <CopyButton
                                value={key.kid}
                                label={t.signingKeys.kidCopyLabel}
                              />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-xs font-medium">
                              <span
                                className={
                                  isActive
                                    ? 'size-1.5 rounded-full bg-brand-accent'
                                    : isRetiring
                                      ? 'size-1.5 rounded-full bg-muted-foreground/60'
                                      : 'size-1.5 rounded-full bg-destructive'
                                }
                              />
                              <span>{statusText}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatTimestamp(key.createdAt, locale)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatTimestamp(key.activatedAt, locale)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatTimestamp(key.retiredAt, locale)}
                          </TableCell>
                          <TableCell className="text-end">
                            {isRetiring ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                                onClick={() => setRevokeTarget(key)}
                              >
                                <Trash2 className="size-3.5" />
                                <span>{t.signingKeys.revokeButton}</span>
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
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

      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="px-5 pb-0">
          <CardTitle className="font-heading text-base font-semibold">
            {t.signingKeys.docsTitle}
          </CardTitle>
          <CardDescription className="mt-0.5 text-xs">
            {t.signingKeys.docsDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5 pt-0">
          <Tabs
            value={activeDocTab}
            onValueChange={(value) => setActiveDocTab(String(value))}
          >
            <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
              <TabsList className="rounded-full bg-surface-subtle p-1">
                <TabsTrigger value="jwks" className="rounded-full">
                  {t.signingKeys.jwksTab}
                </TabsTrigger>
                <TabsTrigger value="discovery" className="rounded-full">
                  {t.signingKeys.discoveryTab}
                </TabsTrigger>
              </TabsList>
              {activeDocTab === 'jwks' && jwks && (
                <CopyButton
                  value={JSON.stringify(jwks, null, 2)}
                  label={t.signingKeys.jwksJsonCopyLabel}
                  size="xs"
                />
              )}
              {activeDocTab === 'discovery' && discovery && (
                <CopyButton
                  value={JSON.stringify(discovery, null, 2)}
                  label={t.signingKeys.discoveryJsonCopyLabel}
                  size="xs"
                />
              )}
            </div>

            <TabsContent value="jwks" className="pt-3">
              <pre
                dir="ltr"
                className="max-h-80 overflow-auto rounded-xl border border-border bg-surface-subtle p-4 text-start font-mono text-xs text-foreground"
              >
                {jwks
                  ? JSON.stringify(jwks, null, 2)
                  : jwksError || t.signingKeys.jwksUnavailable}
              </pre>
            </TabsContent>

            <TabsContent value="discovery" className="pt-3">
              <pre
                dir="ltr"
                className="max-h-80 overflow-auto rounded-xl border border-border bg-surface-subtle p-4 text-start font-mono text-xs text-foreground"
              >
                {discovery
                  ? JSON.stringify(discovery, null, 2)
                  : t.signingKeys.discoveryUnavailable}
              </pre>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Rotate Signing Key Dialog */}
      <Dialog open={rotateOpen} onOpenChange={setRotateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.signingKeys.rotateDialog.title}</DialogTitle>
            <DialogDescription>
              {t.signingKeys.rotateDialog.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={rotating}
              onClick={() => setRotateOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              disabled={rotating}
              onClick={handleRotateKey}
            >
              {rotating
                ? t.signingKeys.rotateDialog.rotating
                : t.signingKeys.rotateDialog.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Retiring Key Dialog */}
      <Dialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) setRevokeTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.signingKeys.revokeDialog.title}</DialogTitle>
            <DialogDescription>
              {revokeTarget
                ? t.signingKeys.revokeDialog.description(revokeTarget.kid)
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={revoking}
              onClick={() => setRevokeTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={revoking}
              onClick={handleRevokeKey}
            >
              {revoking
                ? t.signingKeys.revokeDialog.revoking
                : t.signingKeys.revokeDialog.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
