import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}

export class ResendVerificationDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class QrLoginPollDto {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  qrSessionId!: string;

  @IsString()
  @MinLength(32)
  @MaxLength(128)
  pollSecret!: string;
}

export class QrLoginCodeDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  code!: string;
}

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class VerifyEmailDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  token!: string;
}

export class PasswordResetRequestDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class PasswordResetDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  token!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}

export class TotpCodeDto {
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  code!: string;
}

export class MfaChallengeDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  challengeToken!: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(20)
  recoveryCode?: string;
}

export class TotpEnrollDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  currentPassword!: string;
}

export class TotpDisableDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  currentPassword!: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(20)
  recoveryCode?: string;
}

export class RecoveryCodesRegenerateDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  currentPassword!: string;
}

export class AdminBootstrapDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;
}
