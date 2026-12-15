import { Module } from '@nestjs/common';
import { TaskStorageModule } from '../../libs/src';
import { PrismaService } from '../prisma.service';
import { AppLogger } from '../common/logger/app.logger';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { PrismaTaskStorageAdapter } from './prisma-task-storage.adapter';

@Module({
  imports: [
    TaskStorageModule.forRootAsync({
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => {
        const logger = new AppLogger('TaskStorage');
        return {
          adapter: new PrismaTaskStorageAdapter(prisma),
          logger: { warn: (message: string) => logger.warn(message) },
          retryOptions: { attempts: 3, delayMs: 150 },
        };
      },
    }),
  ],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
