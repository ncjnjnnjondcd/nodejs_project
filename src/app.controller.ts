import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('version')
  getVersion() {
    return {
      version: process.env.RENDER_GIT_COMMIT || process.env.GIT_SHA || 'dev',
    };
  }
}

const brokenCiTest: number = "intentional ci failure";
