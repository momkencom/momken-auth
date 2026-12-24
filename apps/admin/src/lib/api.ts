import type {
  PasskeyAuthenticationResponseJSON,
  PasskeyCreationOptionsJSON,
  PasskeyRegistrationResponseJSON,
  PasskeyRequestOptionsJSON,
} from '@/lib/webauthn';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface BootstrapStatus {
  bootstrapRequired: boolean;
  adminEmail: string;
}

export interface PrincipalProfile {
  principalId: string;
  role: string;
  email: string | null;
  displayName: string | null;
  strongAuthRequired?: boolean;
  hasStrongAuth?: boolean;
  hasPassword?: boolean;
  passkeyCount?: number;
  linkedProviders?: string[];
  stepUpValidUntil?: string | null;
  stepUpTtlMs?: number;
  passwordChangedAt?: string | null;
  passwordExpiresAt?: string | null;
  passwordExpired?: boolean;
}

export interface PasswordPolicy {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  passwordMinUniqueChars: number;
  passwordMaxConsecutiveChars: number;
  passwordDisallowUserInfo: boolean;
  passwordDisallowCommon: boolean;
  passwordMaxAgeDays: number;
  passwordMinAgeHours: number;
  passwordHistoryCount: number;
}

export interface StepUpStatus {
  hasPassword: boolean;
  passkeyCount: number;
  linkedProviders: string[];
  stepUpValidUntil: string | null;
  stepUpTtlMs: number;
}

export type LoginResponse =
  | {
      authenticated: true;
      expiresAt: string;
    }
  | {
      mfaRequired: true;
      challengeToken: string;
      expiresAt: string;
    };

export interface SessionItem {
  id: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  current: boolean;
}

export interface TotpStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
}

export interface TotpEnrollResult {
  secret: string;
  otpauthUrl: string;
}

