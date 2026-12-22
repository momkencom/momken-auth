'use client';

import * as React from 'react';
import {
  KeyRound,
  Play,
  Plus,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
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
import { Textarea } from '@/components/ui/textarea';
import { CopyButton } from '@/components/console/copy-button';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type AdminPrincipal,
  type CreateMcpTokenResult,
  type McpOverviewResponse,
  type McpScope,
  type McpTokenSummary,
  type McpToolPolicy,
} from '@/lib/api';
import { formatRelativeTime, formatTimestamp } from '@/lib/format';

interface McpViewProps {
  loading: boolean;
  overview: McpOverviewResponse | null;
  principals: AdminPrincipal[];
  currentPrincipalId: string;
  onRefresh: () => Promise<void>;
}

const ALL_MCP_SCOPES: McpScope[] = [
  'mcp:read',
  'mcp:principals',
  'mcp:clients',
  'mcp:audit',
  'mcp:admin',
];

function formatDefaultArgsForTool(toolName: string): string {
  switch (toolName) {
    case 'momken_list_principals':
    case 'momken_list_audit_events':
    case 'momken_list_oauth_grants':
      return JSON.stringify({ limit: 10 }, null, 2);
    case 'momken_get_principal':
    case 'momken_revoke_principal_sessions':
      return JSON.stringify({ principalId: '' }, null, 2);
    case 'momken_update_principal_status':
      return JSON.stringify({ principalId: '', status: 'active' }, null, 2);
    case 'momken_register_client':
      return JSON.stringify(
        {
          name: 'Example MCP App',
          clientType: 'public',
          redirectUris: ['https://app.example.com/callback'],
          allowedScopes: ['openid', 'profile', 'email'],
        },
        null,
        2,
      );
    case 'momken_revoke_oauth_grant':
      return JSON.stringify({ familyId: '' }, null, 2);
    default:
      return '{}';
  }
}

