import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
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
  @MinLength(1)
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
  @IsOptional()
  @IsBoolean()
  requireAdminStrongAuth?: boolean;

  @IsOptional()
  @IsInt()
  @Min(300_000)
  @Max(2_592_000_000)
  sessionAbsoluteTtlMs?: number;

  @IsOptional()
  @IsInt()
  @Min(60_000)
  @Max(2_592_000_000)
  sessionIdleTimeoutMs?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  maxConcurrentSessions?: number;

  @IsOptional()
  @IsInt()
  @Min(60_000)
  @Max(3_600_000)
  stepUpTtlMs?: number;

  @IsOptional()
  @IsInt()
  @Min(8)
  @Max(128)
  passwordMinLength?: number;

  @IsOptional()
  @IsBoolean()
  passwordRequireUppercase?: boolean;

  @IsOptional()
  @IsBoolean()
  passwordRequireLowercase?: boolean;

  @IsOptional()
  @IsBoolean()
  passwordRequireNumber?: boolean;

  @IsOptional()
  @IsBoolean()
  passwordRequireSymbol?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(32)
  passwordMinUniqueChars?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(16)
  passwordMaxConsecutiveChars?: number;

  @IsOptional()
  @IsBoolean()
  passwordDisallowUserInfo?: boolean;

  @IsOptional()
  @IsBoolean()
  passwordDisallowCommon?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3650)
  passwordMaxAgeDays?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  passwordMinAgeHours?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(24)
  passwordHistoryCount?: number;

  @IsOptional()
  @IsInt()
  @Min(300_000)
  @Max(86_400_000)
  passwordResetTtlMs?: number;

  @IsOptional()
  @IsInt()
  @Min(900_000)
  @Max(604_800_000)
  emailVerificationTtlMs?: number;
}

