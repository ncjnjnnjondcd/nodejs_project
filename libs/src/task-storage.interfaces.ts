export const TASK_STORAGE_ADAPTER = Symbol('TASK_STORAGE_ADAPTER');
export const TASK_LOGGER = Symbol('TASK_LOGGER');
export const TASK_RETRY_OPTIONS = Symbol('TASK_RETRY_OPTIONS');

export type TaskStatusValue = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriorityValue = 'LOW' | 'MEDIUM' | 'HIGH';

export interface StoredTask {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateStoredTaskInput {
  id?: string;
  title: string;
  description?: string;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  dueDate: Date | null;
}

export interface UpdateStoredTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatusValue;
  priority?: TaskPriorityValue;
  dueDate?: Date | null;
}

export interface FindTasksFilter {
  status?: TaskStatusValue;
  priority?: TaskPriorityValue;
  page?: number;
  limit?: number;
}

export interface PaginatedTasksResult<T = StoredTask> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ITaskStorageAdapter {
  create(data: CreateStoredTaskInput): Promise<StoredTask>;
  findUnique(id: string): Promise<StoredTask | null>;
  findManyPaginated(params: {
    status?: TaskStatusValue;
    priority?: TaskPriorityValue;
    skip: number;
    take: number;
  }): Promise<{ items: StoredTask[]; total: number }>;
  updateAtomically(
    id: string,
    data: UpdateStoredTaskInput,
    onNotFound: () => Error,
  ): Promise<StoredTask>;
  deleteAtomically(id: string, onNotFound: () => Error): Promise<void>;
  isUniqueConstraintError(error: unknown): boolean;
  isTransientError(error: unknown): boolean;
}

export interface ITaskLogger {
  warn(message: string): void;
}

export interface TaskRetryOptions {
  attempts: number;
  delayMs: number;
}
