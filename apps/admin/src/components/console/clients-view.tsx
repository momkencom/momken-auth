'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Pencil,
  Play,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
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
import { QrCodeDisplay } from '@/components/console/qr-code-display';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type CreatedClientResult,
  type OAuthClient,
} from '@/lib/api';

interface ClientsViewProps {
  loading: boolean;
  clients: OAuthClient[];
  onRefresh: () => Promise<void>;
}

const OPTIONAL_SCOPES = ['profile', 'email', 'offline_access'] as const;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  );
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

export function ClientsView({ loading, clients, onRefresh }: ClientsViewProps) {
  const { t } = useI18n();
  const router = useRouter();

  const [query, setQuery] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingClient, setEditingClient] = React.useState<OAuthClient | null>(
    null,
  );
  const [createdSecretResult, setCreatedSecretResult] =
    React.useState<CreatedClientResult | null>(null);
  const [togglingClientId, setTogglingClientId] = React.useState<string | null>(
    null,
  );
  const [rotateTarget, setRotateTarget] = React.useState<OAuthClient | null>(
    null,
  );
  const [rotatingSecret, setRotatingSecret] = React.useState(false);
  const [qrDialogState, setQrDialogState] = React.useState<{
    client: OAuthClient;
    authorizeUrl: string;
  } | null>(null);

  // Create form state
  const [name, setName] = React.useState('');
  const [clientType, setClientType] = React.useState<'public' | 'confidential'>(
    'public',
  );
  const [redirectUrisText, setRedirectUrisText] = React.useState(
    'http://localhost:3000/callback',
  );
  const [selectedScopes, setSelectedScopes] = React.useState<string[]>([
    'openid',
    'profile',
    'email',
  ]);
  const [creating, setCreating] = React.useState(false);

  // Edit form state
  const [editName, setEditName] = React.useState('');
  const [editRedirectUrisText, setEditRedirectUrisText] = React.useState('');
  const [editScopes, setEditScopes] = React.useState<string[]>(['openid']);
  const [savingEdit, setSavingEdit] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (client) =>
        client.name.toLowerCase().includes(q) ||
        client.clientId.toLowerCase().includes(q) ||
        client.redirectUris.some((uri) => uri.toLowerCase().includes(q)),
    );
  }, [clients, query]);

  function openCreateDialog() {
    setName('');
    setClientType('public');
    setRedirectUrisText('http://localhost:3000/callback');
    setSelectedScopes(['openid', 'profile', 'email']);
    setCreateOpen(true);
  }

  function openEditDialog(client: OAuthClient) {
    setEditName(client.name);
    setEditRedirectUrisText(client.redirectUris.join('\n'));
    setEditScopes(client.allowedScopes);
    setEditingClient(client);
  }

  function toggleScope(list: string[], scope: string): string[] {
    if (scope === 'openid') return list;
    return list.includes(scope)
      ? list.filter((s) => s !== scope)
      : [...list, scope];
  }

  function parseRedirectUris(raw: string): string[] {
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  async function handleCreateSubmit(event: React.FormEvent) {
    event.preventDefault();
    const redirectUris = parseRedirectUris(redirectUrisText);
    if (redirectUris.length === 0) {
      toast.error(t.clients.createDialog.redirectRequiredError);
      return;
    }

    setCreating(true);
    try {
      const created = await api.createClient({
        name: name.trim(),
        clientType,
        redirectUris,
        allowedScopes: selectedScopes,
      });
      setCreateOpen(false);
      setCreatedSecretResult(created);
      toast.success(t.clients.createDialog.createdToast(created.name));
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.createDialog.failedToast,
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleEditSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingClient) return;
    const redirectUris = parseRedirectUris(editRedirectUrisText);
    if (redirectUris.length === 0) {
      toast.error(t.clients.createDialog.redirectRequiredError);
      return;
    }

    setSavingEdit(true);
    try {
      await api.updateClient(editingClient.clientId, {
        name: editName.trim(),
        redirectUris,
        allowedScopes: editScopes,
      });
      toast.success(t.clients.editDialog.updatedToast(editName.trim()));
      setEditingClient(null);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.editDialog.failedToast,
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleEnabled(client: OAuthClient, nextEnabled: boolean) {
    setTogglingClientId(client.clientId);
    try {
      await api.updateClient(client.clientId, { enabled: nextEnabled });
      toast.success(t.clients.toggleToast(client.name, nextEnabled));
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.toggleFailedToast,
      );
    } finally {
      setTogglingClientId(null);
    }
  }

  function appendConsoleCallback(
    setter: React.Dispatch<React.SetStateAction<string>>,
  ) {
    if (typeof window === 'undefined') return;
    const callbackUrl = `${window.location.origin}/oauth/callback`;
    setter((prev) => {
      const existing = parseRedirectUris(prev);
      if (existing.includes(callbackUrl)) return prev;
      return [...existing, callbackUrl].join('\n');
    });
  }

  function resolveClientRedirectUri(client: OAuthClient): string {
    if (typeof window !== 'undefined') {
      const localCallback = `${window.location.origin}/oauth/callback`;
      if (client.redirectUris.includes(localCallback)) {
        return localCallback;
      }
    }
    return client.redirectUris[0] ?? 'http://localhost:3000/oauth/callback';
  }

  async function buildPkceAuthorizePath(client: OAuthClient): Promise<{
    path: string;
    fullUrl: string;
  }> {
    if (
      typeof window === 'undefined' ||
      !window.crypto?.subtle ||
      !window.crypto?.getRandomValues
    ) {
      throw new Error('Web Crypto API is unavailable in this browser context');
    }
    const { verifier, challenge } = await createPkcePair();
    const state = base64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));
    const nonce = base64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));
    const redirectUri = resolveClientRedirectUri(client);
    const scope = client.allowedScopes.join(' ');

    sessionStorage.setItem(
      `momken_pkce_tx_${state}`,
      JSON.stringify({
        verifier,
        clientId: client.clientId,
        redirectUri,
        state,
      }),
    );

    const search = new URLSearchParams({
      client_id: client.clientId,
      redirect_uri: redirectUri,
      scope,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
      nonce,
    });
    const path = `/oauth/authorize?${search.toString()}`;
    return { path, fullUrl: `${window.location.origin}${path}` };
  }

  async function handleTestPkce(client: OAuthClient) {
    try {
      const { path } = await buildPkceAuthorizePath(client);
      router.push(path);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to initialize PKCE',
      );
    }
  }

  async function handleOpenClientQr(client: OAuthClient) {
    try {
      const { fullUrl } = await buildPkceAuthorizePath(client);
      setQrDialogState({ client, authorizeUrl: fullUrl });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to generate QR URL',
      );
    }
  }

  async function handleRotateSecretConfirm() {
    if (!rotateTarget) return;
    setRotatingSecret(true);
    try {
      const result = await api.rotateClientSecret(rotateTarget.clientId);
      setRotateTarget(null);
      setCreatedSecretResult({
        clientId: result.clientId,
        name: rotateTarget.name,
        clientType: 'confidential',
        redirectUris: rotateTarget.redirectUris,
        allowedScopes: rotateTarget.allowedScopes,
        clientSecret: result.clientSecret,
      });
      toast.success(t.clients.rotateSecretSuccess);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.rotateSecretFailed,
      );
    } finally {
      setRotatingSecret(false);
    }
  }

  const clientTypeLabels: Record<'public' | 'confidential', string> = {
    public: t.clients.clientTypeLabels.public,
    confidential: t.clients.clientTypeLabels.confidential,
  };

  return (
    <div className="space-y-6">
      <Card className="gap-4 py-5 shadow-none">
        <CardHeader className="flex flex-col gap-4 px-5 pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-base font-semibold">
              {t.clients.title}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {t.clients.description}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.clients.searchPlaceholder}
                className="ps-8"
              />
            </div>
            <Button
              type="button"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={openCreateDialog}
            >
              <Plus className="size-4" />
              <span>{t.clients.registerClient}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="px-5 pt-0">
          {loading && clients.length === 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-border py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                {clients.length === 0
                  ? t.clients.emptyTitleNone
                  : t.clients.emptyTitleFiltered}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t.clients.emptyDescription}
              </p>
              {clients.length === 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="mt-4 whitespace-nowrap shrink-0"
                  onClick={openCreateDialog}
                >
                  <Plus className="size-4" />
                  <span>{t.clients.registerFirst}</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="border-t border-border pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border md:hidden">
                {filtered.map((client) => {
                  const typeLabel =
                    client.clientType === 'confidential'
                      ? t.clients.clientTypeLabels.confidential
                      : t.clients.clientTypeLabels.public;
                  const isConfidential = client.clientType === 'confidential';
                  return (
                    <div key={client.id} className="space-y-3 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">
                            {client.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t.clients.clientTypeSuffix(typeLabel)}
                          </div>
                        </div>
                        <Switch
                          checked={client.enabled}
                          disabled={togglingClientId === client.clientId}
                          onCheckedChange={(checked) =>
                            handleToggleEnabled(client, checked)
                          }
                          aria-label={client.name}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-1.5">
                        <span
                          dir="ltr"
                          className="truncate font-mono text-xs text-foreground"
                        >
                          {client.clientId}
                        </span>
                        <CopyButton
                          value={client.clientId}
                          label={t.clients.clientIdCopyLabel}
                        />
                      </div>

                      <div
                        dir="ltr"
                        className="truncate font-mono text-xs text-muted-foreground"
                      >
                        {client.allowedScopes.join(' · ')}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] flex-1 whitespace-nowrap"
                          onClick={() => handleTestPkce(client)}
                        >
                          <Play className="size-3.5" />
                          <span>{t.clients.testPkceButton}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] flex-1 whitespace-nowrap"
                          onClick={() => handleOpenClientQr(client)}
                        >
                          <QrCode className="size-3.5" />
                          <span>{t.clients.qrButton}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-[40px] flex-1 whitespace-nowrap"
                          onClick={() => openEditDialog(client)}
                        >
                          <Pencil className="size-3.5" />
                          <span>{t.clients.configureButton}</span>
                        </Button>
                        {isConfidential && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-[40px] w-full whitespace-nowrap"
                            onClick={() => setRotateTarget(client)}
                          >
                            <KeyRound className="size-3.5" />
                            <span>{t.clients.rotateSecretButton}</span>
                          </Button>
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
                      <TableHead>{t.clients.columns.application}</TableHead>
                      <TableHead>{t.clients.columns.clientId}</TableHead>
                      <TableHead>{t.clients.columns.redirectUris}</TableHead>
                      <TableHead>{t.clients.columns.allowedScopes}</TableHead>
                      <TableHead>{t.clients.columns.enabled}</TableHead>
                      <TableHead className="text-end">
                        {t.clients.columns.edit}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((client) => {
                      const typeLabel =
                        client.clientType === 'confidential'
                          ? t.clients.clientTypeLabels.confidential
                          : t.clients.clientTypeLabels.public;
                      const isConfidential =
                        client.clientType === 'confidential';
                      return (
                        <TableRow key={client.id}>
                          <TableCell>
                            <div className="font-medium text-foreground">
                              {client.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {t.clients.clientTypeSuffix(typeLabel)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <span
                                dir="ltr"
                                className="font-mono text-xs text-foreground"
                              >
                                {client.clientId}
                              </span>
                              <CopyButton
                                value={client.clientId}
                                label={t.clients.clientIdCopyLabel}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="max-w-xs">
                            <div className="space-y-0.5">
                              {client.redirectUris.map((uri) => (
                                <div
                                  key={uri}
                                  dir="ltr"
                                  className="truncate text-start font-mono text-xs text-muted-foreground"
                                  title={uri}
                                >
                                  {uri}
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell
                            dir="ltr"
                            className="font-mono text-xs text-muted-foreground"
                          >
                            {client.allowedScopes.join(' · ')}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={client.enabled}
                                disabled={togglingClientId === client.clientId}
                                onCheckedChange={(checked) =>
                                  handleToggleEnabled(client, checked)
                                }
                                aria-label={client.name}
                              />
                              <span className="text-xs text-muted-foreground">
                                {client.enabled
                                  ? t.common.enabled
                                  : t.common.disabled}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-end">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0"
                                onClick={() => handleTestPkce(client)}
                              >
                                <Play className="size-3.5" />
                                <span>{t.clients.testPkceButton}</span>
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0"
                                onClick={() => handleOpenClientQr(client)}
                              >
                                <QrCode className="size-3.5" />
                                <span>{t.clients.qrButton}</span>
                              </Button>
                              {isConfidential && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  className="whitespace-nowrap shrink-0"
                                  onClick={() => setRotateTarget(client)}
                                >
                                  <KeyRound className="size-3.5" />
                                  <span>{t.clients.rotateSecretButton}</span>
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="whitespace-nowrap shrink-0"
                                onClick={() => openEditDialog(client)}
                              >
                                <Pencil className="size-3.5" />
                                <span>{t.clients.configureButton}</span>
                              </Button>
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

      {/* Register Client Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t.clients.createDialog.title}</DialogTitle>
              <DialogDescription>
                {t.clients.createDialog.description}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="client-name">
                  {t.clients.createDialog.nameLabel}
                </Label>
                <Input
                  id="client-name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t.clients.createDialog.namePlaceholder}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t.clients.createDialog.typeLabel}</Label>
                <Select
                  value={clientType}
                  onValueChange={(value) =>
                    setClientType(
                      value === 'confidential' ? 'confidential' : 'public',
                    )
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{clientTypeLabels[clientType]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">
                      {t.clients.clientTypeLabels.public}
                    </SelectItem>
                    <SelectItem value="confidential">
                      {t.clients.clientTypeLabels.confidential}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="client-redirects">
                    {t.clients.createDialog.redirectsLabel}
                  </Label>
                  <button
                    type="button"
                    onClick={() => appendConsoleCallback(setRedirectUrisText)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    + /oauth/callback
                  </button>
                </div>
                <Textarea
                  id="client-redirects"
                  dir="ltr"
                  required
                  rows={3}
                  value={redirectUrisText}
                  onChange={(event) => setRedirectUrisText(event.target.value)}
                  className="font-mono text-xs"
                  placeholder="https://app.example.com/auth/callback"
                />
              </div>

              <div className="space-y-2">
                <Label>{t.clients.createDialog.scopesLabel}</Label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                    <span dir="ltr" className="font-mono">
                      openid
                    </span>
                    <span className="text-muted-foreground">
                      {t.clients.createDialog.requiredScope}
                    </span>
                  </div>
                  {OPTIONAL_SCOPES.map((scope) => {
                    const checked = selectedScopes.includes(scope);
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                      >
                        <span dir="ltr" className="font-mono">
                          {scope}
                        </span>
                        <Switch
                          size="sm"
                          checked={checked}
                          onCheckedChange={() =>
                            setSelectedScopes((prev) => toggleScope(prev, scope))
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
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
                  ? t.clients.createDialog.submitting
                  : t.clients.createDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog
        open={editingClient !== null}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditingClient(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t.clients.editDialog.title(editingClient?.name ?? '')}
              </DialogTitle>
              <DialogDescription dir="ltr" className="font-mono text-xs">
                {editingClient?.clientId}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-client-name">
                  {t.clients.createDialog.nameLabel}
                </Label>
                <Input
                  id="edit-client-name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-client-redirects">
                    {t.clients.createDialog.redirectsLabel}
                  </Label>
                  <button
                    type="button"
                    onClick={() => appendConsoleCallback(setEditRedirectUrisText)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    + /oauth/callback
                  </button>
                </div>
                <Textarea
                  id="edit-client-redirects"
                  dir="ltr"
                  required
                  rows={3}
                  value={editRedirectUrisText}
                  onChange={(event) =>
                    setEditRedirectUrisText(event.target.value)
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-2">
                <Label>{t.clients.createDialog.scopesLabel}</Label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                    <span dir="ltr" className="font-mono">
                      openid
                    </span>
                    <span className="text-muted-foreground">
                      {t.clients.createDialog.requiredScope}
                    </span>
                  </div>
                  {OPTIONAL_SCOPES.map((scope) => {
                    const checked = editScopes.includes(scope);
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                      >
                        <span dir="ltr" className="font-mono">
                          {scope}
                        </span>
                        <Switch
                          size="sm"
                          checked={checked}
                          onCheckedChange={() =>
                            setEditScopes((prev) => toggleScope(prev, scope))
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingEdit}
                onClick={() => setEditingClient(null)}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? t.common.saving : t.clients.editDialog.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-Time Client Credentials Reveal Dialog */}
      <Dialog
        open={createdSecretResult !== null}
        onOpenChange={(open) => {
          if (!open) setCreatedSecretResult(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4" />
              <span>{t.clients.secretDialog.title}</span>
            </DialogTitle>
            <DialogDescription>
              {createdSecretResult?.clientSecret
                ? t.clients.secretDialog.confidentialDesc
                : t.clients.secretDialog.publicDesc}
            </DialogDescription>
          </DialogHeader>

          {createdSecretResult && (
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  {t.clients.secretDialog.clientIdLabel}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
                  <code
                    dir="ltr"
                    className="truncate font-mono text-xs text-foreground"
                  >
                    {createdSecretResult.clientId}
                  </code>
                  <CopyButton
                    value={createdSecretResult.clientId}
                    label={t.clients.clientIdCopyLabel}
                    size="xs"
                  />
                </div>
              </div>

              {createdSecretResult.clientSecret && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.clients.secretDialog.clientSecretLabel}
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
                    <code
                      dir="ltr"
                      className="truncate font-mono text-xs text-foreground"
                    >
                      {createdSecretResult.clientSecret}
                    </code>
                    <CopyButton
                      value={createdSecretResult.clientSecret}
                      label={t.clients.clientSecretCopyLabel}
                      size="xs"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              onClick={() => setCreatedSecretResult(null)}
            >
              {t.common.done}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rotate Secret Confirmation Dialog */}
      <Dialog
        open={rotateTarget !== null}
        onOpenChange={(open) => {
          if (!open && !rotatingSecret) setRotateTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.clients.rotateSecretTitle}</DialogTitle>
            <DialogDescription>
              {rotateTarget ? t.clients.rotateSecretDesc(rotateTarget.name) : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={rotatingSecret}
              onClick={() => setRotateTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={rotatingSecret}
              onClick={handleRotateSecretConfirm}
            >
              {rotatingSecret
                ? t.common.saving
                : t.clients.rotateSecretConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* OIDC QR Dialog */}
      <Dialog
        open={qrDialogState !== null}
        onOpenChange={(open) => {
          if (!open) setQrDialogState(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {qrDialogState
                ? t.clients.qrDialogTitle(qrDialogState.client.name)
                : ''}
            </DialogTitle>
            <DialogDescription>{t.clients.qrDialogDesc}</DialogDescription>
          </DialogHeader>
          {qrDialogState && (
            <div className="flex flex-col items-center gap-3 py-2">
              <QrCodeDisplay
                value={qrDialogState.authorizeUrl}
                size={200}
                downloadName={`momken-oidc-${qrDialogState.client.clientId}.png`}
                showCopy
                copyLabel={t.clients.copyAuthorizeUrl}
              />
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setQrDialogState(null)}
            >
              {t.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
