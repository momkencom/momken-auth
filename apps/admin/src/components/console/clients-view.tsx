'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  Pencil,
  Play,
  Plus,
  QrCode,
  Search,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { CopyButton } from '@/components/console/copy-button';
import { QrCodeDisplay } from '@/components/console/qr-code-display';
import { useI18n } from '@/components/console/i18n-provider';
import {
  api,
  ApiError,
  type ConsentPolicy,
  type CreatedClientResult,
  type M2mTokenResult,
  type OAuthClient,
  type OAuthGrantType,
  type TokenIntrospectResult,
} from '@/lib/api';

interface ClientsViewProps {
  loading: boolean;
  clients: OAuthClient[];
  onRefresh: () => Promise<void>;
}

const STANDARD_SCOPES = ['openid', 'profile', 'email', 'offline_access'] as const;
const STANDARD_SCOPE_SET = new Set<string>(STANDARD_SCOPES);
const SCOPE_NAME_PATTERN = /^[a-zA-Z0-9._:/-]{1,64}$/;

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

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseCustomScopes(raw: string): {
  scopes: string[];
  invalid: string[];
} {
  const tokens = raw
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const scopes: string[] = [];
  const invalid: string[] = [];
  for (const token of tokens) {
    if (!SCOPE_NAME_PATTERN.test(token)) {
      invalid.push(token);
      continue;
    }
    if (!scopes.includes(token)) {
      scopes.push(token);
    }
  }
  return { scopes, invalid };
}

function parseUriLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function splitClientScopes(allowedScopes: string[]): {
  standard: string[];
  customText: string;
} {
  const standard: string[] = [];
  const custom: string[] = [];
  for (const scope of allowedScopes) {
    if (STANDARD_SCOPE_SET.has(scope)) {
      standard.push(scope);
    } else {
      custom.push(scope);
    }
  }
  return { standard, customText: custom.join(' ') };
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

  // Ephemeral in-memory secrets from create/rotate actions during this page session
  const [sessionSecrets, setSessionSecrets] = React.useState<
    Record<string, string>
  >({});

  // Live M2M & Logout Test Bench dialog state
  const [testBenchClient, setTestBenchClient] =
    React.useState<OAuthClient | null>(null);
  const [testSecretInput, setTestSecretInput] = React.useState('');
  const [testM2mScope, setTestM2mScope] = React.useState('');
  const [issuingM2m, setIssuingM2m] = React.useState(false);
  const [m2mResult, setM2mResult] = React.useState<M2mTokenResult | null>(null);
  const [introspecting, setIntrospecting] = React.useState(false);
  const [introspectResult, setIntrospectResult] =
    React.useState<TokenIntrospectResult | null>(null);
  const [revokingM2m, setRevokingM2m] = React.useState(false);
  const [logoutRedirectInput, setLogoutRedirectInput] = React.useState('');
  const [logoutStateInput, setLogoutStateInput] = React.useState('test_logout');
  const [logoutHintInput, setLogoutHintInput] = React.useState('');

  // Create form state
  const [name, setName] = React.useState('');
  const [clientType, setClientType] = React.useState<'public' | 'confidential'>(
    'public',
  );
  const [consentPolicy, setConsentPolicy] =
    React.useState<ConsentPolicy>('always');
  const [grantTypes, setGrantTypes] = React.useState<OAuthGrantType[]>([
    'authorization_code',
    'refresh_token',
  ]);
  const [redirectUrisText, setRedirectUrisText] = React.useState(
    'http://localhost:3000/callback',
  );
  const [postLogoutUrisText, setPostLogoutUrisText] = React.useState('');
  const [selectedScopes, setSelectedScopes] = React.useState<string[]>([
    'openid',
    'profile',
    'email',
  ]);
  const [customScopesText, setCustomScopesText] = React.useState('');
  const [creating, setCreating] = React.useState(false);

  // Edit form state
  const [editName, setEditName] = React.useState('');
  const [editConsentPolicy, setEditConsentPolicy] =
    React.useState<ConsentPolicy>('always');
  const [editGrantTypes, setEditGrantTypes] = React.useState<OAuthGrantType[]>([
    'authorization_code',
    'refresh_token',
  ]);
  const [editRedirectUrisText, setEditRedirectUrisText] = React.useState('');
  const [editPostLogoutUrisText, setEditPostLogoutUrisText] = React.useState('');
  const [editScopes, setEditScopes] = React.useState<string[]>(['openid']);
  const [editCustomScopesText, setEditCustomScopesText] = React.useState('');
  const [savingEdit, setSavingEdit] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (client) =>
        client.name.toLowerCase().includes(q) ||
        client.clientId.toLowerCase().includes(q) ||
        client.allowedScopes.some((s) => s.toLowerCase().includes(q)) ||
        client.redirectUris.some((uri) => uri.toLowerCase().includes(q)) ||
        client.postLogoutRedirectUris.some((uri) =>
          uri.toLowerCase().includes(q),
        ),
    );
  }, [clients, query]);

  function openCreateDialog() {
    setName('');
    setClientType('public');
    setConsentPolicy('always');
    setGrantTypes(['authorization_code', 'refresh_token']);
    setRedirectUrisText('http://localhost:3000/callback');
    setPostLogoutUrisText('');
    setSelectedScopes(['openid', 'profile', 'email']);
    setCustomScopesText('');
    setCreateOpen(true);
  }

  function openEditDialog(client: OAuthClient) {
    const { standard, customText } = splitClientScopes(client.allowedScopes);
    setEditName(client.name);
    setEditConsentPolicy(client.consentPolicy ?? 'always');
    setEditGrantTypes(
      client.grantTypes?.length
        ? client.grantTypes
        : ['authorization_code', 'refresh_token'],
    );
    setEditRedirectUrisText(client.redirectUris.join('\n'));
    setEditPostLogoutUrisText((client.postLogoutRedirectUris ?? []).join('\n'));
    setEditScopes(standard);
    setEditCustomScopesText(customText);
    setEditingClient(client);
  }

  function openTestBench(client: OAuthClient) {
    setTestBenchClient(client);
    setTestSecretInput(sessionSecrets[client.clientId] ?? '');
    const customOrNonOidc = client.allowedScopes.filter(
      (s) => s !== 'openid' && s !== 'offline_access',
    );
    setTestM2mScope(customOrNonOidc.join(' '));
    setM2mResult(null);
    setIntrospectResult(null);
    setLogoutRedirectInput(client.postLogoutRedirectUris[0] ?? '');
    setLogoutStateInput('logout_state_1');
    setLogoutHintInput('');
  }

  function toggleGrantType(
    current: OAuthGrantType[],
    grant: OAuthGrantType,
    isConfidential: boolean,
  ): OAuthGrantType[] {
    if (grant === 'client_credentials' && !isConfidential) {
      return current;
    }
    const exists = current.includes(grant);
    let next = exists
      ? current.filter((item) => item !== grant)
      : [...current, grant];
    if (!next.includes('authorization_code')) {
      next = next.filter((item) => item !== 'refresh_token');
    }
    return next;
  }

  function toggleStandardScope(
    list: string[],
    scope: string,
    requiresOpenid: boolean,
  ): string[] {
    if (scope === 'openid' && requiresOpenid) return list;
    return list.includes(scope)
      ? list.filter((s) => s !== scope)
      : [...list, scope];
  }

  function handleClientTypeChange(nextType: 'public' | 'confidential') {
    setClientType(nextType);
    if (nextType === 'public') {
      setGrantTypes((prev) => {
        const filteredGrants = prev.filter((g) => g !== 'client_credentials');
        return filteredGrants.length > 0
          ? filteredGrants
          : ['authorization_code', 'refresh_token'];
      });
    }
  }

  function combineAndValidateScopes(
    standard: string[],
    customRaw: string,
    activeGrants: OAuthGrantType[],
  ): string[] | null {
    const parsed = parseCustomScopes(customRaw);
    if (parsed.invalid.length > 0) {
      toast.error(t.clients.invalidCustomScopeError(parsed.invalid.join(', ')));
      return null;
    }
    const combined = Array.from(new Set([...standard, ...parsed.scopes]));
    if (
      activeGrants.includes('authorization_code') &&
      !combined.includes('openid')
    ) {
      combined.unshift('openid');
    }
    if (combined.length === 0) {
      toast.error(t.clients.scopeRequiredError);
      return null;
    }
    return combined;
  }

  async function handleCreateSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (grantTypes.length === 0) {
      toast.error(t.clients.grantTypeRequiredError);
      return;
    }
    const requiresRedirect = grantTypes.includes('authorization_code');
    const redirectUris = parseUriLines(redirectUrisText);
    if (requiresRedirect && redirectUris.length === 0) {
      toast.error(t.clients.createDialog.redirectRequiredError);
      return;
    }
    const postLogoutRedirectUris = parseUriLines(postLogoutUrisText);
    const allowedScopes = combineAndValidateScopes(
      selectedScopes,
      customScopesText,
      grantTypes,
    );
    if (!allowedScopes) return;

    setCreating(true);
    try {
      const created = await api.createClient({
        name: name.trim(),
        clientType,
        consentPolicy,
        grantTypes,
        redirectUris,
        postLogoutRedirectUris,
        allowedScopes,
      });
      if (created.clientSecret) {
        setSessionSecrets((prev) => ({
          ...prev,
          [created.clientId]: created.clientSecret!,
        }));
      }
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
    if (editGrantTypes.length === 0) {
      toast.error(t.clients.grantTypeRequiredError);
      return;
    }
    const requiresRedirect = editGrantTypes.includes('authorization_code');
    const redirectUris = parseUriLines(editRedirectUrisText);
    if (requiresRedirect && redirectUris.length === 0) {
      toast.error(t.clients.createDialog.redirectRequiredError);
      return;
    }
    const postLogoutRedirectUris = parseUriLines(editPostLogoutUrisText);
    const allowedScopes = combineAndValidateScopes(
      editScopes,
      editCustomScopesText,
      editGrantTypes,
    );
    if (!allowedScopes) return;

    setSavingEdit(true);
    try {
      await api.updateClient(editingClient.clientId, {
        name: editName.trim(),
        consentPolicy: editConsentPolicy,
        grantTypes: editGrantTypes,
        redirectUris,
        postLogoutRedirectUris,
        allowedScopes,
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
      const existing = parseUriLines(prev);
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
      setSessionSecrets((prev) => ({
        ...prev,
        [result.clientId]: result.clientSecret,
      }));
      setRotateTarget(null);
      setCreatedSecretResult({
        clientId: result.clientId,
        name: rotateTarget.name,
        clientType: 'confidential',
        consentPolicy: rotateTarget.consentPolicy ?? 'always',
        redirectUris: rotateTarget.redirectUris,
        postLogoutRedirectUris: rotateTarget.postLogoutRedirectUris ?? [],
        grantTypes: rotateTarget.grantTypes ?? [
          'authorization_code',
          'refresh_token',
        ],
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

  async function handleIssueM2mToken(event: React.FormEvent) {
    event.preventDefault();
    if (!testBenchClient) return;
    if (!testSecretInput.trim()) {
      toast.error(t.clients.m2mBench.secretRequiredError);
      return;
    }
    setIssuingM2m(true);
    setIntrospectResult(null);
    try {
      const result = await api.exchangeM2mToken({
        clientId: testBenchClient.clientId,
        clientSecret: testSecretInput.trim(),
        scope: testM2mScope.trim() || undefined,
      });
      setM2mResult(result);
      toast.success(t.clients.m2mBench.issuedToast);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.m2mBench.issueFailedToast,
      );
    } finally {
      setIssuingM2m(false);
    }
  }

  async function handleIntrospectM2mToken() {
    if (!testBenchClient || !m2mResult) return;
    setIntrospecting(true);
    try {
      const result = await api.introspectToken({
        token: m2mResult.access_token,
        clientId: testBenchClient.clientId,
        clientSecret: testSecretInput.trim() || undefined,
      });
      setIntrospectResult(result);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.m2mBench.introspectFailedToast,
      );
    } finally {
      setIntrospecting(false);
    }
  }

  async function handleRevokeM2mToken() {
    if (!testBenchClient || !m2mResult) return;
    setRevokingM2m(true);
    try {
      await api.revokeOAuthToken({
        token: m2mResult.access_token,
        clientId: testBenchClient.clientId,
        clientSecret: testSecretInput.trim() || undefined,
      });
      toast.success(t.clients.m2mBench.revokedToast);
      const nextIntrospect = await api.introspectToken({
        token: m2mResult.access_token,
        clientId: testBenchClient.clientId,
        clientSecret: testSecretInput.trim() || undefined,
      });
      setIntrospectResult(nextIntrospect);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : t.clients.m2mBench.revokeFailedToast,
      );
    } finally {
      setRevokingM2m(false);
    }
  }

  const logoutPreviewUrl = React.useMemo(() => {
    if (!testBenchClient) return '';
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams();
    params.set('client_id', testBenchClient.clientId);
    if (logoutRedirectInput.trim()) {
      params.set('post_logout_redirect_uri', logoutRedirectInput.trim());
    }
    if (logoutStateInput.trim()) {
      params.set('state', logoutStateInput.trim());
    }
    if (logoutHintInput.trim()) {
      params.set('id_token_hint', logoutHintInput.trim());
    }
    return `${origin}/v1/oauth/logout?${params.toString()}`;
  }, [
    testBenchClient,
    logoutRedirectInput,
    logoutStateInput,
    logoutHintInput,
  ]);

  const decodedM2mClaims = React.useMemo(
    () => (m2mResult ? decodeJwtPayload(m2mResult.access_token) : null),
    [m2mResult],
  );

  const clientTypeLabels: Record<'public' | 'confidential', string> = {
    public: t.clients.clientTypeLabels.public,
    confidential: t.clients.clientTypeLabels.confidential,
  };

  const consentPolicyLabels: Record<ConsentPolicy, string> = {
    always: t.clients.consentPolicyLabels.always,
    remember: t.clients.consentPolicyLabels.remember,
    first_party: t.clients.consentPolicyLabels.first_party,
  };

  function normalizePolicy(value: string | null | undefined): ConsentPolicy {
    if (value === 'remember' || value === 'first_party') return value;
    return 'always';
  }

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
              <Search className="pointer-events-none absolute top-1/2 start-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.clients.searchPlaceholder}
                className="rounded-full bg-surface-subtle ps-9"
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
            <div className="space-y-2 border-t border-border/70 pt-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-border/70 py-10 text-center">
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
            <div className="border-t border-border/70 pt-2">
              {/* Mobile cards */}
              <div className="divide-y divide-border/70 md:hidden">
                {filtered.map((client) => {
                  const typeLabel =
                    client.clientType === 'confidential'
                      ? t.clients.clientTypeLabels.confidential
                      : t.clients.clientTypeLabels.public;
                  const isConfidential = client.clientType === 'confidential';
                  const grants = client.grantTypes ?? [
                    'authorization_code',
                    'refresh_token',
                  ];
                  const supportsAuthCode =
                    grants.includes('authorization_code') &&
                    client.redirectUris.length > 0;
                  const supportsM2m =
                    isConfidential && grants.includes('client_credentials');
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

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-1.5">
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

                      <div className="space-y-1">
                        <div
                          dir="ltr"
                          className="truncate font-mono text-xs text-muted-foreground"
                        >
                          {grants.join(' · ')}
                        </div>
                        <div
                          dir="ltr"
                          className="truncate font-mono text-xs text-muted-foreground"
                        >
                          {client.allowedScopes.join(' · ')}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t.clients.columns.consentPolicy}:{' '}
                          <span className="text-foreground">
                            {consentPolicyLabels[normalizePolicy(client.consentPolicy)]}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {supportsAuthCode && (
                          <>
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
                          </>
                        )}
                        {(supportsM2m ||
                          client.postLogoutRedirectUris.length > 0) && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-[40px] flex-1 whitespace-nowrap"
                            onClick={() => openTestBench(client)}
                          >
                            <Terminal className="size-3.5" />
                            <span>
                              {supportsM2m
                                ? t.clients.testM2mButton
                                : t.clients.testLogoutButton}
                            </span>
                          </Button>
                        )}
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
                      <TableHead>{t.clients.columns.consentPolicy}</TableHead>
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
                      const grants = client.grantTypes ?? [
                        'authorization_code',
                        'refresh_token',
                      ];
                      const supportsAuthCode =
                        grants.includes('authorization_code') &&
                        client.redirectUris.length > 0;
                      const supportsM2m =
                        isConfidential &&
                        grants.includes('client_credentials');
                      const showTestBench =
                        supportsM2m ||
                        (client.postLogoutRedirectUris?.length ?? 0) > 0;
                      return (
                        <TableRow key={client.id}>
                          <TableCell>
                            <div className="font-medium text-foreground">
                              {client.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {t.clients.clientTypeSuffix(typeLabel)}
                            </div>
                            <div
                              dir="ltr"
                              className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground"
                            >
                              {grants.join(' · ')}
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
                              {client.redirectUris.length === 0 ? (
                                <span className="text-xs text-muted-foreground">
                                  {t.clients.m2mOnlyNoRedirects}
                                </span>
                              ) : (
                                client.redirectUris.map((uri) => (
                                  <div
                                    key={uri}
                                    dir="ltr"
                                    className="truncate text-start font-mono text-xs text-muted-foreground"
                                    title={uri}
                                  >
                                    {uri}
                                  </div>
                                ))
                              )}
                              {client.postLogoutRedirectUris?.length > 0 && (
                                <div
                                  dir="ltr"
                                  className="truncate text-start font-mono text-[11px] text-muted-foreground/80"
                                  title={client.postLogoutRedirectUris.join('\n')}
                                >
                                  logout → {client.postLogoutRedirectUris[0]}
                                  {client.postLogoutRedirectUris.length > 1
                                    ? ` (+${client.postLogoutRedirectUris.length - 1})`
                                    : ''}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell
                            dir="ltr"
                            className="max-w-[220px] truncate font-mono text-xs text-muted-foreground"
                            title={client.allowedScopes.join(' ')}
                          >
                            {client.allowedScopes.join(' · ')}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                            {consentPolicyLabels[normalizePolicy(client.consentPolicy)]}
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
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {supportsAuthCode && (
                                <>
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
                                </>
                              )}
                              {showTestBench && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  className="whitespace-nowrap shrink-0"
                                  onClick={() => openTestBench(client)}
                                >
                                  <Terminal className="size-3.5" />
                                  <span>
                                    {supportsM2m
                                      ? t.clients.testM2mButton
                                      : t.clients.testLogoutButton}
                                  </span>
                                </Button>
                              )}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t.clients.createDialog.title}</DialogTitle>
              <DialogDescription>
                {t.clients.createDialog.description}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      handleClientTypeChange(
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
              </div>

              <div className="space-y-2">
                <Label>{t.clients.grantTypesLabel}</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      'authorization_code',
                      'refresh_token',
                      'client_credentials',
                    ] as const
                  ).map((grant) => {
                    const checked = grantTypes.includes(grant);
                    const disabled =
                      (grant === 'client_credentials' &&
                        clientType !== 'confidential') ||
                      (grant === 'refresh_token' &&
                        !grantTypes.includes('authorization_code'));
                    return (
                      <label
                        key={grant}
                        className={`flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/60 px-3 py-2 text-xs ${
                          disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                        }`}
                      >
                        <span dir="ltr" className="truncate font-mono">
                          {grant}
                        </span>
                        <Switch
                          size="sm"
                          aria-label={grant}
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() =>
                            setGrantTypes((prev) =>
                              toggleGrantType(
                                prev,
                                grant,
                                clientType === 'confidential',
                              ),
                            )
                          }
                        />
                      </label>
                    );
                  })}
                </div>
                {clientType !== 'confidential' && (
                  <p className="text-[11px] text-muted-foreground">
                    {t.clients.clientCredentialsConfidentialHint}
                  </p>
                )}
              </div>

              {grantTypes.includes('authorization_code') && (
                <div className="space-y-1.5">
                  <Label>{t.clients.createDialog.consentPolicyLabel}</Label>
                  <Select
                    value={consentPolicy}
                    onValueChange={(value) =>
                      setConsentPolicy(normalizePolicy(value))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {consentPolicyLabels[consentPolicy]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">
                        {t.clients.consentPolicyLabels.always}
                      </SelectItem>
                      <SelectItem value="remember">
                        {t.clients.consentPolicyLabels.remember}
                      </SelectItem>
                      <SelectItem value="first_party">
                        {t.clients.consentPolicyLabels.first_party}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {t.clients.createDialog.consentPolicyHint}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="client-redirects">
                    {t.clients.createDialog.redirectsLabel}
                  </Label>
                  {grantTypes.includes('authorization_code') && (
                    <button
                      type="button"
                      onClick={() => appendConsoleCallback(setRedirectUrisText)}
                      className="text-xs font-medium text-brand-accent hover:underline"
                    >
                      + /oauth/callback
                    </button>
                  )}
                </div>
                <Textarea
                  id="client-redirects"
                  dir="ltr"
                  required={grantTypes.includes('authorization_code')}
                  rows={2}
                  value={redirectUrisText}
                  onChange={(event) => setRedirectUrisText(event.target.value)}
                  className="font-mono text-xs"
                  placeholder={
                    grantTypes.includes('authorization_code')
                      ? 'https://app.example.com/auth/callback'
                      : t.clients.redirectsOptionalPlaceholder
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="client-post-logout-redirects">
                  {t.clients.postLogoutRedirectsLabel}
                </Label>
                <Textarea
                  id="client-post-logout-redirects"
                  dir="ltr"
                  rows={2}
                  value={postLogoutUrisText}
                  onChange={(event) => setPostLogoutUrisText(event.target.value)}
                  className="font-mono text-xs"
                  placeholder="https://app.example.com/signed-out"
                />
              </div>

              <div className="space-y-2">
                <Label>{t.clients.createDialog.scopesLabel}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {STANDARD_SCOPES.map((scope) => {
                    const checked = selectedScopes.includes(scope);
                    const required =
                      scope === 'openid' &&
                      grantTypes.includes('authorization_code');
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-surface-subtle/60 px-3 py-2 text-xs"
                      >
                        <span dir="ltr" className="font-mono">
                          {scope}
                        </span>
                        {required ? (
                          <span className="text-muted-foreground">
                            {t.clients.createDialog.requiredScope}
                          </span>
                        ) : (
                          <Switch
                            size="sm"
                            checked={checked}
                            onCheckedChange={() =>
                              setSelectedScopes((prev) =>
                                toggleStandardScope(
                                  prev,
                                  scope,
                                  grantTypes.includes('authorization_code'),
                                ),
                              )
                            }
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
                <div className="space-y-1 pt-1">
                  <Label htmlFor="create-custom-scopes" className="text-xs">
                    {t.clients.customScopesLabel}
                  </Label>
                  <Input
                    id="create-custom-scopes"
                    dir="ltr"
                    value={customScopesText}
                    onChange={(event) =>
                      setCustomScopesText(event.target.value)
                    }
                    className="font-mono text-xs"
                    placeholder="api:read api:write billing:export"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t.clients.customScopesHint}
                  </p>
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {t.clients.editDialog.title(editingClient?.name ?? '')}
              </DialogTitle>
              <DialogDescription dir="ltr" className="font-mono text-xs">
                {editingClient?.clientId}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5">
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

              <div className="space-y-2">
                <Label>{t.clients.grantTypesLabel}</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      'authorization_code',
                      'refresh_token',
                      'client_credentials',
                    ] as const
                  ).map((grant) => {
                    const checked = editGrantTypes.includes(grant);
                    const isConfidential =
                      editingClient?.clientType === 'confidential';
                    const disabled =
                      (grant === 'client_credentials' && !isConfidential) ||
                      (grant === 'refresh_token' &&
                        !editGrantTypes.includes('authorization_code'));
                    return (
                      <label
                        key={grant}
                        className={`flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/60 px-3 py-2 text-xs ${
                          disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                        }`}
                      >
                        <span dir="ltr" className="truncate font-mono">
                          {grant}
                        </span>
                        <Switch
                          size="sm"
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() =>
                            setEditGrantTypes((prev) =>
                              toggleGrantType(prev, grant, isConfidential),
                            )
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {editGrantTypes.includes('authorization_code') && (
                <div className="space-y-1.5">
                  <Label>{t.clients.createDialog.consentPolicyLabel}</Label>
                  <Select
                    value={editConsentPolicy}
                    onValueChange={(value) =>
                      setEditConsentPolicy(normalizePolicy(value))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {consentPolicyLabels[editConsentPolicy]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">
                        {t.clients.consentPolicyLabels.always}
                      </SelectItem>
                      <SelectItem value="remember">
                        {t.clients.consentPolicyLabels.remember}
                      </SelectItem>
                      <SelectItem value="first_party">
                        {t.clients.consentPolicyLabels.first_party}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {t.clients.createDialog.consentPolicyHint}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-client-redirects">
                    {t.clients.createDialog.redirectsLabel}
                  </Label>
                  {editGrantTypes.includes('authorization_code') && (
                    <button
                      type="button"
                      onClick={() =>
                        appendConsoleCallback(setEditRedirectUrisText)
                      }
                      className="text-xs font-medium text-brand-accent hover:underline"
                    >
                      + /oauth/callback
                    </button>
                  )}
                </div>
                <Textarea
                  id="edit-client-redirects"
                  dir="ltr"
                  required={editGrantTypes.includes('authorization_code')}
                  rows={2}
                  value={editRedirectUrisText}
                  onChange={(event) =>
                    setEditRedirectUrisText(event.target.value)
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-client-post-logout-redirects">
                  {t.clients.postLogoutRedirectsLabel}
                </Label>
                <Textarea
                  id="edit-client-post-logout-redirects"
                  dir="ltr"
                  rows={2}
                  value={editPostLogoutUrisText}
                  onChange={(event) =>
                    setEditPostLogoutUrisText(event.target.value)
                  }
                  className="font-mono text-xs"
                  placeholder="https://app.example.com/signed-out"
                />
              </div>

              <div className="space-y-2">
                <Label>{t.clients.createDialog.scopesLabel}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {STANDARD_SCOPES.map((scope) => {
                    const checked = editScopes.includes(scope);
                    const required =
                      scope === 'openid' &&
                      editGrantTypes.includes('authorization_code');
                    return (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-surface-subtle/60 px-3 py-2 text-xs"
                      >
                        <span dir="ltr" className="font-mono">
                          {scope}
                        </span>
                        {required ? (
                          <span className="text-muted-foreground">
                            {t.clients.createDialog.requiredScope}
                          </span>
                        ) : (
                          <Switch
                            size="sm"
                            checked={checked}
                            onCheckedChange={() =>
                              setEditScopes((prev) =>
                                toggleStandardScope(
                                  prev,
                                  scope,
                                  editGrantTypes.includes('authorization_code'),
                                ),
                              )
                            }
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
                <div className="space-y-1 pt-1">
                  <Label htmlFor="edit-custom-scopes" className="text-xs">
                    {t.clients.customScopesLabel}
                  </Label>
                  <Input
                    id="edit-custom-scopes"
                    dir="ltr"
                    value={editCustomScopesText}
                    onChange={(event) =>
                      setEditCustomScopesText(event.target.value)
                    }
                    className="font-mono text-xs"
                    placeholder="api:read api:write billing:export"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t.clients.customScopesHint}
                  </p>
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
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2">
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
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2">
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

      {/* Live M2M Token & OIDC Logout Test Bench Dialog */}
      <Dialog
        open={testBenchClient !== null}
        onOpenChange={(open) => {
          if (!open) setTestBenchClient(null);
        }}
      >
        <DialogContent className="max-h-[90vh] w-full overflow-x-hidden overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex min-w-0 items-center gap-2">
              <Terminal className="size-4 shrink-0" />
              <span className="truncate">
                {testBenchClient
                  ? t.clients.m2mBench.title(testBenchClient.name)
                  : ''}
              </span>
            </DialogTitle>
            <DialogDescription dir="ltr" className="truncate font-mono text-xs">
              {testBenchClient?.clientId}
            </DialogDescription>
          </DialogHeader>

          {testBenchClient && (
            <Tabs
              defaultValue={
                testBenchClient.clientType === 'confidential' &&
                testBenchClient.grantTypes?.includes('client_credentials')
                  ? 'm2m'
                  : 'logout'
              }
              className="min-w-0 space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger
                  value="m2m"
                  disabled={
                    !(
                      testBenchClient.clientType === 'confidential' &&
                      testBenchClient.grantTypes?.includes('client_credentials')
                    )
                  }
                >
                  {t.clients.m2mBench.m2mTab}
                </TabsTrigger>
                <TabsTrigger value="logout">
                  {t.clients.m2mBench.logoutTab}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="m2m" className="min-w-0 space-y-4">
                <form onSubmit={handleIssueM2mToken} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m2m-secret">
                      {t.clients.m2mBench.secretLabel}
                    </Label>
                    <Input
                      id="m2m-secret"
                      dir="ltr"
                      type="password"
                      value={testSecretInput}
                      onChange={(event) =>
                        setTestSecretInput(event.target.value)
                      }
                      className="font-mono text-xs"
                      placeholder={t.clients.m2mBench.secretPlaceholder}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="m2m-scope">
                      {t.clients.m2mBench.scopeLabel}
                    </Label>
                    <Input
                      id="m2m-scope"
                      dir="ltr"
                      value={testM2mScope}
                      onChange={(event) => setTestM2mScope(event.target.value)}
                      className="font-mono text-xs"
                      placeholder="api:read api:write"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {t.clients.m2mBench.scopeHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" size="sm" disabled={issuingM2m}>
                      <Play className="size-3.5" />
                      <span>
                        {issuingM2m
                          ? t.clients.m2mBench.issuingButton
                          : t.clients.m2mBench.issueButton}
                      </span>
                    </Button>
                    {m2mResult && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={introspecting}
                          onClick={handleIntrospectM2mToken}
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>
                            {introspecting
                              ? t.clients.m2mBench.introspectingButton
                              : t.clients.m2mBench.introspectButton}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={revokingM2m}
                          onClick={handleRevokeM2mToken}
                        >
                          <Trash2 className="size-3.5" />
                          <span>
                            {revokingM2m
                              ? t.clients.m2mBench.revokingButton
                              : t.clients.m2mBench.revokeButton}
                          </span>
                        </Button>
                      </>
                    )}
                  </div>
                </form>

                {m2mResult && (
                  <div className="space-y-3 border-t border-border/70 pt-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>{t.clients.m2mBench.accessTokenLabel}</span>
                        <span dir="ltr" className="font-mono">
                          {m2mResult.token_type} · {m2mResult.expires_in}s ·{' '}
                          {m2mResult.scope}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-surface-subtle px-3 py-2">
                        <code
                          dir="ltr"
                          className="min-w-0 flex-1 truncate font-mono text-xs text-foreground"
                        >
                          {m2mResult.access_token}
                        </code>
                        <CopyButton
                          value={m2mResult.access_token}
                          label={t.clients.m2mBench.accessTokenLabel}
                          size="xs"
                        />
                      </div>
                    </div>

                    {decodedM2mClaims && (
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-muted-foreground">
                          {t.clients.m2mBench.decodedClaimsLabel}
                        </div>
                        <pre
                          dir="ltr"
                          className="max-h-44 overflow-auto rounded-xl border border-border bg-surface-subtle p-3 font-mono text-[11px] text-foreground"
                        >
                          {JSON.stringify(decodedM2mClaims, null, 2)}
                        </pre>
                      </div>
                    )}

                    {introspectResult && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="text-muted-foreground">
                            {t.clients.m2mBench.introspectResultLabel}
                          </span>
                          <span
                            className={
                              introspectResult.active
                                ? 'text-brand-accent'
                                : 'text-destructive'
                            }
                          >
                            {introspectResult.active
                              ? t.common.active
                              : t.grants.revokedLabel}
                          </span>
                        </div>
                        <pre
                          dir="ltr"
                          className="max-h-40 overflow-auto rounded-xl border border-border bg-surface-subtle p-3 font-mono text-[11px] text-foreground"
                        >
                          {JSON.stringify(introspectResult, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="logout" className="min-w-0 space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  {t.clients.m2mBench.logoutDescription}
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="logout-redirect-uri">
                    {t.clients.m2mBench.postLogoutUriLabel}
                  </Label>
                  <Input
                    id="logout-redirect-uri"
                    dir="ltr"
                    value={logoutRedirectInput}
                    onChange={(event) =>
                      setLogoutRedirectInput(event.target.value)
                    }
                    className="font-mono text-xs"
                    placeholder={
                      testBenchClient.postLogoutRedirectUris[0] ??
                      'https://app.example.com/signed-out'
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="logout-state">
                      {t.clients.m2mBench.stateLabel}
                    </Label>
                    <Input
                      id="logout-state"
                      dir="ltr"
                      value={logoutStateInput}
                      onChange={(event) =>
                        setLogoutStateInput(event.target.value)
                      }
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="logout-hint">
                      {t.clients.m2mBench.idTokenHintLabel}
                    </Label>
                    <Input
                      id="logout-hint"
                      dir="ltr"
                      value={logoutHintInput}
                      onChange={(event) =>
                        setLogoutHintInput(event.target.value)
                      }
                      className="font-mono text-xs"
                      placeholder="Optional RS256 id_token"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.clients.m2mBench.logoutUrlLabel}
                  </div>
                  <div className="flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-surface-subtle px-3 py-2">
                    <code
                      dir="ltr"
                      className="min-w-0 flex-1 truncate font-mono text-xs text-foreground"
                    >
                      {logoutPreviewUrl}
                    </code>
                    <CopyButton
                      value={logoutPreviewUrl}
                      label={t.clients.m2mBench.logoutUrlLabel}
                      size="xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const params = new URLSearchParams();
                      params.set('client_id', testBenchClient.clientId);
                      if (logoutRedirectInput.trim()) {
                        params.set(
                          'post_logout_redirect_uri',
                          logoutRedirectInput.trim(),
                        );
                      }
                      if (logoutStateInput.trim()) {
                        params.set('state', logoutStateInput.trim());
                      }
                      if (logoutHintInput.trim()) {
                        params.set('id_token_hint', logoutHintInput.trim());
                      }
                      router.push(`/oauth/logout?${params.toString()}`);
                    }}
                  >
                    <LogOut className="size-3.5" />
                    <span>{t.clients.m2mBench.openLogoutPageButton}</span>
                    <ExternalLink className="size-3" />
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTestBenchClient(null)}
            >
              {t.common.close}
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
