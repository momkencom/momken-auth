export const FEDERATION_OAUTH_CLIENT = Symbol('FEDERATION_OAUTH_CLIENT');

export const SUPPORTED_FEDERATION_PROVIDERS = ['google', 'github'] as const;
export type FederationProviderKey =
  (typeof SUPPORTED_FEDERATION_PROVIDERS)[number];

export interface FederationProfile {
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
}

export interface ExchangeCodeParams {
  provider: FederationProviderKey;
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  codeVerifier: string;
}

export interface FederationOAuthClient {
  exchangeCodeForProfile(params: ExchangeCodeParams): Promise<FederationProfile>;
}

export function isFederationProviderKey(
  value: string,
): value is FederationProviderKey {
  return (SUPPORTED_FEDERATION_PROVIDERS as readonly string[]).includes(value);
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GitHubUserResponse {
  id?: number;
  login?: string;
  name?: string | null;
  email?: string | null;
}

interface GitHubEmailEntry {
  email?: string;
  primary?: boolean;
  verified?: boolean;
}

export class FetchFederationOAuthClient implements FederationOAuthClient {
  async exchangeCodeForProfile(
    params: ExchangeCodeParams,
  ): Promise<FederationProfile> {
    if (params.provider === 'google') {
      return this.exchangeGoogle(params);
    }
    return this.exchangeGitHub(params);
  }

  private async exchangeGoogle(
    params: ExchangeCodeParams,
  ): Promise<FederationProfile> {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        client_id: params.clientId,
        client_secret: params.clientSecret,
        redirect_uri: params.redirectUri,
        code_verifier: params.codeVerifier,
      }),
    });

    const tokenData = (await tokenResp.json().catch(() => ({}))) as GoogleTokenResponse;
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description ||
          tokenData.error ||
          'Google token exchange failed',
      );
    }

    const userResp = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/json',
        },
      },
    );
    const userData = (await userResp
      .json()
      .catch(() => ({}))) as GoogleUserInfoResponse;
    if (!userResp.ok || !userData.sub) {
      throw new Error('Failed to fetch Google user profile');
    }

    return {
      providerUserId: userData.sub,
      email: typeof userData.email === 'string' ? userData.email : null,
      emailVerified: Boolean(userData.email_verified),
      displayName:
        typeof userData.name === 'string' && userData.name.trim().length > 0
          ? userData.name.trim()
          : null,
    };
  }

  private async exchangeGitHub(
    params: ExchangeCodeParams,
  ): Promise<FederationProfile> {
    const tokenResp = await fetch(
      'https://github.com/login/oauth/access_token',
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: params.code,
          client_id: params.clientId,
          client_secret: params.clientSecret,
          redirect_uri: params.redirectUri,
        }),
      },
    );

    const tokenData = (await tokenResp
      .json()
      .catch(() => ({}))) as GitHubTokenResponse;
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description ||
          tokenData.error ||
          'GitHub token exchange failed',
      );
    }

    const authHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Momken-Auth',
    };

    const userResp = await fetch('https://api.github.com/user', {
      headers: authHeaders,
    });
    const userData = (await userResp
      .json()
      .catch(() => ({}))) as GitHubUserResponse;
    if (!userResp.ok || typeof userData.id !== 'number') {
      throw new Error('Failed to fetch GitHub user profile');
    }

    let email: string | null = null;
    let emailVerified = false;

    const emailsResp = await fetch('https://api.github.com/user/emails', {
      headers: authHeaders,
    });
    if (emailsResp.ok) {
      const emailsData = (await emailsResp
        .json()
        .catch(() => [])) as GitHubEmailEntry[];
      const verifiedPrimary = emailsData.find(
        (entry) =>
          entry.primary && entry.verified && typeof entry.email === 'string',
      );
      const anyVerified = emailsData.find(
        (entry) => entry.verified && typeof entry.email === 'string',
      );
      const chosen = verifiedPrimary ?? anyVerified;
      if (chosen?.email) {
        email = chosen.email;
        emailVerified = true;
      }
    }

    const displayName =
      typeof userData.name === 'string' && userData.name.trim().length > 0
        ? userData.name.trim()
        : typeof userData.login === 'string' && userData.login.trim().length > 0
          ? userData.login.trim()
          : null;

    return {
      providerUserId: String(userData.id),
      email,
      emailVerified,
      displayName,
    };
  }
}
