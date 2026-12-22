import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AuthorizeDto {
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  clientId!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(512)
  redirectUri!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(256)
  scope!: string;

  @IsString()
  @MinLength(43)
  @MaxLength(128)
  codeChallenge!: string;

  @IsIn(['S256'])
  codeChallengeMethod!: 'S256';

  @IsOptional()
  @IsString()
  @MaxLength(256)
  state?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  nonce?: string;

  @IsOptional()
  @IsIn(['consent', 'login', 'none'])
  prompt?: 'consent' | 'login' | 'none';
}

export class AuthorizeContextQueryDto extends AuthorizeDto {}

export type OAuthTokenGrantType =
  | 'authorization_code'
  | 'refresh_token'
  | 'client_credentials';

export class TokenExchangeDto {
  @IsOptional()
  @IsIn(['authorization_code', 'refresh_token', 'client_credentials'])
  grantType?: OAuthTokenGrantType;

  @IsOptional()
  @IsIn(['authorization_code', 'refresh_token', 'client_credentials'])
  grant_type?: OAuthTokenGrantType;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  client_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  clientSecret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  client_secret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  redirectUri?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  redirect_uri?: string;

  @IsOptional()
  @IsString()
  @MinLength(43)
  @MaxLength(128)
  codeVerifier?: string;

  @IsOptional()
  @IsString()
  @MinLength(43)
  @MaxLength(128)
  code_verifier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  refreshToken?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  refresh_token?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  scope?: string;
}

export class RevokeTokenDto {
  @IsString()
  @MinLength(16)
  @MaxLength(4096)
  token!: string;

  @IsOptional()
  @IsIn(['access_token', 'refresh_token'])
  token_type_hint?: 'access_token' | 'refresh_token';

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  client_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  clientSecret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  client_secret?: string;
}

export class IntrospectTokenDto {
  @IsString()
  @MinLength(16)
  @MaxLength(4096)
  token!: string;

  @IsOptional()
  @IsIn(['access_token', 'refresh_token'])
  token_type_hint?: 'access_token' | 'refresh_token';

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  client_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  clientSecret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  client_secret?: string;
}

export class LogoutRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  id_token_hint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4096)
  idTokenHint?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  client_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  post_logout_redirect_uri?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  postLogoutRedirectUri?: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  state?: string;
}
