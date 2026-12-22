import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdatePrincipalStatusDto {
  @IsIn(['active', 'suspended'])
  status!: 'active' | 'suspended';
}

export class UpdatePrincipalRoleDto {
  @IsIn(['user', 'admin'])
  role!: 'user' | 'admin';
}

export class CreatePrincipalDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(256)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @IsOptional()
  @IsIn(['user', 'admin'])
  role?: 'user' | 'admin';

  @IsOptional()
  @IsBoolean()
  verified?: boolean;
}

export type OAuthGrantTypeDto =
  | 'authorization_code'
  | 'refresh_token'
  | 'client_credentials';

export class CreateClientDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsIn(['public', 'confidential'])
  clientType!: 'public' | 'confidential';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  redirectUris?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  postLogoutRedirectUris?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  allowedScopes?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsIn(['authorization_code', 'refresh_token', 'client_credentials'], {
    each: true,
  })
  grantTypes?: OAuthGrantTypeDto[];

  @IsOptional()
  @IsIn(['always', 'remember', 'first_party'])
  consentPolicy?: 'always' | 'remember' | 'first_party';
}

export class UpdateClientDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  redirectUris?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  postLogoutRedirectUris?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  allowedScopes?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsIn(['authorization_code', 'refresh_token', 'client_credentials'], {
    each: true,
  })
  grantTypes?: OAuthGrantTypeDto[];

  @IsOptional()
  @IsIn(['always', 'remember', 'first_party'])
  consentPolicy?: 'always' | 'remember' | 'first_party';
}

export class UpdateSecurityPolicyDto {
  @IsBoolean()
  requireAdminStrongAuth!: boolean;
}

