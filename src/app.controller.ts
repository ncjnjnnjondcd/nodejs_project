import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('version')
  getVersion() {
    return {
      version: process.env.RENDER_GIT_COMMIT || process.env.GIT_SHA || 'dev',
    };
  }
}
let age: number = 25;
age = "перевірка";