import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  getHealth(): { status: 'ok'; service: 'momken-auth-api' } {
    return { status: 'ok', service: 'momken-auth-api' };
  }
}
