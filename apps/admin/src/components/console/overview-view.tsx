'use client';

import * as React from 'react';
import {
  ArrowUpRight,
  KeyRound,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import type {
  AdminPrincipal,
  AuditEvent,
  OAuthClient,
  OidcDiscoveryMetadata,
  ReadinessStatus,
  SigningKey,
} from '@/lib/api';
import {
  formatMetadataSummary,
  formatRelativeTime,
  truncateId,
} from '@/lib/format';

export type ConsoleSection =
  | 'overview'
  | 'principals'
  | 'clients'
  | 'grants'
  | 'signing-keys'
  | 'mcp'
  | 'audit'
  | 'security';

interface OverviewViewProps {
  loading: boolean;
  principals: AdminPrincipal[];
  clients: OAuthClient[];
  signingKeys: SigningKey[];
  auditEvents: AuditEvent[];
  discovery: OidcDiscoveryMetadata | null;
  readiness: ReadinessStatus | null;
  onNavigate: (section: ConsoleSection) => void;
}

export function OverviewView({
  loading,
  principals,
  clients,
  signingKeys,
  auditEvents,
  discovery,
  readiness,
  onNavigate,
}: OverviewViewProps) {
  const { locale, t } = useI18n();

  const activePrincipals = principals.filter((p) => p.status === 'active').length;
  const suspendedPrincipals = principals.length - activePrincipals;
  const enabledClients = clients.filter((c) => c.enabled).length;
  const activeSigningKey = signingKeys.find((k) => k.status === 'active');
  const failedEvents = auditEvents.filter((e) => e.outcome === 'failure').length;

  const endpoints = discovery
    ? [
        { label: t.overview.endpointLabels.issuer, value: discovery.issuer },
        {
          label: t.overview.endpointLabels.authorize,
          value: discovery.authorization_endpoint,
        },
        {
          label: t.overview.endpointLabels.token,
          value: discovery.token_endpoint,
        },
        {
          label: t.overview.endpointLabels.userinfo,
          value: discovery.userinfo_endpoint,
        },
        { label: t.overview.endpointLabels.jwks, value: discovery.jwks_uri },
        {
          label: t.overview.endpointLabels.revocation,
          value: discovery.revocation_endpoint,
        },
        ...(discovery.introspection_endpoint
          ? [
              {
                label: t.overview.endpointLabels.introspection,
                value: discovery.introspection_endpoint,
              },
            ]
          : []),
        ...(discovery.end_session_endpoint
          ? [
              {
                label: t.overview.endpointLabels.endSession,
                value: discovery.end_session_endpoint,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.overview.principalsCard}
            </span>
            <Users className="size-4 text-muted-foreground/80" />
          </div>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {principals.length}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {t.overview.principalsSub(activePrincipals, suspendedPrincipals)}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.overview.clientsCard}
            </span>
            <ShieldCheck className="size-4 text-muted-foreground/80" />
          </div>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {clients.length}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {t.overview.clientsSub(
              enabledClients,
              clients.length - enabledClients,
            )}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.overview.signingKeysCard}
            </span>
            <KeyRound className="size-4 text-muted-foreground/80" />
          </div>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {signingKeys.length}
            </div>
          )}
          <p className="mt-1.5 truncate font-mono text-xs text-muted-foreground tabular-nums">
            {activeSigningKey
              ? t.overview.activeKid(truncateId(activeSigningKey.kid, 10, 4))
              : t.overview.noActiveSigningKey}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.overview.auditEventsCard}
            </span>
            <ScrollText className="size-4 text-muted-foreground/80" />
          </div>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {auditEvents.length}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {t.overview.auditSub(failedEvents)}
          </p>
        </div>
      </div>

      {readiness && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-subtle/60 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <span className="size-1.5 rounded-full bg-brand-accent" />
            <span>{t.overview.readinessTitle}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">
              {t.overview.readinessConnected}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
            <span>
              {t.overview.readinessDialect}:{' '}
              <span dir="ltr" className="font-mono font-medium text-foreground">
                {readiness.dialect}
              </span>
            </span>
            <span>
              {readiness.encryptionKeyConfigured
                ? t.overview.readinessEncryptionReady
                : t.overview.readinessEncryptionMissing}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-4 py-5 shadow-none lg:col-span-6">
          <CardHeader className="flex flex-row items-start justify-between gap-4 px-5 pb-0">
            <div>
              <CardTitle className="font-heading text-base font-semibold">
                {t.overview.oidcEndpointsTitle}
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">
                {t.overview.oidcEndpointsDesc}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              onClick={() => onNavigate('signing-keys')}
            >
              <span>{t.overview.inspectJwks}</span>
              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
            </Button>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            {loading && !discovery ? (
              <div className="space-y-3">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : endpoints.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                {t.overview.discoveryUnavailable}
              </p>
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/70">
                {endpoints.map((endpoint) => (
                  <div
                    key={endpoint.label}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground">
                        {endpoint.label}
                      </div>
                      <div
                        dir="ltr"
                        className="truncate text-start font-mono text-xs text-foreground"
                      >
                        {endpoint.value}
                      </div>
                    </div>
                    <CopyButton value={endpoint.value} label={endpoint.label} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 shadow-none lg:col-span-6">
          <CardHeader className="flex flex-row items-start justify-between gap-4 px-5 pb-0">
            <div>
              <CardTitle className="font-heading text-base font-semibold">
                {t.overview.recentAuditTitle}
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">
                {t.overview.recentAuditDesc}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              onClick={() => onNavigate('audit')}
            >
              <span>{t.overview.fullLog}</span>
              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
            </Button>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            {loading && auditEvents.length === 0 ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : auditEvents.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                {t.overview.noAuditEvents}
              </p>
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/70">
                {auditEvents.slice(0, 7).map((event) => {
                  const outcomeLabel =
                    event.outcome === 'failure'
                      ? t.common.failure
                      : event.outcome === 'pending'
                        ? t.common.pending
                        : t.common.success;
                  return (
                    <div
                      key={event.id}
                      className="flex items-center justify-between gap-4 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={
                              event.outcome === 'failure'
                                ? 'size-1.5 shrink-0 rounded-full bg-destructive'
                                : event.outcome === 'pending'
                                  ? 'size-1.5 shrink-0 rounded-full bg-muted-foreground/60'
                                  : 'size-1.5 shrink-0 rounded-full bg-brand-accent'
                            }
                          />
                          <span
                            dir="ltr"
                            className="truncate font-mono text-xs font-medium text-foreground"
                          >
                            {event.eventType}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {outcomeLabel} ·{' '}
                          <span dir="ltr">
                            {formatMetadataSummary(event.metadata)}
                          </span>
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {formatRelativeTime(event.occurredAt, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
