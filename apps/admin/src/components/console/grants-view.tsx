'use client';

import * as React from 'react';
import { Link2, Search, ShieldAlert } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useI18n } from '@/components/console/i18n-provider';
import { api, ApiError, type AdminOAuthGrant } from '@/lib/api';
import { formatTimestamp } from '@/lib/format';

interface GrantsViewProps {
  loading: boolean;
  grants: AdminOAuthGrant[];
  onRefresh: () => Promise<void>;
}

export function GrantsView({ loading, grants, onRefresh }: GrantsViewProps) {
  const { locale, t } = useI18n();
  const [query, setQuery] = React.useState('');
  const [revokeTarget, setRevokeTarget] =
    React.useState<AdminOAuthGrant | null>(null);
  const [revoking, setRevoking] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return grants;
    return grants.filter(
      (grant) =>
        grant.clientName.toLowerCase().includes(q) ||
        grant.clientId.toLowerCase().includes(q) ||
        grant.grantType.toLowerCase().includes(q) ||
        (grant.principalEmail?.toLowerCase().includes(q) ?? false) ||
        (grant.principalDisplayName?.toLowerCase().includes(q) ?? false) ||
        grant.scope.toLowerCase().includes(q),
    );
  }, [grants, query]);

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await api.revokeAdminGrant(revokeTarget.id);
      toast.success(t.grants.revokedToast);
      setRevokeTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.grants.revokeFailedToast,
      );
    } finally {
      setRevoking(false);
    }
  }

  function resolveSubjectLabel(grant: AdminOAuthGrant): string {
    if (grant.grantType === 'client_credentials') {
      return t.grants.m2mServicePrincipal;
    }
    return grant.principalEmail ?? grant.principalId ?? t.grants.m2mServicePrincipal;
  }

  function resolveGrantStatus(grant: AdminOAuthGrant): {
    isActive: boolean;
    label: string;
  } {
    if (grant.revokedAt !== null) {
      return { isActive: false, label: t.grants.revokedLabel };
    }
    if (grant.expiresAt && new Date(grant.expiresAt).getTime() <= Date.now()) {
      return { isActive: false, label: t.grants.expiredLabel };
    }
    return { isActive: true, label: t.common.active };
  }

  return (
    <div className="space-y-6">
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-4 px-5 pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.grants.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.grants.description}
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.grants.searchPlaceholder}
              className="rounded-full ps-8"
            />
          </div>
        </CardHeader>

        <CardContent className="px-5 pt-0">
          {loading && grants.length === 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-border py-10 text-center">
              <Link2 className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">
                {t.grants.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.grants.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile card layout */}
              <div className="divide-y divide-border/70 md:hidden">
                {filtered.map((grant) => {
                  const status = resolveGrantStatus(grant);
                  const subjectLabel = resolveSubjectLabel(grant);
                  const grantTypeLabel =
                    grant.grantType === 'client_credentials'
                      ? t.grants.grantTypes.client_credentials
                      : t.grants.grantTypes.authorization_code;
                  return (
                    <div key={grant.id} className="space-y-2.5 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-sm text-foreground">
                            {grant.clientName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {grantTypeLabel} ·{' '}
                            <span
                              dir={grant.grantType === 'client_credentials' ? undefined : 'ltr'}
                              className="font-mono"
                            >
                              {subjectLabel}
                            </span>
                          </div>
                        </div>
                        <span
                          className={
                            status.isActive
                              ? 'shrink-0 text-xs font-medium text-brand-accent'
                              : 'shrink-0 text-xs font-medium text-muted-foreground'
                          }
                        >
                          {status.label}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className="truncate text-start font-mono text-xs text-muted-foreground"
                      >
                        {grant.scope}
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatTimestamp(grant.createdAt, locale)}
                        </span>
                        {status.isActive && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-[40px] whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                            onClick={() => setRevokeTarget(grant)}
                          >
                            {t.grants.revokeButton}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.grants.columns.client}</TableHead>
                      <TableHead>{t.grants.columns.principal}</TableHead>
                      <TableHead>{t.grants.columns.scopes}</TableHead>
                      <TableHead>{t.grants.columns.status}</TableHead>
                      <TableHead>{t.grants.columns.issued}</TableHead>
                      <TableHead className="text-end">
                        {t.grants.columns.action}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((grant) => {
                      const status = resolveGrantStatus(grant);
                      const subjectLabel = resolveSubjectLabel(grant);
                      const grantTypeLabel =
                        grant.grantType === 'client_credentials'
                          ? t.grants.grantTypes.client_credentials
                          : t.grants.grantTypes.authorization_code;
                      return (
                        <TableRow key={grant.id}>
                          <TableCell>
                            <div className="font-medium text-foreground">
                              {grant.clientName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              <span>{grantTypeLabel}</span>
                              <span className="mx-1">·</span>
                              <span dir="ltr" className="font-mono">
                                {grant.clientId}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div
                              dir={grant.grantType === 'client_credentials' ? undefined : 'ltr'}
                              className="w-fit text-xs font-medium text-foreground"
                            >
                              {subjectLabel}
                            </div>
                            {grant.principalDisplayName && (
                              <div className="text-xs text-muted-foreground">
                                {grant.principalDisplayName}
                              </div>
                            )}
                            {grant.expiresAt && (
                              <div className="text-xs text-muted-foreground tabular-nums">
                                {t.grants.expiresPrefix}{' '}
                                {formatTimestamp(grant.expiresAt, locale)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell
                            dir="ltr"
                            className="font-mono text-xs text-muted-foreground"
                          >
                            {grant.scope}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-xs font-medium">
                              <span
                                className={
                                  status.isActive
                                    ? 'size-1.5 rounded-full bg-brand-accent'
                                    : 'size-1.5 rounded-full bg-muted-foreground/50'
                                }
                              />
                              <span>{status.label}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatTimestamp(grant.createdAt, locale)}
                          </TableCell>
                          <TableCell className="text-end">
                            {status.isActive ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0 text-destructive hover:text-destructive"
                                onClick={() => setRevokeTarget(grant)}
                              >
                                {t.grants.revokeButton}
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

      <Dialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) setRevokeTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              <span>{t.grants.revokeTitle}</span>
            </DialogTitle>
            <DialogDescription>
              {revokeTarget
                ? t.grants.revokeDesc(
                    revokeTarget.clientName,
                    resolveSubjectLabel(revokeTarget),
                  )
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
              onClick={handleConfirmRevoke}
            >
              {revoking ? t.grants.revoking : t.grants.confirmRevoke}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
