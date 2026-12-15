import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  TaskStorageNotFoundError,
  TaskStorageService,
  TaskStorageUnavailableError,
} from '../../libs/src';
import type {
  PaginatedTasksResult,
  StoredTask,
  TaskPriorityValue,
  TaskStatusValue,
} from '../../libs/src';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { AppLogger } from '../common/logger/app.logger';

@Injectable()
export class TasksService {
  private readonly logger = new AppLogger(TasksService.name);

  constructor(private readonly taskStorage: TaskStorageService) {}

  async create(dto: CreateTaskDto, clientTaskId?: string): Promise<StoredTask> {
    this.logger.log(`Створення нового завдання: "${dto.title}"`);
    if (clientTaskId !== undefined && !isUUID(clientTaskId)) {
      throw new BadRequestException('Header "x-idempotency-key" must be a valid UUID');
    }

    return this.runStorageOp(() =>
      this.taskStorage.create({
        ...(clientTaskId ? { id: clientTaskId } : {}),
        title: dto.title,
        description: dto.description,
        status: 'TODO',
        priority: (dto.priority as TaskPriorityValue) ?? 'MEDIUM',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      }),
    );
  }

  async findAll(
    status?: string,
    priority?: string,
    page?: number,
    limit?: number,
  ): Promise<PaginatedTasksResult> {
    this.logger.log('Отримання переліку завдань');
    return this.runStorageOp(() =>
      this.taskStorage.findAllPaginated({
        status: status as TaskStatusValue | undefined,
        priority: priority as TaskPriorityValue | undefined,
        page,
        limit,
      }),
    );
  }

  async findOne(id: string): Promise<StoredTask> {
    this.logger.log(`Пошук завдання за id=${id}`);

    const task = await this.runStorageOp(() => this.taskStorage.findById(id));
    if (!task) {
      throw new NotFoundException(`Task with ID "${id}" not found`);
    }
    return task;
  }

  async update(id: string, dto: UpdateTaskDto): Promise<StoredTask> {
    this.logger.log(`Оновлення завдання id=${id}`);
    return this.runStorageOp(() =>
      this.taskStorage.update(id, {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status as TaskStatusValue } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority as TaskPriorityValue } : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
      }),
    );
  }

  async remove(id: string): Promise<{ success: boolean }> {
    this.logger.log(`Видалення завдання id=${id}`);
    await this.runStorageOp(() => this.taskStorage.delete(id));
    return { success: true };
  }

  private async runStorageOp<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (error instanceof TaskStorageNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof TaskStorageUnavailableError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }
}
