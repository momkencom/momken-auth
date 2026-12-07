import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  calculateJwkThumbprint,
  exportJWK,
  exportPKCS8,
  generateKeyPair,
  importPKCS8,
  SignJWT,
  type JWK,
  type JWTPayload,
} from 'jose';
import { DatabaseService } from '../database/database.service.js';
import {
  decryptSecret,
  encryptSecret,
  validateEncryptionKey,
} from '../auth/secret-vault.js';

type SigningKeyRow = {
  id: string;
  kid: string;
  encrypted_private_key: string;
  public_jwk_json: string;
  status: 'active' | 'retiring' | 'revoked';
};

type SigningMaterial = {
  id: string;
  kid: string;
  encryptedPrivateKey: string;
  publicJwkJson: string;
  now: number;
};

@Injectable()
export class SigningKeyService {
  private activeKeyInitialization: Promise<SigningKeyRow> | undefined;

  constructor(private readonly database: DatabaseService) {}

  async getJwks(): Promise<{ keys: JWK[] }> {
    await this.ensureActiveKey();
    const result = await this.database.query<{ public_jwk_json: string }>(
      "SELECT public_jwk_json FROM signing_keys WHERE status IN ('active', 'retiring') ORDER BY created_at ASC",
    );
    return {
      keys: result.rows.map((row) => JSON.parse(row.public_jwk_json) as JWK),
    };
  }

  async signJwt(payload: JWTPayload, expiresInSeconds = 300): Promise<string> {
    if (
      !Number.isInteger(expiresInSeconds) ||
      expiresInSeconds < 1 ||
      expiresInSeconds > 86_400
    ) {
      throw new Error('JWT lifetime must be between 1 and 86400 seconds');
    }
    const key = await this.ensureActiveKey();
    const privateKey = await importPKCS8(
      decryptSecret(key.encrypted_private_key),
      'RS256',
    );
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256', kid: key.kid, typ: 'JWT' })
      .setIssuedAt()
      .setExpirationTime(`${expiresInSeconds}s`)
      .sign(privateKey);
  }

  async rotateSigningKey(): Promise<string> {
    await this.ensureActiveKey();
    const material = await this.generateSigningMaterial();
    await this.database.transaction(async (query) => {
      await query(
        "UPDATE signing_keys SET status = 'retiring', retired_at = ? WHERE status = 'active'",
        [material.now],
      );
      await this.insertSigningMaterial(query, material);
    });
    return material.kid;
  }

  private async ensureActiveKey(): Promise<SigningKeyRow> {
    if (this.activeKeyInitialization) return this.activeKeyInitialization;
    const initialization = this.initializeActiveKey();
    this.activeKeyInitialization = initialization;
    try {
      return await initialization;
    } finally {
      if (this.activeKeyInitialization === initialization) {
        this.activeKeyInitialization = undefined;
      }
    }
  }

  private async initializeActiveKey(): Promise<SigningKeyRow> {
    const existing = await this.findActiveKey();
    if (existing) return existing;

    const material = await this.generateSigningMaterial();
    try {
      await this.database.transaction(async (query) => {
        const active = await query<SigningKeyRow>(
          "SELECT id, kid, encrypted_private_key, public_jwk_json, status FROM signing_keys WHERE status = 'active' LIMIT 1",
        );
        if (active.rows[0]) return;
        await this.insertSigningMaterial(query, material);
      });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== '23505' && code !== 'SQLITE_CONSTRAINT_UNIQUE') throw error;
    }

    const created = await this.findActiveKey();
    if (!created)
      throw new Error('Unable to initialize the active OIDC signing key');
    return created;
  }

  private async findActiveKey(): Promise<SigningKeyRow | undefined> {
    const result = await this.database.query<SigningKeyRow>(
      "SELECT id, kid, encrypted_private_key, public_jwk_json, status FROM signing_keys WHERE status = 'active' LIMIT 1",
    );
    return result.rows[0];
  }

  private async generateSigningMaterial(): Promise<SigningMaterial> {
    validateEncryptionKey();
    const pair = await generateKeyPair('RS256', {
      modulusLength: 2048,
      extractable: true,
    });
    const privatePem = await exportPKCS8(pair.privateKey);
    const publicJwk = await exportJWK(pair.publicKey);
    const kid = await calculateJwkThumbprint(publicJwk);
    const publicJwkJson = JSON.stringify({
      ...publicJwk,
      kid,
      use: 'sig',
      alg: 'RS256',
    });
    return {
      id: randomUUID(),
      kid,
      encryptedPrivateKey: encryptSecret(privatePem),
      publicJwkJson,
      now: Date.now(),
    };
  }

  private async insertSigningMaterial(
    query: (
      sql: string,
      params?: unknown[],
    ) => Promise<{ rows: unknown[]; rowCount: number }>,
    material: SigningMaterial,
  ): Promise<void> {
    await query(
      'INSERT INTO signing_keys (id, kid, encrypted_private_key, public_jwk_json, status, created_at, activated_at, retired_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)',
      [
        material.id,
        material.kid,
        material.encryptedPrivateKey,
        material.publicJwkJson,
        'active',
        material.now,
        material.now,
      ],
    );
  }
}
