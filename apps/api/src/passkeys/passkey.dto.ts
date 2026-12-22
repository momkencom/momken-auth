import {
  IsObject,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';

export class PasskeyRegistrationOptionsDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  currentPassword!: string;
}

export class PasskeyRegistrationFinishDto {
  @IsUUID()
  challengeId!: string;

  @IsObject()
  response!: RegistrationResponseJSON;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}

export class PasskeyAuthenticationFinishDto {
  @IsUUID()
  challengeId!: string;

  @IsObject()
  response!: AuthenticationResponseJSON;
}

export class PasskeyRevokeDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  currentPassword!: string;
}

export class PasskeyRenameDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}

