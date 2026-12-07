import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
};

export interface AuthMailer {
  send(message: OutgoingEmail): Promise<void>;
}

@Injectable()
export class SmtpEmailService implements AuthMailer {
  async send(message: OutgoingEmail): Promise<void> {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM;

    if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }

    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: user && pass ? { user, pass } : undefined,
      tls: { minVersion: 'TLSv1.2' },
    });

    try {
      await transport.sendMail({ from, ...message });
    } catch {
      throw new ServiceUnavailableException(
        'Email delivery is temporarily unavailable',
      );
    } finally {
      transport.close();
    }
  }
}
