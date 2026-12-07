import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AUTH_MAILER } from './auth.tokens.js';
import { SmtpEmailService } from './email.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    SmtpEmailService,
    { provide: AUTH_MAILER, useExisting: SmtpEmailService },
  ],
  exports: [AuthService],
})
export class AuthModule {}