export interface PasskeyCredential {
  credentialId: string;
  name: string;
  deviceType: 'singleDevice' | 'multiDevice' | string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface PasskeyRegistrationOptionsResult {
  options: PasskeyCreationOptionsJSON;
  challengeId: string;
}

export interface PasskeyAuthenticationOptionsResult {
  options: PasskeyRequestOptionsJSON;
  challengeId: string;
}

export interface AdminPrincipal {
  id: string;
  subject: string;
  email: string | null;
  displayName: string | null;
  role: string;
  status: 'active' | 'suspended' | string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorPrincipalId: string | null;
  eventType: string;
  outcome: string;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface SigningKey {
  id: string;
  kid: string;
  status: string;
  createdAt: string;
  activatedAt: string;
  retiredAt: string | null;
}

export type ConsentPolicy = 'always' | 'remember' | 'first_party';

export type OAuthGrantType =
  | 'authorization_code'
  | 'refresh_token'
  | 'client_credentials';

export interface OAuthClient {
  id: string;
  clientId: string;
  name: string;
  clientType: 'public' | 'confidential' | string;
  consentPolicy: ConsentPolicy;
  redirectUris: string[];
  postLogoutRedirectUris: string[];
  allowedScopes: string[];
  grantTypes: OAuthGrantType[];
  enabled: boolean;
  createdAt: string;
}

export interface CreatedClientResult {
  clientId: string;
  name: string;
  clientType: 'public' | 'confidential';
  consentPolicy: ConsentPolicy;
  redirectUris: string[];
  postLogoutRedirectUris: string[];
  allowedScopes: string[];
  grantTypes: OAuthGrantType[];
  clientSecret?: string;
}

export interface OidcDiscoveryMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  jwks_uri: string;
  revocation_endpoint: string;
  introspection_endpoint?: string;
  end_session_endpoint?: string;
  response_types_supported: string[];
  grant_types_supported: string[];
  subject_types_supported: string[];
  id_token_signing_alg_values_supported: string[];
  scopes_supported: string[];
  claims_supported?: string[];
  token_endpoint_auth_methods_supported: string[];
  code_challenge_methods_supported: string[];
}

export interface JwksDocument {
  keys: Array<Record<string, unknown>>;
}

export interface ReadinessStatus {
  status: 'ready';
  database: 'connected';
  dialect: 'sqlite' | 'postgres';
  encryptionKeyConfigured: boolean;
}

export interface QrCreateResult {
  qrSessionId: string;
  pollSecret: string;
  code: string;
  approveUrl: string;
  expiresAt: string;
}

export type QrPollResult =
  | { status: 'pending'; expiresAt: string }
  | { status: 'denied' | 'expired' }
  | { status: 'authenticated'; expiresAt: string };

export interface QrInspectResult {
  status: 'pending' | 'approved' | 'denied' | 'consumed' | 'expired';
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface UserOAuthGrant {
  id: string;
  clientId: string;
  clientName: string;
  scope: string;
  createdAt: string;
}

export interface AdminOAuthGrant {
  id: string;
  grantType: 'authorization_code' | 'client_credentials';
  clientId: string;
  clientName: string;
  principalId: string | null;
  principalEmail: string | null;
  principalDisplayName: string | null;
  scope: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface PrincipalDetail {
  id: string;
  subject: string;
  email: string | null;
  displayName: string | null;
  role: string;
  status: string;
  verifiedAt: string | null;
  createdAt: string;
  mfaEnabled: boolean;
  recoveryCodesRemaining: number;
  passkeysCount: number;
  passkeys: PasskeyCredential[];
  externalIdentities: LinkedIdentityItem[];
  activeSessionsCount: number;
  activeGrantsCount: number;
  recentEvents: Array<{
    id: string;
    eventType: string;
    outcome: string;
    occurredAt: string;
    metadata: Record<string, unknown>;
  }>;
}

export interface SecurityPolicy extends PasswordPolicy {
  requireAdminStrongAuth: boolean;
  sessionAbsoluteTtlMs: number;
  sessionIdleTimeoutMs: number;
  maxConcurrentSessions: number;
  stepUpTtlMs: number;
  passwordResetTtlMs: number;
  emailVerificationTtlMs: number;
  updatedAt: string | null;
  updatedByPrincipalId: string | null;
}

export type FederationProviderKey = 'google' | 'github';

export interface PublicFederationProvider {
  provider: FederationProviderKey;
  enabled: boolean;
}

export interface AdminFederationProvider {
  provider: FederationProviderKey;
  enabled: boolean;
  configured: boolean;
  clientId: string;
  clientIdSource: 'database' | 'env' | 'none';
  hasSecret: boolean;
  secretSource: 'database' | 'env' | 'none';
  allowedDomains: string[];
  updatedAt: string | null;
  updatedByPrincipalId: string | null;
}

export interface AdminFederationProvidersResponse {
  callbackUrl: string;
  providers: AdminFederationProvider[];
}

export interface LinkedIdentityItem {
  id: string;
  provider: FederationProviderKey | string;
  providerUserId: string;
  email: string | null;
  displayName: string | null;
  linkedAt: string;
  lastUsedAt: string | null;
}

export interface FederationDiagnosticCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface FederationProviderDiagnostics {
  provider: FederationProviderKey;
  enabled: boolean;
  configured: boolean;
  clientIdSource: 'database' | 'env' | 'none';
  secretSource: 'database' | 'env' | 'none';
  callbackUrl: string;
  authorizeEndpoint: string;
  tokenEndpoint: string;
  scopes: string[];
  pkceRequired: boolean;
  allowedDomains: string[];
  encryptionKeyConfigured: boolean;
  linkedPrincipalCount: number;
  recentLogins24h: number;
  recentDenied24h: number;
  previewAuthorizeUrl: string | null;
  previewParams: Array<{ key: string; value: string }>;
  checks: FederationDiagnosticCheck[];
}

export interface OidcAuthorizeContext {
  clientId: string;
  clientName: string;
  clientType: 'public' | 'confidential';
  redirectUri: string;
  scopes: string[];
  consentPolicy: ConsentPolicy;
  consentRequired: boolean;
  hasExistingConsent: boolean;
  newlyRequestedScopes: string[];
}

export interface OidcAuthorizeResult {
  code: string;
  redirectUri: string;
  state?: string;
  expiresAt: string;
}

export interface OidcTokenResult {
  token_type: 'Bearer';
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token: string;
  scope: string;
}

export interface M2mTokenResult {
  token_type: 'Bearer';
  access_token: string;
  expires_in: number;
  scope: string;
}

export interface TokenIntrospectResult {
  active: boolean;
  token_type?: string;
  scope?: string;
  client_id?: string;
  sub?: string;
  iss?: string;
  exp?: number;
  iat?: number;
  jti?: string;
  grant_type?: string;
}

export interface OidcLogoutContextResult {
  clientId: string | null;
  clientName: string | null;
  hasVerifiedHint: boolean;
  postLogoutRedirectUri: string | null;
  redirectUrl: string | null;
  signedIn: boolean;
  signedInEmail: string | null;
}

export interface OidcLogoutResult {
  loggedOut: true;
  redirectUrl: string | null;
}

export type McpScope =
  | 'mcp:read'
  | 'mcp:principals'
  | 'mcp:clients'
  | 'mcp:audit'
  | 'mcp:admin';

export interface McpSettings {
  enabled: boolean;
  allowAnonymousDiscovery: boolean;
  allowedOrigins: string[];
  updatedAt: string | null;
  updatedByPrincipalId: string | null;
}

export interface McpRuntimeHealth {
  online: boolean;
  url: string;
  transport: 'streamable-http';
  protocolVersion: string;
  error: string | null;
}

export interface McpToolPolicy {
  name: string;
  title: string;
  description: string;
  category: 'principals' | 'clients' | 'security' | 'audit' | 'grants';
  defaultScope: McpScope;
  readOnlyHint: boolean;
  destructiveHint: boolean;
  inputSchema: Record<string, unknown>;
  enabled: boolean;
  requiredScope: McpScope;
  updatedAt: string | null;
}

export interface McpResourceSpec {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  requiredScope: McpScope;
}

export interface McpTokenSummary {
  id: string;
  principalId: string;
  principalEmail: string | null;
  principalDisplayName: string | null;
  principalRole: string;
  name: string;
  tokenPrefix: string;
  scopes: McpScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreateMcpTokenResult {
  id: string;
  token: string;
  tokenPrefix: string;
  name: string;
  principalId: string;
  scopes: McpScope[];
  expiresAt: string | null;
  createdAt: string;
}

export interface McpInvocationRecord {
  id: string;
  tokenId: string | null;
  tokenName: string | null;
  principalId: string | null;
  principalEmail: string | null;
  toolName: string;
  outcome: 'success' | 'failure' | 'denied';
  durationMs: number;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface McpOverviewResponse {
  settings: McpSettings;
  runtime: McpRuntimeHealth;
  availableScopes: McpScope[];
  tools: McpToolPolicy[];
  resources: McpResourceSpec[];
  tokens: McpTokenSummary[];
  invocations: McpInvocationRecord[];
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const record = payload as Record<string, unknown>;
  const message = record.message;
  if (Array.isArray(message) && message.length > 0) {
    return message.map((item) => String(item)).join(', ');
  }
  if (typeof message === 'string' && message.trim().length > 0) {
    return message;
  }
  if (typeof record.error === 'string' && record.error.trim().length > 0) {
    return record.error;
  }
  return fallback;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  let payload: unknown = null;
  if (contentType.includes('application/json') || contentType.includes('jwk-set+json')) {
    payload = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    if (text.trim().length > 0) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, `Request failed with status ${response.status}`),
      response.status,
    );
  }

