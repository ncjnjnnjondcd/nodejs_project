import { Injectable } from '@nestjs/common';
import { Prisma, TaskPriority, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import type {
  CreateStoredTaskInput,
  ITaskStorageAdapter,
  StoredTask,
  TaskPriorityValue,
  TaskStatusValue,
  UpdateStoredTaskInput,
} from '../../libs/src';

@Injectable()
export class PrismaTaskStorageAdapter implements ITaskStorageAdapter {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateStoredTaskInput): Promise<StoredTask> {
    return this.prisma.task.create({
      data: {
        ...(data.id ? { id: data.id } : {}),
        title: data.title,
        description: data.description,
        status: data.status as TaskStatus,
        priority: data.priority as TaskPriority,
        dueDate: data.dueDate,
      },
    });
  }

  async findUnique(id: string): Promise<StoredTask | null> {
    return this.prisma.task.findUnique({
      where: { id },
    });
  }

  async findManyPaginated(params: {
    status?: TaskStatusValue;
    priority?: TaskPriorityValue;
    skip: number;
    take: number;
  }): Promise<{ items: StoredTask[]; total: number }> {
    const where: Prisma.TaskWhereInput = {
      ...(params.status ? { status: params.status as TaskStatus } : {}),
      ...(params.priority ? { priority: params.priority as TaskPriority } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.task.count({ where }),
    ]);

    return { items, total };
  }

  async updateAtomically(
    id: string,
    data: UpdateStoredTaskInput,
    onNotFound: () => Error,
  ): Promise<StoredTask> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.task.findUnique({ where: { id } });
      if (!existing) {
        throw onNotFound();
      }

      return tx.task.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.status !== undefined ? { status: data.status as TaskStatus } : {}),
          ...(data.priority !== undefined ? { priority: data.priority as TaskPriority } : {}),
          ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        },
      });
    });
  }

  async deleteAtomically(id: string, onNotFound: () => Error): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.task.findUnique({ where: { id } });
      if (!existing) {
        throw onNotFound();
      }

      await tx.task.delete({ where: { id } });
    });
  }

  isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }

  isTransientError(error: unknown): boolean {
    return error instanceof Error && error.message.includes('SQLITE_BUSY');
  }
}