export function McpView({
  loading,
  overview,
  principals,
  currentPrincipalId,
  onRefresh,
}: McpViewProps) {
  const { locale, t } = useI18n();

  const [originUrl, setOriginUrl] = React.useState('http://localhost:3000');
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const mcpEndpointUrl = `${originUrl}/mcp`;

  // Policy settings form state
  const [serverEnabled, setServerEnabled] = React.useState(true);
  const [allowAnonymousDiscovery, setAllowAnonymousDiscovery] =
    React.useState(false);
  const [allowedOriginsText, setAllowedOriginsText] = React.useState('');
  const [savingSettings, setSavingSettings] = React.useState(false);

  React.useEffect(() => {
    if (!overview) return;
    setServerEnabled(overview.settings.enabled);
    setAllowAnonymousDiscovery(overview.settings.allowAnonymousDiscovery);
    setAllowedOriginsText(overview.settings.allowedOrigins.join('\n'));
  }, [overview]);

  // Client snippet selector
  const [snippetTab, setSnippetTab] = React.useState<'claude' | 'cursor' | 'curl'>(
    'claude',
  );

  // Token issue / reveal / revoke state
  const [issueOpen, setIssueOpen] = React.useState(false);
  const [tokenName, setTokenName] = React.useState('');
  const [tokenOwnerId, setTokenOwnerId] = React.useState(currentPrincipalId);
  const [tokenScopes, setTokenScopes] = React.useState<McpScope[]>(['mcp:read']);
  const [tokenExpiryDays, setTokenExpiryDays] = React.useState<string>('30');
  const [issuingToken, setIssuingToken] = React.useState(false);
  const [tokenFormError, setTokenFormError] = React.useState<string | null>(
    null,
  );
  const [issuedTokenResult, setIssuedTokenResult] =
    React.useState<CreateMcpTokenResult | null>(null);
  const [revokeTarget, setRevokeTarget] =
    React.useState<McpTokenSummary | null>(null);
  const [revokingToken, setRevokingToken] = React.useState(false);

  // Tool governance filter & mutation tracking
  const [toolSearch, setToolSearch] = React.useState('');
  const [updatingToolName, setUpdatingToolName] = React.useState<string | null>(
    null,
  );

  // Live tool test bench state
  const [testToolName, setTestToolName] = React.useState(
    'momken_list_principals',
  );
  const [testArgsJson, setTestArgsJson] = React.useState(
    formatDefaultArgsForTool('momken_list_principals'),
  );
  const [runningTest, setRunningTest] = React.useState(false);
  const [testOutput, setTestOutput] = React.useState<{
    durationMs: number;
    result: Record<string, unknown>;
  } | null>(null);
  const [testError, setTestError] = React.useState<string | null>(null);

  const settings = overview?.settings;
  const runtime = overview?.runtime;
  const tools = React.useMemo(() => overview?.tools ?? [], [overview?.tools]);
  const resources = overview?.resources ?? [];
  const tokens = overview?.tokens ?? [];
  const invocations = overview?.invocations ?? [];

  const enabledToolsCount = tools.filter((tool) => tool.enabled).length;
  const activeTokens = tokens.filter(
    (token) =>
      !token.revokedAt &&
      (!token.expiresAt || new Date(token.expiresAt).getTime() > Date.now()),
  );
  const revokedTokensCount = tokens.filter((token) => Boolean(token.revokedAt)).length;

  const filteredTools = React.useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) ||
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.requiredScope.toLowerCase().includes(q),
    );
  }, [tools, toolSearch]);

  const snippetHeader =
    snippetTab === 'claude'
      ? 'claude_desktop_config.json'
      : snippetTab === 'cursor'
        ? '.cursor/mcp.json'
        : 'bash';

  const activeSnippet = React.useMemo(() => {
    if (snippetTab === 'claude') {
      return JSON.stringify(
        {
          mcpServers: {
            'momken-auth': {
              command: 'node',
              args: ['apps/mcp/dist/stdio.js'],
              env: {
                MOMKEN_API_URL: originUrl,
                MOMKEN_MCP_TOKEN: 'mmcp_your_issued_token',
              },
            },
          },
        },
        null,
        2,
      );
    }
    if (snippetTab === 'cursor') {
      return JSON.stringify(
        {
          mcpServers: {
            'momken-auth': {
              url: mcpEndpointUrl,
              headers: {
                Authorization: 'Bearer mmcp_your_issued_token',
              },
            },
          },
        },
        null,
        2,
      );
    }
    return `curl -sS -X POST "${mcpEndpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer mmcp_your_issued_token" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;
  }, [mcpEndpointUrl, originUrl, snippetTab]);

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSavingSettings(true);
    try {
      const allowedOrigins = allowedOriginsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      await api.updateMcpSettings({
        enabled: serverEnabled,
        allowAnonymousDiscovery,
        allowedOrigins,
      });
      toast.success(t.mcp.settingsCard.savedToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.mcp.settingsCard.saveFailedToast,
      );
    } finally {
      setSavingSettings(false);
    }
  }

  function handleToggleScope(scope: McpScope) {
    setTokenScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((item) => item !== scope)
        : [...prev, scope],
    );
  }

  async function handleIssueToken(event: React.FormEvent) {
    event.preventDefault();
    setTokenFormError(null);
    if (tokenScopes.length === 0) {
      setTokenFormError(t.mcp.tokensCard.createDialog.scopeRequiredError);
      return;
    }

    setIssuingToken(true);
    try {
      const expiresInDays =
        tokenExpiryDays === 'never' ? undefined : Number(tokenExpiryDays);
      const created = await api.createMcpToken({
        name: tokenName.trim(),
        principalId: tokenOwnerId || currentPrincipalId,
        scopes: tokenScopes,
        ...(expiresInDays ? { expiresInDays } : {}),
      });
      setIssueOpen(false);
      setTokenName('');
      setTokenScopes(['mcp:read']);
      setTokenExpiryDays('30');
      setIssuedTokenResult(created);
      toast.success(t.mcp.tokensCard.createDialog.createdToast);
      await onRefresh();
    } catch (error) {
      setTokenFormError(
        error instanceof ApiError
          ? error.message
          : t.mcp.tokensCard.createDialog.failedToast,
      );
    } finally {
      setIssuingToken(false);
    }
  }

  async function handleRevokeToken() {
    if (!revokeTarget) return;
    setRevokingToken(true);
    try {
      await api.revokeMcpToken(revokeTarget.id);
      toast.success(t.mcp.tokensCard.revokeDialog.successToast);
      setRevokeTarget(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.mcp.tokensCard.revokeDialog.failedToast,
      );
    } finally {
      setRevokingToken(false);
    }
  }

  async function handleToggleTool(tool: McpToolPolicy, nextEnabled: boolean) {
    setUpdatingToolName(tool.name);
    try {
      await api.updateMcpToolPolicy(tool.name, { enabled: nextEnabled });
      toast.success(t.mcp.toolsCard.toggleToast(tool.name, nextEnabled));
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.mcp.toolsCard.updateFailedToast,
      );
    } finally {
      setUpdatingToolName(null);
    }
  }

  async function handleChangeToolScope(tool: McpToolPolicy, nextScope: McpScope) {
    setUpdatingToolName(tool.name);
    try {
      await api.updateMcpToolPolicy(tool.name, { requiredScope: nextScope });
      toast.success(t.mcp.toolsCard.scopeToast(tool.name, nextScope));
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.mcp.toolsCard.updateFailedToast,
      );
    } finally {
      setUpdatingToolName(null);
    }
  }

  function handleSelectTestTool(nextName: string) {
    setTestToolName(nextName);
    setTestArgsJson(formatDefaultArgsForTool(nextName));
    setTestError(null);
    setTestOutput(null);
  }

  async function handleRunTestTool(event: React.FormEvent) {
    event.preventDefault();
    setTestError(null);
    let parsedArgs: Record<string, unknown> = {};
    const trimmed = testArgsJson.trim();
    if (trimmed.length > 0) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setTestError(t.mcp.testBench.invalidJsonError);
          return;
        }
        parsedArgs = parsed as Record<string, unknown>;
      } catch {
        setTestError(t.mcp.testBench.invalidJsonError);
        return;
      }
    }

    setRunningTest(true);
    try {
      const outcome = await api.testMcpTool(testToolName, parsedArgs);
      setTestOutput({
        durationMs: outcome.durationMs,
        result: outcome.result,
      });
      await onRefresh();
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : t.mcp.testBench.failedToast;
      setTestError(message);
      toast.error(message);
      await onRefresh();
    } finally {
      setRunningTest(false);
    }
  }

  const availableScopes = overview?.availableScopes ?? ALL_MCP_SCOPES;

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.mcp.stats.serverStatus}
            </span>
            <ShieldCheck className="size-4 text-muted-foreground/80" />
          </div>
          {loading && !overview ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <div className="mt-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
              {settings?.enabled ? t.common.enabled : t.common.disabled}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            {settings?.enabled
              ? t.mcp.stats.enabledSub
              : t.mcp.stats.disabledSub}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.mcp.stats.runtimeHealth}
            </span>
            <Server className="size-4 text-muted-foreground/80" />
          </div>
          {loading && !overview ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <div className="mt-2 flex items-center gap-2 font-heading text-2xl font-semibold tracking-tight text-foreground">
              <span
                className={
                  runtime?.online
                    ? 'size-2 shrink-0 rounded-full bg-brand-accent'
                    : 'size-2 shrink-0 rounded-full bg-destructive'
                }
              />
              <span>
                {runtime?.online
                  ? t.mcp.stats.runtimeOnline
                  : t.mcp.stats.runtimeOffline}
              </span>
            </div>
          )}
          <p dir="ltr" className="mt-1.5 truncate text-start text-xs text-muted-foreground">
            {t.mcp.stats.runtimeTransportSub}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.mcp.stats.enabledTools}
            </span>
            <Terminal className="size-4 text-muted-foreground/80" />
          </div>
          {loading && !overview ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {enabledToolsCount}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {t.mcp.stats.toolsSub(tools.length)}
          </p>
        </div>

        <div className="bg-card px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.mcp.stats.activeTokens}
            </span>
            <KeyRound className="size-4 text-muted-foreground/80" />
          </div>
          {loading && !overview ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <div className="mt-2 font-heading text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {activeTokens.length}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {t.mcp.stats.tokensSub(revokedTokensCount)}
          </p>
        </div>
      </div>

      {/* Settings & Connection Config */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-5 py-5 shadow-none lg:col-span-6">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.settingsCard.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.settingsCard.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-subtle/50 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    {t.mcp.settingsCard.endpointLabel}
                  </div>
                  <div
                    dir="ltr"
                    className="truncate text-start font-mono text-xs text-foreground"
                  >
                    {mcpEndpointUrl}
                  </div>
                </div>
                <CopyButton
                  value={mcpEndpointUrl}
                  label={t.mcp.settingsCard.endpointCopyLabel}
                />
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-border/70 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="mcp-enabled-switch"
                    className="text-sm font-medium"
                  >
                    {t.mcp.settingsCard.enabledLabel}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t.mcp.settingsCard.enabledHint}
                  </p>
                </div>
                <Switch
                  id="mcp-enabled-switch"
                  checked={serverEnabled}
                  onCheckedChange={setServerEnabled}
                />
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-border/70 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="mcp-anon-switch"
                    className="text-sm font-medium"
                  >
                    {t.mcp.settingsCard.anonymousLabel}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t.mcp.settingsCard.anonymousHint}
                  </p>
                </div>
                <Switch
                  id="mcp-anon-switch"
                  checked={allowAnonymousDiscovery}
                  onCheckedChange={setAllowAnonymousDiscovery}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mcp-allowed-origins">
                  {t.mcp.settingsCard.originsLabel}
                </Label>
                <Textarea
                  id="mcp-allowed-origins"
                  dir="ltr"
                  rows={3}
                  value={allowedOriginsText}
                  onChange={(e) => setAllowedOriginsText(e.target.value)}
                  placeholder={t.mcp.settingsCard.originsPlaceholder}
                  className="font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">
                  {t.mcp.settingsCard.originsHint}
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingSettings || loading}
                >
                  {savingSettings
                    ? t.mcp.settingsCard.savingButton
                    : t.mcp.settingsCard.saveButton}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 shadow-none lg:col-span-6">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.connectCard.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.connectCard.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-5 pt-0">
            <div className="inline-flex rounded-full border border-border bg-surface-subtle p-1">
              {(
                [
                  { id: 'claude', label: t.mcp.connectCard.tabs.claude },
                  { id: 'cursor', label: t.mcp.connectCard.tabs.cursor },
                  { id: 'curl', label: t.mcp.connectCard.tabs.curl },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSnippetTab(tab.id)}
                  className={
                    snippetTab === tab.id
                      ? 'rounded-full bg-background px-3 py-1 text-xs font-medium text-foreground shadow-xs'
                      : 'rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-border/80 bg-surface-subtle/50">
              <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3.5 py-2">
                <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">
                  {snippetHeader}
                </span>
                <CopyButton
                  value={activeSnippet}
                  label={t.mcp.connectCard.copyLabel}
                />
              </div>
              <pre
                dir="ltr"
                className="max-h-72 overflow-x-auto p-4 text-start font-mono text-xs leading-relaxed text-foreground"
              >
                {activeSnippet}
              </pre>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Scoped MCP Access Tokens */}
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.tokensCard.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.tokensCard.description}
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={() => {
              setTokenFormError(null);
              setIssueOpen(true);
            }}
          >
            <Plus className="size-3.5" />
            <span>{t.mcp.tokensCard.issueButton}</span>
          </Button>
        </CardHeader>
        <CardContent className="px-5 pt-0">
          {tokens.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                {t.mcp.tokensCard.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.mcp.tokensCard.emptyDescription}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.mcp.tokensCard.columns.name}</TableHead>
                    <TableHead>{t.mcp.tokensCard.columns.prefix}</TableHead>
                    <TableHead>{t.mcp.tokensCard.columns.owner}</TableHead>
                    <TableHead>{t.mcp.tokensCard.columns.scopes}</TableHead>
                    <TableHead>{t.mcp.tokensCard.columns.lastUsed}</TableHead>
                    <TableHead>{t.mcp.tokensCard.columns.status}</TableHead>
                    <TableHead className="text-end">
                      {t.mcp.tokensCard.columns.action}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tokens.map((token) => {
                    const isRevoked = Boolean(token.revokedAt);
                    const isExpired =
                      !isRevoked &&
                      Boolean(token.expiresAt) &&
                      new Date(token.expiresAt!).getTime() <= Date.now();
                    const statusLabel = isRevoked
                      ? t.mcp.tokensCard.revokedLabel
                      : isExpired
                        ? t.mcp.tokensCard.expiredLabel
                        : t.mcp.tokensCard.activeLabel;
                    return (
                      <TableRow key={token.id}>
                        <TableCell className="font-medium text-foreground">
                          {token.name}
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="text-start font-mono text-xs text-muted-foreground"
                        >
                          {token.tokenPrefix}…
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <span dir="ltr">
                            {token.principalEmail ?? token.principalId}
                          </span>
                        </TableCell>
                        <TableCell
                          dir="ltr"
                          className="max-w-xs truncate text-start font-mono text-xs text-foreground"
                        >
                          {token.scopes.join(' · ')}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {token.lastUsedAt
                            ? formatRelativeTime(token.lastUsedAt, locale)
                            : t.mcp.tokensCard.neverUsed}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span
                            className={
                              isRevoked || isExpired
                                ? 'text-muted-foreground'
                                : 'font-medium text-foreground'
                            }
                          >
                            {statusLabel}
                          </span>
                        </TableCell>
                        <TableCell className="text-end">
                          {!isRevoked && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setRevokeTarget(token)}
                            >
                              <Trash2 className="size-3.5" />
                              <span>{t.mcp.tokensCard.revokeButton}</span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tool Governance & Live Test Bench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-4 py-5 shadow-none lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 px-5 pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-heading text-base font-semibold">
                {t.mcp.toolsCard.title}
              </CardTitle>
              <CardDescription className="text-xs">
                {t.mcp.toolsCard.description}
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
                placeholder={t.mcp.toolsCard.searchPlaceholder}
                className="h-8 ps-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.mcp.toolsCard.columns.tool}</TableHead>
                    <TableHead className="w-36">{t.mcp.toolsCard.columns.scope}</TableHead>
                    <TableHead className="w-16 text-end">
                      {t.mcp.toolsCard.columns.status}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTools.map((tool) => {
                    const busy = updatingToolName === tool.name;
                    const safetyText = tool.readOnlyHint
                      ? t.mcp.toolsCard.readOnlyLabel
                      : tool.destructiveHint
                        ? t.mcp.toolsCard.destructiveLabel
                        : t.mcp.toolsCard.mutationLabel;
                    const selectableScopes = tool.readOnlyHint
                      ? availableScopes
                      : availableScopes.filter((scope) => scope !== 'mcp:read');
                    return (
                      <TableRow key={tool.name}>
                        <TableCell className="max-w-sm whitespace-normal">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span
                              dir="ltr"
                              className="text-start font-mono text-xs font-medium text-foreground"
                            >
                              {tool.name}
                            </span>
                            {tool.destructiveHint ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-destructive">
                                <ShieldAlert className="size-3" />
                                <span>{safetyText}</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                {safetyText}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                            {tool.description}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={tool.requiredScope}
                            disabled={busy}
                            onValueChange={(value) => {
                              if (value) {
                                void handleChangeToolScope(
                                  tool,
                                  value as McpScope,
                                );
                              }
                            }}
                          >
                            <SelectTrigger className="h-8 w-40 font-mono text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {selectableScopes.map((scope) => (
                                <SelectItem
                                  key={scope}
                                  value={scope}
                                  className="font-mono text-xs"
                                >
                                  {scope}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-end">
                          <Switch
                            aria-label={`Toggle ${tool.name}`}
                            checked={tool.enabled}
                            disabled={busy}
                            onCheckedChange={(checked) =>
                              void handleToggleTool(tool, checked)
                            }
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 shadow-none lg:col-span-5">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.testBench.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.testBench.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            <form onSubmit={handleRunTestTool} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="mcp-test-tool-select">
                  {t.mcp.testBench.toolLabel}
                </Label>
                <Select
                  value={testToolName}
                  onValueChange={(value) => {
                    if (value) handleSelectTestTool(value);
                  }}
                >
                  <SelectTrigger
                    id="mcp-test-tool-select"
                    className="font-mono text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {tools.map((tool) => (
                      <SelectItem
                        key={tool.name}
                        value={tool.name}
                        className="font-mono text-xs"
                      >
                        {tool.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mcp-test-args">
                  {t.mcp.testBench.argumentsLabel}
                </Label>
                <Textarea
                  id="mcp-test-args"
                  dir="ltr"
                  rows={5}
                  value={testArgsJson}
                  onChange={(e) => setTestArgsJson(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>

              {testError && (
                <p className="text-xs font-medium text-destructive">
                  {testError}
                </p>
              )}

              <Button
                type="submit"
                size="sm"
                className="w-full"
                disabled={runningTest}
              >
                <Play className="size-3.5" />
                <span>
                  {runningTest
                    ? t.mcp.testBench.runningButton
                    : t.mcp.testBench.runButton}
                </span>
              </Button>
            </form>

            {testOutput && (
              <div className="mt-4 space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground tabular-nums">
                  {t.mcp.testBench.resultLabel(testOutput.durationMs)}
                </div>
                <pre
                  dir="ltr"
                  className="max-h-64 overflow-auto rounded-xl border border-border/80 bg-surface-subtle/60 p-3 text-start font-mono text-xs leading-relaxed text-foreground"
                >
                  {JSON.stringify(testOutput.result, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Resources & Invocation Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-4 py-5 shadow-none lg:col-span-4">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.resourcesCard.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.resourcesCard.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            <div className="divide-y divide-border/70 border-t border-border/70">
              {resources.map((resource) => (
                <div key={resource.uri} className="space-y-1 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="truncate text-start font-mono text-xs font-medium text-foreground"
                    >
                      {resource.uri}
                    </span>
                    <span
                      dir="ltr"
                      className="shrink-0 font-mono text-[11px] text-muted-foreground"
                    >
                      {resource.requiredScope}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {resource.description}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 shadow-none lg:col-span-8">
          <CardHeader className="px-5 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {t.mcp.invocationsCard.title}
            </CardTitle>
            <CardDescription className="text-xs">
              {t.mcp.invocationsCard.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 pt-0">
            {invocations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  {t.mcp.invocationsCard.emptyTitle}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.mcp.invocationsCard.emptyDescription}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        {t.mcp.invocationsCard.columns.occurred}
                      </TableHead>
                      <TableHead>{t.mcp.invocationsCard.columns.tool}</TableHead>
                      <TableHead>
                        {t.mcp.invocationsCard.columns.caller}
                      </TableHead>
                      <TableHead>
                        {t.mcp.invocationsCard.columns.outcome}
                      </TableHead>
                      <TableHead className="text-end">
                        {t.mcp.invocationsCard.columns.duration}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invocations.slice(0, 20).map((entry) => {
                      const outcomeLabel =
                        entry.outcome === 'denied'
                          ? t.mcp.invocationsCard.outcomeDenied
                          : entry.outcome === 'failure'
                            ? t.common.failure
                            : t.common.success;
                      return (
                        <TableRow key={entry.id}>
                          <TableCell
                            title={formatTimestamp(entry.occurredAt, locale)}
                            className="text-xs text-muted-foreground whitespace-nowrap tabular-nums"
                          >
                            {formatRelativeTime(entry.occurredAt, locale)}
                          </TableCell>
                          <TableCell>
                            <div
                              dir="ltr"
                              className="text-start font-mono text-xs text-foreground"
                            >
                              {entry.toolName}
                            </div>
                            {entry.errorMessage && (
                              <p className="mt-0.5 max-w-xs truncate text-xs text-destructive">
                                {entry.errorMessage}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.tokenName
                              ? `${entry.tokenName}`
                              : t.mcp.invocationsCard.adminConsoleCaller}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span
                              className={
                                entry.outcome === 'success'
                                  ? 'font-medium text-foreground'
                                  : 'font-medium text-destructive'
                              }
                            >
                              {outcomeLabel}
                            </span>
                          </TableCell>
                          <TableCell
                            dir="ltr"
                            className="text-end font-mono text-xs text-muted-foreground tabular-nums"
                          >
                            {entry.durationMs} ms
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Issue Token Dialog */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.mcp.tokensCard.createDialog.title}</DialogTitle>
            <DialogDescription>
              {t.mcp.tokensCard.createDialog.description}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueToken} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mcp-token-name">
                {t.mcp.tokensCard.createDialog.nameLabel}
              </Label>
              <Input
                id="mcp-token-name"
                required
                maxLength={80}
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
                placeholder={t.mcp.tokensCard.createDialog.namePlaceholder}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mcp-token-owner">
                {t.mcp.tokensCard.createDialog.ownerLabel}
              </Label>
              <Select
                value={tokenOwnerId}
                onValueChange={(value) => {
                  if (value) setTokenOwnerId(value);
                }}
              >
                <SelectTrigger id="mcp-token-owner">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {principals
                    .filter((principal) => principal.status === 'active')
                    .map((principal) => (
                      <SelectItem key={principal.id} value={principal.id}>
                        <span dir="ltr">
                          {principal.email ?? principal.id} ({principal.role})
                        </span>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{t.mcp.tokensCard.createDialog.scopesLabel}</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {availableScopes.map((scope) => {
                  const checked = tokenScopes.includes(scope);
                  return (
                    <label
                      key={scope}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-border/80 px-2.5 py-2 text-xs font-mono text-foreground hover:bg-surface-subtle"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleScope(scope)}
                        className="size-3.5 accent-foreground"
                      />
                      <span dir="ltr">{scope}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mcp-token-expiry">
                {t.mcp.tokensCard.createDialog.expiryLabel}
              </Label>
              <Select
                value={tokenExpiryDays}
                onValueChange={(value) => {
                  if (value) setTokenExpiryDays(value);
                }}
              >
                <SelectTrigger id="mcp-token-expiry">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">
                    {t.mcp.tokensCard.createDialog.expiryNever}
                  </SelectItem>
                  <SelectItem value="7">
                    {t.mcp.tokensCard.createDialog.expiry7d}
                  </SelectItem>
                  <SelectItem value="30">
                    {t.mcp.tokensCard.createDialog.expiry30d}
                  </SelectItem>
                  <SelectItem value="90">
                    {t.mcp.tokensCard.createDialog.expiry90d}
                  </SelectItem>
                  <SelectItem value="365">
                    {t.mcp.tokensCard.createDialog.expiry365d}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {tokenFormError && (
              <p className="text-xs font-medium text-destructive">
                {tokenFormError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIssueOpen(false)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={issuingToken}>
                {issuingToken
                  ? t.mcp.tokensCard.createDialog.submitting
                  : t.mcp.tokensCard.createDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-time Token Reveal Dialog */}
      <Dialog
        open={Boolean(issuedTokenResult)}
        onOpenChange={(open) => {
          if (!open) setIssuedTokenResult(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.mcp.tokensCard.revealDialog.title}</DialogTitle>
            <DialogDescription>
              {t.mcp.tokensCard.revealDialog.description}
            </DialogDescription>
          </DialogHeader>
          {issuedTokenResult && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t.mcp.tokensCard.revealDialog.tokenLabel}</Label>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5">
                  <code
                    dir="ltr"
                    className="min-w-0 flex-1 break-all font-mono text-xs text-foreground"
                  >
                    {issuedTokenResult.token}
                  </code>
                  <CopyButton
                    value={issuedTokenResult.token}
                    label={t.mcp.tokensCard.revealDialog.copyLabel}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span dir="ltr" className="font-mono">
                  {issuedTokenResult.scopes.join(' · ')}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              onClick={() => setIssuedTokenResult(null)}
            >
              {t.common.done}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Token Confirmation Dialog */}
      <Dialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.mcp.tokensCard.revokeDialog.title}</DialogTitle>
            <DialogDescription>
              {revokeTarget
                ? t.mcp.tokensCard.revokeDialog.description(revokeTarget.name)
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRevokeTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={revokingToken}
              onClick={() => void handleRevokeToken()}
            >
              {revokingToken
                ? t.mcp.tokensCard.revokeDialog.revoking
                : t.mcp.tokensCard.revokeDialog.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
