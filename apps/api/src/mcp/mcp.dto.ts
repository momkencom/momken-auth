import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MCP_SCOPES, type McpScope } from './mcp.catalog.js';

export class UpdateMcpSettingsDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  allowAnonymousDiscovery?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @IsString({ each: true })
  allowedOrigins?: string[];
}

export class UpdateMcpToolDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsIn(MCP_SCOPES)
  requiredScope?: McpScope;
}

export class CreateMcpTokenDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  principalId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsIn(MCP_SCOPES, { each: true })
  scopes!: McpScope[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  expiresInDays?: number;
}

export class ExecuteMcpToolDto {
  @IsOptional()
  @IsObject()
  arguments?: Record<string, unknown>;
}

export class TestMcpToolAdminDto {
  @IsString()
  @MinLength(1)
  toolName!: string;

  @IsOptional()
  @IsObject()
  arguments?: Record<string, unknown>;
}
