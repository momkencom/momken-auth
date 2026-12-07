import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { OAuthService } from './oauth.service.js';
import { SigningKeyService } from './signing-key.service.js';

@Controller('.well-known')
export class OidcController {
  constructor(
    private readonly signingKeys: SigningKeyService,
    private readonly oauth: OAuthService,
  ) {}

  @Get('jwks.json')
  async jwks(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    response.type('application/jwk-set+json');
    return this.signingKeys.getJwks();
  }

  @Get('openid-configuration')
  discovery(@Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    return this.oauth.getDiscoveryMetadata();
  }
}
