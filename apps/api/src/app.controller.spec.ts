import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';
import type { DatabaseService } from './database/database.service.js';

describe('AppController', () => {
  it('exposes a health response identifying the service', () => {
    const controller = new AppController({} as DatabaseService);
    expect(controller.getHealth()).toEqual({
      status: 'ok',
      service: 'momken-auth-api',
    });
  });
});
