import { DynamicModule, Module, ModuleMetadata, Provider } from '@nestjs/common';
import {
  ITaskLogger,
  ITaskStorageAdapter,
  TASK_LOGGER,
  TASK_RETRY_OPTIONS,
  TASK_STORAGE_ADAPTER,
  TaskRetryOptions,
} from './task-storage.interfaces';
import { TaskStorageService } from './task-storage.service';

export interface TaskStorageAsyncOptions extends Pick<ModuleMetadata, 'imports'> {
  inject?: any[];
  useFactory: (...args: any[]) =>
    | {
        adapter: ITaskStorageAdapter;
        logger?: ITaskLogger;
        retryOptions?: Partial<TaskRetryOptions>;
      }
    | Promise<{
        adapter: ITaskStorageAdapter;
        logger?: ITaskLogger;
        retryOptions?: Partial<TaskRetryOptions>;
      }>;
}

@Module({})
export class TaskStorageModule {
  static forRootAsync(options: TaskStorageAsyncOptions): DynamicModule {
    const optionsProvider: Provider = {
      provide: 'TASK_STORAGE_MODULE_OPTIONS',
      useFactory: options.useFactory,
      inject: options.inject ?? [],
    };

    const adapterProvider: Provider = {
      provide: TASK_STORAGE_ADAPTER,
      useFactory: (cfg: { adapter: ITaskStorageAdapter }) => cfg.adapter,
      inject: ['TASK_STORAGE_MODULE_OPTIONS'],
    };

    const loggerProvider: Provider = {
      provide: TASK_LOGGER,
      useFactory: (cfg: { logger?: ITaskLogger }) => cfg.logger,
      inject: ['TASK_STORAGE_MODULE_OPTIONS'],
    };

    const retryProvider: Provider = {
      provide: TASK_RETRY_OPTIONS,
      useFactory: (cfg: { retryOptions?: Partial<TaskRetryOptions> }) => cfg.retryOptions,
      inject: ['TASK_STORAGE_MODULE_OPTIONS'],
    };

    return {
      module: TaskStorageModule,
      imports: options.imports ?? [],
      providers: [
        optionsProvider,
        adapterProvider,
        loggerProvider,
        retryProvider,
        TaskStorageService,
      ],
      exports: [TaskStorageService],
    };
  }
}
