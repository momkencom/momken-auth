'use client';

import * as React from 'react';
import { Download, Eye, Search } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import type { AuditEvent } from '@/lib/api';
import {
  formatMetadataSummary,
  formatTimestamp,
  truncateId,
} from '@/lib/format';

interface AuditEventsViewProps {
  loading: boolean;
  events: AuditEvent[];
  limit: number;
  onChangeLimit: (limit: number) => void;
}

export function AuditEventsView({
  loading,
  events,
  limit,
  onChangeLimit,
}: AuditEventsViewProps) {
  const { locale, t } = useI18n();

  const [query, setQuery] = React.useState('');
  const [outcomeFilter, setOutcomeFilter] = React.useState('all');
  const [selectedEvent, setSelectedEvent] = React.useState<AuditEvent | null>(
    null,
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((event) => {
      if (outcomeFilter !== 'all' && event.outcome !== outcomeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        event.eventType.toLowerCase().includes(q) ||
        (event.actorPrincipalId?.toLowerCase().includes(q) ?? false) ||
        JSON.stringify(event.metadata).toLowerCase().includes(q)
      );
    });
  }, [events, outcomeFilter, query]);

  const outcomeLabels: Record<string, string> = {
    all: t.audit.outcomeLabels.all,
    success: t.audit.outcomeLabels.success,
    failure: t.audit.outcomeLabels.failure,
    pending: t.audit.outcomeLabels.pending,
  };

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `momken-audit-events-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(t.audit.exportedToast);
  }

  function renderOutcomeLabel(outcome: string): string {
    if (outcome === 'success') return t.audit.outcomeLabels.success;
    if (outcome === 'failure') return t.audit.outcomeLabels.failure;
    if (outcome === 'pending') return t.audit.outcomeLabels.pending;
    return outcome;
  }

  return (
    <div className="space-y-6">
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-4 px-5 pb-0 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.audit.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.audit.description}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 start-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.audit.searchPlaceholder}
                className="rounded-full bg-surface-subtle ps-9"
              />
            </div>
            <Select
              value={outcomeFilter}
              onValueChange={(value) => setOutcomeFilter(value ?? 'all')}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue>
                  {outcomeLabels[outcomeFilter] ?? t.audit.outcomeLabels.all}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.audit.outcomeLabels.all}</SelectItem>
                <SelectItem value="success">
                  {t.audit.outcomeLabels.success}
                </SelectItem>
                <SelectItem value="failure">
                  {t.audit.outcomeLabels.failure}
                </SelectItem>
                <SelectItem value="pending">
                  {t.audit.outcomeLabels.pending}
                </SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={String(limit)}
              onValueChange={(value) => {
                const parsed = Number(value ?? '50');
                if (Number.isFinite(parsed)) onChangeLimit(parsed);
              }}
            >
              <SelectTrigger className="w-full sm:w-28">
                <SelectValue>{t.audit.rowsLabel(limit)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">{t.audit.rowsLabel(25)}</SelectItem>
                <SelectItem value="50">{t.audit.rowsLabel(50)}</SelectItem>
                <SelectItem value="100">{t.audit.rowsLabel(100)}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="whitespace-nowrap shrink-0"
              disabled={filtered.length === 0}
              onClick={handleExportJson}
            >
              <Download className="size-3.5" />
              <span>{t.audit.exportJson}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="px-5 pt-0">
          {loading && events.length === 0 ? (
            <div className="space-y-2 border-t border-border/70 pt-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-border/70 py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                {t.audit.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.audit.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {filtered.map((event) => (
                  <div key={event.id} className="space-y-2 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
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
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[36px] shrink-0"
                        onClick={() => setSelectedEvent(event)}
                      >
                        <Eye className="size-3.5" />
                        <span>{t.audit.inspectButton}</span>
                      </Button>
                    </div>
                    <div
                      dir="ltr"
                      className="truncate text-start font-mono text-xs text-muted-foreground"
                    >
                      {formatMetadataSummary(event.metadata)}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                      <span>{renderOutcomeLabel(event.outcome)}</span>
                      <span>{formatTimestamp(event.occurredAt, locale)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.audit.columns.occurred}</TableHead>
                      <TableHead>{t.audit.columns.eventType}</TableHead>
                      <TableHead>{t.audit.columns.outcome}</TableHead>
                      <TableHead>{t.audit.columns.actor}</TableHead>
                      <TableHead>{t.audit.columns.metadata}</TableHead>
                      <TableHead className="text-end">
                        {t.audit.columns.details}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {formatTimestamp(event.occurredAt, locale)}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="font-mono text-xs font-medium text-foreground"
                        >
                          {event.eventType}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-xs font-medium">
                            <span
                              className={
                                event.outcome === 'failure'
                                  ? 'size-1.5 rounded-full bg-destructive'
                                  : event.outcome === 'pending'
                                    ? 'size-1.5 rounded-full bg-muted-foreground/60'
                                    : 'size-1.5 rounded-full bg-brand-accent'
                              }
                            />
                            <span>{renderOutcomeLabel(event.outcome)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                          {event.actorPrincipalId ? (
                            <span dir="ltr">
                              {truncateId(event.actorPrincipalId)}
                            </span>
                          ) : (
                            t.common.systemAnonymous
                          )}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="max-w-xs truncate font-mono text-xs text-muted-foreground"
                        >
                          {formatMetadataSummary(event.metadata)}
                        </TableCell>
                        <TableCell className="text-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            className="whitespace-nowrap shrink-0"
                            onClick={() => setSelectedEvent(event)}
                          >
                            <Eye className="size-3.5" />
                            <span>{t.audit.inspectButton}</span>
                          </Button>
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

      <Dialog
        open={selectedEvent !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle dir="ltr" className="w-fit font-mono text-sm">
              {selectedEvent?.eventType}
            </DialogTitle>
            <DialogDescription className="tabular-nums">
              {selectedEvent
                ? `${renderOutcomeLabel(selectedEvent.outcome)} · ${formatTimestamp(selectedEvent.occurredAt, locale)}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-surface-subtle p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-muted-foreground">
                    {t.audit.detailDialog.eventId}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-0.5 text-start font-mono text-foreground break-all"
                  >
                    {selectedEvent.id}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">
                    {t.audit.detailDialog.actorPrincipal}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-0.5 text-start font-mono text-foreground break-all"
                  >
                    {selectedEvent.actorPrincipalId ?? t.audit.detailDialog.none}
                  </div>
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-medium text-muted-foreground">
                  {t.audit.detailDialog.metadataPayload}
                </div>
                <pre
                  dir="ltr"
                  className="max-h-64 overflow-auto rounded-xl border border-border bg-surface-subtle p-3.5 text-start font-mono text-xs text-foreground"
                >
                  {JSON.stringify(selectedEvent.metadata, null, 2)}
                </pre>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" onClick={() => setSelectedEvent(null)}>
              {t.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
