import { Inject, Injectable, Optional } from '@nestjs/common';
import { TaskStorageNotFoundError, TaskStorageUnavailableError } from './task-storage.errors';
import { TASK_LOGGER, TASK_RETRY_OPTIONS, TASK_STORAGE_ADAPTER } from './task-storage.interfaces';
import type {
  CreateStoredTaskInput,
  FindTasksFilter,
  ITaskLogger,
  ITaskStorageAdapter,
  PaginatedTasksResult,
  StoredTask,
  TaskRetryOptions,
  UpdateStoredTaskInput,
} from './task-storage.interfaces';

const DEFAULT_RETRY_OPTIONS: TaskRetryOptions = {
  attempts: 3,
  delayMs: 150,
};

@Injectable()
export class TaskStorageService {
  private readonly retryOptions: TaskRetryOptions;

  constructor(
    @Inject(TASK_STORAGE_ADAPTER)
    private readonly adapter: ITaskStorageAdapter,
    @Optional()
    @Inject(TASK_LOGGER)
    private readonly logger?: ITaskLogger,
    @Optional()
    @Inject(TASK_RETRY_OPTIONS)
    retryOptions?: Partial<TaskRetryOptions>,
  ) {
    this.retryOptions = {
      attempts: retryOptions?.attempts ?? DEFAULT_RETRY_OPTIONS.attempts,
      delayMs: retryOptions?.delayMs ?? DEFAULT_RETRY_OPTIONS.delayMs,
    };
  }

  async create(input: CreateStoredTaskInput): Promise<StoredTask> {
    return this.executeWithRetry(async () => {
      try {
        return await this.adapter.create(input);
      } catch (error: unknown) {
        if (input.id && this.adapter.isUniqueConstraintError(error)) {
          const existing = await this.adapter.findUnique(input.id);
          if (existing) {
            return existing;
          }
        }
        throw error;
      }
    });
  }

  async findAllPaginated(filter: FindTasksFilter = {}): Promise<PaginatedTasksResult> {
    const page = Math.max(1, Math.floor(filter.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(filter.limit ?? 20)));
    const skip = (page - 1) * limit;

    return this.executeWithRetry(async () => {
      const { items, total } = await this.adapter.findManyPaginated({
        status: filter.status,
        priority: filter.priority,
        skip,
        take: limit,
      });

      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    });
  }

  async findById(id: string): Promise<StoredTask | null> {
    return this.executeWithRetry(() => this.adapter.findUnique(id));
  }

  async update(id: string, input: UpdateStoredTaskInput): Promise<StoredTask> {
    return this.executeWithRetry(() =>
      this.adapter.updateAtomically(id, input, () => new TaskStorageNotFoundError(id)),
    );
  }

  async delete(id: string): Promise<void> {
    await this.executeWithRetry(() =>
      this.adapter.deleteAtomically(id, () => new TaskStorageNotFoundError(id)),
    );
  }

  private async executeWithRetry<T>(operation: () => Promise<T>): Promise<T> {
    const { attempts, delayMs } = this.retryOptions;

    for (let i = 1; i <= attempts; i++) {
      try {
        return await operation();
      } catch (error: unknown) {
        const isTransient = this.adapter.isTransientError(error);
        if (isTransient && i < attempts) {
          this.logger?.warn(
            `Тимчасова помилка сховища. Спроба ${i}/${attempts} через ${delayMs}мс`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs * i));
          continue;
        }
        if (isTransient) {
          throw new TaskStorageUnavailableError();
        }
        throw error;
      }
    }

    throw new TaskStorageUnavailableError('Не вдалося виконати операцію зі сховищем');
  }
}
