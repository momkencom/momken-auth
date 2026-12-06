import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('exposes a health response identifying the service', () => {
    expect(new AppController().getHealth()).toEqual({
      status: 'ok',
      service: 'momken-auth-api',
    });
  });
});