  return payload as T;
}

export const api = {
  getBootstrapStatus(): Promise<BootstrapStatus> {
    return request<BootstrapStatus>('/v1/auth/admin/bootstrap');
  },

  bootstrapAdmin(input: {
    password: string;
    displayName?: string;
  }): Promise<{ bootstrapped: true; email: string }> {
    return request('/v1/auth/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }): Promise<LoginResponse> {
    return request<LoginResponse>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  completeMfaChallenge(input: {
    challengeToken: string;
    code?: string;
    recoveryCode?: string;
  }): Promise<{ authenticated: true; expiresAt: string }> {
    return request('/v1/auth/mfa/totp/challenge', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  requestPasswordReset(email: string): Promise<{ accepted: true }> {
    return request('/v1/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  confirmPasswordReset(input: {
    token: string;
    newPassword: string;
  }): Promise<{ reset: true }> {
    return request('/v1/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  registerAccount(input: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<{ accepted: true }> {
    return request('/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  verifyEmail(token: string): Promise<{ verified: true }> {
    return request('/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  resendVerificationEmail(email: string): Promise<{ accepted: true }> {
    return request('/v1/auth/verify-email/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  getMe(): Promise<PrincipalProfile> {
    return request<PrincipalProfile>('/v1/auth/me');
  },

  updateProfile(displayName: string): Promise<PrincipalProfile> {
    return request<PrincipalProfile>('/v1/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    });
  },

  changePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ changed: true }> {
    return request('/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  createQrLogin(): Promise<QrCreateResult> {
    return request<QrCreateResult>('/v1/auth/qr/create', { method: 'POST' });
  },

  pollQrLogin(input: {
    qrSessionId: string;
    pollSecret: string;
  }): Promise<QrPollResult> {
    return request<QrPollResult>('/v1/auth/qr/poll', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  inspectQrLogin(code: string): Promise<QrInspectResult> {
    return request<QrInspectResult>(
      `/v1/auth/qr/inspect?code=${encodeURIComponent(code)}`,
    );
  },

  approveQrLogin(code: string): Promise<{ approved: true }> {
    return request('/v1/auth/qr/approve', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  denyQrLogin(code: string): Promise<{ denied: true }> {
    return request('/v1/auth/qr/deny', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  listMyGrants(): Promise<{ grants: UserOAuthGrant[] }> {
    return request<{ grants: UserOAuthGrant[] }>('/v1/auth/grants');
  },

  revokeMyGrant(familyId: string): Promise<{ revoked: true }> {
    return request(`/v1/auth/grants/${encodeURIComponent(familyId)}/revoke`, {
      method: 'POST',
    });
  },

  logout(): Promise<void> {
    return request<void>('/v1/auth/logout', { method: 'POST' });
  },

  listSessions(): Promise<{ sessions: SessionItem[] }> {
    return request<{ sessions: SessionItem[] }>('/v1/auth/sessions');
  },

  revokeSession(sessionId: string): Promise<{ revoked: true }> {
    return request(`/v1/auth/sessions/${encodeURIComponent(sessionId)}/revoke`, {
      method: 'POST',
    });
  },

  revokeAllSessions(): Promise<{ revoked: true; revokedCount: number }> {
    return request<{ revoked: true; revokedCount: number }>(
      '/v1/auth/sessions/revoke-all',
      { method: 'POST' },
    );
  },

  getTotpStatus(): Promise<TotpStatus> {
    return request<TotpStatus>('/v1/auth/mfa/totp/status');
  },

  beginTotpEnrollment(currentPassword: string): Promise<TotpEnrollResult> {
    return request<TotpEnrollResult>('/v1/auth/mfa/totp/enroll', {
      method: 'POST',
      body: JSON.stringify({ currentPassword }),
    });
  },

  confirmTotpEnrollment(
    code: string,
  ): Promise<{ enabled: true; recoveryCodes: string[] }> {
    return request('/v1/auth/mfa/totp/confirm', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  disableTotp(input: {
    currentPassword: string;
    code?: string;
    recoveryCode?: string;
  }): Promise<{ disabled: true }> {
    return request('/v1/auth/mfa/totp/disable', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  regenerateRecoveryCodes(
    currentPassword: string,
  ): Promise<{ recoveryCodes: string[] }> {
    return request('/v1/auth/mfa/totp/recovery-codes/regenerate', {
      method: 'POST',
      body: JSON.stringify({ currentPassword }),
    });
  },

  listPasskeys(): Promise<PasskeyCredential[]> {
    return request<PasskeyCredential[]>('/v1/auth/passkeys');
  },

  getPasswordPolicy(): Promise<PasswordPolicy> {
    return request<PasswordPolicy>('/v1/auth/password-policy');
  },

  getStepUpStatus(): Promise<StepUpStatus> {
    return request<StepUpStatus>('/v1/auth/step-up/status');
  },

  beginPasskeyStepUp(): Promise<PasskeyAuthenticationOptionsResult> {
    return request<PasskeyAuthenticationOptionsResult>(
      '/v1/auth/step-up/passkey/options',
      { method: 'POST' },
    );
  },

  finishPasskeyStepUp(input: {
    challengeId: string;
    response: PasskeyAuthenticationResponseJSON;
  }): Promise<{ verified: true; stepUpValidUntil: string }> {
    return request('/v1/auth/step-up/passkey/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  beginSsoStepUp(
    provider: FederationProviderKey,
  ): Promise<{ url: string; expiresAt: string }> {
    return request<{ url: string; expiresAt: string }>(
      `/v1/auth/sso/${encodeURIComponent(provider)}/step-up/url`,
      { method: 'POST' },
    );
  },

  beginPasskeyRegistration(
    currentPassword?: string,
    authenticatorAttachment?: 'platform' | 'cross-platform',
  ): Promise<PasskeyRegistrationOptionsResult> {
    return request<PasskeyRegistrationOptionsResult>(
      '/v1/auth/passkeys/registration/options',
      {
        method: 'POST',
        body: JSON.stringify({
          ...(currentPassword ? { currentPassword } : {}),
          ...(authenticatorAttachment ? { authenticatorAttachment } : {}),
        }),
      },
    );
  },

  finishPasskeyRegistration(input: {
    challengeId: string;
    response: PasskeyRegistrationResponseJSON;
    name: string;
  }): Promise<{ registered: true; credentialId: string }> {
    return request('/v1/auth/passkeys/registration/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  beginPasskeyAuthentication(): Promise<PasskeyAuthenticationOptionsResult> {
    return request<PasskeyAuthenticationOptionsResult>(
      '/v1/auth/passkeys/authentication/options',
      {
        method: 'POST',
      },
    );
  },

  finishPasskeyAuthentication(input: {
    challengeId: string;
    response: PasskeyAuthenticationResponseJSON;
  }): Promise<{ authenticated: true; expiresAt: string }> {
    return request('/v1/auth/passkeys/authentication/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  renamePasskey(
    credentialId: string,
    name: string,
  ): Promise<{ renamed: true; credentialId: string; name: string }> {
    return request(`/v1/auth/passkeys/${encodeURIComponent(credentialId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
  },

  revokePasskey(
    credentialId: string,
    currentPassword?: string,
  ): Promise<{ removed: true }> {
    return request(
      `/v1/auth/passkeys/${encodeURIComponent(credentialId)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify(currentPassword ? { currentPassword } : {}),
      },
    );
  },

  listPrincipals(limit = 100): Promise<{ principals: AdminPrincipal[] }> {
    return request<{ principals: AdminPrincipal[] }>(
      `/v1/admin/principals?limit=${limit}`,
    );
  },

  createPrincipal(input: {
    email: string;
    password: string;
    displayName?: string;
    role?: 'user' | 'admin';
    verified?: boolean;
  }): Promise<AdminPrincipal> {
    return request<AdminPrincipal>('/v1/admin/principals', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updatePrincipalStatus(
    principalId: string,
    status: 'active' | 'suspended',
  ): Promise<{ id: string; status: 'active' | 'suspended' }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },

  updatePrincipalRole(
    principalId: string,
    role: 'user' | 'admin',
  ): Promise<{ id: string; role: 'user' | 'admin' }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      },
    );
  },

  listAuditEvents(limit = 50): Promise<{ events: AuditEvent[] }> {
    return request<{ events: AuditEvent[] }>(
      `/v1/admin/audit-events?limit=${limit}`,
    );
  },

  listSigningKeys(): Promise<{ keys: SigningKey[] }> {
    return request<{ keys: SigningKey[] }>('/v1/admin/signing-keys');
  },

  rotateSigningKey(): Promise<{ kid: string }> {
    return request<{ kid: string }>('/v1/admin/signing-keys/rotate', {
      method: 'POST',
    });
  },

  revokeSigningKey(kid: string): Promise<{ kid: string; status: 'revoked' }> {
    return request<{ kid: string; status: 'revoked' }>(
      `/v1/admin/signing-keys/${encodeURIComponent(kid)}/revoke`,
      {
        method: 'POST',
      },
    );
  },

  listClients(): Promise<{ clients: OAuthClient[] }> {
    return request<{ clients: OAuthClient[] }>('/v1/admin/clients');
  },

  createClient(input: {
    name: string;
    clientType: 'public' | 'confidential';
    consentPolicy?: ConsentPolicy;
    redirectUris?: string[];
    postLogoutRedirectUris?: string[];
    grantTypes?: OAuthGrantType[];
    allowedScopes?: string[];
  }): Promise<CreatedClientResult> {
    return request<CreatedClientResult>('/v1/admin/clients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateClient(
    clientId: string,
    input: {
      name?: string;
      enabled?: boolean;
      consentPolicy?: ConsentPolicy;
      redirectUris?: string[];
      postLogoutRedirectUris?: string[];
      grantTypes?: OAuthGrantType[];
      allowedScopes?: string[];
    },
  ): Promise<{ updated: true; clientId: string }> {
    return request(`/v1/admin/clients/${encodeURIComponent(clientId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  getDiscoveryMetadata(): Promise<OidcDiscoveryMetadata> {
    return request<OidcDiscoveryMetadata>(
      '/v1/.well-known/openid-configuration',
    );
  },

  getJwks(): Promise<JwksDocument> {
    return request<JwksDocument>('/v1/.well-known/jwks.json');
  },

  getReadiness(): Promise<ReadinessStatus> {
    return request<ReadinessStatus>('/v1/ready');
  },

  getPrincipalDetail(principalId: string): Promise<PrincipalDetail> {
    return request<PrincipalDetail>(
      `/v1/admin/principals/${encodeURIComponent(principalId)}`,
    );
  },

  verifyPrincipalEmail(
    principalId: string,
  ): Promise<{ id: string; verifiedAt: string }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/verify-email`,
      { method: 'POST' },
    );
  },

  revokePrincipalSessions(
    principalId: string,
  ): Promise<{ revokedCount: number }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/revoke-sessions`,
      { method: 'POST' },
    );
  },

  resetPrincipalMfa(principalId: string): Promise<{ reset: true }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/mfa`,
      { method: 'DELETE' },
    );
  },

  revokePrincipalPasskey(
    principalId: string,
    credentialId: string,
  ): Promise<{ removed: true; credentialId: string }> {
    return request(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/passkeys/${encodeURIComponent(credentialId)}`,
      { method: 'DELETE' },
    );
  },

  getSecurityPolicy(): Promise<SecurityPolicy> {
    return request<SecurityPolicy>('/v1/admin/security-policy');
  },

  updateSecurityPolicy(
    input: Partial<
      Omit<SecurityPolicy, 'updatedAt' | 'updatedByPrincipalId'>
    >,
  ): Promise<SecurityPolicy> {
    return request<SecurityPolicy>('/v1/admin/security-policy', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  listPublicSsoProviders(): Promise<{ providers: PublicFederationProvider[] }> {
    return request<{ providers: PublicFederationProvider[] }>(
      '/v1/auth/sso/providers',
    );
  },

  beginSsoLogin(
    provider: FederationProviderKey,
  ): Promise<{ url: string; expiresAt: string }> {
    return request<{ url: string; expiresAt: string }>(
      `/v1/auth/sso/${encodeURIComponent(provider)}/url`,
    );
  },

  beginSsoLink(
    provider: FederationProviderKey,
  ): Promise<{ url: string; expiresAt: string }> {
    return request<{ url: string; expiresAt: string }>(
      `/v1/auth/sso/${encodeURIComponent(provider)}/link/url`,
      { method: 'POST' },
    );
  },

  listLinkedIdentities(): Promise<{ identities: LinkedIdentityItem[] }> {
    return request<{ identities: LinkedIdentityItem[] }>('/v1/auth/identities');
  },

  unlinkIdentity(
    provider: FederationProviderKey,
  ): Promise<{ unlinked: true; provider: FederationProviderKey }> {
    return request<{ unlinked: true; provider: FederationProviderKey }>(
      `/v1/auth/identities/${encodeURIComponent(provider)}`,
      { method: 'DELETE' },
    );
  },

  listAdminFederationProviders(): Promise<AdminFederationProvidersResponse> {
    return request<AdminFederationProvidersResponse>(
      '/v1/admin/federation/providers',
    );
  },

  updateAdminFederationProvider(
    provider: FederationProviderKey,
    input: {
      enabled?: boolean;
      clientId?: string;
      clientSecret?: string;
      clearSecret?: boolean;
      allowedDomains?: string[];
    },
  ): Promise<AdminFederationProvider> {
    return request<AdminFederationProvider>(
      `/v1/admin/federation/providers/${encodeURIComponent(provider)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  getAdminFederationDiagnostics(
    provider: FederationProviderKey,
  ): Promise<FederationProviderDiagnostics> {
    return request<FederationProviderDiagnostics>(
      `/v1/admin/federation/providers/${encodeURIComponent(provider)}/diagnostics`,
    );
  },

  beginAdminFederationTestLink(
    provider: FederationProviderKey,
  ): Promise<{ url: string; expiresAt: string }> {
    return request<{ url: string; expiresAt: string }>(
      `/v1/admin/federation/providers/${encodeURIComponent(provider)}/test-url`,
      { method: 'POST' },
    );
  },

  adminUnlinkPrincipalIdentity(
    principalId: string,
    provider: string,
  ): Promise<{ unlinked: true; provider: FederationProviderKey }> {
    return request<{ unlinked: true; provider: FederationProviderKey }>(
      `/v1/admin/principals/${encodeURIComponent(principalId)}/identities/${encodeURIComponent(provider)}`,
      { method: 'DELETE' },
    );
  },

  rotateClientSecret(
    clientId: string,
  ): Promise<{ clientId: string; clientSecret: string }> {
    return request(
      `/v1/admin/clients/${encodeURIComponent(clientId)}/rotate-secret`,
      { method: 'POST' },
    );
  },

  listAdminGrants(limit = 50): Promise<{ grants: AdminOAuthGrant[] }> {
    return request<{ grants: AdminOAuthGrant[] }>(
      `/v1/admin/grants?limit=${limit}`,
    );
  },

  revokeAdminGrant(
    familyId: string,
  ): Promise<{ revoked: true; id: string }> {
    return request(
      `/v1/admin/grants/${encodeURIComponent(familyId)}/revoke`,
      { method: 'POST' },
    );
  },

  getAuthorizeContext(params: {
    clientId: string;
    redirectUri: string;
    scope: string;
    codeChallenge: string;
    codeChallengeMethod: 'S256';
    state?: string;
    nonce?: string;
    prompt?: 'consent' | 'login' | 'none';
  }): Promise<OidcAuthorizeContext> {
    const search = new URLSearchParams({
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      scope: params.scope,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: params.codeChallengeMethod,
      ...(params.state ? { state: params.state } : {}),
      ...(params.nonce ? { nonce: params.nonce } : {}),
      ...(params.prompt ? { prompt: params.prompt } : {}),
    });
    return request<OidcAuthorizeContext>(
      `/v1/oauth/authorize/context?${search.toString()}`,
    );
  },

  authorizeConsent(input: {
    clientId: string;
    redirectUri: string;
    scope: string;
    codeChallenge: string;
    codeChallengeMethod: 'S256';
    state?: string;
    nonce?: string;
    prompt?: 'consent' | 'login' | 'none';
  }): Promise<OidcAuthorizeResult> {
    return request<OidcAuthorizeResult>('/v1/oauth/authorize', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  exchangeOAuthCode(input: {
    grantType: 'authorization_code';
    clientId: string;
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }): Promise<OidcTokenResult> {
    return request<OidcTokenResult>('/v1/oauth/token', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  exchangeM2mToken(input: {
    clientId: string;
    clientSecret: string;
    scope?: string;
  }): Promise<M2mTokenResult> {
    return request<M2mTokenResult>('/v1/oauth/token', {
      method: 'POST',
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: input.clientId,
        client_secret: input.clientSecret,
        ...(input.scope?.trim() ? { scope: input.scope.trim() } : {}),
      }),
    });
  },

  introspectToken(input: {
    token: string;
    clientId?: string;
    clientSecret?: string;
  }): Promise<TokenIntrospectResult> {
    return request<TokenIntrospectResult>('/v1/oauth/introspect', {
      method: 'POST',
      body: JSON.stringify({
        token: input.token,
        ...(input.clientId ? { client_id: input.clientId } : {}),
        ...(input.clientSecret ? { client_secret: input.clientSecret } : {}),
      }),
    });
  },

  revokeOAuthToken(
    input:
      | string
      | { token: string; clientId?: string; clientSecret?: string },
  ): Promise<{ revoked: true }> {
    const body =
      typeof input === 'string'
        ? { token: input }
        : {
            token: input.token,
            ...(input.clientId ? { client_id: input.clientId } : {}),
            ...(input.clientSecret ? { client_secret: input.clientSecret } : {}),
          };
    return request('/v1/oauth/revoke', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getLogoutContext(params: {
    idTokenHint?: string;
    clientId?: string;
    postLogoutRedirectUri?: string;
    state?: string;
  }): Promise<OidcLogoutContextResult> {
    const search = new URLSearchParams();
    if (params.idTokenHint) search.set('id_token_hint', params.idTokenHint);
    if (params.clientId) search.set('client_id', params.clientId);
    if (params.postLogoutRedirectUri) {
      search.set('post_logout_redirect_uri', params.postLogoutRedirectUri);
    }
    if (params.state) search.set('state', params.state);
    const qs = search.toString();
    return request<OidcLogoutContextResult>(
      qs ? `/v1/oauth/logout/context?${qs}` : '/v1/oauth/logout/context',
    );
  },

  confirmOidcLogout(input: {
    idTokenHint?: string;
    clientId?: string;
    postLogoutRedirectUri?: string;
    state?: string;
  }): Promise<OidcLogoutResult> {
    return request<OidcLogoutResult>('/v1/oauth/logout', {
      method: 'POST',
      body: JSON.stringify({
        ...(input.idTokenHint ? { id_token_hint: input.idTokenHint } : {}),
        ...(input.clientId ? { client_id: input.clientId } : {}),
        ...(input.postLogoutRedirectUri
          ? { post_logout_redirect_uri: input.postLogoutRedirectUri }
          : {}),
        ...(input.state ? { state: input.state } : {}),
      }),
    });
  },

  getOidcUserInfo(
    accessToken: string,
  ): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>('/v1/oauth/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  },

  getMcpOverview(): Promise<McpOverviewResponse> {
    return request<McpOverviewResponse>('/v1/admin/mcp/overview');
  },

  updateMcpSettings(input: {
    enabled?: boolean;
    allowAnonymousDiscovery?: boolean;
    allowedOrigins?: string[];
  }): Promise<McpSettings> {
    return request<McpSettings>('/v1/admin/mcp/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  updateMcpToolPolicy(
    toolName: string,
    input: { enabled?: boolean; requiredScope?: McpScope },
  ): Promise<McpToolPolicy> {
    return request<McpToolPolicy>(
      `/v1/admin/mcp/tools/${encodeURIComponent(toolName)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  createMcpToken(input: {
    name: string;
    principalId?: string;
    scopes: McpScope[];
    expiresInDays?: number;
  }): Promise<CreateMcpTokenResult> {
    return request<CreateMcpTokenResult>('/v1/admin/mcp/tokens', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  revokeMcpToken(tokenId: string): Promise<{ revoked: true; id: string }> {
    return request<{ revoked: true; id: string }>(
      `/v1/admin/mcp/tokens/${encodeURIComponent(tokenId)}/revoke`,
      { method: 'POST' },
    );
  },

  listMcpInvocations(
    limit = 50,
  ): Promise<{ invocations: McpInvocationRecord[] }> {
    return request<{ invocations: McpInvocationRecord[] }>(
      `/v1/admin/mcp/invocations?limit=${limit}`,
    );
  },

  testMcpTool(
    toolName: string,
    args?: Record<string, unknown>,
  ): Promise<{
    toolName: string;
    durationMs: number;
    result: Record<string, unknown>;
  }> {
    return request<{
      toolName: string;
      durationMs: number;
      result: Record<string, unknown>;
    }>('/v1/admin/mcp/test-tool', {
      method: 'POST',
      body: JSON.stringify({ toolName, arguments: args ?? {} }),
    });
  },
};
