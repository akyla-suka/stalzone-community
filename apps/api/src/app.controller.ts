import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'stalzone-api',
      version: '1.0.0',
      message: 'STALZONE Community API is running',
      timestamp: new Date().toISOString(),
    };
  }
}